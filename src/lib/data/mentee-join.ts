import "server-only";
import type { AdminSupabase } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Entrada de mentorado numa sessão. A plateia continua sem conta: só aqui o servidor lê o login (se houver) para
// ligar a participação à conta de quem tem vínculo ativo com o dono da sessão. Leituras com a secret key, porque o
// mentorado não lê as sessões nem o perfil do palestrante pelo RLS.

/** Usuário logado neste navegador (ou null). Nunca lança: a entrada da plateia não pode quebrar por causa disso. */
export async function loggedInUserId(): Promise<string | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

export type MenteeJoin = { mentorshipId: string; name: string; speakerName: string | null };

/** Vínculo ativo entre o usuário e o dono da sessão (ou null). */
export async function menteeJoinInfo(admin: AdminSupabase, sessionId: string, userId: string): Promise<MenteeJoin | null> {
  const { data: session } = await admin.from("sessions").select("speaker_id, is_test").eq("id", sessionId).maybeSingle();
  if (!session || session.is_test) return null;
  const { data } = await admin
    .from("mentorships")
    .select("id, name, profiles!mentorships_speaker_id_fkey(name)")
    .eq("speaker_id", session.speaker_id)
    .eq("mentee_id", userId)
    .eq("status", "active")
    .maybeSingle();
  return data ? { mentorshipId: data.id, name: data.name, speakerName: data.profiles?.name ?? null } : null;
}

/** O dono da sessão tem algum mentorado ativo? (mostra "Sou mentorado: entrar" para quem não está logado) */
export async function sessionHasMentees(admin: AdminSupabase, sessionId: string): Promise<boolean> {
  const { data: session } = await admin.from("sessions").select("speaker_id").eq("id", sessionId).maybeSingle();
  if (!session) return false;
  const { count } = await admin
    .from("mentorships")
    .select("id", { count: "exact", head: true })
    .eq("speaker_id", session.speaker_id)
    .eq("status", "active");
  return (count ?? 0) > 0;
}

/** Nome de quem acompanha esta participação (mentorado), para o aviso fixo no celular; null para avulsos. */
export async function participantMentor(admin: AdminSupabase, participantId: string): Promise<string | null> {
  const { data } = await admin
    .from("participants")
    .select("user_id, sessions!inner(speaker_id, profiles!sessions_speaker_id_fkey(name))")
    .eq("id", participantId)
    .maybeSingle();
  if (!data?.user_id) return null;
  return data.sessions.profiles?.name ?? "";
}
