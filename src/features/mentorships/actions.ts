"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { Messages } from "../../../messages/pt-BR";
import { createClient } from "@/lib/supabase/server";
import { getMessageTranslator } from "@/i18n/server";
import {
  canAddMentee,
  inviteTokenSchema,
  MENTORSHIP_CONSENT_VERSION,
  mentorshipInputSchema,
} from "@/lib/domain/mentorship";
import { fail, formValues, isUuid, ok, type ActionResult } from "@/lib/action-result";

// Mentorados. O palestrante cadastra e gerencia os vínculos dele (RLS + colunas liberadas); situação, link e
// consentimento só mudam pelas funções do banco (aceitar, encerrar, novo link).

const MENTEES_PATH = "/dashboard/mentorados";
const PROGRESS_PATH = "/dashboard/minha-evolucao";

function newInviteToken(): string {
  return randomBytes(24).toString("base64url");
}

async function errors() {
  const t = await getTranslations("mentorship");
  return (key: keyof Messages["mentorship"]["errors"]) => t(`errors.${key}`);
}

async function currentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export type MentorshipFormState = { error?: string; createdId?: string };

/** Cadastra um mentorado (convite em aberto, com link). */
export async function createMentorshipAction(_prev: MentorshipFormState, formData: FormData): Promise<MentorshipFormState> {
  const t = await errors();
  const parsed = mentorshipInputSchema.safeParse(formValues(formData, ["name", "email", "group"] as const));
  if (!parsed.success) return { error: (await getMessageTranslator()).issue(parsed.error) };
  const { supabase, user } = await currentUser();
  if (!user) return { error: t("notAllowed") };

  const { count } = await supabase
    .from("mentorships")
    .select("id", { count: "exact", head: true })
    .eq("speaker_id", user.id)
    .neq("status", "ended");
  if (!canAddMentee(count ?? 0)) return { error: t("limit") };

  const { data, error } = await supabase
    .from("mentorships")
    .insert({
      speaker_id: user.id,
      name: parsed.data.name,
      email: parsed.data.email,
      group_name: parsed.data.group,
      invite_token: newInviteToken(),
    })
    .select("id")
    .single();
  if (error) return { error: t("saveFailed") };
  revalidatePath(MENTEES_PATH);
  return { createdId: data.id };
}

/** Gera outro link de convite (o anterior deixa de valer). */
export async function renewInviteAction(id: string): Promise<ActionResult<{ token: string }>> {
  const t = await errors();
  if (!isUuid(id)) return fail(t("notFound"));
  const { supabase } = await currentUser();
  const token = newInviteToken();
  const { error } = await supabase.rpc("renew_mentorship_invite", { p_id: id, p_token: token });
  if (error) return fail(t("notFound"));
  revalidatePath(MENTEES_PATH, "layout");
  return ok({ token });
}

/** Encerra o vínculo (palestrante ou o próprio mentorado). O palestrante deixa de ver os dados na hora. */
export async function endMentorshipAction(id: string): Promise<ActionResult> {
  const t = await errors();
  if (!isUuid(id)) return fail(t("notFound"));
  const { supabase } = await currentUser();
  const { error } = await supabase.rpc("end_mentorship", { p_id: id });
  if (error) return fail(t("notFound"));
  revalidatePath(MENTEES_PATH, "layout");
  revalidatePath(PROGRESS_PATH);
  return ok(null);
}

/** Apaga o cadastro (o palestrante). Um vínculo ativo é desligado antes. */
export async function deleteMentorshipAction(id: string): Promise<ActionResult> {
  const t = await errors();
  if (!isUuid(id)) return fail(t("notFound"));
  const { supabase, user } = await currentUser();
  if (!user) return fail(t("notAllowed"));
  const { error } = await supabase.from("mentorships").delete().eq("id", id).eq("speaker_id", user.id);
  if (error) return fail(t("saveFailed"));
  revalidatePath(MENTEES_PATH, "layout");
  return ok(null);
}

export type AcceptState = { error?: string };

/** Aceite do convite pelo mentorado logado (maior de 18, texto na versão atual). */
export async function acceptMentorshipAction(token: string, _prev: AcceptState, formData: FormData): Promise<AcceptState> {
  const t = await errors();
  if (!inviteTokenSchema.safeParse(token).success) return { error: t("inviteNotFound") };
  if (formData.get("adult") !== "on") return { error: t("adultRequired") };
  const { supabase, user } = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/mentoria/${token}`)}`);

  const { error } = await supabase.rpc("accept_mentorship", {
    p_token: token,
    p_version: MENTORSHIP_CONSENT_VERSION,
    p_adult: true,
  });
  if (error) {
    if (error.message.includes("own_invite")) return { error: t("ownInvite") };
    if (error.message.includes("already_mentee")) return { error: t("alreadyMentee") };
    if (error.message.includes("invite_not_found")) return { error: t("inviteNotFound") };
    return { error: t("saveFailed") };
  }
  revalidatePath("/dashboard", "layout");
  redirect(`${PROGRESS_PATH}?aceito=1`);
}
