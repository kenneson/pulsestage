import "server-only";
import { getOwnedSession } from "@/lib/data/sessions";
import { slidePaths, SLIDES_BUCKET } from "@/lib/data/slides";
import { designSlides, getAIProvider, getReviewProvider, getVisionProvider } from "@/lib/ai";
import type { AIImage } from "@/lib/ai/types";
import type { ServerSupabase } from "@/lib/supabase/server";
import type { SessionRow } from "@/lib/supabase/types";
import {
  currentDesign,
  finishDesignJob,
  nextDesignPages,
  pageTextsSchema,
  recordDesignBatch,
  type DesignedSlide,
  type SlideDesign,
} from "@/lib/domain/slide-design";
import { isEditable } from "@/lib/domain/session";
import { localeOrDefault } from "@/lib/domain/locale";

// Núcleo da "Criar versão bonita" no servidor: desenhar um lote de páginas e a geração em segundo plano,
// que grava no banco a cada lote. O speaker pode sair da etapa Slides: ao voltar, a tela lê o andamento.

// O modelo lê bem a 1280 px; o slide guardado (1920 px) passaria do limite de tamanho do provedor
// (o Groq recusa requisições com imagens acima de ~4 MB em base64).
const AI_IMAGE_WIDTH = 1280;

/** Tempo de uma geração por chamada; a função da Vercel vai até 300 s (`maxDuration` da página da sessão). */
export const DESIGN_JOB_BUDGET_MS = 240_000;

/** Lotes seguidos que podem falhar antes de a geração desistir. */
const MAX_FAILURES = 2;

export class DesignError extends Error {
  constructor(readonly code: "aiUnavailable" | "needsResend") {
    super(code);
  }
}

async function toImage(blob: Blob): Promise<AIImage | null> {
  const bytes = Buffer.from(await blob.arrayBuffer());
  if (bytes.length === 0) return null;
  try {
    const { default: sharp } = await import("sharp");
    const jpeg = await sharp(bytes).resize({ width: AI_IMAGE_WIDTH, withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer();
    return { mediaType: "image/jpeg", base64: jpeg.toString("base64") };
  } catch {
    return null;
  }
}

/** Desenha as páginas pedidas (números a partir de 1). Não grava nada. */
export async function designPages(
  supabase: ServerSupabase,
  session: SessionRow,
  pages: readonly number[],
): Promise<DesignedSlide[]> {
  // Rascunho no provedor principal; revisão (ou o lote inteiro, se o principal falhar) na segunda IA.
  const text = getAIProvider();
  const review = getReviewProvider();
  if (!text && !review) throw new DesignError("aiUnavailable");

  const texts = pageTextsSchema.safeParse(session.slide_texts);
  const pageInputs = pages.map((page) => ({ page, text: texts.success ? (texts.data[page - 1] ?? "") : "" }));

  const vision = getVisionProvider();
  const images: AIImage[] = [];
  if (vision) {
    const paths = slidePaths(session);
    const bucket = supabase.storage.from(SLIDES_BUCKET);
    for (const page of pages) {
      const { data } = await bucket.download(paths[page - 1]!);
      const image = data ? await toImage(data) : null;
      if (image) images.push(image);
    }
  }
  // Sem visão e sem o texto das páginas (PDF enviado antes deste recurso), não há o que ler.
  if (images.length !== pages.length && !texts.success) throw new DesignError("needsResend");

  const locale = localeOrDefault(session.locale);
  if (vision && images.length === pages.length) {
    // Com visão, uma página por chamada: cada imagem pesa no limite de tokens por minuto do provedor.
    const slides: DesignedSlide[] = [];
    for (const [i, page] of pageInputs.entries()) {
      slides.push(...(await designSlides({ pages: [page], images: [images[i]!], locale }, { vision, text, review })));
    }
    return slides;
  }
  return designSlides({ pages: pageInputs, images: [], locale }, { vision: null, text, review });
}

type JobState = { session: SessionRow; design: SlideDesign };

/** Sessão e desenho atuais, só se a geração `token` ainda vale. */
async function loadJob(supabase: ServerSupabase, sessionId: string, token: string): Promise<JobState | null> {
  const session = await getOwnedSession(supabase, sessionId);
  if (!session || !isEditable(session.status)) return null;
  const design = currentDesign(session.slide_design, session);
  if (!design?.job || design.job.token !== token) return null;
  return { session, design };
}

/**
 * Grava o desenho só se a geração ainda está no ponto lido (mesmo token e mesmo número de páginas feitas):
 * "Parar", outra geração ou outro processo retomando no meio fazem esta escrita não valer.
 */
async function writeIfUnchanged(
  supabase: ServerSupabase,
  sessionId: string,
  seen: SlideDesign,
  next: SlideDesign,
): Promise<boolean> {
  const job = seen.job!;
  const { data, error } = await supabase
    .from("sessions")
    .update({ slide_design: next })
    .eq("id", sessionId)
    .eq("slide_design->job->>token", job.token)
    .eq("slide_design->job->>done", String(job.done))
    .select("id");
  return !error && (data?.length ?? 0) > 0;
}

/**
 * Roda a geração `token` até terminar, ser parada ou acabar o tempo. Cada lote é gravado antes do próximo:
 * se a função for encerrada no meio, o que já foi desenhado fica, e a tela retoma de onde parou.
 */
export async function runDesignJob(
  supabase: ServerSupabase,
  sessionId: string,
  token: string,
  budgetMs: number = DESIGN_JOB_BUDGET_MS,
): Promise<void> {
  const started = Date.now();
  let failures = 0;
  while (Date.now() - started < budgetMs) {
    const state = await loadJob(supabase, sessionId, token);
    if (!state) return;
    const { session, design } = state;
    const pages = nextDesignPages(design.job!);
    if (pages.length === 0) {
      await writeIfUnchanged(supabase, sessionId, design, finishDesignJob(design, "done"));
      return;
    }

    let slides: DesignedSlide[];
    try {
      slides = await designPages(supabase, session, pages);
      failures = 0;
    } catch (error) {
      failures += 1;
      console.error("[design-job]", error instanceof Error ? error.message : error);
      if (error instanceof DesignError || failures >= MAX_FAILURES) {
        await writeIfUnchanged(supabase, sessionId, design, finishDesignJob(design, "failed"));
        return;
      }
      continue;
    }

    const next = recordDesignBatch(design, token, pages, slides, new Date());
    if (!next || !(await writeIfUnchanged(supabase, sessionId, design, next))) return;
  }
}
