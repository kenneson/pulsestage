import "server-only";
import { z } from "zod";

const schema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(1, "SUPABASE_SECRET_KEY não configurada"),
  PARTICIPANT_TOKEN_SECRET: z.string().min(32, "PARTICIPANT_TOKEN_SECRET precisa ter 32+ caracteres"),
  // Validado em lib/ai (um valor errado aqui não pode derrubar o resto do app).
  AI_PROVIDER: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  /** Modelo com visão para "Criar versão bonita" (slides); vazio usa o padrão do provedor. */
  AI_VISION_MODEL: z.string().optional(),
  /** Segunda IA, só para revisar a versão desenhada dos slides (ex.: Claude enquanto o Groq faz o resto). */
  AI_REVIEW_PROVIDER: z.string().optional(),
  AI_REVIEW_API_KEY: z.string().optional(),
  AI_REVIEW_MODEL: z.string().optional(),
  /** "draft-review": o principal rascunha e a IA dos slides revisa. Vazio: a IA dos slides desenha sozinha. */
  AI_SLIDES_FLOW: z.string().optional(),
  // Opcional: avisa o palestrante por e-mail quando chega um convite (Resend). Sem elas, só a caixa do painel.
  RESEND_API_KEY: z.string().optional(),
  CONTACT_EMAIL_FROM: z.string().optional(),
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | null = null;

/** Lê e valida as variáveis do servidor (espaços nas pontas são removidos; vazias contam como ausentes). */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const raw = {
    // A integração Supabase ↔ Vercel cria SUPABASE_SERVICE_ROLE_KEY; aceitamos as duas.
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
    PARTICIPANT_TOKEN_SECRET: process.env.PARTICIPANT_TOKEN_SECRET,
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_MODEL: process.env.AI_MODEL,
    AI_VISION_MODEL: process.env.AI_VISION_MODEL,
    AI_REVIEW_PROVIDER: process.env.AI_REVIEW_PROVIDER,
    AI_REVIEW_API_KEY: process.env.AI_REVIEW_API_KEY,
    AI_REVIEW_MODEL: process.env.AI_REVIEW_MODEL,
    AI_SLIDES_FLOW: process.env.AI_SLIDES_FLOW,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    CONTACT_EMAIL_FROM: process.env.CONTACT_EMAIL_FROM,
  };
  const cleaned = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => {
      const trimmed = value?.trim();
      return [key, trimmed === "" ? undefined : trimmed];
    }),
  );
  cached = schema.parse(cleaned);
  return cached;
}
