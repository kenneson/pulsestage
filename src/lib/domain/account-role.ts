// Tipo de conta. Regra pura (sem I/O). "speaker": palestrante/professor, painel completo. "member": participante
// com conta (mentorado ou quem se cadastrou para participar): vê só a própria evolução e a conta, e pode virar
// palestrante quando quiser. Fica em `user_metadata.account` (contas antigas, sem o campo, são palestrantes). Não
// dá permissão nenhuma no banco (o RLS segue pelo dono dos dados): só decide o que o painel mostra.

export const ACCOUNT_ROLES = ["speaker", "member"] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const MEMBER_HOME = "/dashboard/minha-evolucao";
/** Páginas do painel que o participante usa (o resto é do palestrante). */
const MEMBER_PATHS = [MEMBER_HOME, "/dashboard/conta"];

export function isAccountRole(value: unknown): value is AccountRole {
  return typeof value === "string" && (ACCOUNT_ROLES as readonly string[]).includes(value);
}

/** Tipo da conta a partir do `user_metadata` do Supabase Auth. */
export function accountRole(metadata: unknown): AccountRole {
  if (!metadata || typeof metadata !== "object") return "speaker";
  const value = (metadata as Record<string, unknown>).account;
  return value === "member" ? "member" : "speaker";
}

/** O participante pode abrir este caminho do painel? */
export function memberCanAccess(path: string): boolean {
  return MEMBER_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Tipo da conta nova: quem chega por um convite de mentoria (ou entrando numa sessão) é participante. */
export function signupRole(chosen: unknown, next: string | null | undefined): AccountRole {
  if (next && (next.startsWith("/mentoria/") || next.startsWith("/join/"))) return "member";
  return isAccountRole(chosen) ? chosen : "speaker";
}

/** Cookie curto que leva o tipo de conta do botão "Entrar com Google" até o retorno do login (conta nova). */
export const SIGNUP_ROLE_COOKIE = "ps_signup_role";
