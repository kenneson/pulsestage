"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import { TimeZoneInput } from "./time-zone-input";
import { signInAction, signInWithGoogleAction, signUpAction, type AuthFormState } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

const initial: AuthFormState = {};

function GoogleSubmit() {
  const t = useTranslations("auth.google");
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="outline" disabled={pending} className="w-full">
      <svg viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" />
        <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.7-4.9h-4v3.1C3.3 21.4 7.3 24 12 24z" />
        <path fill="#FBBC05" d="M5.3 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.6.4-2.4V6.5h-4C.5 8.2 0 10 0 12s.5 3.8 1.3 5.5l4-3.1z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.3 2.6 1.3 6.5l4 3.1c1-2.8 3.6-4.8 6.7-4.8z" />
      </svg>
      {pending ? t("redirecting") : t("continue")}
    </Button>
  );
}

/** Formulário próprio: não pode ficar dentro do form de e-mail/senha. */
function GoogleSignIn({ next, account }: { next?: string; account?: string }) {
  const t = useTranslations("auth.google");
  return (
    <>
      <form action={signInWithGoogleAction}>
        {next ? <input type="hidden" name="next" value={next} /> : null}
        {account ? <input type="hidden" name="account" value={account} /> : null}
        <TimeZoneInput />
        <GoogleSubmit />
      </form>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t("orEmail")}
        <span className="h-px flex-1 bg-border" />
      </div>
    </>
  );
}

/** `signupHref`: link do cadastro já com o prefixo de idioma da página (getPublicHref no servidor). */
export function LoginForm({ next, notice, signupHref }: { next?: string; notice?: string; signupHref: string }) {
  const t = useTranslations("auth.login");
  const [state, action, pending] = useActionState(signInAction, initial);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <GoogleSignIn next={next} />
        <form action={action} className="grid gap-4">
          {next ? <input type="hidden" name="next" value={next} /> : null}
          {notice ? <Alert tone="info">{notice}</Alert> : null}
          <Field>
            <Label htmlFor="email">{t("email")}</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </Field>
          <Field>
            <Label htmlFor="password">{t("password")}</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </Field>
          {state.error ? <Alert>{state.error}</Alert> : null}
          <Button type="submit" disabled={pending} className="w-full">
            {pending ? t("submitting") : t("submit")}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {t.rich("noAccount", {
              link: (chunks) => (
                <Link href={signupHref} className="font-medium text-primary hover:underline max-md:py-2.5">
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

/** Links já com o prefixo de idioma da página (getPublicHref no servidor). */
export function SignUpForm({ loginHref, privacyHref, next }: { loginHref: string; privacyHref: string; next?: string }) {
  const t = useTranslations("auth.signup");
  // Convite de mentoria: a conta é de participante, sem perguntar. Senão, a pessoa escolhe.
  const invited = next?.startsWith("/mentoria/") ?? false;
  const [account, setAccount] = useState<"speaker" | "member">(invited ? "member" : "speaker");
  const [state, action, pending] = useActionState(signUpAction, initial);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {state.message ? (
          <Alert tone="success">{state.message}</Alert>
        ) : (
          <div className="grid gap-4">
            {invited ? null : (
              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">{t("accountLegend")}</legend>
                {(["speaker", "member"] as const).map((id) => (
                  <label
                    key={id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/40 max-md:min-h-11",
                      account === id ? "border-primary bg-primary/5" : "hover:border-foreground/30",
                    )}
                  >
                    <input
                      type="radio"
                      name="account-choice"
                      value={id}
                      checked={account === id}
                      onChange={() => setAccount(id)}
                      className="mt-0.5 size-4 shrink-0 accent-primary"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{t(`accounts.${id}.title`)}</span>
                      <span className="text-xs text-muted-foreground">{t(`accounts.${id}.hint`)}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            <GoogleSignIn next={next} account={account} />
            <form action={action} className="grid gap-4">
              <TimeZoneInput />
              {next ? <input type="hidden" name="next" value={next} /> : null}
              <input type="hidden" name="account" value={account} />
              <Field>
                <Label htmlFor="name">{t("name")}</Label>
                <Input id="name" name="name" autoComplete="name" required maxLength={120} />
              </Field>
              <Field>
                <Label htmlFor="email">{t("email")}</Label>
                <Input id="email" name="email" type="email" autoComplete="email" required />
              </Field>
              <Field>
                <Label htmlFor="password">{t("password")}</Label>
                <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
                <p className="text-xs text-muted-foreground">{t("passwordHint")}</p>
              </Field>
              {state.error ? <Alert>{state.error}</Alert> : null}
              <Button type="submit" disabled={pending} className="w-full">
                {pending ? t("submitting") : t("submit")}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                {t.rich("privacy", {
                  link: (chunks) => (
                    <Link href={privacyHref} className="underline hover:text-foreground">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
              <p className="text-center text-sm text-muted-foreground">
                {t.rich("hasAccount", {
                  link: (chunks) => (
                    <Link href={loginHref} className="font-medium text-primary hover:underline max-md:py-2.5">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            </form>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
