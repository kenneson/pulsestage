import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { StageDemo } from "@/components/landing/stage-demo";
import { ReportPreview } from "@/components/landing/report-preview";
import { JoinCodeForm } from "@/components/join-code-form";
import { TYPE_PAPER, TypeTag } from "@/components/interaction-type-tag";
import {
  BarChartIcon,
  GiftIcon,
  GlobeIcon,
  MessageQuestionIcon,
  PresentationIcon,
  QrCodeIcon,
  ShieldIcon,
  SparklesIcon,
} from "@/components/icons";
import { MAX_PARTICIPANTS_PER_SESSION } from "@/lib/domain/session";
import { TYPE_GROUPS } from "@/lib/domain/type-groups";
import { formatInt } from "@/lib/format";
import { IntlProvider } from "@/i18n/provider";
import { getPublicHref, localeAlternates, ogLocale } from "@/i18n/seo";

// Placa de sinalização: a página diz para onde ir em um segundo. Textos em messages/<idioma>/landing.json;
// aqui ficam a ordem, as cores e os dados de exemplo.

const STOPS = ["create", "join", "result"] as const;

// Diretório de quem usa: uma cor de linha por público.
const AUDIENCES = [
  { id: "universities", line: "bg-chart-2" },
  { id: "schools", line: "bg-highlight" },
  { id: "companies", line: "bg-primary" },
] as const;

const EXTRAS = [
  { id: "slides", icon: PresentationIcon },
  { id: "questions", icon: MessageQuestionIcon },
  { id: "raffle", icon: GiftIcon },
  { id: "ai", icon: SparklesIcon },
  { id: "languages", icon: GlobeIcon },
  { id: "safe", icon: ShieldIcon },
] as const;

const FAQ = ["app", "price", "slides", "schools", "capacity", "data"] as const;

/** Seta de placa (cheia, de haste grossa). Aponta para cima; gire com `rotate-90` para a direita. */
function SignArrow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn("shrink-0", className)} fill="currentColor">
      <path d="M12 1.5 22 11.5h-6.25V22.5h-7.5V11.5H2Z" />
    </svg>
  );
}

/** Placa verde de orientação: campo verde com a borda branca embutida, como na estrada. */
function Placa({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("placa-plate rounded-[20px] bg-placa p-[7px] text-placa-foreground max-sm:rounded-[16px] max-sm:p-[5px]", className)}>
      <div className="placa-plate-inner rounded-[14px] border-[3px] border-placa-foreground max-sm:rounded-[12px]">{children}</div>
    </div>
  );
}

function SectionHeading({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <h2 className="font-display text-[clamp(1.9rem,3.4vw,2.9rem)] font-extrabold leading-[1.05] tracking-[-0.02em] text-balance">
        {title}
      </h2>
      {lead ? <p className="text-lg leading-relaxed text-muted-foreground">{lead}</p> : null}
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.meta");
  const [alternates, locale] = await Promise.all([localeAlternates("/"), ogLocale()]);
  return {
    title: { absolute: t("title") },
    description: t("description"),
    alternates,
    openGraph: { type: "website", siteName: "PulseStage", title: t("title"), description: t("description"), locale },
  };
}

export default async function Home() {
  const [t, tDomain, locale, href] = await Promise.all([
    getTranslations("landing"),
    getTranslations("domain"),
    getLocale(),
    getPublicHref(),
  ]);
  const maxParticipants = formatInt(MAX_PARTICIPANTS_PER_SESSION, locale);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 max-sm:gap-2 md:px-6">
          <Logo className="shrink-0" />
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#como-funciona" className={cn(buttonVariants({ variant: "ghost" }), "hidden md:inline-flex")}>
              {t("nav.howItWorks")}
            </a>
            <a href="#para-quem" className={cn(buttonVariants({ variant: "ghost" }), "hidden lg:inline-flex")}>
              {t("nav.audiences")}
            </a>
            <a href="#recursos" className={cn(buttonVariants({ variant: "ghost" }), "hidden md:inline-flex")}>
              {t("nav.features")}
            </a>
            {/* No celular o idioma fica só no rodapé: marca, tema e "Criar conta" cabem em 360 px. */}
            <LocaleSwitcher compact className="max-sm:hidden" />
            <ThemeToggle />
            <Link href={href("/login")} className={cn(buttonVariants({ variant: "ghost" }), "hidden sm:inline-flex")}>
              {t("nav.signIn")}
            </Link>
            <Link href={href("/signup")} className={buttonVariants()}>
              <span className="sm:hidden">{t("nav.signUpShort")}</span>
              <span className="hidden sm:inline">{t("nav.signUp")}</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        {/* A placa: manchete e as duas saídas (criar a sessão e entrar com o código). */}
        <section className="mx-auto w-full max-w-6xl px-4 pt-6 md:px-6 md:pt-8">
          <Placa>
            <div className="flex flex-col gap-7 px-6 py-8 max-sm:px-4 max-sm:py-6 sm:px-10 sm:py-11 lg:px-14 lg:py-14">
              <h1 className="max-w-[17ch] font-display text-[clamp(2.3rem,5.6vw,4.9rem)] font-extrabold leading-[1.02] tracking-[-0.02em] text-balance">
                {t("hero.title")}
              </h1>
              <p className="max-w-[52ch] text-lg leading-relaxed text-placa-muted sm:text-xl">{t("hero.lead")}</p>

              <div className="placa-rule grid gap-6 border-t-[3px] border-placa-foreground pt-7 dark:border-t md:grid-cols-[1.1fr_1fr] md:gap-0">
                {/* Saída principal: segue em frente. */}
                <div className="flex flex-col gap-3 md:pr-8">
                  <Link
                    id="hero-cta"
                    href={href("/signup")}
                    className="group inline-flex min-h-16 w-fit items-center gap-4 rounded-[12px] bg-white px-5 py-3 font-display text-xl font-extrabold text-placa transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50 max-sm:w-full max-sm:text-lg"
                  >
                    <SignArrow className="size-7 transition-transform duration-200 ease-out group-hover:-translate-y-0.5" />
                    {t("hero.cta")}
                  </Link>
                  <p className="text-sm text-placa-muted">
                    {t("hero.ctaNote")}{" "}
                    <Link href={href("/login")} className="font-semibold text-placa-foreground underline underline-offset-4 max-md:inline-block max-md:py-2">
                      {t("hero.signIn")}
                    </Link>
                  </p>
                </div>
                {/* Saída para quem veio participar: o código da tela. */}
                <div className="placa-rule flex flex-col gap-3 max-md:border-t-[3px] max-md:border-placa-foreground max-md:pt-6 md:border-l-[3px] md:border-placa-foreground md:pl-8 dark:max-md:border-t dark:md:border-l">
                  <p className="flex items-center gap-3 font-display text-lg font-bold leading-snug">
                    <SignArrow className="size-6 rotate-90" />
                    {t("hero.joinLabel")}
                  </p>
                  <JoinCodeForm tone="sign" />
                </div>
              </div>
            </div>
          </Placa>

          <div className="mx-auto mt-12 w-full max-w-4xl max-sm:mt-8">
            {/* A área landing não vai ao navegador por padrão: o palco (cliente) recebe só o que usa. */}
            <IntlProvider namespaces={["common", "domain", "landing"]}>
              <StageDemo />
            </IntlProvider>
          </div>
        </section>

        {/* Como funciona: uma linha com três paradas (a ordem importa). */}
        <section id="como-funciona" className="mt-16 border-t md:mt-24">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-20 md:px-6 md:py-24">
            <SectionHeading title={t("howItWorks.title")} lead={t("howItWorks.lead")} />
            <ol className="relative grid gap-12 md:grid-cols-3 md:gap-8">
              <span
                aria-hidden
                className="absolute bottom-6 left-[13px] top-6 w-[6px] rounded-full bg-primary md:bottom-auto md:left-6 md:right-6 md:top-[13px] md:h-[6px] md:w-auto"
              />
              {STOPS.map((stop, index) => (
                <li key={stop} className="relative flex flex-col gap-3 pl-14 md:pl-0 md:pt-16">
                  <span
                    aria-hidden
                    className="absolute left-0 top-0 grid size-8 place-items-center rounded-full border-[6px] border-primary bg-background font-display text-sm font-extrabold"
                  >
                    {index + 1}
                  </span>
                  <h3 className="font-display text-2xl font-extrabold leading-tight">{t(`howItWorks.${stop}.title`)}</h3>
                  <p className="max-w-[40ch] leading-relaxed text-muted-foreground">{t(`howItWorks.${stop}.text`)}</p>
                  {stop === "create" ? (
                    <div className="mt-2 flex flex-wrap gap-1.5" aria-hidden>
                      <TypeTag type="multiple_choice" />
                      <TypeTag type="word_cloud" />
                      <TypeTag type="quiz" />
                    </div>
                  ) : stop === "join" ? (
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-2.5 rounded-[10px] border-2 border-foreground px-3 py-1.5">
                        <QrCodeIcon width={22} height={22} />
                        <span className="font-display text-xl font-extrabold tracking-[0.12em]">IA2026</span>
                      </span>
                      <span className="text-sm text-muted-foreground">{t("howItWorks.join.noApp")}</span>
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center gap-3" aria-hidden>
                      <span className="flex w-28 flex-col gap-1">
                        <span className="h-2 w-full rounded-full bg-chart-1" />
                        <span className="h-2 w-3/4 rounded-full bg-chart-2" />
                        <span className="h-2 w-1/2 rounded-full bg-chart-3" />
                      </span>
                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <BarChartIcon />
                        {t("howItWorks.result.report")}
                      </span>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Para quem: um diretório, como o painel de um prédio. */}
        <section id="para-quem" className="border-t bg-muted/60">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-20 md:px-6 md:py-24">
            <SectionHeading title={t("audiences.title")} />
            <dl className="divide-y border-y-2 border-foreground">
              {AUDIENCES.map((audience) => (
                <div key={audience.id} className="grid gap-2 py-6 md:grid-cols-[minmax(0,22rem)_1fr] md:items-baseline md:gap-10">
                  <dt className="flex items-center gap-3 font-display text-xl font-extrabold">
                    <span aria-hidden className={cn("size-4 shrink-0 rounded-[4px]", audience.line)} />
                    {t(`audiences.${audience.id}.who`)}
                  </dt>
                  <dd className="max-w-[60ch] text-lg leading-relaxed text-muted-foreground max-md:pl-7">
                    {t(`audiences.${audience.id}.text`)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Recursos: os tipos de pergunta como linhas e estações; o resto numa lista curta. */}
        <section id="recursos" className="border-t">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-20 md:px-6 md:py-24">
            <SectionHeading title={t("features.title")} lead={t("features.lead")} />
            <div className="flex flex-col divide-y border-y">
              {TYPE_GROUPS.map((group) => (
                <div key={group.id} className="grid gap-4 py-6 md:grid-cols-[12rem_1fr] md:items-center md:gap-8">
                  <h3 className="font-display text-lg font-extrabold">{t(`features.groups.${group.id}`)}</h3>
                  {/* A linha passa por trás das estações (no computador); os rótulos a cobrem com o fundo da página. */}
                  <ol className="relative flex flex-wrap gap-x-7 gap-y-3 lg:w-fit lg:flex-nowrap lg:before:absolute lg:before:left-2 lg:before:right-0 lg:before:top-1/2 lg:before:h-[4px] lg:before:-translate-y-1/2 lg:before:rounded-full lg:before:bg-foreground">
                    {group.types.map((type) => (
                      <li key={type} className="relative flex items-center gap-2.5 lg:bg-background lg:pr-3">
                        <span aria-hidden className={cn("size-4 shrink-0 rounded-full border-[3px] border-foreground", TYPE_PAPER[type])} />
                        <span className="font-medium">{tDomain(`interactionTypes.${type}.label`)}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
            <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {EXTRAS.map((extra) => (
                <li key={extra.id} className="flex gap-4">
                  <extra.icon width={22} height={22} className="mt-0.5 shrink-0 text-primary" />
                  <div className="flex flex-col gap-1">
                    <h3 className="font-display text-lg font-extrabold leading-snug">{t(`features.extras.${extra.id}.title`)}</h3>
                    <p className="leading-relaxed text-muted-foreground">{t(`features.extras.${extra.id}.text`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Depois da aula: o relatório. */}
        <section className="border-t bg-muted/60">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-20 md:px-6 md:py-24 lg:grid-cols-[2fr_3fr] lg:gap-16">
            <div className="flex flex-col gap-5">
              <SectionHeading title={t("report.title")} lead={t("report.lead")} />
              <p className="text-sm leading-relaxed text-muted-foreground">{t("report.note")}</p>
            </div>
            <ReportPreview />
          </div>
        </section>

        {/* Perguntas frequentes. */}
        <section className="border-t">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-20 md:px-6 md:py-24 lg:grid-cols-[2fr_3fr] lg:gap-16">
            <SectionHeading title={t("faq.title")} />
            <div className="flex flex-col divide-y border-y-2 border-foreground">
              {FAQ.map((item) => (
                <details key={item} className="group py-1 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-display text-lg font-bold leading-snug">
                    {t(`faq.items.${item}.q`)}
                    <SignArrow className="size-5 rotate-180 text-primary transition-transform duration-200 ease-out group-open:rotate-0" />
                  </summary>
                  <p className="mb-4 max-w-[62ch] leading-relaxed text-muted-foreground">
                    {item === "capacity" ? t("faq.items.capacity.a", { max: maxParticipants }) : t(`faq.items.${item}.a`)}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Chamada final: outra placa. */}
        <section className="border-t">
          <div className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6 md:py-24">
            <Placa>
              <div className="flex flex-col gap-6 px-6 py-10 max-sm:px-4 max-sm:py-8 sm:px-10 lg:px-14 lg:py-14">
                <h2 className="max-w-[18ch] font-display text-[clamp(2.2rem,5vw,4.25rem)] font-extrabold leading-[1.02] tracking-[-0.02em] text-balance">
                  {t("cta.title")}
                </h2>
                <p className="max-w-xl text-lg leading-relaxed text-placa-muted">{t("cta.lead")}</p>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:flex-col max-sm:items-stretch">
                  <Link
                    href={href("/signup")}
                    className="group inline-flex min-h-16 items-center gap-4 rounded-[12px] bg-white px-5 py-3 font-display text-xl font-extrabold text-placa transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50 max-sm:text-lg"
                  >
                    <SignArrow className="size-7 transition-transform duration-200 ease-out group-hover:-translate-y-0.5" />
                    {t("cta.primary")}
                  </Link>
                  <Link href={href("/login")} className="font-semibold underline underline-offset-4 max-sm:py-2 max-sm:text-center">
                    {t("cta.signIn")}
                  </Link>
                </div>
              </div>
            </Placa>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted-foreground max-sm:pb-[max(env(safe-area-inset-bottom),1.5rem)] md:px-6">
          <span>{t("footer.tagline")}</span>
          <span className="flex flex-wrap items-center gap-4 max-sm:gap-x-5 max-sm:gap-y-0">
            <Link href={href("/palestrantes")} className="underline-offset-4 hover:text-foreground hover:underline max-sm:py-3">
              {t("footer.findSpeaker")}
            </Link>
            <Link href={href("/privacidade")} className="underline-offset-4 hover:text-foreground hover:underline max-sm:py-3">
              {t("footer.privacy")}
            </Link>
            <LocaleSwitcher />
          </span>
        </div>
      </footer>
    </div>
  );
}
