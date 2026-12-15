import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getSpeakerProfile } from "@/lib/data/profile";
import { listMenteeMentorships, loadMyProgress } from "@/lib/data/mentorships";
import { localeOrDefault } from "@/lib/domain/locale";
import { formatDate } from "@/lib/datetime";
import { Alert, EmptyState } from "@/components/ui/misc";
import { Avatar } from "@/components/avatar";
import { MenteeProgress } from "@/components/mentorships/mentee-progress";
import { StopSharingButton } from "@/components/mentorships/stop-sharing-button";
import { becomeSpeakerAction } from "@/features/account/actions";
import { buttonVariants } from "@/components/ui/button";
import { PresentationIcon } from "@/components/icons";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mentorship");
  return { title: t("progress.metaTitle") };
}

/** Área do mentorado: a própria evolução com cada palestrante que o acompanha, e o botão de parar de compartilhar. */
export default async function MyProgressPage({ searchParams }: { searchParams: Promise<{ aceito?: string }> }) {
  const { aceito } = await searchParams;
  const supabase = await createClient();
  const [profile, t, locale, mentorships, progress] = await Promise.all([
    getSpeakerProfile(),
    getTranslations("mentorship"),
    getLocale(),
    listMenteeMentorships(supabase),
    loadMyProgress(supabase),
  ]);
  const lang = localeOrDefault(locale);
  const active = mentorships.filter((m) => m.status === "active");
  const ended = mentorships.filter((m) => m.status === "ended");
  const progressBy = new Map(progress.map((p) => [p.mentorshipId, p.summary]));

  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">{t("progress.title")}</h1>
        <p className="text-muted-foreground">{t("progress.description")}</p>
      </div>
      {aceito ? <Alert tone="success">{t("progress.accepted")}</Alert> : null}

      {active.length === 0 ? (
        <EmptyState title={t("progress.empty")} description={t("progress.emptyHint")} />
      ) : (
        active.map((m) => {
          const speaker = m.speakerName || t("invite.speakerFallback");
          const summary = progressBy.get(m.id);
          return (
            <section key={m.id} className="flex flex-col gap-4 rounded-xl border bg-card p-5 max-md:p-4" aria-labelledby={`mentor-${m.id}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar src={m.speakerAvatar} name={m.speakerName} email="" size={40} />
                  <div className="flex flex-col">
                    <h2 id={`mentor-${m.id}`} className="font-semibold">
                      {t("progress.mentor", { speaker })}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      {t("progress.since", { date: formatDate(m.consentedAt, profile.timeZone, lang) })}
                    </span>
                  </div>
                </div>
                <StopSharingButton id={m.id} speaker={speaker} />
              </div>
              <p className="text-sm text-muted-foreground">{t("progress.howToJoin")}</p>
              {summary ? (
                <MenteeProgress summary={summary} locale={lang} timeZone={profile.timeZone} />
              ) : (
                <p className="text-sm text-muted-foreground">{t("progress.noSessionsYet", { speaker })}</p>
              )}
            </section>
          );
        })
      )}

      {ended.length > 0 ? (
        <section className="flex flex-col gap-2" aria-labelledby="ended-mentorships">
          <h2 id="ended-mentorships" className="text-sm font-semibold text-muted-foreground">
            {t("progress.endedTitle")}
          </h2>
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            {ended.map((m) => (
              <li key={m.id}>
                {t("progress.endedItem", {
                  speaker: m.speakerName || t("invite.speakerFallback"),
                  date: formatDate(m.endedAt, profile.timeZone, lang),
                })}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Participante: também pode apresentar (ganha o painel de palestrante; as mentorias continuam). */}
      {profile.role === "member" ? (
        <section className="flex flex-wrap items-center justify-between gap-3 border-t pt-6" aria-labelledby="become-speaker">
          <div className="max-w-xl">
            <h2 id="become-speaker" className="font-semibold">
              {t("progress.speakerTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("progress.speakerText")}</p>
          </div>
          <form action={becomeSpeakerAction}>
            <button type="submit" className={buttonVariants({ variant: "outline", className: "max-md:h-11" })}>
              <PresentationIcon /> {t("progress.speakerButton")}
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
