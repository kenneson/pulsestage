import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { getSpeakerProfile } from "@/lib/data/profile";
import { getSpeakerMentorship, listSpeakerMentorships, loadMenteeDetail, loadMenteeSummaries } from "@/lib/data/mentorships";
import { groupRate } from "@/lib/domain/mentorship";
import { localeOrDefault } from "@/lib/domain/locale";
import { isUuid } from "@/lib/action-result";
import { formatDate } from "@/lib/datetime";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/misc";
import { ChevronLeftIcon } from "@/components/icons";
import { MenteeProgress } from "@/components/mentorships/mentee-progress";
import { MenteeRowActions } from "@/components/mentorships/mentee-row-actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mentorship");
  return { title: t("detail.metaTitle") };
}

/** Evolução de um mentorado nas sessões do palestrante: números, temas, respostas e pesquisa. */
export default async function MenteeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [profile, t, locale] = await Promise.all([getSpeakerProfile(), getTranslations("mentorship"), getLocale()]);
  const lang = localeOrDefault(locale);
  const mentorship = await getSpeakerMentorship(supabase, profile.id, id);
  if (!mentorship) notFound();

  const back = (
    <Link href="/dashboard/mentorados" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground max-md:py-2">
      <ChevronLeftIcon width={16} height={16} /> {t("detail.back")}
    </Link>
  );
  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
          {mentorship.name}
          <Badge variant={mentorship.status === "active" ? "live" : "outline"}>{t(`status.${mentorship.status}`)}</Badge>
          {mentorship.group ? <Badge variant="outline">{mentorship.group}</Badge> : null}
        </h1>
        {mentorship.status === "active" ? (
          <p className="text-sm text-muted-foreground">
            {t("speaker.activeSince", { date: formatDate(mentorship.consentedAt, profile.timeZone, lang) })}
          </p>
        ) : null}
      </div>
      <MenteeRowActions id={mentorship.id} name={mentorship.name} status={mentorship.status} />
    </div>
  );

  if (mentorship.status !== "active" || !mentorship.menteeId) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        {header}
        <Alert tone="info">{t("detail.notActive")}</Alert>
      </div>
    );
  }

  // Média da turma: os outros mentorados ativos da mesma turma (ou de todos, sem turma).
  const peers = (await listSpeakerMentorships(supabase, profile.id)).filter(
    (m) => m.status === "active" && m.menteeId && (m.group ?? null)?.toLocaleLowerCase() === (mentorship.group ?? null)?.toLocaleLowerCase(),
  );
  const [detail, peerSummaries] = await Promise.all([
    loadMenteeDetail(supabase, mentorship.menteeId),
    loadMenteeSummaries(
      supabase,
      peers.map((m) => m.menteeId!),
    ),
  ]);
  const average = peers.length > 1 ? groupRate([...peerSummaries.values()]) : null;

  const sessions = [...detail.summary.sessions].reverse();
  return (
    <div className="flex flex-col gap-6">
      {back}
      {header}
      <MenteeProgress summary={detail.summary} locale={lang} timeZone={profile.timeZone} groupRate={average} />

      <section className="flex flex-col gap-3" aria-labelledby="mentee-answers">
        <h2 id="mentee-answers" className="text-lg font-semibold">
          {t("detail.answersTitle")}
        </h2>
        {sessions.map((s) => {
          const answers = detail.answers.filter((a) => a.sessionId === s.sessionId);
          const survey = detail.survey.filter((a) => a.sessionId === s.sessionId);
          return (
            <details key={s.sessionId} className="group rounded-lg border bg-card">
              <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 max-md:min-h-11">
                <span className="font-medium">{s.title}</span>
                <span className="text-xs text-muted-foreground">{formatDate(s.date, profile.timeZone, lang)}</span>
              </summary>
              <div className="flex flex-col gap-4 border-t px-4 py-3">
                {answers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("detail.noAnswers")}</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {answers.map((a) => (
                      <li key={a.interactionId} className="flex flex-col gap-0.5 text-sm">
                        <span className="text-muted-foreground">
                          {a.question}
                          {a.topic ? <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">{a.topic}</span> : null}
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{a.answer ?? "—"}</span>
                          {a.correct !== null ? (
                            <Badge variant={a.correct ? "live" : "outline"}>{a.correct ? t("detail.correct") : t("detail.wrong")}</Badge>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {survey.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-sm font-semibold">{t("detail.surveyTitle")}</h3>
                    <ul className="flex flex-col gap-1.5 text-sm">
                      {survey.map((a, i) => (
                        <li key={i}>
                          <span className="text-muted-foreground">{a.question}: </span>
                          <span className="font-medium">{a.value}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </details>
          );
        })}
      </section>
    </div>
  );
}
