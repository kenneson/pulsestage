import { getTranslations } from "next-intl/server";
import type { MenteeSummary } from "@/lib/domain/mentorship";
import type { Locale } from "@/lib/domain/locale";
import { formatDate } from "@/lib/datetime";
import { formatInt, formatPercent } from "@/lib/format";
import { StatCard } from "@/components/dashboard/stat-card";

/** Números, evolução por tema e sessões de uma pessoa (usado pelo palestrante e pelo próprio mentorado). */
export async function MenteeProgress({
  summary,
  locale,
  timeZone,
  groupRate = null,
}: {
  summary: MenteeSummary;
  locale: Locale;
  timeZone: string;
  /** média de acerto da turma (só na visão do palestrante) */
  groupRate?: number | null;
}) {
  const t = await getTranslations("mentorship");
  return (
    <div className="flex flex-col gap-6">
      <div className="stagger-in grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("stats.sessions")} value={formatInt(summary.sessions.length, locale)} />
        <StatCard label={t("stats.answered")} value={formatInt(summary.answered, locale)} />
        <StatCard
          label={t("stats.quizRate")}
          value={formatPercent(summary.rate)}
          hint={groupRate !== null ? t("stats.groupCompare", { rate: formatPercent(groupRate) }) : undefined}
        />
        <StatCard label={t("stats.points")} value={formatInt(summary.points, locale)} />
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="mentee-topics">
        <h2 id="mentee-topics" className="text-lg font-semibold">
          {t("stats.topics")}
        </h2>
        {summary.topics.length === 0 ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{t("stats.topicsEmpty")}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {summary.topics.map((topic) => (
              <li key={topic.topic} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">{topic.topic}</span>
                  <span className="text-sm text-muted-foreground">
                    {formatPercent(topic.rate)} · {t("stats.topicLine", { correct: topic.correct, total: topic.total })}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(topic.rate * 100)}%` }} />
                </div>
                {/* Acerto em cada sessão, da mais antiga para a mais recente. */}
                <ol className="flex flex-wrap gap-1.5">
                  {topic.timeline.map((point) => (
                    <li key={point.sessionId} className="rounded bg-muted px-1.5 py-0.5 font-display text-xs tabular-nums">
                      {formatDate(point.date, timeZone, locale)}: {formatPercent(point.rate)}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="mentee-sessions">
        <h2 id="mentee-sessions" className="text-lg font-semibold">
          {t("stats.sessionsTitle")}
        </h2>
        {summary.sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("stats.noSessions")}</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-lg border">
            {[...summary.sessions].reverse().map((s) => (
              <li key={s.sessionId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{s.title}</span>
                  <span className="text-xs text-muted-foreground">{formatDate(s.date, timeZone, locale)}</span>
                </span>
                <span className="flex gap-4 text-sm text-muted-foreground tabular-nums">
                  <span>
                    {t("stats.answered")}: {formatInt(s.answered, locale)}
                  </span>
                  <span>
                    {t("stats.quizRate")}: {s.quizTotal > 0 ? formatPercent(s.quizCorrect / s.quizTotal) : t("stats.noQuiz")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
