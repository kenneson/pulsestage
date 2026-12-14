import "server-only";
import { cache } from "react";
import { createClient, type ServerSupabase } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";
import {
  isMentorshipStatus,
  summarizeMentee,
  responseText,
  type MenteeResponseRow,
  type MenteeSummary,
  type MentorshipStatus,
} from "@/lib/domain/mentorship";

// Leituras dos mentorados, sempre com o cliente do usuário logado (RLS): o palestrante lê os vínculos dele e as
// participações nas próprias sessões; o mentorado lê os próprios vínculos e respostas (`my_mentee_responses`).

type MentorshipRow = Tables<"mentorships">;

export type Mentorship = {
  id: string;
  speakerId: string;
  menteeId: string | null;
  name: string;
  email: string | null;
  group: string | null;
  status: MentorshipStatus;
  inviteToken: string | null;
  consentedAt: string | null;
  endedAt: string | null;
  endedBy: "speaker" | "mentee" | null;
  createdAt: string;
};

function toMentorship(row: MentorshipRow): Mentorship {
  return {
    id: row.id,
    speakerId: row.speaker_id,
    menteeId: row.mentee_id,
    name: row.name,
    email: row.email,
    group: row.group_name,
    status: isMentorshipStatus(row.status) ? row.status : "ended",
    inviteToken: row.invite_token,
    consentedAt: row.consented_at,
    endedAt: row.ended_at,
    endedBy: row.ended_by === "speaker" || row.ended_by === "mentee" ? row.ended_by : null,
    createdAt: row.created_at,
  };
}

/** Vínculos do palestrante logado (convidados e ativos primeiro). */
export async function listSpeakerMentorships(supabase: ServerSupabase, speakerId: string): Promise<Mentorship[]> {
  const { data, error } = await supabase
    .from("mentorships")
    .select("*")
    .eq("speaker_id", speakerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const order: Record<MentorshipStatus, number> = { active: 0, invited: 1, ended: 2 };
  return (data ?? []).map(toMentorship).sort((a, b) => order[a.status] - order[b.status]);
}

export async function getSpeakerMentorship(supabase: ServerSupabase, speakerId: string, id: string): Promise<Mentorship | null> {
  const { data } = await supabase.from("mentorships").select("*").eq("id", id).eq("speaker_id", speakerId).maybeSingle();
  return data ? toMentorship(data) : null;
}

/** O usuário logado é mentorado (vínculo ativo) de alguém? Uma leitura por requisição. */
export const isMentee = cache(async (userId: string): Promise<boolean> => {
  const supabase = await createClient();
  const { count } = await supabase
    .from("mentorships")
    .select("id", { count: "exact", head: true })
    .eq("mentee_id", userId)
    .eq("status", "active");
  return (count ?? 0) > 0;
});

export type MenteeMentorship = {
  id: string;
  speakerName: string | null;
  speakerAvatar: string | null;
  status: MentorshipStatus;
  consentedAt: string | null;
  endedAt: string | null;
};

/** Vínculos do mentorado logado (ativos e encerrados), com nome e foto de quem acompanha. */
export async function listMenteeMentorships(supabase: ServerSupabase): Promise<MenteeMentorship[]> {
  const { data, error } = await supabase.rpc("my_mentorships");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    speakerName: r.speaker_name,
    speakerAvatar: r.speaker_avatar,
    status: isMentorshipStatus(r.status) ? r.status : "ended",
    consentedAt: r.consented_at,
    endedAt: r.ended_at,
  }));
}

/** Respostas do mentorado logado (só vínculos ativos), agrupadas por palestrante. */
export async function loadMyProgress(
  supabase: ServerSupabase,
): Promise<{ speakerId: string; speakerName: string | null; mentorshipId: string; summary: MenteeSummary }[]> {
  const { data, error } = await supabase.rpc("my_mentee_responses");
  if (error) throw new Error(error.message);
  const bySpeaker = new Map<string, { speakerName: string | null; mentorshipId: string; rows: MenteeResponseRow[] }>();
  for (const r of data ?? []) {
    const entry = bySpeaker.get(r.speaker_id) ?? { speakerName: r.speaker_name, mentorshipId: r.mentorship_id, rows: [] };
    entry.rows.push({
      sessionId: r.session_id,
      sessionTitle: r.session_title,
      sessionDate: r.session_date,
      interactionId: r.interaction_id,
      topic: r.topic,
      value: r.value,
    });
    bySpeaker.set(r.speaker_id, entry);
  }
  return [...bySpeaker.entries()].map(([speakerId, e]) => ({
    speakerId,
    speakerName: e.speakerName,
    mentorshipId: e.mentorshipId,
    summary: summarizeMentee(e.rows),
  }));
}

// -----------------------------------------------------------------------------
// Visão do palestrante sobre um mentorado
// -----------------------------------------------------------------------------

export type MenteeAnswer = {
  sessionId: string;
  interactionId: string;
  type: string;
  question: string;
  topic: string | null;
  /** texto digitado, alternativa escolhida ou nota; null quando não há o que mostrar */
  answer: string | null;
  correct: boolean | null;
};

export type MenteeSurveyAnswer = { sessionId: string; question: string; value: string };

export type MenteeDetail = {
  summary: MenteeSummary;
  answers: MenteeAnswer[];
  survey: MenteeSurveyAnswer[];
};

function choiceLabel(value: unknown, options: Map<string, string>): string | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.optionId === "string") return options.get(v.optionId) ?? null;
  if (Array.isArray(v.optionIds)) {
    const labels = v.optionIds.filter((id): id is string => typeof id === "string").map((id) => options.get(id) ?? "");
    return labels.filter(Boolean).join(", ") || null;
  }
  if (typeof v.value === "number") return String(v.value);
  return null;
}

/** Tudo o que um mentorado respondeu nas sessões do palestrante logado (o RLS limita às sessões dele). */
export async function loadMenteeDetail(supabase: ServerSupabase, menteeId: string): Promise<MenteeDetail> {
  const { data: participants, error } = await supabase
    .from("participants")
    .select("id, session_id, sessions!inner(title, started_at, scheduled_at, created_at, is_test)")
    .eq("user_id", menteeId);
  if (error) throw new Error(error.message);
  const people = (participants ?? []).filter((p) => !p.sessions.is_test);
  const participantIds = people.map((p) => p.id);
  const sessionOf = new Map(people.map((p) => [p.id, p]));

  const [responses, surveys] = participantIds.length
    ? await Promise.all([
        supabase
          .from("responses")
          .select("participant_id, interaction_id, value, interactions!inner(type, title, topic)")
          .in("participant_id", participantIds),
        supabase
          .from("survey_responses")
          .select("session_id, survey_answers(value_int, value_text, session_survey_questions(label, position))")
          .in("participant_id", participantIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (responses.error) throw new Error(responses.error.message);
  if (surveys.error) throw new Error(surveys.error.message);

  const interactionIds = [...new Set((responses.data ?? []).map((r) => r.interaction_id))];
  const { data: options } = interactionIds.length
    ? await supabase.from("interaction_options").select("id, label").in("interaction_id", interactionIds)
    : { data: [] };
  const optionLabel = new Map((options ?? []).map((o) => [o.id, o.label]));

  const rows: MenteeResponseRow[] = people.map((p) => ({
    sessionId: p.session_id,
    sessionTitle: p.sessions.title,
    sessionDate: p.sessions.started_at ?? p.sessions.scheduled_at ?? p.sessions.created_at,
    interactionId: null,
    topic: null,
    value: null,
  }));
  const answers: MenteeAnswer[] = [];
  for (const r of responses.data ?? []) {
    const p = sessionOf.get(r.participant_id);
    if (!p) continue;
    rows.push({
      sessionId: p.session_id,
      sessionTitle: p.sessions.title,
      sessionDate: p.sessions.started_at ?? p.sessions.scheduled_at ?? p.sessions.created_at,
      interactionId: r.interaction_id,
      topic: r.interactions.topic,
      value: r.value,
    });
    const v = r.value as Record<string, unknown> | null;
    answers.push({
      sessionId: p.session_id,
      interactionId: r.interaction_id,
      type: r.interactions.type,
      question: r.interactions.title,
      topic: r.interactions.topic,
      answer: responseText(r.value) ?? choiceLabel(r.value, optionLabel),
      correct: v && typeof v.isCorrect === "boolean" ? v.isCorrect : null,
    });
  }

  const survey: MenteeSurveyAnswer[] = [];
  for (const s of surveys.data ?? []) {
    const sorted = [...s.survey_answers].sort(
      (a, b) => (a.session_survey_questions?.position ?? 0) - (b.session_survey_questions?.position ?? 0),
    );
    for (const a of sorted) {
      const value = a.value_text ?? (a.value_int !== null ? String(a.value_int) : null);
      if (value && a.session_survey_questions) survey.push({ sessionId: s.session_id, question: a.session_survey_questions.label, value });
    }
  }

  return { summary: summarizeMentee(rows), answers, survey };
}

/** Resumo de cada mentorado ativo do palestrante (para a lista e a média da turma). */
export async function loadMenteeSummaries(supabase: ServerSupabase, menteeIds: readonly string[]): Promise<Map<string, MenteeSummary>> {
  if (menteeIds.length === 0) return new Map();
  const { data: participants, error } = await supabase
    .from("participants")
    .select("id, user_id, session_id, sessions!inner(title, started_at, scheduled_at, created_at, is_test)")
    .in("user_id", [...menteeIds]);
  if (error) throw new Error(error.message);
  const people = (participants ?? []).filter((p) => !p.sessions.is_test && p.user_id);
  const ids = people.map((p) => p.id);
  const { data: responses, error: rError } = ids.length
    ? await supabase.from("responses").select("participant_id, interaction_id, value, interactions!inner(topic)").in("participant_id", ids)
    : { data: [], error: null };
  if (rError) throw new Error(rError.message);

  const rowsBy = new Map<string, MenteeResponseRow[]>();
  const byParticipant = new Map(people.map((p) => [p.id, p]));
  const date = (p: (typeof people)[number]) => p.sessions.started_at ?? p.sessions.scheduled_at ?? p.sessions.created_at;
  for (const p of people) {
    const list = rowsBy.get(p.user_id!) ?? [];
    list.push({ sessionId: p.session_id, sessionTitle: p.sessions.title, sessionDate: date(p), interactionId: null, topic: null, value: null });
    rowsBy.set(p.user_id!, list);
  }
  for (const r of responses ?? []) {
    const p = byParticipant.get(r.participant_id);
    if (!p) continue;
    rowsBy.get(p.user_id!)!.push({
      sessionId: p.session_id,
      sessionTitle: p.sessions.title,
      sessionDate: date(p),
      interactionId: r.interaction_id,
      topic: r.interactions.topic,
      value: r.value,
    });
  }
  return new Map(menteeIds.map((id) => [id, summarizeMentee(rowsBy.get(id) ?? [])]));
}
