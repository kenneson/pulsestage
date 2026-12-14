import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReviewPrompt, runSlideDesign } from "../src/lib/ai/slides.ts";
import { AIProviderError, type AIProvider } from "../src/lib/ai/types.ts";

// IAs falsas: devolvem o JSON dado (ou falham) e registram o que receberam.
function fake(name: string, reply: (system: string, user: string) => string): AIProvider & { calls: string[] } {
  const calls: string[] = [];
  return {
    name,
    model: name,
    calls,
    async complete(system: string, user: string) {
      calls.push(system.startsWith("Você é o diretor de arte") ? "review" : "draft");
      return reply(system, user);
    },
  };
}
const failing = (status: number) =>
  fake("falha", () => {
    throw new AIProviderError("erro", status);
  });
const noWait = async () => {};
const pages = [
  { page: 1, text: "Resultados\n-38% espera\n72 NPS" },
  { page: 2, text: "" },
];
const input = { pages, images: [], locale: "pt-BR" as const };
const draftJson = JSON.stringify({ slides: [{ page: 1, layout: "bullets", title: "Resultados", bullets: ["-38% espera", "72 NPS"] }] });
const reviewJson = JSON.stringify({
  slides: [
    { page: 1, layout: "stats", title: "Resultados", items: [{ value: "-38%", label: "espera", icon: "clock" }, { value: "72", label: "NPS" }] },
    { page: 2, layout: "original" },
  ],
});

test("Groq rascunha e Claude revisa: fica a revisão", async () => {
  const groq = fake("groq", () => draftJson);
  const claude = fake("claude", () => reviewJson);
  const { slides, trace } = await runSlideDesign(input, { text: groq, vision: null, review: claude }, noWait, "draft-review");
  assert.deepEqual(trace, { draft: "text", reviewed: true });
  assert.equal(slides[0]?.layout, "stats");
  assert.equal(slides[1]?.layout, "original");
  assert.deepEqual(groq.calls, ["draft"]);
  assert.deepEqual(claude.calls, ["review"]);
});

test("rascunho falhou (limite do Groq): Claude faz o lote sozinho", async () => {
  const claude = fake("claude", () => draftJson);
  const { slides, trace } = await runSlideDesign(input, { text: failing(429), vision: null, review: claude }, noWait, "draft-review");
  assert.deepEqual(trace, { draft: "review", reviewed: false });
  assert.equal(slides[0]?.layout, "bullets");
  assert.deepEqual(claude.calls, ["draft"]);
});

test("revisão falhou: fica o rascunho", async () => {
  const groq = fake("groq", () => draftJson);
  const { slides, trace } = await runSlideDesign(input, { text: groq, vision: null, review: failing(400) }, noWait, "draft-review");
  assert.deepEqual(trace, { draft: "text", reviewed: false, reviewError: "400 erro" });
  assert.equal(slides[0]?.layout, "bullets");
});

test("revisão com slide inválido não apaga o rascunho", async () => {
  const groq = fake("groq", () => draftJson);
  const claude = fake("claude", () => JSON.stringify({ slides: [{ page: 1, layout: "bullets", title: "Sem tópicos", bullets: [] }] }));
  const { slides } = await runSlideDesign(input, { text: groq, vision: null, review: claude }, noWait, "draft-review");
  assert.equal(slides[0]?.layout, "bullets");
  assert.equal(slides[0]?.layout === "bullets" && slides[0].title, "Resultados");
});

test("sem revisão configurada: só o rascunho; sem IA nenhuma respondendo, o erro sobe", async () => {
  const groq = fake("groq", () => draftJson);
  const only = await runSlideDesign(input, { text: groq, vision: null, review: null }, noWait, "draft-review");
  assert.deepEqual(only.trace, { draft: "text", reviewed: false });
  await assert.rejects(runSlideDesign(input, { text: failing(429), vision: null, review: null }, noWait));
});

test("429: espera o retry-after e tenta de novo", async () => {
  let tries = 0;
  const flaky = fake("groq", () => {
    tries++;
    if (tries === 1) throw new AIProviderError("limite", 429, 1000);
    return draftJson;
  });
  const waits: number[] = [];
  const { trace } = await runSlideDesign(input, { text: flaky, vision: null, review: null }, async (ms) => void waits.push(ms), "draft-review");
  assert.equal(trace.draft, "text");
  assert.deepEqual(waits, [1000]);
});

test("prompt da revisão leva texto original e rascunho de cada página", () => {
  const prompt = buildReviewPrompt(pages, [{ layout: "section", title: "Parte" }, { layout: "original" }], "pt-BR");
  assert.ok(prompt.includes("Página 1") && prompt.includes("-38% espera") && prompt.includes('"layout":"section"'));
  assert.ok(prompt.includes("(sem texto)"));
});

test("modo padrão: Claude desenha sozinho, sem passar pelo Groq", async () => {
  const groq = fake("groq", () => draftJson);
  const claude = fake("claude", () => reviewJson);
  const { slides, trace } = await runSlideDesign(input, { text: groq, vision: null, review: claude }, noWait);
  assert.deepEqual(trace, { draft: "single", reviewed: false });
  assert.equal(slides[0]?.layout, "stats");
  assert.deepEqual(groq.calls, []);
  assert.deepEqual(claude.calls, ["draft"]);
});

test("modo padrão: Claude falhou, o Groq segura o lote e o motivo vai para o log", async () => {
  const groq = fake("groq", () => draftJson);
  const { slides, trace } = await runSlideDesign(input, { text: groq, vision: null, review: failing(529) }, noWait);
  assert.deepEqual(trace, { draft: "text", reviewed: false, reviewError: "529 erro" });
  assert.equal(slides[0]?.layout, "bullets");
});
