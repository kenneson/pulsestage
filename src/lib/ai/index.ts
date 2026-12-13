import type { Locale } from "@/lib/domain/locale";
import "server-only";
import { serverEnv } from "@/lib/env.server";
import { AnthropicProvider } from "./providers/anthropic";
import { OpenAICompatibleProvider } from "./providers/openai-compatible";
import { parseInsightOutput } from "./json";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import { buildQuestionsPrompt, parseQuestionSuggestions, QUESTIONS_SYSTEM_PROMPT, type QuestionsInput } from "./questions";
import type { InsightOutput } from "./schema";
import { AIProviderError, type AIImage, type AIProvider, type InsightInput } from "./types";
import { buildSlidesPrompt, parseSlidesOutput, SLIDES_SYSTEM_PROMPT, type SlidePageInput } from "./slides";
import { ORIGINAL_SLIDE, type DesignedSlide } from "@/lib/domain/slide-design";
import type { ParsedInteractionInput } from "@/lib/domain/interactions";

// Modelos padrão: sobrescreva com AI_MODEL quando quiser outro. Provedores aposentam modelos:
// se aparecer "modelo não encontrado", confira a lista atual do provedor (Groq: GET /openai/v1/models).
const DEFAULT_MODELS = {
  groq: "openai/gpt-oss-120b",
  openai: "gpt-4.1-mini",
  anthropic: "claude-sonnet-5-5",
} as const;

type ProviderName = keyof typeof DEFAULT_MODELS;

// Modelos que enxergam imagens ("Criar versão bonita" dos slides). AI_VISION_MODEL sobrescreve.
const DEFAULT_VISION_MODELS: Record<ProviderName, string | null> = {
  groq: "qwen/qwen3.8-27b",
  openai: "gpt-4.1-mini",
  // null: o modelo de texto do Claude já enxerga imagens.
  anthropic: null,
};

/** Aceita "Groq", " groq " etc. */
function providerName(value: string | undefined): ProviderName | null {
  const name = value?.toLowerCase();
  return name === "groq" || name === "openai" || name === "anthropic" ? name : null;
}

/**
 * O que falta na configuração da IA, em português e sem revelar a chave; null = configurada.
 * Mostrado no analytics para o speaker saber qual variável ajustar.
 */
export function aiConfigProblem(): string | null {
  const env = serverEnv();
  if (!env.AI_PROVIDER && !env.AI_API_KEY) return "Faltam as variáveis AI_PROVIDER e AI_API_KEY.";
  if (!env.AI_PROVIDER) return "Falta a variável AI_PROVIDER (groq, openai ou anthropic).";
  if (!providerName(env.AI_PROVIDER)) {
    return `AI_PROVIDER está como "${env.AI_PROVIDER.slice(0, 30)}": use groq, openai ou anthropic.`;
  }
  if (!env.AI_API_KEY) return "Falta a variável AI_API_KEY (a chave do provedor).";
  return null;
}

/** Retorna o provider configurado, ou null quando não há credenciais (o app segue funcionando). */
export function getAIProvider(): AIProvider | null {
  const env = serverEnv();
  const provider = providerName(env.AI_PROVIDER);
  if (!provider || !env.AI_API_KEY) return null;
  // AI_MODEL com o nome do provedor (ex.: "groq") é engano comum: usa o modelo padrão.
  const model = env.AI_MODEL && !providerName(env.AI_MODEL) ? env.AI_MODEL : DEFAULT_MODELS[provider];
  return createProvider(provider, model, env.AI_API_KEY);
}

/**
 * Provider com um modelo que enxerga imagens (mesma chave), só quando AI_VISION_MODEL está definido:
 * cada imagem custa ~2 mil tokens e planos gratuitos (Groq: 8 mil por minuto) mal passam de uma página por vez.
 * "default" usa o modelo de visão padrão do provedor.
 */
export function getVisionProvider(): AIProvider | null {
  const env = serverEnv();
  const provider = providerName(env.AI_PROVIDER);
  const custom = env.AI_VISION_MODEL?.trim();
  if (!provider || !env.AI_API_KEY || !custom) return null;
  const fallback = DEFAULT_VISION_MODELS[provider] ?? (env.AI_MODEL && !providerName(env.AI_MODEL) ? env.AI_MODEL : DEFAULT_MODELS[provider]);
  return createProvider(provider, custom === "default" || providerName(custom) ? fallback : custom, env.AI_API_KEY);
}

function createProvider(provider: ProviderName, model: string, apiKey: string): AIProvider {
  switch (provider) {
    case "groq":
      return new OpenAICompatibleProvider("groq", model, "https://api.groq.com/openai/v1", apiKey);
    case "openai":
      return new OpenAICompatibleProvider("openai", model, "https://api.openai.com/v1", apiKey);
    case "anthropic":
      return new AnthropicProvider(model, apiKey);
  }
}

export function isAIConfigured(): boolean {
  try {
    return aiConfigProblem() === null;
  } catch {
    return false;
  }
}

/** Insights para o palestrante, no idioma do painel dele. */
export async function generateInsights(provider: AIProvider, input: InsightInput, locale: Locale = "pt-BR"): Promise<InsightOutput> {
  return parseInsightOutput(await provider.complete(SYSTEM_PROMPT, buildUserPrompt(input, locale), { temperature: 0.2 }));
}

/** Perguntas sugeridas para o roteiro, já validadas com o schema do builder. */
export async function suggestInteractions(
  provider: AIProvider,
  input: QuestionsInput,
  locale: Locale = "pt-BR",
): Promise<ParsedInteractionInput[]> {
  // Temperatura mais alta: "Gerar outras sugestões" precisa de variedade. Perguntas no idioma da sessão.
  const raw = await provider.complete(QUESTIONS_SYSTEM_PROMPT, buildQuestionsPrompt(input, locale), { temperature: 0.8 });
  return parseQuestionSuggestions(raw, [...input.existing, ...input.avoid]);
}

/** Espera o que o provedor pedir (429) e tenta de novo, até 2 vezes e no máximo 20 s por espera. */
async function withRateLimitRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (!(error instanceof AIProviderError) || error.status !== 429 || attempt >= 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, Math.min(error.retryAfterMs ?? 8000, 20_000)));
    }
  }
}

/**
 * Versão desenhada de um lote de páginas (uma página = um slide, na ordem pedida).
 * Padrão: só o texto extraído do PDF, no modelo de texto (rápido e leve no limite do provedor; cada imagem
 * custa ~2 mil tokens). Com `vision` (AI_VISION_MODEL definido) e as imagens, o modelo também vê as páginas;
 * se ele não existir, recusar imagem ou passar do limite (400/404/413), refaz só com o texto.
 * Página sem texto (foto, gráfico) e sem imagem vira o slide original sem chamar a IA.
 */
export async function designSlides(
  input: { pages: readonly SlidePageInput[]; images: readonly AIImage[]; locale: Locale },
  providers: { vision: AIProvider | null; text: AIProvider },
): Promise<DesignedSlide[]> {
  const pageNumbers = input.pages.map((p) => p.page);
  // O provedor reserva o limite de saída no limite por minuto: pedir só o que um lote usa.
  const maxTokens = 450 * input.pages.length + 400;
  if (providers.vision && input.images.length === input.pages.length) {
    const vision = providers.vision;
    try {
      const raw = await withRateLimitRetry(() =>
        vision.complete(SLIDES_SYSTEM_PROMPT, buildSlidesPrompt(input.pages, input.locale, true), {
          temperature: 0.3,
          images: input.images,
          maxTokens,
        }),
      );
      return parseSlidesOutput(raw, pageNumbers);
    } catch (error) {
      if (!(error instanceof AIProviderError) || ![400, 404, 413].includes(error.status ?? 0)) throw error;
    }
  }
  const withText = input.pages.filter((p) => p.text.trim().length > 0);
  if (withText.length === 0) return pageNumbers.map(() => ORIGINAL_SLIDE);
  const raw = await withRateLimitRetry(() =>
    providers.text.complete(SLIDES_SYSTEM_PROMPT, buildSlidesPrompt(withText, input.locale, false), {
      temperature: 0.3,
      maxTokens,
    }),
  );
  const designed = parseSlidesOutput(raw, withText.map((p) => p.page));
  const byPage = new Map(withText.map((p, i) => [p.page, designed[i] ?? ORIGINAL_SLIDE]));
  return pageNumbers.map((page) => byPage.get(page) ?? ORIGINAL_SLIDE);
}
