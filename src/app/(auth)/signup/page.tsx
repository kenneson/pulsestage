import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignUpForm } from "@/components/auth/auth-forms";
import { getPublicHref, localeAlternates } from "@/i18n/seo";
import { safeNextPath } from "@/lib/action-result";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signup");
  return { title: t("metaTitle"), alternates: await localeAlternates("/signup") };
}

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const href = await getPublicHref();
  const safeNext = next ? safeNextPath(next) : undefined;
  const withNext = (path: string) => (safeNext ? `${path}?next=${encodeURIComponent(safeNext)}` : path);
  return <SignUpForm loginHref={withNext(href("/login"))} privacyHref={href("/privacidade")} next={safeNext} />;
}
