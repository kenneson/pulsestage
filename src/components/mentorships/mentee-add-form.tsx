"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createMentorshipAction, type MentorshipFormState } from "@/features/mentorships/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/misc";
import { PlusIcon } from "@/components/icons";

const initial: MentorshipFormState = {};

/** Cadastro de mentorado: gera o convite (o link aparece na lista). */
export function MenteeAddForm({ groups }: { groups: string[] }) {
  const t = useTranslations("mentorship.speaker");
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(createMentorshipAction, initial);

  useEffect(() => {
    if (!state.createdId) return;
    toast.success(t("created"));
    form.current?.reset();
    router.refresh();
  }, [state, router, t]);

  return (
    <form ref={form} action={action} className="flex flex-col gap-4">
      <Field>
        <Label htmlFor="mentee-name">{t("name")}</Label>
        <Input id="mentee-name" name="name" required maxLength={120} autoComplete="off" />
      </Field>
      <Field>
        <Label htmlFor="mentee-email">{t("email")}</Label>
        <Input id="mentee-email" name="email" type="email" maxLength={254} autoComplete="off" />
        <p className="text-xs text-muted-foreground">{t("emailHint")}</p>
      </Field>
      <Field>
        <Label htmlFor="mentee-group">{t("group")}</Label>
        <Input id="mentee-group" name="group" maxLength={60} list="mentee-groups" autoComplete="off" />
        <datalist id="mentee-groups">
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <p className="text-xs text-muted-foreground">{t("groupHint")}</p>
      </Field>
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Button type="submit" disabled={pending} className="max-md:h-11">
        <PlusIcon /> {pending ? t("adding") : t("add")}
      </Button>
    </form>
  );
}
