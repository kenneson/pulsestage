"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { signOutAction } from "@/features/auth/actions";
import { becomeSpeakerAction } from "@/features/account/actions";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/avatar";
import { ThemeToggle } from "@/components/theme";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { buttonVariants } from "@/components/ui/button";
import { LogOutIcon, PresentationIcon, SettingsIcon, SproutIcon } from "@/components/icons";

const LINKS = [
  { href: "/dashboard/minha-evolucao", label: "myProgress", icon: SproutIcon },
  { href: "/dashboard/conta", label: "settings", icon: SettingsIcon },
] as const;

/**
 * Painel do participante (mentorado ou quem se cadastrou para participar): só a própria evolução e a conta, numa
 * barra superior simples, e o caminho para apresentar também. Nada do painel de palestrante.
 */
export function MemberFrame({
  name,
  email,
  avatarUrl,
  children,
}: {
  name: string | null;
  email: string;
  avatarUrl: string | null;
  children: React.ReactNode;
}) {
  const t = useTranslations("dashboard.nav");
  const pathname = usePathname();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur print:hidden">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3 max-md:px-4">
          <Logo href="/dashboard/minha-evolucao" className="mr-2" />
          <nav aria-label={t("mainNav")} className="flex items-center gap-1 max-md:order-last max-md:w-full">
            {LINKS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-10 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors max-md:min-h-11 max-md:flex-1 max-md:justify-center",
                    active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon width={18} height={18} aria-hidden /> {t(label)}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <form action={becomeSpeakerAction} className="max-sm:hidden">
              <button type="submit" className={buttonVariants({ variant: "outline", size: "sm" })}>
                <PresentationIcon /> {t("becomeSpeaker")}
              </button>
            </form>
            <LocaleSwitcher compact />
            <ThemeToggle />
            <Link href="/dashboard/conta" aria-label={t("profileAndAccount")} className="grid size-10 place-items-center rounded-full hover:bg-muted">
              <Avatar src={avatarUrl} name={name} email={email} size={30} />
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                aria-label={t("signOut")}
                title={t("signOut")}
                className="grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <LogOutIcon />
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 max-md:px-4 max-md:py-5">{children}</main>
    </div>
  );
}
