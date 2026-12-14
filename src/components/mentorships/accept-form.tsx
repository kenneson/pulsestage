"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { acceptMentorshipAction, type AcceptState } from "@/features/mentorships/actions";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";

const initial: AcceptState = {};

/** Aceite do convite: confirma a idade e aceita (o texto acima lista o que será compartilhado). */
export function AcceptMentorshipForm({ token }: { token: string }) {
  const t = useTranslations("mentorship.invite");
  const [state, action, pending] = useActionState(acceptMentorshipAction.bind(null, token), initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex items-start gap-2 text-sm max-md:min-h-11 max-md:items-center max-md:gap-3">
        <input type="checkbox" name="adult" required className="mt-0.5 size-4 shrink-0 accent-primary max-md:mt-0 max-md:size-5" />
        <span>{t("adult")}</span>
      </label>
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? t("accepting") : t("accept")}
      </Button>
    </form>
  );
}
