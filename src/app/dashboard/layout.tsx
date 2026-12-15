import { cookies } from "next/headers";
import { getSpeakerProfile } from "@/lib/data/profile";
import { countUnreadContacts } from "@/lib/data/speaker-profile";
import { isMentee } from "@/lib/data/mentorships";
import { createClient } from "@/lib/supabase/server";
import { DashboardSidebar } from "@/components/dashboard/nav-links";
import { SIDEBAR_COOKIE } from "@/components/dashboard/sidebar-cookie";
import { MobileTabBar, MobileTopBar } from "@/components/dashboard/mobile-nav";
import { LiveRoomFrame } from "@/components/live/live-room-frame";
import { MotionProvider } from "@/components/motion/motion-provider";
import { MemberFrame } from "@/components/dashboard/member-frame";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await getSpeakerProfile();
  // Participante: painel próprio, só com a evolução e a conta (o proxy já tira as páginas de palestrante).
  if (profile.role === "member") {
    return (
      <MotionProvider>
        <MemberFrame name={profile.name} email={profile.email} avatarUrl={profile.avatarUrl}>
          {children}
        </MemberFrame>
      </MotionProvider>
    );
  }
  const [unreadInvites, mentee] = await Promise.all([countUnreadContacts(await createClient()), isMentee(profile.id)]);
  const sidebarCollapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === "collapsed";

  // A barra lateral vai sempre: a moldura a esconde na sala ao vivo (decidido no navegador, pelo caminho).
  // Motion no painel: sala ao vivo (resultados, ranking, seletor do telão) e prévia das perguntas.
  const nav = { name: profile.name, email: profile.email, avatarUrl: profile.avatarUrl, unreadInvites, isMentee: mentee };
  // Barra lateral no computador; no celular, barra superior e abas embaixo (mobile-nav.tsx).
  return (
    <MotionProvider>
      <LiveRoomFrame
        sidebar={<DashboardSidebar {...nav} defaultCollapsed={sidebarCollapsed} />}
        mobileHeader={<MobileTopBar {...nav} />}
        mobileTabBar={<MobileTabBar {...nav} />}
      >
        {children}
      </LiveRoomFrame>
    </MotionProvider>
  );
}
