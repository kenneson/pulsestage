"use client";

import * as m from "motion/react-m";
import { Fraunces } from "next/font/google";
import { cn } from "@/lib/utils";
import { SPRING, STAGGER_S } from "@/components/motion/presets";
import type { DeckDesign, DesignedSlide, SlidePalette } from "@/lib/domain/slide-design";
import type { SlideIcon as SlideIconKey, SlideIconStyle } from "@/lib/domain/slide-icons";
import { SlideIcon } from "./slide-icon";

// Slide desenhado: uma tela 16:9 cujas medidas são frações da largura (cqw), então o mesmo slide serve
// ao telão, à sala ao vivo e às miniaturas. Só React e texto: nada de HTML vindo da IA.

// Serifa só nos títulos do tema "papel" (carregada só onde há slide desenhado).
const fraunces = Fraunces({ subsets: ["latin", "latin-ext"], variable: "--font-slide-serif", display: "swap" });

function paletteVars(p: SlidePalette): React.CSSProperties {
  return {
    "--s-bg": p.background,
    "--s-fg": p.foreground,
    "--s-muted": p.muted,
    "--s-line": p.line,
    "--s-surface": p.surface,
    "--s-accent": p.accent,
    "--s-on-accent": p.onAccent,
  } as React.CSSProperties;
}

/** Entrada em sequência só quando `animated` (telão); miniaturas e prévias ficam paradas. */
function Reveal({
  animated,
  index = 0,
  className,
  children,
}: {
  animated: boolean;
  index?: number;
  className?: string;
  children: React.ReactNode;
}) {
  if (!animated) return <div className={className}>{children}</div>;
  return (
    <m.div
      className={className}
      initial={{ opacity: 0, y: "1.2cqw" }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING.soft, delay: 0.08 + index * STAGGER_S * 2 }}
    >
      {children}
    </m.div>
  );
}

const TITLE = "font-display font-extrabold leading-[1.04] tracking-[-0.02em] text-balance";

function Title({ serif, className, children }: { serif: boolean; className?: string; children: React.ReactNode }) {
  return <h2 className={cn(TITLE, serif && "font-[family-name:var(--font-slide-serif)] font-semibold tracking-[-0.01em]", className)}>{children}</h2>;
}

/** Texto dos tópicos encolhe quando há muito conteúdo, para caber sem cortar. */
function bulletSize(items: readonly string[]): string {
  const chars = items.reduce((sum, item) => sum + item.length, 0);
  if (items.length <= 4 && chars < 240) return "text-[2.9cqw]";
  if (items.length <= 5 && chars < 420) return "text-[2.45cqw]";
  return "text-[2cqw]";
}

function Body({
  slide,
  palette,
  serif,
  animated,
  iconStyle,
}: {
  slide: DesignedSlide;
  palette: SlidePalette;
  serif: boolean;
  animated: boolean;
  iconStyle: SlideIconStyle;
}) {
  // Ícone do item no estilo do deck (ou nada, com "Sem ícones" ou sem ícone escolhido).
  const glyph = (name: SlideIconKey | undefined, className: string) =>
    name && iconStyle !== "none" ? <SlideIcon name={name} variant={iconStyle} className={className} /> : null;
  switch (slide.layout) {
    case "original":
      return null;

    case "cover":
      return palette.boldCover ? (
        // Assinatura "placa": campo na cor de destaque com a borda embutida.
        <div className="absolute inset-0 bg-[var(--s-accent)] p-[1.6cqw] text-[var(--s-on-accent)]">
          <div className="flex h-full flex-col justify-end gap-[1.6cqw] rounded-[1.4cqw] border-[0.32cqw] border-[var(--s-on-accent)] px-[5cqw] py-[4.5cqw]">
            <Reveal animated={animated}>
              <Title serif={serif} className="max-w-[80%] text-[6cqw]">{slide.title}</Title>
            </Reveal>
            {slide.subtitle ? (
              <Reveal animated={animated} index={1}>
                <p className="max-w-[70%] text-[2.3cqw] leading-snug opacity-90">{slide.subtitle}</p>
              </Reveal>
            ) : null}
            {slide.meta ? (
              <Reveal animated={animated} index={2}>
                <p className="mt-[1cqw] border-t-[0.2cqw] border-[var(--s-on-accent)]/40 pt-[1.4cqw] text-[1.6cqw] font-semibold">{slide.meta}</p>
              </Reveal>
            ) : null}
          </div>
        </div>
      ) : (
        <div
          className="absolute inset-0 flex flex-col justify-end gap-[1.6cqw] px-[6.5cqw] py-[6cqw]"
          style={{ background: `radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, ${palette.glow} 22%, ${palette.background}) 0%, ${palette.background} 60%)` }}
        >
          <Reveal animated={animated}>
            <span aria-hidden className="mb-[2.4cqw] block h-[0.5cqw] w-[9cqw] rounded-full bg-[var(--s-accent)]" />
            <Title serif={serif} className="max-w-[82%] text-[6cqw]">{slide.title}</Title>
          </Reveal>
          {slide.subtitle ? (
            <Reveal animated={animated} index={1}>
              <p className="max-w-[70%] text-[2.3cqw] leading-snug text-[var(--s-muted)]">{slide.subtitle}</p>
            </Reveal>
          ) : null}
          {slide.meta ? (
            <Reveal animated={animated} index={2}>
              <p className="text-[1.6cqw] font-semibold text-[var(--s-accent)]">{slide.meta}</p>
            </Reveal>
          ) : null}
        </div>
      );

    case "section":
      return (
        <div
          className={cn(
            "absolute inset-0 flex flex-col justify-center gap-[2cqw] px-[6.5cqw]",
            palette.boldCover && "bg-[var(--s-accent)] text-[var(--s-on-accent)]",
          )}
        >
          {/* Estação da linha de metrô: aqui começa uma parte (com o ícone da parte, se houver). */}
          {slide.icon && iconStyle !== "none" ? (
            <Reveal animated={animated}>
              {glyph(slide.icon, cn("size-[6cqw]", palette.boldCover ? "text-[var(--s-on-accent)]" : "text-[var(--s-accent)]"))}
            </Reveal>
          ) : null}
          <Reveal animated={animated} className="flex items-center gap-[1.2cqw]">
            <span
              aria-hidden
              className={cn(
                "size-[2.6cqw] rounded-full border-[0.6cqw]",
                palette.boldCover ? "border-[var(--s-on-accent)]" : "border-[var(--s-accent)]",
              )}
            />
            <span
              aria-hidden
              className={cn("h-[0.6cqw] w-[14cqw] rounded-full", palette.boldCover ? "bg-[var(--s-on-accent)]/50" : "bg-[var(--s-accent)]/50")}
            />
          </Reveal>
          <Reveal animated={animated} index={1}>
            <Title serif={serif} className="max-w-[80%] text-[5.4cqw]">{slide.title}</Title>
          </Reveal>
          {slide.subtitle ? (
            <Reveal animated={animated} index={2}>
              <p className={cn("max-w-[65%] text-[2.2cqw] leading-snug", palette.boldCover ? "opacity-90" : "text-[var(--s-muted)]")}>
                {slide.subtitle}
              </p>
            </Reveal>
          ) : null}
        </div>
      );

    case "bullets":
      return (
        <Frame title={slide.title} serif={serif} animated={animated}>
          <ul className={cn("flex flex-col gap-[0.75em] leading-snug", bulletSize(slide.bullets.map((b) => b.text)))}>
            {slide.bullets.map((bullet, i) => (
              <li key={i}>
                <Reveal animated={animated} index={i + 1} className="flex items-start gap-[0.6em]">
                  {bullet.icon && iconStyle !== "none" ? (
                    // Ícone num ladrilho com o tom do destaque, alinhado à primeira linha.
                    <span
                      aria-hidden
                      className="grid size-[1.5em] shrink-0 -translate-y-[0.12em] place-items-center rounded-[0.32em] text-[var(--s-accent)]"
                      style={{ background: `color-mix(in srgb, ${palette.accent} 14%, transparent)` }}
                    >
                      {glyph(bullet.icon, "size-[0.95em]")}
                    </span>
                  ) : (
                    <span aria-hidden className="mt-[0.55em] size-[0.45em] shrink-0 rounded-[0.08em] bg-[var(--s-accent)]" />
                  )}
                  <span>{bullet.text}</span>
                </Reveal>
              </li>
            ))}
          </ul>
        </Frame>
      );

    case "statement":
      return (
        <div className="absolute inset-0 flex flex-col justify-center gap-[2.4cqw] px-[8cqw]">
          <Reveal animated={animated}>
            <span aria-hidden className="block font-display text-[9cqw] font-extrabold leading-[0.6] text-[var(--s-accent)]">
              “
            </span>
          </Reveal>
          <Reveal animated={animated} index={1}>
            <p
              className={cn(
                "max-w-[88%] text-balance font-display font-bold leading-[1.15] tracking-[-0.01em]",
                slide.text.length > 140 ? "text-[3.3cqw]" : "text-[4.2cqw]",
                serif && "font-[family-name:var(--font-slide-serif)] font-medium",
              )}
            >
              {slide.text}
            </p>
          </Reveal>
          {slide.attribution ? (
            <Reveal animated={animated} index={2}>
              <p className="text-[1.9cqw] font-semibold text-[var(--s-muted)]">{slide.attribution}</p>
            </Reveal>
          ) : null}
        </div>
      );

    case "stats":
      return (
        <Frame title={slide.title} serif={serif} animated={animated} center={!slide.title}>
          <div className="grid gap-[2cqw]" style={{ gridTemplateColumns: `repeat(${slide.items.length}, minmax(0, 1fr))` }}>
            {slide.items.map((item, i) => (
              <Reveal
                key={i}
                animated={animated}
                index={i + 1}
                className="flex flex-col gap-[1cqw] rounded-[1.2cqw] border-[0.12cqw] border-[var(--s-line)] bg-[var(--s-surface)] px-[2.6cqw] py-[3cqw]"
              >
                {item.icon && iconStyle !== "none" ? (
                  <span
                    aria-hidden
                    className={cn(
                      "mb-[0.8cqw] grid place-items-center rounded-[0.8cqw] text-[var(--s-accent)]",
                      slide.items.length === 1 ? "size-[6.5cqw]" : "size-[4.4cqw]",
                    )}
                    style={{ background: `color-mix(in srgb, ${palette.accent} 14%, transparent)` }}
                  >
                    {glyph(item.icon, slide.items.length === 1 ? "size-[3.8cqw]" : "size-[2.6cqw]")}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "font-display font-extrabold leading-none tracking-[-0.03em] text-[var(--s-accent)] tabular-nums",
                    slide.items.length === 1 ? "text-[12cqw]" : slide.items.length >= 4 ? "text-[5.4cqw]" : "text-[7.4cqw]",
                  )}
                >
                  {item.value}
                </span>
                <span className={cn("leading-snug text-[var(--s-muted)]", slide.items.length === 1 ? "text-[2.8cqw]" : "text-[2.1cqw]")}>
                  {item.label}
                </span>
              </Reveal>
            ))}
          </div>
        </Frame>
      );

    case "columns":
      return (
        <Frame title={slide.title} serif={serif} animated={animated}>
          <div className={cn("grid gap-[2.4cqw]", slide.columns.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {slide.columns.map((column, i) => (
              <Reveal key={i} animated={animated} index={i + 1} className="flex flex-col gap-[1.2cqw] border-t-[0.35cqw] border-[var(--s-accent)] pt-[1.6cqw]">
                <h3 className="flex items-center gap-[1cqw] font-display text-[2.8cqw] font-bold leading-tight">
                  {glyph(column.icon, "size-[1.15em] text-[var(--s-accent)]")}
                  {column.heading}
                </h3>
                <ul className="flex flex-col gap-[1cqw] text-[2.2cqw] leading-snug text-[var(--s-muted)]">
                  {column.bullets.map((bullet, j) => (
                    <li key={j}>{bullet}</li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </Frame>
      );

    case "steps": {
      const withIcons = iconStyle !== "none" && slide.steps.some((step) => step.icon);
      return (
        <Frame title={slide.title} serif={serif} animated={animated}>
          {/* Linha de metrô: cada passo é uma estação. */}
          <ol className="relative grid gap-[1.6cqw]" style={{ gridTemplateColumns: `repeat(${slide.steps.length}, minmax(0, 1fr))` }}>
            {/* A linha liga a primeira à última estação (não passa da última), no centro delas. */}
            <span
              aria-hidden
              className={cn("absolute h-[0.55cqw] rounded-full bg-[var(--s-accent)]", withIcons ? "left-[2.5cqw] top-[2.22cqw]" : "left-[1.6cqw] top-[1.32cqw]")}
              style={{ right: `calc((100% - ${slide.steps.length - 1} * 1.6cqw) / ${slide.steps.length} - ${withIcons ? 2.5 : 1.6}cqw)` }}
            />
            {slide.steps.map((step, i) => (
              <li key={i} className="relative">
                <Reveal animated={animated} index={i + 1} className="flex flex-col gap-[1.1cqw]">
                  {/* Estação: com ícone, ele vai dentro (a ordem já está na linha); sem ícone, o número. */}
                  <span
                    aria-hidden
                    className={cn(
                      "grid place-items-center rounded-full border-[0.55cqw] border-[var(--s-accent)] bg-[var(--s-bg)] font-display font-extrabold text-[var(--s-accent)]",
                      withIcons ? "size-[5cqw]" : "size-[3.2cqw] text-[1.4cqw]",
                    )}
                  >
                    {step.icon && iconStyle !== "none" ? glyph(step.icon, "size-[2.5cqw]") : withIcons ? <span className="text-[1.8cqw]">{i + 1}</span> : i + 1}
                  </span>
                  <h3 className="mt-[0.4cqw] font-display text-[2.6cqw] font-bold leading-tight">{step.heading}</h3>
                  {step.text ? <p className="text-[2cqw] leading-snug text-[var(--s-muted)]">{step.text}</p> : null}
                </Reveal>
              </li>
            ))}
          </ol>
        </Frame>
      );
    }
  }
}

/** Slide de conteúdo: título em cima com um traço de destaque, conteúdo embaixo. */
function Frame({
  title,
  serif,
  animated,
  center = false,
  children,
}: {
  title?: string;
  serif: boolean;
  animated: boolean;
  center?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("absolute inset-0 flex flex-col gap-[3cqw] px-[6.5cqw] py-[5cqw]", center && "justify-center")}>
      {title ? (
        <Reveal animated={animated}>
          <Title serif={serif} className="max-w-[90%] text-[4.2cqw]">{title}</Title>
          <span aria-hidden className="mt-[1.6cqw] block h-[0.4cqw] w-[7cqw] rounded-full bg-[var(--s-accent)]" />
        </Reveal>
      ) : null}
      {/* O conteúdo ocupa o meio do espaço que sobra (um pouco acima do centro), sem deixar o rodapé vazio. */}
      <div className={cn("flex min-h-0 flex-col", !center && "flex-1 justify-center pb-[3cqw]")}>{children}</div>
    </div>
  );
}

export function DesignedSlideView({
  slide,
  design,
  originalUrl,
  alt,
  animated = false,
  className,
}: {
  slide: DesignedSlide;
  design: Pick<DeckDesign, "palette" | "serif" | "iconStyle">;
  /** imagem da página: usada no layout "original" */
  originalUrl?: string;
  alt: string;
  animated?: boolean;
  className?: string;
}) {
  const { palette, serif } = design;
  return (
    <div
      role="img"
      aria-label={alt}
      className={cn(
        "@container relative aspect-video w-full overflow-hidden bg-[var(--s-bg)] text-[var(--s-fg)] [&_*]:[font-synthesis:none]",
        fraunces.variable,
        className,
      )}
      style={paletteVars(palette)}
    >
      {slide.layout === "original" ? (
        originalUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Storage, já em 1920 px
          <img src={originalUrl} alt="" className="absolute inset-0 size-full object-contain" />
        ) : null
      ) : (
        <Body slide={slide} palette={palette} serif={serif} animated={animated} iconStyle={design.iconStyle} />
      )}
    </div>
  );
}
