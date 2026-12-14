"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { joinSessionAction, type JoinFormState } from "@/features/participant/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/misc";
import { AVATARS } from "@/lib/domain/gamification";
import { localizedPath } from "@/lib/domain/locale";
import type { PublicTeam } from "@/lib/domain/participant-answers";
import { TeamSwatch } from "./team-badge";

const initial: JoinFormState = {};

/** `teams`: equipes da sessão (vazio quando a sessão não usa equipes). */
export function JoinForm({
  code,
  teams = [],
  mentee = null,
  menteeLoginHref = null,
}: {
  code: string;
  teams?: PublicTeam[];
  /** mentorado logado com vínculo ativo com o dono da sessão */
  mentee?: { name: string; speakerName: string | null } | null;
  /** sem login, quando o dono da sessão tem mentorados: link para entrar na conta */
  menteeLoginHref?: string | null;
}) {
  const [state, action, pending] = useActionState(joinSessionAction.bind(null, code), initial);
  const t = useTranslations("participant.joinForm");
  const tDomain = useTranslations("domain");
  // A política abre no idioma da sessão, o mesmo destes botões.
  const privacyHref = localizedPath(useLocale(), "/privacidade");
  const privacyLink = (chunks: React.ReactNode) => (
    <Link href={privacyHref} target="_blank" className="underline hover:text-foreground">
      {chunks}
    </Link>
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      {mentee ? (
        <div className="flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2.5 text-sm">
          <p>{t("menteeNotice", { name: mentee.name, speaker: mentee.speakerName ?? t("menteeSpeakerFallback") })}</p>
          <label className="flex items-center gap-2 text-xs text-muted-foreground max-md:min-h-11 max-md:gap-3">
            <input type="checkbox" name="as_mentee" value="off" className="size-4 max-md:size-5 max-md:shrink-0" />
            <span>{t("joinAsGuest")}</span>
          </label>
        </div>
      ) : null}
      <Field>
        <Label htmlFor="name">{t("nameLabel")}</Label>
        <Input
          id="name"
          name="name"
          maxLength={60}
          autoComplete="given-name"
          placeholder={t("namePlaceholder")}
          defaultValue={mentee ? mentee.name.slice(0, 60) : undefined}
        />
        <p className="text-xs text-muted-foreground">{t("nameHint")}</p>
      </Field>

      {/* Faixa de uma linha com rolagem lateral: a grade de 3 linhas empurrava "Participar" para baixo da dobra. */}
      <fieldset className="flex min-w-0 flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">{t("avatarLegend")}</legend>
        <div className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 py-1.5 max-md:-mx-4 max-md:scroll-px-4 max-md:px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {AVATARS.map((avatar) => (
            // `relative`: o rádio `sr-only` é absoluto; sem um ancestral posicionado, ele escapava da faixa
            // rolável e alargava a página (972 px no celular, 1468 px no computador).
            <label key={avatar.key} title={tDomain(`avatars.${avatar.key}`)} className="relative shrink-0 cursor-pointer snap-start">
              <input type="radio" name="avatar" value={avatar.key} className="peer sr-only" aria-label={tDomain(`avatars.${avatar.key}`)} />
              <span
                aria-hidden
                className="grid size-12 place-items-center rounded-xl border-2 border-border text-2xl leading-none transition-[transform,border-color] peer-checked:scale-110 peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:ring-2 peer-focus-visible:ring-ring hover:border-primary/40"
              >
                {avatar.emoji}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {teams.length > 0 ? (
        <fieldset className="flex min-w-0 flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">{t("teamLegend")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {teams.map((team) => (
              <label key={team.id} className="relative cursor-pointer">
                <input type="radio" name="team" value={team.id} className="peer sr-only" />
                <span className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-border px-3 py-2 text-sm font-medium transition-colors peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring hover:border-primary/40">
                  <TeamSwatch color={team.color} />
                  <span className="min-w-0 break-words">{team.name}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("teamHint")}</p>
        </fieldset>
      ) : null}

      <details className="rounded-lg border px-3 py-2 text-sm max-md:py-0">
        <summary className="cursor-pointer font-medium max-md:py-3">{t("materialSummary")}</summary>
        <div className="mt-3 flex flex-col gap-3 max-md:mt-0 max-md:pb-3">
          <Field>
            <Label htmlFor="email">{t("email")}</Label>
            <Input id="email" name="email" type="email" autoComplete="email" maxLength={254} />
          </Field>
          <Field>
            <Label htmlFor="phone">{t("phone")}</Label>
            <Input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={32} />
          </Field>
          <label className="flex items-start gap-2 text-xs text-muted-foreground max-md:gap-3 max-md:py-1">
            <input type="checkbox" name="consent" className="mt-0.5 size-4 max-md:size-5 max-md:shrink-0" />
            <span>{t.rich("consent", { link: privacyLink })}</span>
          </label>
        </div>
      </details>

      {state.error ? <Alert>{state.error}</Alert> : null}
      <Button type="submit" size="xl" disabled={pending}>
        {pending ? t("submitting") : t("submit")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">{t.rich("terms", { link: privacyLink })}</p>
      {menteeLoginHref ? (
        <Link href={menteeLoginHref} className="text-center text-xs font-medium text-primary hover:underline max-md:py-2">
          {t("menteeLogin")}
        </Link>
      ) : null}
    </form>
  );
}
