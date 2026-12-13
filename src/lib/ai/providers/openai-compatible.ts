import "server-only";
import { z } from "zod";
import { AIProviderError, providerErrorMessage, retryAfterMs, type AIProvider, type CompleteOptions } from "../types";

const responseSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
});

/** Funciona com qualquer API compatível com OpenAI Chat Completions (OpenAI, Groq...). */
export class OpenAICompatibleProvider implements AIProvider {
  constructor(
    readonly name: string,
    readonly model: string,
    private readonly baseUrl: string,
    private readonly apiKey: string,
  ) {}

  async complete(system: string, user: string, { temperature, images, maxTokens }: CompleteOptions): Promise<string> {
    const content = images?.length
      ? [
          { type: "text", text: user },
          ...images.map((image) => ({ type: "image_url", image_url: { url: `data:${image.mediaType};base64,${image.base64}` } })),
        ]
      : user;
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: this.model,
        temperature,
        response_format: { type: "json_object" },
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
        // Qwen no Groq pensa antes de responder: o raciocínio fica de fora da resposta (só o JSON volta).
        ...(this.name === "groq" && this.model.startsWith("qwen/") ? { reasoning_format: "hidden" } : {}),
        // gpt-oss pensa antes de responder; com limite de saída, pensar pouco deixa espaço para o JSON.
        ...(maxTokens && this.model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        messages: [
          { role: "system", content: system },
          { role: "user", content },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!res.ok) throw new AIProviderError(providerErrorMessage(res.status, this.name, this.model), res.status, retryAfterMs(res.headers));
    const parsed = responseSchema.safeParse(await res.json());
    const answer = parsed.success ? parsed.data.choices[0]?.message.content : null;
    if (!answer) throw new AIProviderError("Resposta vazia do provedor de IA.");
    return answer;
  }
}
