import { test } from "node:test";
import assert from "node:assert/strict";
import {
  activeDesign,
  cleanPageText,
  currentDesign,
  DESIGN_LIMITS,
  designBatches,
  designedSlidesFromAi,
  fitText,
  normalizeDesignedSlide,
  ORIGINAL_SLIDE,
  reorderDesign,
  SLIDE_PALETTES,
  SLIDE_THEMES,
  slidePalette,
  slideTexts,
  type SlideDesign,
} from "../src/lib/domain/slide-design.ts";
import { contrastRatio } from "../src/lib/domain/brand.ts";

const BATCH = "8f2c1d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f";
const OTHER = "1f2c1d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f";

function design(over: Partial<SlideDesign> = {}): SlideDesign {
  return {
    version: 1,
    batch: BATCH,
    theme: "placa",
    enabled: true,
    slides: [
      { layout: "cover", title: "Abertura" },
      { layout: "bullets", title: "Pontos", bullets: [{ text: "Um" }, { text: "Dois", icon: "rocket" }] },
      ORIGINAL_SLIDE,
    ],
    ...over,
  };
}

test("lotes de páginas para a IA: de 3 em 3, o último menor", () => {
  assert.deepEqual(designBatches(7), [[1, 2, 3], [4, 5, 6], [7]]);
  assert.deepEqual(designBatches(3), [[1, 2, 3]]);
  assert.deepEqual(designBatches(0), []);
  assert.deepEqual(designBatches(4, 2), [[1, 2], [3, 4]]);
});

test("desenho vale só para o mesmo lote e com um slide por página", () => {
  const deck = { slides_batch: BATCH, slide_count: 3 };
  assert.ok(currentDesign(design(), deck));
  assert.equal(currentDesign(design(), { ...deck, slides_batch: OTHER }), null);
  assert.equal(currentDesign(design(), { ...deck, slide_count: 4 }), null);
  assert.equal(currentDesign({ version: 2 }, deck), null);
  assert.equal(currentDesign(null, deck), null);
});

test("telão só usa o desenho ligado e com algum slide desenhado", () => {
  const deck = { slides_batch: BATCH, slide_count: 3 };
  assert.equal(activeDesign(design({ enabled: false }), deck), null);
  assert.equal(activeDesign(design({ slides: [ORIGINAL_SLIDE, ORIGINAL_SLIDE, ORIGINAL_SLIDE] }), deck), null);
  assert.deepEqual(activeDesign(design(), deck)?.theme, "placa");
});

test("reordenar leva cada slide desenhado com a sua página", () => {
  const next = reorderDesign(design(), [3, 1, 2], OTHER);
  assert.equal(next.batch, OTHER);
  assert.deepEqual(
    next.slides.map((s) => s.layout),
    ["original", "cover", "bullets"],
  );
});

test("fitText encurta no fim de uma palavra com reticências", () => {
  assert.equal(fitText("curto", 10), "curto");
  const long = fitText("Uma frase bem comprida que não cabe no limite", 20);
  assert.ok(long.length <= 20);
  assert.ok(long.endsWith("…"));
  assert.ok(!long.includes("  "));
});

test("texto da página: sem controles nem espaços sobrando, até o limite", () => {
  assert.equal(cleanPageText("  Título\u0007\n\n\n\nItem   um \t  "), "Título\n\nItem um");
  assert.equal(cleanPageText("x".repeat(5000)).length, 1500);
});

test("saída da IA: ajusta aos limites e o que não serve vira original", () => {
  const bullets = normalizeDesignedSlide({
    layout: "bullets",
    title: "T".repeat(200),
    bullets: Array.from({ length: 9 }, (_, i) => `Item ${i}`),
    extra: "ignorado",
  });
  assert.equal(bullets.layout, "bullets");
  if (bullets.layout === "bullets") {
    assert.ok(bullets.title.length <= DESIGN_LIMITS.title);
    assert.equal(bullets.bullets.length, DESIGN_LIMITS.bullets);
    assert.deepEqual(bullets.bullets[0], { text: "Item 0" });
  }
  assert.deepEqual(normalizeDesignedSlide({ layout: "bullets", title: "Sem itens", bullets: [] }), ORIGINAL_SLIDE);
  assert.deepEqual(normalizeDesignedSlide({ layout: "html", html: "<script>" }), ORIGINAL_SLIDE);
  assert.deepEqual(normalizeDesignedSlide("texto"), ORIGINAL_SLIDE);
  // Opcional ausente não aparece como chave.
  assert.deepEqual(Object.keys(normalizeDesignedSlide({ layout: "section", title: "Parte 2" })), ["layout", "title"]);
  // Números viram texto (valor de estatística).
  const stats = normalizeDesignedSlide({ layout: "stats", items: [{ value: 42, label: "pessoas" }] });
  assert.deepEqual(stats, { layout: "stats", items: [{ value: "42", label: "pessoas" }] });
});

test("lote da IA: casa por página e completa o que faltar", () => {
  const slides = designedSlidesFromAi(
    { slides: [{ page: 5, layout: "section", title: "B" }, { page: 4, layout: "cover", title: "A" }] },
    [4, 5, 6],
  );
  assert.deepEqual(
    slides.map((s) => s.layout),
    ["cover", "section", "original"],
  );
  // Sem número de página, vale a ordem.
  assert.deepEqual(
    designedSlidesFromAi({ slides: [{ layout: "cover", title: "A" }] }, [1]).map((s) => s.layout),
    ["cover"],
  );
  assert.deepEqual(designedSlidesFromAi({}, [1, 2]), [ORIGINAL_SLIDE, ORIGINAL_SLIDE]);
});

test("textos do slide em ordem de leitura", () => {
  assert.deepEqual(slideTexts({ layout: "steps", title: "Como", steps: [{ heading: "1" }, { heading: "2", text: "fim" }] }), [
    "Como",
    "1",
    "2",
    "fim",
  ]);
  assert.deepEqual(slideTexts(ORIGINAL_SLIDE), []);
});

test("temas: texto, legenda e destaque legíveis (4,5:1)", () => {
  for (const theme of SLIDE_THEMES) {
    const p = SLIDE_PALETTES[theme];
    assert.ok(contrastRatio(p.foreground, p.background) >= 4.5, `${theme} texto`);
    assert.ok(contrastRatio(p.muted, p.background) >= 4.5, `${theme} legenda`);
    assert.ok(contrastRatio(p.accent, p.background) >= 4.5, `${theme} destaque`);
    assert.ok(contrastRatio(p.onAccent, p.accent) >= 4.5, `${theme} texto no destaque`);
    assert.ok(contrastRatio(p.muted, p.surface) >= 4.5, `${theme} legenda no cartão`);
  }
});

test("cor da marca entra no destaque, ajustada ao fundo do tema", () => {
  const light = slidePalette("placa", "#ffd400");
  assert.ok(contrastRatio(light.accent, SLIDE_PALETTES.placa.background) >= 4.5);
  assert.ok(contrastRatio(light.onAccent, light.accent) >= 4.5);
  const dark = slidePalette("noite", "#1d3a8a");
  assert.ok(contrastRatio(dark.accent, SLIDE_PALETTES.noite.background) >= 4.5);
  assert.deepEqual(slidePalette("papel", null), SLIDE_PALETTES.papel);
  assert.deepEqual(slidePalette("papel", "azul"), SLIDE_PALETTES.papel);
});

test("limite de páginas por hora para a versão desenhada", async () => {
  const { allowDesignPages, DESIGN_PAGES_PER_WINDOW, DESIGN_WINDOW_MS } = await import("../src/lib/domain/design-limit.ts");
  const now = 1_000_000_000;
  const full = Array.from({ length: DESIGN_PAGES_PER_WINDOW - 2 }, () => now - 1000);
  assert.equal(allowDesignPages(full, 2, now).allowed, true);
  assert.equal(allowDesignPages(full, 3, now).allowed, false);
  // O que passou da janela não conta mais.
  const old = Array.from({ length: DESIGN_PAGES_PER_WINDOW }, () => now - DESIGN_WINDOW_MS - 1);
  const verdict = allowDesignPages(old, 3, now);
  assert.equal(verdict.allowed, true);
  assert.equal(verdict.history.length, 3);
});

test("ícones: só chaves do vocabulário; o resto some sem derrubar o slide", () => {
  const slide = normalizeDesignedSlide({
    layout: "bullets",
    title: "Com ícones",
    bullets: [{ text: "Crescer", icon: "trending-up" }, { text: "Inventado", icon: "unicorn" }, { text: "Espaço", icon: "Chart Bar" }],
  });
  assert.deepEqual(slide, {
    layout: "bullets",
    title: "Com ícones",
    bullets: [{ text: "Crescer", icon: "trending-up" }, { text: "Inventado" }, { text: "Espaço", icon: "chart-bar" }],
  });
  const steps = normalizeDesignedSlide({ layout: "steps", title: "Plano", steps: [{ heading: "A", icon: "rocket" }, { heading: "B", icon: 3 }] });
  assert.deepEqual(steps, { layout: "steps", title: "Plano", steps: [{ heading: "A", icon: "rocket" }, { heading: "B" }] });
});

test("deck antigo (tópicos como texto) continua válido e ganha estilo de ícone padrão", () => {
  const deck = { slides_batch: BATCH, slide_count: 1 };
  const old = { version: 1, batch: BATCH, theme: "noite", enabled: true, slides: [{ layout: "bullets", title: "T", bullets: ["a", "b"] }] };
  const design = currentDesign(old, deck);
  assert.equal(design?.iconStyle, "lucide");
  assert.deepEqual(design?.slides[0], { layout: "bullets", title: "T", bullets: [{ text: "a" }, { text: "b" }] });
});

test("vocabulário de ícones: o arquivo gerado tem os mesmos ícones, nos dois estilos", async () => {
  const { SLIDE_ICONS } = await import("../src/lib/domain/slide-icons.ts");
  const { SLIDE_ICON_SVGS } = await import("../src/components/slides/slide-icons.generated.ts");
  assert.deepEqual(Object.keys(SLIDE_ICON_SVGS).sort(), [...SLIDE_ICONS].sort());
  for (const icon of SLIDE_ICONS) {
    const svg = SLIDE_ICON_SVGS[icon]!;
    assert.ok(svg.lucide.includes("currentColor") && svg.material.includes("currentColor"), icon);
    assert.ok(!/<script|on[a-z]+=/i.test(svg.lucide + svg.material), icon);
  }
});

test("ilustrações: só chaves do vocabulário, nos layouts que aceitam", () => {
  assert.deepEqual(normalizeDesignedSlide({ layout: "cover", title: "Abertura", art: "rocket" }), { layout: "cover", title: "Abertura", art: "rocket" });
  assert.deepEqual(normalizeDesignedSlide({ layout: "cover", title: "Abertura", art: "dragon" }), { layout: "cover", title: "Abertura" });
  // "stats" não tem ilustração: o campo é ignorado.
  assert.deepEqual(normalizeDesignedSlide({ layout: "stats", items: [{ value: "1", label: "um" }], art: "rocket" }), {
    layout: "stats",
    items: [{ value: "1", label: "um" }],
  });
  const deck = { slides_batch: BATCH, slide_count: 1 };
  const old = { version: 1, batch: BATCH, theme: "placa", enabled: true, slides: [{ layout: "section", title: "Parte 1" }] };
  assert.equal(currentDesign(old, deck)?.artStyle, "material");
});

test("ilustrações: um SVG por chave nos dois estilos, sem script", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const { SLIDE_ART } = await import("../src/lib/domain/slide-art.ts");
  for (const style of ["3d", "flat"]) {
    const dir = new URL(`../public/slide-art/${style}/`, import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4)).sort();
    assert.deepEqual(files, [...SLIDE_ART].sort(), style);
    for (const art of SLIDE_ART) {
      const svg = readFileSync(new URL(`${art}.svg`, dir), "utf8");
      assert.ok(svg.startsWith("<svg") && !/<script|on[a-z]+=|href="http/i.test(svg), `${style}/${art}`);
    }
  }
});

test("números: cabem numa linha no cartão, todos do mesmo tamanho; 4 longos viram 2×2", async () => {
  const { statsLayout } = await import("../src/lib/domain/slide-design.ts");
  // Caso da captura: "+10.000" estourava o cartão com 4 colunas.
  const four = statsLayout(["+10.000", "20 anos", "3", "4"], true);
  assert.equal(four.columns, 2);
  assert.equal(four.compact, true);
  // Cartão deitado: o ícone ocupa parte da largura.
  const cardWidth = (87 - 2) / 2 - 5.2 - 7;
  assert.ok(four.valueCqw * 0.62 * "+10.000".length <= cardWidth);
  // Curtos: uma linha de quatro, tamanho padrão.
  assert.deepEqual(statsLayout(["3", "4", "72", "81%"]), { columns: 4, valueCqw: 6, compact: false });
  // Um número só: grande.
  assert.equal(statsLayout(["-38%"]).valueCqw, 12);
  // Muito longo em três colunas: encolhe para caber.
  const long = statsLayout(["R$ 2,5 milhões", "1", "2"]);
  assert.equal(long.columns, 3);
  assert.ok(long.valueCqw * 0.62 * "R$ 2,5 milhões".length <= (87 - 4) / 3 - 5.2 + 0.01);
});

test("geração no servidor: começa, grava lotes em ordem, ignora lote repetido ou de geração trocada", async () => {
  const { startDesignJob, nextDesignPages, recordDesignBatch, finishDesignJob, isDesignJobStale } = await import(
    "../src/lib/domain/slide-design.ts"
  );
  const T1 = "aaaaaaaa-1111-4111-8111-111111111111";
  const now = new Date("2026-12-14T12:00:00Z");
  const opts = { theme: "noite" as const, iconStyle: "material" as const, artStyle: "material" as const };
  // Sem desenho ainda: nasce com originais, desligado, e a geração aberta.
  let d = startDesignJob(null, { batch: BATCH, count: 5 }, opts, T1, now);
  assert.equal(d.enabled, false);
  assert.equal(d.slides.length, 5);
  assert.deepEqual(nextDesignPages(d.job!), [1, 2, 3]);
  const s = (title: string) => ({ layout: "section" as const, title });
  d = recordDesignBatch(d, T1, [1, 2, 3], [s("a"), s("b"), s("c")], now)!;
  assert.equal(d.job!.done, 3);
  assert.deepEqual(nextDesignPages(d.job!), [4, 5]);
  // Lote repetido (outro processo já gravou) e geração trocada: não valem.
  assert.equal(recordDesignBatch(d, T1, [1, 2, 3], [s("x")], now), null);
  assert.equal(recordDesignBatch(d, "bbbbbbbb-2222-4222-8222-222222222222", [4, 5], [s("x")], now), null);
  // Parar no meio: o que ficou pronto entra, o resto fica como estava; liga no telão.
  const stopped = finishDesignJob(d, "stopped");
  assert.equal(stopped.job, undefined);
  assert.equal(stopped.enabled, true);
  assert.equal(stopped.theme, "noite");
  assert.deepEqual(stopped.slides.map((x) => x.layout), ["section", "section", "section", "original", "original"]);
  assert.deepEqual(stopped.lastJob, { status: "stopped", token: T1 });
  // Parada há mais de um minuto.
  assert.equal(isDesignJobStale(d.job!, new Date(now.getTime() + 30_000)), false);
  assert.equal(isDesignJobStale(d.job!, new Date(now.getTime() + 61_000)), true);
});

test("gerar de novo guarda o desenho atual até terminar", async () => {
  const { startDesignJob, recordDesignBatch, finishDesignJob, activeDesign } = await import("../src/lib/domain/slide-design.ts");
  const T = "cccccccc-3333-4333-8333-333333333333";
  const now = new Date();
  const current = design();
  let d = startDesignJob(current, { batch: BATCH, count: 3 }, { theme: "papel", iconStyle: "lucide", artStyle: "3d" }, T, now);
  // Durante a geração, o telão segue com o desenho anterior.
  assert.equal(activeDesign(d, { slides_batch: BATCH, slide_count: 3 })?.theme, "placa");
  d = recordDesignBatch(d, T, [1, 2, 3], [{ layout: "statement", text: "Nova" }], now)!;
  const done = finishDesignJob(d, "done");
  assert.equal(done.theme, "papel");
  assert.deepEqual(done.slides.map((x) => x.layout), ["statement", "original", "original"]);
});
