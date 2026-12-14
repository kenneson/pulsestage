import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getSpeakerProfile } from "@/lib/data/profile";
import { listSpeakerMentorships, loadMenteeSummaries } from "@/lib/data/mentorships";
import { groupNames, groupRate, quizTrend } from "@/lib/domain/mentorship";
import { localeOrDefault } from "@/lib/domain/locale";
import { formatDate } from "@/lib/datetime";
import { formatPercent } from "@/lib/format";
import { mentorshipInviteUrl } from "@/lib/env";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { CopyField } from "@/components/copy-field";
import { MenteeAddForm } from "@/components/mentorships/mentee-add-form";
import { MenteeRowActions } from "@/components/mentorships/mentee-row-actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mentorship");
  return { title: t("speaker.metaTitle") };
}

/** Mentorados do palestrante: cadastro com convite, lista por turma e a evolução de cada um. */
export default async function MenteesPage({ searchParams }: { searchParams: Promise<{ turma?: string }> }) {
  const { turma } = await searchParams;
  const supabase = await createClient();
  const [profile, t, locale] = await Promise.all([getSpeakerProfile(), getTranslations("mentorship"), getLocale()]);
  const lang = localeOrDefault(locale);
  const all = await listSpeakerMentorships(supabase, profile.id);
  const groups = groupNames(all.map((m) => m.group));
  const selected = turma && groups.some((g) => g.toLocaleLowerCase() === turma.toLocaleLowerCase()) ? turma : null;
  const mentorships = selected ? all.filter((m) => m.group?.toLocaleLowerCase() === selected.toLocaleLowerCase()) : all;
  const active = mentorships.filter((m) => m.status === "active" && m.menteeId);
  const summaries = await loadMenteeSummaries(
    supabase,
    active.map((m) => m.menteeId!),
  );
  const average = groupRate([...summaries.values()]);

  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">{t("speaker.title")}</h1>
        <p className="text-muted-foreground">{t("speaker.description")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section className="flex min-w-0 flex-col gap-4" aria-labelledby="mentees-list">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="mentees-list" className="text-lg font-semibold">
              {t("speaker.listTitle")}
            </h2>
            {groups.length > 0 ? (
              <nav aria-label={t("speaker.filterLabel")} className="flex flex-wrap gap-1.5">
                {[null, ...groups].map((g) => {
                  const current = (g ?? null) === selected;
                  return (
                    <Link
                      key={g ?? "all"}
                      href={g ? `/dashboard/mentorados?turma=${encodeURIComponent(g)}` : "/dashboard/mentorados"}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-sm transition-colors max-md:py-2",
                        current ? "border-primary bg-primary/10 font-medium" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {g ?? t("speaker.filterAll")}
                    </Link>
                  );
                })}
              </nav>
            ) : null}
          </div>
          {active.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              {average !== null ? t("speaker.groupAverage", { rate: formatPercent(average) }) : t("speaker.groupAverageEmpty")}
            </p>
          ) : null}

          {mentorships.length === 0 ? (
            <EmptyState title={t("speaker.empty")} description={t("speaker.emptyHint")} />
          ) : (
            <ul className="stagger-in flex flex-col divide-y rounded-lg border bg-card">
              {mentorships.map((m) => {
                const summary = m.menteeId ? summaries.get(m.menteeId) : undefined;
                const trend = summary ? quizTrend(summary.sessions) : null;
                const trendLabel =
                  trend === null ? null : trend > 0.05 ? t("speaker.trendUp") : trend < -0.05 ? t("speaker.trendDown") : t("speaker.trendFlat");
                return (
                  <li key={m.id} className="flex flex-col gap-2 px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-2">
                          {m.status === "active" ? (
                            <Link href={`/dashboard/mentorados/${m.id}`} className="font-medium hover:underline">
                              {m.name}
                            </Link>
                          ) : (
                            <span className={cn("font-medium", m.status === "ended" && "text-muted-foreground")}>{m.name}</span>
                          )}
                          <Badge variant={m.status === "active" ? "live" : m.status === "invited" ? "warning" : "outline"}>
                            {t(`status.${m.status}`)}
                          </Badge>
                          {m.group ? <Badge variant="outline">{m.group}</Badge> : null}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {m.status === "active"
                            ? t("speaker.activeSince", { date: formatDate(m.consentedAt, profile.timeZone, lang) })
                            : m.status === "invited"
                              ? t("speaker.invitedSince", { date: formatDate(m.createdAt, profile.timeZone, lang) })
                              : m.endedBy === "mentee"
                                ? t("speaker.endedByMentee")
                                : t("speaker.endedOn", { date: formatDate(m.endedAt, profile.timeZone, lang) })}
                        </span>
                      </div>
                      <MenteeRowActions id={m.id} name={m.name} status={m.status} />
                    </div>
                    {summary ? (
                      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span>{t("speaker.sessionsCount", { count: summary.sessions.length })}</span>
                        <span>{summary.rate !== null ? t("speaker.rate", { rate: formatPercent(summary.rate) }) : t("speaker.noQuiz")}</span>
                        {trendLabel ? <span>{trendLabel}</span> : null}
                      </p>
                    ) : null}
                    {m.status === "invited" && m.inviteToken ? (
                      <CopyField value={mentorshipInviteUrl(m.inviteToken)} label={t("speaker.inviteLink")} />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("speaker.addTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <MenteeAddForm groups={groups} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("speaker.howTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="flex list-decimal flex-col gap-1.5 pl-4 text-sm text-muted-foreground">
                <li>{t("speaker.how1")}</li>
                <li>{t("speaker.how2")}</li>
                <li>{t("speaker.how3")}</li>
              </ol>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
