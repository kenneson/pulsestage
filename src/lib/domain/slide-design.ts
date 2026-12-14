import { z } from "zod";
import { MAX_SLIDES } from "./deck.ts";
import { adjustForSurface, brandForeground, contrastRatio, TEXT_CONTRAST } from "./brand.ts";
import { SLIDE_ICON_STYLES, slideIconSchema, toSlideIcon, type SlideIconStyle } from "./slide-icons.ts";
import { SLIDE_ART_STYLES, slideArtSchema, toSlideArt, type SlideArtStyle } from "./slide-art.ts";

// Versão desenhada dos slides ("Criar versão bonita"). Regra pura (sem I/O).
// A IA não escreve HTML: devolve, para cada página do PDF, um layout com textos curtos; o PulseStage
// desenha com componentes próprios e um dos temas abaixo. Uma página = um slide desenhado, na mesma
// posição: perguntas (after_slide), notas, telão e sala ao vivo continuam contando slides do mesmo jeito.
// "original" mostra a imagem da página (fotos, gráficos ou quando a pessoa prefere o slide dela).

export const SLIDE_LAYOUTS = ["original", "cover", "section", "bullets", "statement", "stats", "columns", "steps"] as const;
export type SlideLayout = (typeof SLIDE_LAYOUTS)[number];

export const SLIDE_THEMES = ["placa", "noite", "papel", "sinal"] as const;
export type SlideTheme = (typeof SLIDE_THEMES)[number];

/** Limites de texto: o que cabe no layout sem encolher a letra a ponto de não ler do fundo da sala. */
export const DESIGN_LIMITS = {
  title: 90,
  subtitle: 160,
  meta: 80,
  bullet: 140,
  bullets: 6,
  statement: 220,
  attribution: 80,
  statValue: 14,
  statLabel: 80,
  stats: 4,
  heading: 50,
  columnBullet: 120,
  columnBullets: 4,
  columns: 3,
  stepText: 120,
  steps: 5,
} as const;

/** Páginas por chamada à IA (o Groq aceita até 3 imagens por requisição no modelo de visão). */
export const DESIGN_BATCH_SIZE = 3;

/** Texto de cada página guardado no envio do PDF (o que a IA lê quando o modelo não vê imagens). */
export const PAGE_TEXT_MAX = 1500;

const text = (max: number) => z.string().trim().min(1).max(max);
const L = DESIGN_LIMITS;
const icon = slideIconSchema.optional();
/** Ilustração grande ao lado do texto (capa, seção, frase e tópicos). */
const art = slideArtSchema.optional();

/** Tópico com ícone opcional (versões antigas guardavam só o texto). */
const bulletSchema = z.preprocess(
  (value) => (typeof value === "string" ? { text: value } : value),
  z.object({ text: text(L.bullet), icon }),
);

export const designedSlideSchema = z.discriminatedUnion("layout", [
  z.object({ layout: z.literal("original") }),
  z.object({ layout: z.literal("cover"), title: text(L.title), subtitle: text(L.subtitle).optional(), meta: text(L.meta).optional(), art }),
  z.object({ layout: z.literal("section"), title: text(L.title), subtitle: text(L.subtitle).optional(), icon, art }),
  z.object({ layout: z.literal("bullets"), title: text(L.title), bullets: z.array(bulletSchema).min(1).max(L.bullets), art }),
  z.object({ layout: z.literal("statement"), text: text(L.statement), attribution: text(L.attribution).optional(), art }),
  z.object({
    layout: z.literal("stats"),
    title: text(L.title).optional(),
    items: z.array(z.object({ value: text(L.statValue), label: text(L.statLabel), icon })).min(1).max(L.stats),
  }),
  z.object({
    layout: z.literal("columns"),
    title: text(L.title),
    columns: z
      .array(z.object({ heading: text(L.heading), bullets: z.array(text(L.columnBullet)).min(1).max(L.columnBullets), icon }))
      .min(2)
      .max(L.columns),
  }),
  z.object({
    layout: z.literal("steps"),
    title: text(L.title),
    steps: z.array(z.object({ heading: text(L.heading), text: text(L.stepText).optional(), icon })).min(2).max(L.steps),
  }),
]);
export type DesignedSlide = z.infer<typeof designedSlideSchema>;

export const ORIGINAL_SLIDE: DesignedSlide = { layout: "original" };

export const slideDesignSchema = z.object({
  version: z.literal(1),
  /** Lote de imagens a que o desenho se refere: trocar o PDF deixa o desenho para trás. */
  batch: z.uuid(),
  theme: z.enum(SLIDE_THEMES),
  /** Ícones do deck: traço (Lucide), preenchido (Material) ou nenhum. */
  iconStyle: z.enum(SLIDE_ICON_STYLES).default("lucide"),
  /** Ilustrações do deck: Material (padrão), 3D, plano ou nenhuma. */
  artStyle: z.enum(SLIDE_ART_STYLES).default("material"),
  /** Ligado: telão e sala ao vivo mostram a versão desenhada. */
  enabled: z.boolean(),
  slides: z.array(designedSlideSchema).min(1).max(MAX_SLIDES),
  /** Geração em andamento no servidor (os slides atuais seguem no telão até ela terminar). */
  job: z.lazy(() => designJobSchema).optional(),
  /** Como terminou a última geração (a tela avisa uma vez). */
  lastJob: z
    .object({ status: z.enum(["done", "stopped", "failed"]), token: z.uuid() })
    .optional(),
});
export type SlideDesign = z.infer<typeof slideDesignSchema>;

/**
 * Geração no servidor: um lote por vez, gravado no banco a cada lote. `slides` são as páginas já desenhadas, em
 * ordem (1..done). `token` identifica esta geração: outra que começar, ou "Parar", a invalida. `heartbeat` é a hora
 * do último lote gravado: parado há muito tempo (função encerrada, deck grande), a tela pede para retomar.
 */
export const designJobSchema = z.object({
  token: z.uuid(),
  theme: z.enum(SLIDE_THEMES),
  iconStyle: z.enum(SLIDE_ICON_STYLES),
  artStyle: z.enum(SLIDE_ART_STYLES),
  total: z.number().int().min(1).max(MAX_SLIDES),
  done: z.number().int().min(0).max(MAX_SLIDES),
  slides: z.array(designedSlideSchema).max(MAX_SLIDES),
  heartbeat: z.iso.datetime(),
});
export type DesignJob = z.infer<typeof designJobSchema>;

/** Sem lote gravado há este tempo, a geração é dada como parada e pode ser retomada. */
export const DESIGN_JOB_STALE_MS = 60_000;

export type DesignJobOptions = { theme: SlideTheme; iconStyle: SlideIconStyle; artStyle: SlideArtStyle };

/** Começa uma geração: guarda o desenho atual (ou cria um só com originais) e abre o trabalho. */
export function startDesignJob(
  current: SlideDesign | null,
  deck: { batch: string; count: number },
  options: DesignJobOptions,
  token: string,
  now: Date,
): SlideDesign {
  const base: SlideDesign = current ?? {
    version: 1,
    batch: deck.batch,
    ...options,
    enabled: false,
    slides: Array.from({ length: deck.count }, () => ORIGINAL_SLIDE),
  };
  return {
    ...base,
    lastJob: undefined,
    job: { token, ...options, total: deck.count, done: 0, slides: [], heartbeat: now.toISOString() },
  };
}

/** Próximo lote (páginas a partir de 1) da geração; vazio quando terminou. */
export function nextDesignPages(job: DesignJob, size: number = DESIGN_BATCH_SIZE): number[] {
  const first = job.done + 1;
  const last = Math.min(job.total, job.done + size);
  return first > last ? [] : Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/**
 * Grava um lote. null quando ele não vale mais: a geração foi trocada ou parada (`token`), ou outro processo
 * já gravou essas páginas (`pages[0]` não é a próxima).
 */
export function recordDesignBatch(
  design: SlideDesign,
  token: string,
  pages: readonly number[],
  slides: readonly DesignedSlide[],
  now: Date,
): SlideDesign | null {
  const job = design.job;
  if (!job || job.token !== token || pages[0] !== job.done + 1) return null;
  const added = pages.map((_, i) => slides[i] ?? ORIGINAL_SLIDE);
  const all = [...job.slides, ...added].slice(0, job.total);
  return { ...design, job: { ...job, slides: all, done: all.length, heartbeat: now.toISOString() } };
}

/**
 * Fecha a geração: as páginas desenhadas substituem as do desenho anterior (as que faltaram ficam como estavam),
 * com o tema e os estilos escolhidos. Liga no telão se algo foi desenhado.
 */
export function finishDesignJob(design: SlideDesign, status: "done" | "stopped" | "failed"): SlideDesign {
  const job = design.job;
  if (!job) return design;
  const slides = design.slides.map((previous, i) => job.slides[i] ?? previous);
  return {
    ...design,
    job: undefined,
    theme: job.theme,
    iconStyle: job.iconStyle,
    artStyle: job.artStyle,
    slides,
    enabled: job.done > 0 ? true : design.enabled,
    lastJob: { status, token: job.token },
  };
}

/** A geração está parada há tempo demais (sem lote gravado)? */
export function isDesignJobStale(job: DesignJob, now: Date, staleMs: number = DESIGN_JOB_STALE_MS): boolean {
  return now.getTime() - Date.parse(job.heartbeat) > staleMs;
}

/** O que o telão e a sala ao vivo recebem: tema e um slide por página (null = sem versão desenhada). */
export type ActiveDesign = { theme: SlideTheme; slides: DesignedSlide[]; iconStyle: SlideIconStyle; artStyle: SlideArtStyle };

/** Pronto para desenhar: paleta (com a cor da marca, se houver) e um slide por página. */
export type DeckDesign = {
  palette: SlidePalette;
  slides: DesignedSlide[];
  /** "papel" usa serifa nos títulos */
  serif: boolean;
  iconStyle: SlideIconStyle;
  artStyle: SlideArtStyle;
};

export function parseSlideDesign(raw: unknown): SlideDesign | null {
  const parsed = slideDesignSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Desenho que vale para o deck atual: do mesmo lote, com um slide por página. */
export function currentDesign(raw: unknown, deck: { slides_batch: string | null; slide_count: number }): SlideDesign | null {
  const design = parseSlideDesign(raw);
  if (!design || !deck.slides_batch || design.batch !== deck.slides_batch) return null;
  return design.slides.length === deck.slide_count ? design : null;
}

/** Desenho em uso no telão: só ligado e com algum slide que não seja o original. */
export function activeDesign(raw: unknown, deck: { slides_batch: string | null; slide_count: number }): ActiveDesign | null {
  const design = currentDesign(raw, deck);
  if (!design?.enabled || design.slides.every((s) => s.layout === "original")) return null;
  return { theme: design.theme, slides: design.slides, iconStyle: design.iconStyle, artStyle: design.artStyle };
}

/** Desenho na nova ordem dos slides (`order[i]` = slide atual, a partir de 1, que vai para a posição i + 1). */
export function reorderDesign(design: SlideDesign, order: readonly number[], batch: string): SlideDesign {
  return { ...design, batch, slides: order.map((slide) => design.slides[slide - 1] ?? ORIGINAL_SLIDE) };
}

/** Páginas (a partir de 1) agrupadas para as chamadas à IA. */
export function designBatches(pageCount: number, size: number = DESIGN_BATCH_SIZE): number[][] {
  const batches: number[][] = [];
  for (let page = 1; page <= pageCount; page += size) {
    batches.push(Array.from({ length: Math.min(size, pageCount - page + 1) }, (_, i) => page + i));
  }
  return batches;
}

// ---------------------------------------------------------------------------
// Texto das páginas e saída da IA
// ---------------------------------------------------------------------------

/** Espaços, quebras e caracteres de controle do texto extraído do PDF, até o limite por página. */
export function cleanPageText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, PAGE_TEXT_MAX);
}

export const pageTextsSchema = z.array(z.string().max(PAGE_TEXT_MAX)).max(MAX_SLIDES);

/** Encurta no fim de uma palavra, com reticências, para caber no limite. */
export function fitText(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—-]+$/, "")}…`;
}

type Loose = Record<string, unknown>;

function isLoose(value: unknown): value is Loose {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown, max: number): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const fitted = fitText(String(value), max);
  return fitted ? fitted : undefined;
}

function strList(value: unknown, max: number, count: number): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const s = str(item, max);
    return s ? [s] : [];
  }).slice(0, count);
}

/** Tópicos da IA: texto puro ou { text, icon }. */
function bulletList(value: unknown): { text: string; icon?: string }[] {
  if (!Array.isArray(value)) return [];
  return value
    .flatMap((item) => {
      const raw = isLoose(item) ? item.text : item;
      const t = str(raw, L.bullet);
      return t ? [{ text: t, icon: isLoose(item) ? toSlideIcon(item.icon) : undefined }] : [];
    })
    .slice(0, L.bullets);
}

function objList(value: unknown, count: number): Loose[] {
  return Array.isArray(value) ? value.filter(isLoose).slice(0, count) : [];
}

/**
 * Um slide sugerido pela IA, ajustado aos limites (encurta textos e listas longas) e validado.
 * O que não fizer sentido vira o slide original: a IA nunca quebra o deck.
 */
export function normalizeDesignedSlide(raw: unknown): DesignedSlide {
  if (!isLoose(raw)) return ORIGINAL_SLIDE;
  const candidate: Loose = { layout: raw.layout };
  switch (raw.layout) {
    case "cover":
      Object.assign(candidate, {
        title: str(raw.title, L.title),
        subtitle: str(raw.subtitle, L.subtitle),
        meta: str(raw.meta, L.meta),
        art: toSlideArt(raw.art),
      });
      break;
    case "section":
      Object.assign(candidate, {
        title: str(raw.title, L.title),
        subtitle: str(raw.subtitle, L.subtitle),
        icon: toSlideIcon(raw.icon),
        art: toSlideArt(raw.art),
      });
      break;
    case "bullets":
      Object.assign(candidate, { title: str(raw.title, L.title), bullets: bulletList(raw.bullets), art: toSlideArt(raw.art) });
      break;
    case "statement":
      Object.assign(candidate, { text: str(raw.text, L.statement), attribution: str(raw.attribution, L.attribution), art: toSlideArt(raw.art) });
      break;
    case "stats":
      Object.assign(candidate, {
        title: str(raw.title, L.title),
        items: objList(raw.items, L.stats).map((item) => ({
          value: str(item.value, L.statValue),
          label: str(item.label, L.statLabel),
          icon: toSlideIcon(item.icon),
        })),
      });
      break;
    case "columns":
      Object.assign(candidate, {
        title: str(raw.title, L.title),
        columns: objList(raw.columns, L.columns).map((col) => ({
          heading: str(col.heading, L.heading),
          bullets: strList(col.bullets, L.columnBullet, L.columnBullets),
          icon: toSlideIcon(col.icon),
        })),
      });
      break;
    case "steps":
      Object.assign(candidate, {
        title: str(raw.title, L.title),
        steps: objList(raw.steps, L.steps).map((step) => ({
          heading: str(step.heading, L.heading),
          text: str(step.text, L.stepText),
          icon: toSlideIcon(step.icon),
        })),
      });
      break;
    default:
      return ORIGINAL_SLIDE;
  }
  // Campos opcionais ausentes não podem ir como `undefined` explícito para o banco.
  const parsed = designedSlideSchema.safeParse(JSON.parse(JSON.stringify(candidate)));
  return parsed.success ? parsed.data : ORIGINAL_SLIDE;
}

/** Resposta da IA para um lote: um slide por página pedida, na ordem (o que faltar vira original). */
export function designedSlidesFromAi(raw: unknown, pages: readonly number[]): DesignedSlide[] {
  const list = isLoose(raw) && Array.isArray(raw.slides) ? raw.slides : [];
  const byPage = new Map<number, unknown>();
  list.forEach((item, index) => {
    const page = isLoose(item) && typeof item.page === "number" ? item.page : pages[index];
    if (page !== undefined && !byPage.has(page)) byPage.set(page, item);
  });
  return pages.map((page) => normalizeDesignedSlide(byPage.get(page)));
}

/** Textos de um slide desenhado, em ordem de leitura (prévia, acessibilidade e busca). */
export function slideTexts(slide: DesignedSlide): string[] {
  switch (slide.layout) {
    case "original":
      return [];
    case "cover":
      return [slide.title, slide.subtitle, slide.meta].filter((s): s is string => Boolean(s));
    case "section":
      return [slide.title, slide.subtitle].filter((s): s is string => Boolean(s));
    case "bullets":
      return [slide.title, ...slide.bullets.map((b) => b.text)];
    case "statement":
      return [slide.text, slide.attribution].filter((s): s is string => Boolean(s));
    case "stats":
      return [slide.title, ...slide.items.flatMap((i) => [i.value, i.label])].filter((s): s is string => Boolean(s));
    case "columns":
      return [slide.title, ...slide.columns.flatMap((c) => [c.heading, ...c.bullets])];
    case "steps":
      return [slide.title, ...slide.steps.flatMap((s) => [s.heading, s.text])].filter((s): s is string => Boolean(s));
  }
}

// ---------------------------------------------------------------------------
// Temas
// ---------------------------------------------------------------------------

export type SlidePalette = {
  background: string;
  foreground: string;
  muted: string;
  line: string;
  surface: string;
  accent: string;
  onAccent: string;
  /** brilho no canto da capa (temas sem capa na cor de destaque) */
  glow: string;
  /** capa e seção ganham fundo na cor de destaque ("placa") ou ficam no fundo do tema com brilho */
  boldCover: boolean;
  dark: boolean;
};

// Pares validados nos testes: texto e destaque com 4,5:1 sobre o fundo; texto sobre o destaque também.
export const SLIDE_PALETTES: Record<SlideTheme, SlidePalette> = {
  placa: {
    background: "#ffffff",
    foreground: "#121714",
    muted: "#5c6560",
    line: "#dfe4e1",
    surface: "#f3f6f4",
    accent: "#006e33",
    onAccent: "#ffffff",
    glow: "#006e33",
    boldCover: true,
    dark: false,
  },
  noite: {
    background: "#141414",
    foreground: "#f2f2f2",
    muted: "#a3a3a3",
    line: "#2e2e2e",
    surface: "#1c1c1c",
    accent: "#3ace93",
    onAccent: "#0b2017",
    glow: "#3ace93",
    boldCover: false,
    dark: true,
  },
  papel: {
    background: "#f6f1e7",
    foreground: "#2a2118",
    muted: "#6b5d4d",
    line: "#e2d7c3",
    surface: "#efe6d6",
    accent: "#a8410b",
    onAccent: "#ffffff",
    glow: "#c2622a",
    boldCover: false,
    dark: false,
  },
  sinal: {
    background: "#14123a",
    foreground: "#ffffff",
    muted: "#bcb9e6",
    line: "#2c2960",
    surface: "#1d1a4d",
    accent: "#f7d22a",
    onAccent: "#14123a",
    glow: "#5b54d6",
    boldCover: false,
    dark: true,
  },
};

/** Paleta do tema com a cor da marca no destaque (ajustada para ler sobre o fundo do tema). */
export function slidePalette(theme: SlideTheme, brandColor: string | null = null): SlidePalette {
  const base = SLIDE_PALETTES[theme];
  if (!brandColor || !/^#[0-9a-f]{6}$/i.test(brandColor)) return base;
  const accent = adjustForSurface(brandColor.toLowerCase(), base.background);
  if (contrastRatio(accent, base.background) < TEXT_CONTRAST) return base;
  return { ...base, accent, onAccent: brandForeground(accent), glow: accent };
}

export function isSlideTheme(value: unknown): value is SlideTheme {
  return typeof value === "string" && (SLIDE_THEMES as readonly string[]).includes(value);
}

/** Desenho do telão e da sala ao vivo, com a cor da marca da sessão; null = mostrar as imagens. */
export function deckDesign(
  raw: unknown,
  deck: { slides_batch: string | null; slide_count: number },
  brandColor: string | null = null,
): DeckDesign | null {
  const active = activeDesign(raw, deck);
  if (!active) return null;
  return {
    palette: slidePalette(active.theme, brandColor),
    slides: active.slides,
    serif: active.theme === "papel",
    iconStyle: active.iconStyle,
    artStyle: active.artStyle,
  };
}

// ---------------------------------------------------------------------------
// Layout dos números ("stats")
// ---------------------------------------------------------------------------

/** Largura útil do slide para o conteúdo (100 cqw menos as margens laterais do layout). */
const CONTENT_WIDTH_CQW = 87;
const STAT_GAP_CQW = 2;
const STAT_PADDING_CQW = 5.2;
/** Largura média de um caractere da Overpass extra negrito, em fração do tamanho da letra. */
const DISPLAY_CHAR_EM = 0.62;
const STAT_BASE_CQW: Record<number, number> = { 1: 12, 2: 9, 3: 7.4, 4: 6 };
/** Ícone ao lado do número no cartão deitado (5 cqw) mais o espaço entre eles. */
const STAT_ICON_CQW = 7;

/**
 * Colunas e tamanho (em cqw) dos números de um slide "stats": todos do mesmo tamanho, o maior que deixa o número
 * mais longo numa linha só dentro do cartão. Quatro números longos viram uma grade 2×2.
 */
export function statsLayout(
  values: readonly string[],
  withIcons = false,
): { columns: number; valueCqw: number; compact: boolean } {
  const count = Math.min(Math.max(values.length, 1), DESIGN_LIMITS.stats);
  const longest = Math.max(1, ...values.map((v) => v.trim().length));
  const columns = count === 4 && longest > 5 ? 2 : count;
  // Grade 2×2: cartões deitados (ícone ao lado do número) para as duas linhas caberem na altura do slide.
  const compact = columns === 2 && count === 4;
  const card =
    (CONTENT_WIDTH_CQW - (columns - 1) * STAT_GAP_CQW) / columns - STAT_PADDING_CQW - (compact && withIcons ? STAT_ICON_CQW : 0);
  const fit = card / (longest * DISPLAY_CHAR_EM);
  const base = STAT_BASE_CQW[count] ?? 6;
  // Para baixo: arredondar para cima poderia passar alguns centésimos da largura do cartão.
  return { columns, valueCqw: Math.floor(Math.min(base, compact ? 6.4 : base, fit) * 10) / 10, compact };
}
