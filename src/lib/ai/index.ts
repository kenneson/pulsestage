import type { Locale } from "@/lib/domain/locale";
import "server-only";
import { serverEnv } from "@/lib/env.server";
import { AnthropicProvider } from "./providers/anthropic";
import { OpenAICompatibleProvider } from "./providers/openai-compatible";
import { parseInsightOutput } from "./json";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import { buildQuestionsPrompt, parseQuestionSuggestions, QUESTIONS_SYSTEM_PROMPT, type QuestionsInput } from "./questions";
import type { InsightOutput } from "./schema";
import { AIProviderError, type AIProvider, type InsightInput } from "./types";
import { runSlideDesign, type SlideDesignInput, type SlideDesignProviders } from "./slides";
import type { DesignedSlide } from "@/lib/domain/slide-design";
import type { ParsedInteractionInput } from "@/lib/domain/interactions";

// Modelos padrão: sobrescreva com AI_MODEL quando quiser outro. Provedores aposentam modelos:
// se aparecer "modelo não encontrado", confira a lista atual do provedor (Groq: GET /openai/v1/models).
const DEFAULT_MODELS = {
  groq: "openai/gpt-oss-120b",
  openai: "gpt-4.1-mini",
  anthropic: "claude-sonnet-5-5",
} as const;

type ProviderName = keyof typeof DEFAULT_MODELS;

// Revisão dos slides: modelo rápido e barato por padrão; AI_REVIEW_MODEL troca (ex.: claude-sonnet-5-5).
const DEFAULT_REVIEW_MODELS: Record<ProviderName, string> = {
  groq: "qwen/qwen3.8-27b",
  openai: "gpt-4.1-mini",
  anthropic: "claude-haiku-5-5",
};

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

/**
 * Segunda IA, só para revisar a versão desenhada dos slides (AI_REVIEW_PROVIDER + AI_REVIEW_API_KEY;
 * AI_REVIEW_MODEL opcional). Sem ela, os slides ficam com o rascunho do provedor principal.
 */
export function getReviewProvider(): AIProvider | null {
  const env = serverEnv();
  const provider = providerName(env.AI_REVIEW_PROVIDER);
  if (!provider || !env.AI_REVIEW_API_KEY) return null;
  const custom = env.AI_REVIEW_MODEL?.trim();
  return createProvider(provider, custom && !providerName(custom) ? custom : DEFAULT_REVIEW_MODELS[provider], env.AI_REVIEW_API_KEY);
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

/** "Criar versão bonita" funciona com o provedor principal ou só com a IA de revisão. */
export function isSlideDesignConfigured(): boolean {
  try {
    return isAIConfigured() || getReviewProvider() !== null;
  } catch {
    return false;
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
  fallback: AIProvider | null = null,
): Promise<ParsedInteractionInput[]> {
  // Temperatura mais alta: "Gerar outras sugestões" precisa de variedade. Perguntas no idioma da sessão.
  const ask = async (p: AIProvider) =>
    parseQuestionSuggestions(
      await p.complete(QUESTIONS_SYSTEM_PROMPT, buildQuestionsPrompt(input, locale), { temperature: 0.8 }),
      [...input.existing, ...input.avoid],
    );
  try {
    return await ask(provider);
  } catch (error) {
    // Só o motivo no log (provedor, modelo e erro), nunca o título ou a descrição da sessão.
    console.error(`[suggest] ${provider.name}/${provider.model} falhou: ${errorReason(error)}`);
    if (!fallback) throw error;
    try {
      return await ask(fallback);
    } catch (second) {
      console.error(`[suggest] reserva ${fallback.name}/${fallback.model} falhou: ${errorReason(second)}`);
      throw second;
    }
  }
}

function errorReason(error: unknown): string {
  if (error instanceof AIProviderError) return `${error.status ?? "-"} ${error.message}`.slice(0, 300);
  return error instanceof Error ? error.message.slice(0, 300) : "erro desconhecido";
}

/**
 * Versão desenhada de um lote de páginas. Com a IA dos slides configurada (AI_REVIEW_*, ex.: Claude), ela desenha
 * sozinha e o provedor principal (ex.: Groq) é a reserva; com AI_SLIDES_FLOW=draft-review, o principal rascunha e
 * ela revisa. Sem ela, só o principal. Regras em `runSlideDesign` (lib/ai/slides.ts).
 */
export async function designSlides(input: SlideDesignInput, providers: SlideDesignProviders): Promise<DesignedSlide[]> {
  // AI_SLIDES_FLOW=draft-review volta ao "principal rascunha, IA dos slides revisa"; o padrão é ela desenhar sozinha.
  const flow = serverEnv().AI_SLIDES_FLOW?.trim() === "draft-review" ? "draft-review" : "single";
  const { slides, trace } = await runSlideDesign(input, providers, undefined, flow);
  // Sem conteúdo dos slides no log: só o caminho que o lote seguiu.
  console.info(
    `[design-slides] rascunho: ${trace.draft}; revisado: ${trace.reviewed ? "sim" : "não"}` +
      (trace.reviewError ? `; motivo: ${trace.reviewError}` : ""),
  );
  return slides;
}
