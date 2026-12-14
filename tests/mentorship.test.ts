import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canAddMentee,
  groupNames,
  groupRate,
  inviteTokenSchema,
  mentorshipInputSchema,
  quizOutcome,
  quizTrend,
  responseText,
  summarizeMentee,
  topicSchema,
  type MenteeResponseRow,
} from "../src/lib/domain/mentorship.ts";

test("cadastro: e-mail e turma opcionais, nome obrigatório", () => {
  const ok = mentorshipInputSchema.parse({ name: "  Ana  ", email: "ANA@Ex.com", group: "" });
  assert.deepEqual(ok, { name: "Ana", email: "ana@ex.com", group: null });
  assert.equal(mentorshipInputSchema.parse({ name: "Bia", email: "" }).email, null);
  assert.equal(mentorshipInputSchema.safeParse({ name: " " }).success, false);
  assert.equal(mentorshipInputSchema.safeParse({ name: "Ana", email: "x" }).success, false);
});

test("token do convite e tema", () => {
  assert.equal(inviteTokenSchema.safeParse("abcDEF123_-abcDEF123_-").success, true);
  assert.equal(inviteTokenSchema.safeParse("curto").success, false);
  assert.equal(inviteTokenSchema.safeParse("a".repeat(30) + "/").success, false);
  assert.equal(topicSchema.parse("  Prompt   engineering "), "Prompt engineering");
  assert.equal(topicSchema.parse(""), null);
});

test("limite e turmas", () => {
  assert.equal(canAddMentee(499), true);
  assert.equal(canAddMentee(500), false);
  assert.deepEqual(groupNames(["Turma B", null, "turma b", "Turma A"]), ["Turma A", "Turma B"]);
});

test("respostas: quiz e texto", () => {
  assert.deepEqual(quizOutcome({ optionId: "x", isCorrect: true, points: 800 }), { correct: true, points: 800 });
  assert.equal(quizOutcome({ optionId: "x" }), null);
  assert.equal(quizOutcome(null), null);
  assert.equal(responseText({ text: "ótimo" }), "ótimo");
  assert.equal(responseText({ text: "  " }), null);
  assert.equal(responseText({ value: 4 }), null);
});

const row = (session: string, date: string, interaction: string | null, value: unknown, topic: string | null = null): MenteeResponseRow => ({
  sessionId: session,
  sessionTitle: `Sessão ${session}`,
  sessionDate: date,
  interactionId: interaction,
  topic,
  value,
});

test("resumo: sessões em ordem, presença sem resposta e acerto por tema", () => {
  const summary = summarizeMentee([
    row("s2", "2026-02-01T10:00:00Z", "q3", { isCorrect: true, points: 1000 }, "Prompts"),
    row("s1", "2026-01-01T10:00:00Z", "q1", { isCorrect: false, points: 0 }, "prompts "),
    row("s1", "2026-01-01T10:00:00Z", "q2", { text: "legal" }),
    row("s1", "2026-01-01T10:00:00Z", "q4", { isCorrect: true, points: 500 }, "Ética"),
    row("s3", "2026-03-01T10:00:00Z", null, null),
  ]);
  assert.deepEqual(summary.sessions.map((s) => s.sessionId), ["s1", "s2", "s3"]);
  assert.equal(summary.sessions[2]!.answered, 0);
  assert.equal(summary.answered, 4);
  assert.equal(summary.quizTotal, 3);
  assert.equal(summary.quizCorrect, 2);
  assert.equal(summary.points, 1500);
  assert.ok(Math.abs(summary.rate! - 2 / 3) < 1e-9);
  const prompts = summary.topics[0]!;
  assert.equal(prompts.topic, "Prompts");
  assert.equal(prompts.total, 2);
  assert.deepEqual(prompts.timeline.map((p) => [p.sessionId, p.rate]), [["s1", 0], ["s2", 1]]);
});

test("tendência e média da turma", () => {
  const s = (total: number, correct: number) => ({ sessionId: "x", title: "x", date: "", answered: total, quizTotal: total, quizCorrect: correct, points: 0 });
  assert.equal(quizTrend([s(2, 1)]), null);
  assert.equal(quizTrend([s(2, 0), s(0, 0), s(2, 2)]), 1);
  assert.equal(groupRate([]), null);
  const a = summarizeMentee([row("s", "d", "q", { isCorrect: true })]);
  const b = summarizeMentee([row("s", "d", "q", { isCorrect: false })]);
  const none = summarizeMentee([row("s", "d", null, null)]);
  assert.equal(groupRate([a, b, none]), 0.5);
});
