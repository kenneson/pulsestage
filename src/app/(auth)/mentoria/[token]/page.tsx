import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { inviteTokenSchema, MENTEE_SHARED_DATA } from "@/lib/domain/mentorship";
import { getPublicHref } from "@/i18n/seo";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/avatar";
import { CheckIcon } from "@/components/icons";
import { AcceptMentorshipForm } from "@/components/mentorships/accept-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mentorship");
  return { title: t("invite.metaTitle"), robots: { index: false } };
}

/** Convite de mentoria: mostra quem convida e tudo o que será compartilhado; aceita com a conta logada. */
export default async function MentorshipInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [t, href] = await Promise.all([getTranslations("mentorship"), getPublicHref()]);
  const supabase = await createClient();
  const valid = inviteTokenSchema.safeParse(token).success;
  const { data } = valid ? await supabase.rpc("mentorship_invite", { p_token: token }) : { data: null };
  const invite = data?.[0];

  if (!invite) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">{t("invite.notFoundTitle")}</CardTitle>
          <CardDescription>{t("invite.notFoundText")}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const speaker = invite.speaker_name || t("invite.speakerFallback");
  const next = `/mentoria/${token}`;
  const withNext = (path: string) => `${href(path)}?next=${encodeURIComponent(next)}`;

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex items-center gap-3">
          <Avatar src={invite.speaker_avatar} name={invite.speaker_name} email="" size={48} />
          <CardTitle className="text-xl leading-tight">{t("invite.title", { speaker })}</CardTitle>
        </div>
        <CardDescription>
          {t("invite.greeting", { name: invite.mentee_name })} {t("invite.intro", { speaker })}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">{t("invite.sharedTitle", { speaker })}</h2>
          <ul className="flex flex-col gap-1.5 text-sm">
            {MENTEE_SHARED_DATA.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckIcon width={16} height={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                {t(`shared.${item}`)}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t("invite.sharedNote", { speaker })}</p>
        </div>

        {user ? (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted-foreground">{t("invite.loggedAs", { email: user.email ?? "" })}</p>
            <AcceptMentorshipForm token={token} />
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div>
              <p className="text-sm font-semibold">{t("invite.loginTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("invite.loginText")}</p>
            </div>
            <Link href={withNext("/signup")} className={buttonVariants({ size: "lg" })}>
              {t("invite.signup")}
            </Link>
            <Link href={withNext("/login")} className={buttonVariants({ variant: "outline", size: "lg" })}>
              {t("invite.login")}
            </Link>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {t("invite.revokeNote", { speaker })}{" "}
          {t.rich("invite.privacy", {
            link: (chunks) => (
              <Link href={href("/privacidade")} className="underline hover:text-foreground">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </CardContent>
    </Card>
  );
}
