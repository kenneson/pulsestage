import { z } from "zod";

// Mentorados: pessoas que o palestrante acompanha pelo nome, com conta e consentimento. Regras puras (sem I/O):
// cadastro, convite, texto aceito e o resumo da evolução (por sessão e por tema).

/** Versão do texto de consentimento. Mudou o que o palestrante vê? Nova versão (e o texto nos três idiomas). */
export const MENTORSHIP_CONSENT_VERSION = "2026-12-14";

/** Por enquanto gratuito; o limite já fica pronto para o plano pago. */
export const MAX_MENTEES_PER_SPEAKER = 500;

/** O que o palestrante vê de cada mentorado (a tela de aceite lista tudo, nesta ordem). */
export const MENTEE_SHARED_DATA = ["attendance", "quiz", "answers", "openAnswers", "survey", "ranking"] as const;
export type MenteeSharedData = (typeof MENTEE_SHARED_DATA)[number];

export const MENTORSHIP_STATUSES = ["invited", "active", "ended"] as const;
export type MentorshipStatus = (typeof MENTORSHIP_STATUSES)[number];

export function isMentorshipStatus(value: unknown): value is MentorshipStatus {
  return typeof value === "string" && (MENTORSHIP_STATUSES as readonly string[]).includes(value);
}

const optionalText = (max: number, error: string) =>
  z
    .string()
    .trim()
    .max(max, error)
    .optional()
    .transform((v) => (v ? v : null));

export const mentorshipInputSchema = z.object({
  name: z.string().trim().min(1, "mentorship.errors.nameRequired").max(120, "mentorship.errors.nameTooLong"),
  email: z
    .union([z.literal(""), z.email({ error: "mentorship.errors.invalidEmail" }).max(254)])
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null)),
  group: optionalText(60, "mentorship.errors.groupTooLong"),
});
export type MentorshipInput = z.output<typeof mentorshipInputSchema>;

/** Token do link de convite (base64url, sem padding). */
export const inviteTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/);

/** Tema de uma pergunta (evolução por tema): curto, sem espaços sobrando. */
export const topicSchema = z
  .string()
  .trim()
  .max(60, "mentorship.errors.topicTooLong")
  .optional()
  .transform((v) => (v ? v.replace(/\s+/g, " ") : null));

/** Cabe mais um mentorado? (convidados e ativos contam; encerrados não) */
export function canAddMentee(openCount: number, limit: number = MAX_MENTEES_PER_SPEAKER): boolean {
  return openCount < limit;
}

/** Turmas existentes, sem repetir (ignora maiúsculas), em ordem alfabética. */
export function groupNames(groups: readonly (string | null)[]): string[] {
  const seen = new Map<string, string>();
  for (const g of groups) {
    if (g && !seen.has(g.toLocaleLowerCase())) seen.set(g.toLocaleLowerCase(), g);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

// -----------------------------------------------------------------------------
// Evolução
// -----------------------------------------------------------------------------

/** Uma resposta (ou só a presença, sem pergunta) de uma pessoa numa sessão. */
export type MenteeResponseRow = {
  sessionId: string;
  sessionTitle: string;
  /** ISO: início da sessão (ou agendamento/criação) */
  sessionDate: string;
  interactionId: string | null;
  topic: string | null;
  value: unknown;
};

export type SessionProgress = {
  sessionId: string;
  title: string;
  date: string;
  answered: number;
  quizTotal: number;
  quizCorrect: number;
  points: number;
};

export type TopicProgress = {
  topic: string;
  total: number;
  correct: number;
  /** 0..1 */
  rate: number;
  /** acerto por sessão, em ordem de data */
  timeline: { sessionId: string; date: string; rate: number }[];
};

export type MenteeSummary = {
  sessions: SessionProgress[];
  topics: TopicProgress[];
  answered: number;
  quizTotal: number;
  quizCorrect: number;
  /** null sem quiz respondido */
  rate: number | null;
  points: number;
};

type QuizOutcome = { correct: boolean; points: number };

/** Resposta de quiz (gravada pelo servidor com `isCorrect`); outras respostas: null. */
export function quizOutcome(value: unknown): QuizOutcome | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.isCorrect !== "boolean") return null;
  const points = typeof v.points === "number" && Number.isFinite(v.points) ? v.points : 0;
  return { correct: v.isCorrect, points };
}

/** Texto digitado (resposta aberta, nuvem, quiz de texto); outras respostas: null. */
export function responseText(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const text = (value as Record<string, unknown>).text;
  return typeof text === "string" && text.trim() ? text : null;
}

function normalizeTopic(topic: string | null): string | null {
  const t = topic?.trim().replace(/\s+/g, " ");
  return t ? t : null;
}

/** Junta as respostas de uma pessoa: por sessão (em ordem de data) e por tema (acerto no quiz). */
export function summarizeMentee(rows: readonly MenteeResponseRow[]): MenteeSummary {
  const sessions = new Map<string, SessionProgress>();
  // tema (chave em minúsculas) → rótulo e acertos por sessão
  const topics = new Map<string, { label: string; perSession: Map<string, { total: number; correct: number }> }>();

  for (const row of rows) {
    let s = sessions.get(row.sessionId);
    if (!s) {
      s = { sessionId: row.sessionId, title: row.sessionTitle, date: row.sessionDate, answered: 0, quizTotal: 0, quizCorrect: 0, points: 0 };
      sessions.set(row.sessionId, s);
    }
    if (!row.interactionId) continue;
    s.answered += 1;
    const quiz = quizOutcome(row.value);
    if (!quiz) continue;
    s.quizTotal += 1;
    if (quiz.correct) s.quizCorrect += 1;
    s.points += quiz.points;

    const label = normalizeTopic(row.topic);
    if (!label) continue;
    const key = label.toLocaleLowerCase();
    let topic = topics.get(key);
    if (!topic) {
      topic = { label, perSession: new Map() };
      topics.set(key, topic);
    }
    const cell = topic.perSession.get(row.sessionId) ?? { total: 0, correct: 0 };
    cell.total += 1;
    if (quiz.correct) cell.correct += 1;
    topic.perSession.set(row.sessionId, cell);
  }

  const ordered = [...sessions.values()].sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  const dateOf = new Map(ordered.map((s) => [s.sessionId, s.date]));
  const topicList: TopicProgress[] = [...topics.values()]
    .map(({ label, perSession }) => {
      const cells = [...perSession.entries()];
      const total = cells.reduce((sum, [, c]) => sum + c.total, 0);
      const correct = cells.reduce((sum, [, c]) => sum + c.correct, 0);
      const timeline = cells
        .map(([sessionId, c]) => ({ sessionId, date: dateOf.get(sessionId) ?? "", rate: c.correct / c.total }))
        .sort((a, b) => a.date.localeCompare(b.date));
      return { topic: label, total, correct, rate: correct / total, timeline };
    })
    .sort((a, b) => b.total - a.total || a.topic.localeCompare(b.topic));

  const quizTotal = ordered.reduce((sum, s) => sum + s.quizTotal, 0);
  const quizCorrect = ordered.reduce((sum, s) => sum + s.quizCorrect, 0);
  return {
    sessions: ordered,
    topics: topicList,
    answered: ordered.reduce((sum, s) => sum + s.answered, 0),
    quizTotal,
    quizCorrect,
    rate: quizTotal > 0 ? quizCorrect / quizTotal : null,
    points: ordered.reduce((sum, s) => sum + s.points, 0),
  };
}

/**
 * Tendência do acerto: média da segunda metade das sessões com quiz menos a da primeira (−1..1).
 * null com menos de duas sessões com quiz.
 */
export function quizTrend(sessions: readonly SessionProgress[]): number | null {
  const rates = sessions.filter((s) => s.quizTotal > 0).map((s) => s.quizCorrect / s.quizTotal);
  if (rates.length < 2) return null;
  const half = Math.floor(rates.length / 2);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return avg(rates.slice(rates.length - half)) - avg(rates.slice(0, half));
}

/** Média de acerto de um grupo (só quem respondeu quiz); null sem ninguém. */
export function groupRate(summaries: readonly MenteeSummary[]): number | null {
  const rates = summaries.map((s) => s.rate).filter((r): r is number => r !== null);
  return rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
}
