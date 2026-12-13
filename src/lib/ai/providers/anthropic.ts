import "server-only";
import { z } from "zod";
import { AIProviderError, providerErrorMessage, retryAfterMs, type AIProvider, type CompleteOptions } from "../types";

const responseSchema = z.object({
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  stop_reason: z.string().nullish(),
});

/**
 * Família 5 em diante (Haiku/Sonnet/Opus 5.x, Fable, Mythos): pensam por padrão, recusam `temperature` fora do
 * padrão (400) e aceitam `output_config.effort`. Modelos anteriores seguem com temperatura.
 */
function isCurrentFamily(model: string): boolean {
  return /^claude-(?:(?:haiku|sonnet|opus)-5|fable|mythos)/.test(model);
}

export class AnthropicProvider implements AIProvider {
  readonly name = "anthropic";

  constructor(
    readonly model: string,
    private readonly apiKey: string,
  ) {}

  async complete(system: string, user: string, { temperature, images, maxTokens }: CompleteOptions): Promise<string> {
    const current = isCurrentFamily(this.model);
    const content = images?.length
      ? [
          ...images.map((image) => ({
            type: "image",
            source: { type: "base64", media_type: image.mediaType, data: image.base64 },
          })),
          { type: "text", text: user },
        ]
      : user;
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        // O raciocínio conta no limite de saída: folga para pensar e ainda devolver o JSON inteiro.
        max_tokens: current ? Math.max((maxTokens ?? 2000) * 3, 8000) : (maxTokens ?? 2000),
        // Tarefas curtas e bem especificadas: esforço baixo (mais rápido e barato); sem temperatura (400 nesses modelos).
        ...(current ? { output_config: { effort: "low" } } : { temperature }),
        system,
        messages: [{ role: "user", content }],
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!res.ok) throw new AIProviderError(providerErrorMessage(res.status, "anthropic", this.model), res.status, retryAfterMs(res.headers));
    const parsed = responseSchema.safeParse(await res.json());
    const text = parsed.success
      ? parsed.data.content
          .filter((block) => block.type === "text")
          .map((block) => block.text ?? "")
          .join("")
      : "";
    if (!text) {
      const reason = parsed.success ? parsed.data.stop_reason : null;
      throw new AIProviderError(reason === "refusal" ? "O provedor de IA recusou o pedido." : "Resposta vazia do provedor de IA.");
    }
    if (parsed.success && parsed.data.stop_reason === "max_tokens") throw new AIProviderError("A resposta da IA veio cortada (limite de tokens).");
    return text;
  }
}
