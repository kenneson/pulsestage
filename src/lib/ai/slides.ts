import { DESIGN_LIMITS as L, designedSlidesFromAi, SLIDE_LAYOUTS, type DesignedSlide } from "../domain/slide-design.ts";
import { LOCALE_AI_NAME, type Locale } from "../domain/locale.ts";
import { SLIDE_ICONS } from "../domain/slide-icons.ts";
import { extractJson } from "./json.ts";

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

Responda APENAS com um objeto JSON, sem markdown, neste formato:
{ "slides": [{ "page": 1, "layout": ${SLIDE_LAYOUTS.map((l) => `"${l}"`).join(" | ")}, "title": "...", "subtitle": "...", "meta": "...", "icon": "...", "bullets": [{ "text": "...", "icon": "..." }], "text": "...", "attribution": "...", "items": [{ "value": "...", "label": "...", "icon": "..." }], "columns": [{ "heading": "...", "icon": "...", "bullets": ["..."] }], "steps": [{ "heading": "...", "text": "...", "icon": "..." }] }] }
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
