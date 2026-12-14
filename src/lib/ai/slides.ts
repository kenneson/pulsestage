import { DESIGN_LIMITS as L, designedSlidesFromAi, ORIGINAL_SLIDE, SLIDE_LAYOUTS, type DesignedSlide } from "../domain/slide-design.ts";
import { LOCALE_AI_NAME, type Locale } from "../domain/locale.ts";
import { SLIDE_ICONS } from "../domain/slide-icons.ts";
import { SLIDE_ART } from "../domain/slide-art.ts";
import { extractJson } from "./json.ts";
import { AIProviderError, type AIImage, type AIProvider } from "./types.ts";

// "Criar versão bonita": a IA lê cada página (imagem, quando o modelo enxerga, e o texto extraído do PDF)
// e escolhe um layout com textos curtos. Nada de HTML: o PulseStage desenha.

export type SlidePageInput = { page: number; text: string };

export const SLIDES_SYSTEM_PROMPT = `Você é um designer de apresentações. Recebe páginas de um PDF de slides (imagem e/ou texto extraído) e devolve, para cada página, um layout e textos curtos para um slide redesenhado, limpo e legível no projetor.

Regras:
1. Fidelidade: use só o conteúdo da página. Não invente números, nomes, datas, fatos nem conclusões. Pode encurtar e reorganizar, nunca mudar o sentido.
2. Escreva no idioma do conteúdo da página (se não der para saber, no idioma indicado na mensagem).
3. Escolha o layout pelo conteúdo:
   - "cover": capa (título da apresentação, subtítulo, autor/data/evento em "meta").
   - "section": divisória de parte ("Parte 2", um título curto) e um "icon" para a parte.
   - "bullets": título e 1 a ${L.bullets} tópicos curtos (até ${L.bullet} caracteres cada), cada um com "text" e "icon".
   - "statement": uma frase de impacto ou citação ("text" até ${L.statement} caracteres; "attribution" opcional).
   - "stats": 1 a ${L.stats} números em destaque ("value" até ${L.statValue} caracteres, como "18%" ou "R$ 2 mi"; "label" até ${L.statLabel}); só números que estão na página.
   - "columns": comparação ou grupos lado a lado (2 a ${L.columns} colunas com "heading" e 1 a ${L.columnBullets} tópicos).
   - "steps": processo, etapas ou linha do tempo (2 a ${L.steps} passos com "heading" e "text" opcional).
   - "original": quando a página depende de foto, gráfico, tabela grande, diagrama, print de tela ou mapa, quando está quase vazia, ou quando não há como melhorar sem perder conteúdo. Na dúvida, "original".
4. Títulos com até ${L.title} caracteres. Tópicos sem ponto final, começando com letra maiúscula. Sem emojis, sem markdown, sem rótulos em caixa alta.
5. Cada página vira exatamente um slide, com o mesmo número de "page".
6. Ícones: em "section", em cada tópico de "bullets", em cada item de "stats", em cada coluna de "columns" e em cada passo de "steps", escolha um "icon" que represente o conteúdo, usando SOMENTE uma destas chaves: ${SLIDE_ICONS.join(", ")}. Prefira ícones diferentes entre itens do mesmo slide. Se nenhum servir, omita "icon".
7. Ilustrações: um "art" (ilustração grande ao lado do texto) só em "cover", "section", "statement" e em "bullets" com até 4 tópicos curtos. Use na capa, nas seções, nas frases de impacto, no encerramento e em no máximo 1 de cada 3 outros slides, sempre que combinar com o assunto, usando SOMENTE uma destas chaves: ${SLIDE_ART.join(", ")}. Sem ilustração que combine, omita "art".

Responda APENAS com um objeto JSON, sem markdown, neste formato:
{ "slides": [{ "page": 1, "layout": ${SLIDE_LAYOUTS.map((l) => `"${l}"`).join(" | ")}, "title": "...", "subtitle": "...", "meta": "...", "icon": "...", "art": "...", "bullets": [{ "text": "...", "icon": "..." }], "text": "...", "attribution": "...", "items": [{ "value": "...", "label": "...", "icon": "..." }], "columns": [{ "heading": "...", "icon": "...", "bullets": ["..."] }], "steps": [{ "heading": "...", "text": "...", "icon": "..." }] }] }
Inclua só os campos do layout escolhido.`;

/** Mensagem do lote: idioma de referência, se há imagens e o texto de cada página. */
export function buildSlidesPrompt(pages: readonly SlidePageInput[], locale: Locale, withImages: boolean): string {
  const intro = withImages
    ? `As imagens anexadas são as páginas ${pages.map((p) => p.page).join(", ")}, nesta ordem.`
    : "Não há imagens: use só o texto extraído. Página com pouco ou nenhum texto provavelmente é foto ou gráfico: use \"original\".";
  const body = pages
    .map((p) => `--- Página ${p.page} (texto extraído) ---\n${p.text.trim() || "(sem texto)"}`)
    .join("\n\n");
  return `Idioma de referência: ${LOCALE_AI_NAME[locale]}.\n${intro}\n\n${body}`;
}

export function parseSlidesOutput(raw: string, pages: readonly number[]): DesignedSlide[] {
  return designedSlidesFromAi(extractJson(raw), pages);
}

// ---------------------------------------------------------------------------
// Revisão (segunda IA) e orquestração
// ---------------------------------------------------------------------------

export const REVIEW_SYSTEM_PROMPT = `Você é o diretor de arte que revisa slides redesenhados por um assistente. Recebe, para cada página, o texto original extraído do PDF e o rascunho do slide (JSON). Devolva a versão final, no MESMO formato do rascunho.

Revise com estas prioridades:
1. Fidelidade: compare com o texto original. Corrija números, nomes, datas e sentidos trocados; tire o que não estiver na página. Nunca invente.
2. Layout: troque se outro servir melhor ao conteúdo (números soltos viram "stats", comparação vira "columns", processo ou cronograma vira "steps", citação vira "statement"). Página que depende de foto, gráfico ou tabela fica "original".
3. Texto: títulos curtos e fortes; tópicos paralelos, diretos, sem ponto final; nada de repetir o título nos tópicos. Respeite os limites: título até ${L.title} caracteres, tópico até ${L.bullet}, frase até ${L.statement}, número até ${L.statValue}.
4. Ícones ("icon") e ilustrações ("art"): ajuste para representar bem cada item, sem repetir ícones no mesmo slide. Use SOMENTE as chaves das listas abaixo; sem uma que combine, omita.
   Ícones: ${SLIDE_ICONS.join(", ")}.
   Ilustrações (só em cover, section, statement e bullets com até 4 tópicos): ${SLIDE_ART.join(", ")}.
5. Mantenha o idioma do conteúdo e um slide por página, com o mesmo "page".

Responda APENAS com o objeto JSON { "slides": [...] }, sem markdown.`;

/** Mensagem da revisão: texto original e rascunho de cada página. */
export function buildReviewPrompt(pages: readonly SlidePageInput[], draft: readonly DesignedSlide[], locale: Locale): string {
  const body = pages
    .map((p, i) =>
      [
        `--- Página ${p.page} ---`,
        `Texto original:\n${p.text.trim() || "(sem texto)"}`,
        `Rascunho:\n${JSON.stringify({ page: p.page, ...draft[i] })}`,
      ].join("\n"),
    )
    .join("\n\n");
  return `Idioma de referência: ${LOCALE_AI_NAME[locale]}.\n\n${body}`;
}

/** Espera o que o provedor pedir (429) e tenta de novo, até 2 vezes e no máximo 20 s por espera. */
export async function withRateLimitRetry<T>(run: () => Promise<T>, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (!(error instanceof AIProviderError) || error.status !== 429 || attempt >= 2) throw error;
      await wait(Math.min(error.retryAfterMs ?? 8000, 20_000));
    }
  }
}

export type SlideDesignProviders = {
  /** rascunho só com texto (Groq, no uso pensado) */
  text: AIProvider | null;
  /** rascunho vendo as páginas (AI_VISION_MODEL) */
  vision: AIProvider | null;
  /** revisão do rascunho (Claude, no uso pensado); sem rascunho, faz o lote sozinho */
  review: AIProvider | null;
};

export type SlideDesignInput = { pages: readonly SlidePageInput[]; images: readonly AIImage[]; locale: Locale };

/** O que aconteceu no lote (para o log do servidor; a tela só recebe os slides). */
export type SlideDesignTrace = {
  /** quem desenhou: "single" = a IA dos slides sozinha; "text"/"vision" = provedor principal; "review" = a IA dos
   *  slides depois de o principal falhar */
  draft: "single" | "vision" | "text" | "review" | "none";
  reviewed: boolean;
  /** por que a revisão não valeu (status e mensagem do provedor; nada do conteúdo dos slides) */
  reviewError?: string;
};

/**
 * Versão desenhada de um lote de páginas (uma página = um slide, na ordem pedida), em duas etapas:
 * 1. Rascunho: com visão (se configurada e com as imagens), senão só o texto extraído, no modelo de texto.
 *    Visão recusada (400/404/413) cai para o texto. Página sem texto e sem imagem vira o original sem IA.
 * 2. Revisão: a segunda IA confere fidelidade e melhora layout, textos, ícones e ilustrações.
 * Se o rascunho falhar (limite do provedor, erro), a IA de revisão faz o lote sozinha; se a revisão falhar,
 * fica o rascunho. Só sem nenhuma IA respondendo o erro sobe para quem chamou.
 */
/**
 * Como as duas IAs dividem o trabalho: "single" (padrão) = a IA dos slides (AI_REVIEW_*, ex.: Claude) desenha
 * sozinha e o provedor principal só entra se ela falhar; "draft-review" = o principal rascunha e ela revisa.
 */
export type SlideDesignFlow = "single" | "draft-review";

export async function runSlideDesign(
  input: SlideDesignInput,
  providers: SlideDesignProviders,
  wait?: (ms: number) => Promise<unknown>,
  flow: SlideDesignFlow = "single",
): Promise<{ slides: DesignedSlide[]; trace: SlideDesignTrace }> {
  const pageNumbers = input.pages.map((p) => p.page);
  // O provedor reserva o limite de saída no limite por minuto: pedir só o que um lote usa.
  const maxTokens = 450 * input.pages.length + 400;
  const withText = input.pages.filter((p) => p.text.trim().length > 0);
  const useVision = Boolean(providers.vision) && input.images.length === input.pages.length && input.images.length > 0;
  if (!useVision && withText.length === 0) return { slides: pageNumbers.map(() => ORIGINAL_SLIDE), trace: { draft: "none", reviewed: false } };

  const fromText = async (provider: AIProvider): Promise<DesignedSlide[]> => {
    const raw = await withRateLimitRetry(
      () => provider.complete(SLIDES_SYSTEM_PROMPT, buildSlidesPrompt(withText, input.locale, false), { temperature: 0.3, maxTokens }),
      wait,
    );
    const designed = parseSlidesOutput(raw, withText.map((p) => p.page));
    const byPage = new Map(withText.map((p, i) => [p.page, designed[i] ?? ORIGINAL_SLIDE]));
    return pageNumbers.map((page) => byPage.get(page) ?? ORIGINAL_SLIDE);
  };

  // Modo "single": a IA dos slides faz o lote inteiro; se falhar, o provedor principal segura.
  if (flow === "single" && providers.review) {
    if (withText.length === 0) return { slides: pageNumbers.map(() => ORIGINAL_SLIDE), trace: { draft: "none", reviewed: false } };
    try {
      return { slides: await fromText(providers.review), trace: { draft: "single", reviewed: false } };
    } catch (error) {
      if (!providers.text) throw error;
      const reviewError = describeError(error);
      return { slides: await fromText(providers.text), trace: { draft: "text", reviewed: false, reviewError } };
    }
  }

  // 1. Rascunho.
  let draft: DesignedSlide[] | null = null;
  let source: SlideDesignTrace["draft"] = "text";
  let draftError: unknown = null;
  try {
    if (useVision && providers.vision) {
      const vision = providers.vision;
      try {
        const raw = await withRateLimitRetry(
          () =>
            vision.complete(SLIDES_SYSTEM_PROMPT, buildSlidesPrompt(input.pages, input.locale, true), {
              temperature: 0.3,
              images: input.images,
              maxTokens,
            }),
          wait,
        );
        draft = parseSlidesOutput(raw, pageNumbers);
        source = "vision";
      } catch (error) {
        if (!(error instanceof AIProviderError) || ![400, 404, 413].includes(error.status ?? 0)) throw error;
      }
    }
    if (!draft && providers.text && withText.length > 0) draft = await fromText(providers.text);
  } catch (error) {
    draftError = error;
    draft = null;
  }

  // 2. Revisão (ou, sem rascunho, a IA de revisão faz o lote).
  if (providers.review) {
    const review = providers.review;
    if (!draft) {
      if (withText.length === 0) {
        if (draftError) throw draftError;
        return { slides: pageNumbers.map(() => ORIGINAL_SLIDE), trace: { draft: "none", reviewed: false } };
      }
      return { slides: await fromText(review), trace: { draft: "review", reviewed: false } };
    }
    try {
      const raw = await withRateLimitRetry(
        () =>
          review.complete(REVIEW_SYSTEM_PROMPT, buildReviewPrompt(input.pages, draft, input.locale), {
            temperature: 0.2,
            maxTokens: maxTokens + 300,
          }),
        wait,
      );
      const reviewed = parseSlidesOutput(raw, pageNumbers);
      // A revisão não apaga trabalho: onde ela devolver "original" sem a página ser só imagem, fica o rascunho.
      const merged = reviewed.map((slide, i) =>
        slide.layout === "original" && draft[i]?.layout !== "original" && !rawLooksOriginal(raw, pageNumbers[i]!) ? draft[i]! : slide,
      );
      return { slides: merged, trace: { draft: source, reviewed: true } };
    } catch (error) {
      return { slides: draft, trace: { draft: source, reviewed: false, reviewError: describeError(error) } };
    }
  }
  if (draft) return { slides: draft, trace: { draft: source, reviewed: false } };
  throw draftError ?? new AIProviderError("Nenhuma IA disponível para desenhar os slides.");
}

/** Status e mensagem do provedor para o log (nada do conteúdo dos slides). */
function describeError(error: unknown): string {
  return error instanceof AIProviderError ? `${error.status ?? "-"} ${error.message}` : error instanceof Error ? error.name : "erro";
}

/** A revisão pediu "original" de propósito para esta página (e não é só um slide que falhou na validação)? */
function rawLooksOriginal(raw: string, page: number): boolean {
  try {
    const parsed = extractJson(raw);
    const list = typeof parsed === "object" && parsed !== null && "slides" in parsed && Array.isArray(parsed.slides) ? parsed.slides : [];
    return list.some(
      (item: unknown) =>
        typeof item === "object" && item !== null && "page" in item && item.page === page && "layout" in item && item.layout === "original",
    );
  } catch {
    return false;
  }
}
