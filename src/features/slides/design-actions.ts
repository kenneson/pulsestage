"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getOwnedSession } from "@/lib/data/sessions";
import { slidePaths, SLIDES_BUCKET } from "@/lib/data/slides";
import { designSlides, getAIProvider, getReviewProvider, getVisionProvider } from "@/lib/ai";
import type { AIImage } from "@/lib/ai/types";
import { DESIGN_BATCH_SIZE, pageTextsSchema, slideDesignSchema, type DesignedSlide } from "@/lib/domain/slide-design";
import { allowDesignPages } from "@/lib/domain/design-limit";
import { isEditable } from "@/lib/domain/session";
import { localeOrDefault } from "@/lib/domain/locale";
import { MAX_SLIDES } from "@/lib/domain/deck";
import { fail, isUuid, ok, type ActionResult } from "@/lib/action-result";

// "Criar versão bonita": o navegador pede os lotes um a um (progresso na tela e nenhuma requisição longa),
// guarda o resultado e salva o deck inteiro no fim. As imagens saem do Storage aqui no servidor.

function revalidateSession(sessionId: string) {
  revalidatePath(`/dashboard/sessions/${sessionId}`, "layout");
}

// Lotes em andamento e páginas pedidas por speaker, em memória (como o limite de "Gerar com IA").
const usage = new Map<string, number[]>();
const running = new Set<string>();

const batchSchema = z.object({
  pages: z.array(z.number().int().min(1).max(MAX_SLIDES)).min(1).max(DESIGN_BATCH_SIZE),
});

// O modelo lê bem a 1280 px; o slide guardado (1920 px) passaria do limite de tamanho do provedor
// (o Groq recusa requisições com imagens acima de ~4 MB em base64).
const AI_IMAGE_WIDTH = 1280;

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

/** Desenha um lote de páginas (até 3). Não grava nada: o navegador junta os lotes e salva no fim. */
export async function designSlidesBatchAction(
  sessionId: string,
  raw: unknown,
): Promise<ActionResult<{ slides: DesignedSlide[] }>> {
  const [t, tSession] = await Promise.all([getTranslations("session.slides.design"), getTranslations("session.errors")]);
  if (!isUuid(sessionId)) return fail(tSession("invalidSession"));
  const parsed = batchSchema.safeParse(raw);
  if (!parsed.success) return fail(t("errors.invalidPages"));

  // Rascunho no provedor principal; revisão (ou o lote inteiro, se o principal falhar) na segunda IA.
  const text = getAIProvider();
  const review = getReviewProvider();
  if (!text && !review) return fail(t("errors.aiUnavailable"));

  const supabase = await createClient();
  const session = await getOwnedSession(supabase, sessionId);
  if (!session) return fail(tSession("sessionNotFound"));
  if (!isEditable(session.status)) return fail(tSession("sessionEnded"));
  const pages = [...new Set(parsed.data.pages)].sort((a, b) => a - b);
  if (session.slide_count === 0 || pages.some((p) => p > session.slide_count)) return fail(t("errors.invalidPages"));

  const speaker = session.speaker_id;
  if (running.has(speaker)) return fail(t("errors.busy"));
  const now = Date.now();
  const verdict = allowDesignPages(usage.get(speaker) ?? [], pages.length, now);
  if (!verdict.allowed) return fail(t("errors.tooMany"));
  usage.set(speaker, verdict.history);

  running.add(speaker);
  try {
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
    if (images.length !== pages.length && !texts.success) return fail(t("errors.needsResend"));

    const locale = localeOrDefault(session.locale);
    if (vision && images.length === pages.length) {
      // Com visão, uma página por chamada: cada imagem pesa no limite de tokens por minuto do provedor.
      const slides: DesignedSlide[] = [];
      for (const [i, page] of pageInputs.entries()) {
        slides.push(...(await designSlides({ pages: [page], images: [images[i]!], locale }, { vision, text, review })));
      }
      return ok({ slides });
    }
    const slides = await designSlides({ pages: pageInputs, images: [], locale }, { vision: null, text, review });
    return ok({ slides });
  } catch (error) {
    console.error("[design-slides]", error instanceof Error ? error.message : error);
    return fail(t("errors.aiFailed"));
  } finally {
    running.delete(speaker);
  }
}

/** Salva a versão desenhada inteira (tema, ligado/desligado e um slide por página do deck atual). */
export async function saveSlideDesignAction(sessionId: string, raw: unknown): Promise<ActionResult> {
  const [t, tSession] = await Promise.all([getTranslations("session.slides.design"), getTranslations("session.errors")]);
  if (!isUuid(sessionId)) return fail(tSession("invalidSession"));
  const parsed = slideDesignSchema.safeParse(raw);
  if (!parsed.success) return fail(t("errors.invalidDesign"));

  const supabase = await createClient();
  const session = await getOwnedSession(supabase, sessionId);
  if (!session) return fail(tSession("sessionNotFound"));
  if (!isEditable(session.status)) return fail(tSession("sessionEnded"));
  if (parsed.data.batch !== session.slides_batch || parsed.data.slides.length !== session.slide_count) {
    return fail(t("errors.outdated"));
  }

  const { error } = await supabase.from("sessions").update({ slide_design: parsed.data }).eq("id", sessionId);
  if (error) return fail(t("errors.saveFailed"));
  revalidateSession(sessionId);
  return ok(null);
}

export async function removeSlideDesignAction(sessionId: string): Promise<ActionResult> {
  const [t, tSession] = await Promise.all([getTranslations("session.slides.design"), getTranslations("session.errors")]);
  if (!isUuid(sessionId)) return fail(tSession("invalidSession"));
  const supabase = await createClient();
  const session = await getOwnedSession(supabase, sessionId);
  if (!session) return fail(tSession("sessionNotFound"));
  if (!isEditable(session.status)) return fail(tSession("sessionEnded"));
  const { error } = await supabase.from("sessions").update({ slide_design: null }).eq("id", sessionId);
  if (error) return fail(t("errors.saveFailed"));
  revalidateSession(sessionId);
  return ok(null);
}
