"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getOwnedSession } from "@/lib/data/sessions";
import { isSlideDesignConfigured } from "@/lib/ai";
import {
  currentDesign,
  DESIGN_BATCH_SIZE,
  finishDesignJob,
  isDesignJobStale,
  SLIDE_THEMES,
  slideDesignSchema,
  startDesignJob,
  type DesignedSlide,
  type SlideDesign,
} from "@/lib/domain/slide-design";
import { SLIDE_ART_STYLES } from "@/lib/domain/slide-art";
import { SLIDE_ICON_STYLES } from "@/lib/domain/slide-icons";
import { allowDesignPages } from "@/lib/domain/design-limit";
import { isEditable } from "@/lib/domain/session";
import { MAX_SLIDES } from "@/lib/domain/deck";
import { fail, isUuid, ok, type ActionResult } from "@/lib/action-result";
import { DesignError, designPages, runDesignJob } from "./design-core";

// "Criar versão bonita": a geração do deck inteiro roda no servidor depois da resposta (`after`), gravando
// cada lote no banco; a tela só acompanha. "Gerar de novo" um slide continua sendo um pedido direto.

function revalidateSession(sessionId: string) {
  revalidatePath(`/dashboard/sessions/${sessionId}`, "layout");
}

// Páginas pedidas e pedidos diretos em andamento por speaker, em memória (como o limite de "Gerar com IA").
const usage = new Map<string, number[]>();
const running = new Set<string>();

function allowPages(speaker: string, pages: number): boolean {
  const verdict = allowDesignPages(usage.get(speaker) ?? [], pages, Date.now());
  if (verdict.allowed) usage.set(speaker, verdict.history);
  return verdict.allowed;
}

const batchSchema = z.object({
  pages: z.array(z.number().int().min(1).max(MAX_SLIDES)).min(1).max(DESIGN_BATCH_SIZE),
});

const jobOptionsSchema = z.object({
  theme: z.enum(SLIDE_THEMES),
  iconStyle: z.enum(SLIDE_ICON_STYLES),
  artStyle: z.enum(SLIDE_ART_STYLES),
});

/** Desenha um lote de páginas (até 3), usado em "Gerar de novo". Não grava nada. */
export async function designSlidesBatchAction(
  sessionId: string,
  raw: unknown,
): Promise<ActionResult<{ slides: DesignedSlide[] }>> {
  const [t, tSession] = await Promise.all([getTranslations("session.slides.design"), getTranslations("session.errors")]);
  if (!isUuid(sessionId)) return fail(tSession("invalidSession"));
  const parsed = batchSchema.safeParse(raw);
  if (!parsed.success) return fail(t("errors.invalidPages"));
  if (!isSlideDesignConfigured()) return fail(t("errors.aiUnavailable"));

  const supabase = await createClient();
  const session = await getOwnedSession(supabase, sessionId);
  if (!session) return fail(tSession("sessionNotFound"));
  if (!isEditable(session.status)) return fail(tSession("sessionEnded"));
  const pages = [...new Set(parsed.data.pages)].sort((a, b) => a - b);
  if (session.slide_count === 0 || pages.some((p) => p > session.slide_count)) return fail(t("errors.invalidPages"));

  const speaker = session.speaker_id;
  if (running.has(speaker)) return fail(t("errors.busy"));
  if (!allowPages(speaker, pages.length)) return fail(t("errors.tooMany"));

  running.add(speaker);
  try {
    return ok({ slides: await designPages(supabase, session, pages) });
  } catch (error) {
    if (error instanceof DesignError) return fail(t(`errors.${error.code}`));
    console.error("[design-slides]", error instanceof Error ? error.message : error);
    return fail(t("errors.aiFailed"));
  } finally {
    running.delete(speaker);
  }
}

/** Começa a gerar o deck inteiro no servidor. O desenho atual segue valendo até a geração terminar. */
export async function startSlideDesignJobAction(sessionId: string, raw: unknown): Promise<ActionResult<SlideDesign>> {
  const [t, tSession] = await Promise.all([getTranslations("session.slides.design"), getTranslations("session.errors")]);
  if (!isUuid(sessionId)) return fail(tSession("invalidSession"));
  const parsed = jobOptionsSchema.safeParse(raw);
  if (!parsed.success) return fail(t("errors.invalidDesign"));
  if (!isSlideDesignConfigured()) return fail(t("errors.aiUnavailable"));

  const supabase = await createClient();
  const session = await getOwnedSession(supabase, sessionId);
  if (!session) return fail(tSession("sessionNotFound"));
  if (!isEditable(session.status)) return fail(tSession("sessionEnded"));
  if (!session.slides_batch || session.slide_count === 0) return fail(t("errors.invalidPages"));

  const current = currentDesign(session.slide_design, session);
  if (current?.job && !isDesignJobStale(current.job, new Date())) return fail(t("errors.busy"));
  if (!allowPages(session.speaker_id, session.slide_count)) return fail(t("errors.tooMany"));

  const token = randomUUID();
  const design = startDesignJob(
    current,
    { batch: session.slides_batch, count: session.slide_count },
    parsed.data,
    token,
    new Date(),
  );
  const { error } = await supabase.from("sessions").update({ slide_design: design }).eq("id", sessionId);
  if (error) return fail(t("errors.saveFailed"));
  after(() => runDesignJob(supabase, sessionId, token));
  return ok(design);
}

/** Retoma uma geração parada (a função anterior acabou o tempo ou caiu), de onde ela parou. */
export async function resumeSlideDesignJobAction(sessionId: string): Promise<ActionResult<SlideDesign | null>> {
  const [t, tSession] = await Promise.all([getTranslations("session.slides.design"), getTranslations("session.errors")]);
  if (!isUuid(sessionId)) return fail(tSession("invalidSession"));
  const supabase = await createClient();
  const session = await getOwnedSession(supabase, sessionId);
  if (!session) return fail(tSession("sessionNotFound"));
  if (!isEditable(session.status)) return fail(tSession("sessionEnded"));
  const design = currentDesign(session.slide_design, session);
  if (!design?.job) return ok(design);
  if (!isDesignJobStale(design.job, new Date())) return ok(design);

  const job = design.job;
  const next: SlideDesign = { ...design, job: { ...job, heartbeat: new Date().toISOString() } };
  const { data, error } = await supabase
    .from("sessions")
    .update({ slide_design: next })
    .eq("id", sessionId)
    .eq("slide_design->job->>token", job.token)
    .eq("slide_design->job->>heartbeat", job.heartbeat)
    .select("id");
  if (error) return fail(t("errors.saveFailed"));
  // Outra aba retomou primeiro: só acompanha.
  if ((data?.length ?? 0) > 0) after(() => runDesignJob(supabase, sessionId, job.token));
  return ok(next);
}

/** Para a geração: o que já foi desenhado fica (e entra no lugar dos slides anteriores). */
export async function stopSlideDesignJobAction(sessionId: string): Promise<ActionResult<SlideDesign | null>> {
  const [t, tSession] = await Promise.all([getTranslations("session.slides.design"), getTranslations("session.errors")]);
  if (!isUuid(sessionId)) return fail(tSession("invalidSession"));
  const supabase = await createClient();
  const session = await getOwnedSession(supabase, sessionId);
  if (!session) return fail(tSession("sessionNotFound"));
  if (!isEditable(session.status)) return fail(tSession("sessionEnded"));
  const design = currentDesign(session.slide_design, session);
  if (!design?.job) return ok(design);
  const next = finishDesignJob(design, "stopped");
  const { error } = await supabase
    .from("sessions")
    .update({ slide_design: next })
    .eq("id", sessionId)
    .eq("slide_design->job->>token", design.job.token);
  if (error) return fail(t("errors.saveFailed"));
  revalidateSession(sessionId);
  return ok(next);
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
  // Durante a geração, o servidor é quem grava o desenho.
  if (currentDesign(session.slide_design, session)?.job) return fail(t("errors.busy"));
  const design: SlideDesign = { ...parsed.data, job: undefined };

  const { error } = await supabase.from("sessions").update({ slide_design: design }).eq("id", sessionId);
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
