"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import * as m from "motion/react-m";
import { Fraunces } from "next/font/google";
import { cn } from "@/lib/utils";
import { SPRING, STAGGER_S } from "@/components/motion/presets";
import { statsLayout, type DeckDesign, type DesignedSlide, type SlidePalette } from "@/lib/domain/slide-design";
import type { SlideIcon as SlideIconKey, SlideIconStyle } from "@/lib/domain/slide-icons";
import { SlideIcon } from "./slide-icon";
import { slideArtUrl, slidePeepUrl, type SlideArt, type SlideArtStyle } from "@/lib/domain/slide-art";
import { SLIDE_ART_MATERIAL } from "./slide-art-material.generated";
import { SLIDE_PEEPS } from "./slide-peeps.generated";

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

// Título encolhe com o tamanho do texto (um título de 90 caracteres não cabe no tamanho de um de 20).
function coverTitleSize(title: string): string {
  return title.length > 60 ? "text-[4.4cqw]" : title.length > 35 ? "text-[5.2cqw]" : "text-[6cqw]";
}
function sectionTitleSize(title: string): string {
  return title.length > 60 ? "text-[4.2cqw]" : title.length > 35 ? "text-[4.8cqw]" : "text-[5.4cqw]";
}
function frameTitleSize(title: string): string {
  return title.length > 60 ? "text-[3.2cqw]" : title.length > 40 ? "text-[3.7cqw]" : "text-[4.2cqw]";
}

/**
 * Encaixe: se o conteúdo passar da borda do slide (texto longo, muitos itens), reduz tudo junto (CSS `zoom`) em
 * passos de 6% até caber, no mínimo 55%. Os layouts transbordam só para baixo (`justify-*-safe`), então a altura
 * rolável mede o excesso. Refaz quando as fontes terminam de carregar (a métrica muda).
 */
function useFitZoom(deps: readonly unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const fit = () => {
      let zoom = 1;
      box.style.zoom = "1";
      // Folga de 1,5% da altura: a entrada animada desloca os itens um pouco para baixo no começo.
      const slack = box.clientHeight * 0.015;
      const overflows = () => box.scrollHeight > box.clientHeight + slack || box.scrollWidth > box.clientWidth + 1;
      while (overflows() && zoom > 0.55) {
        zoom = Math.round((zoom - 0.06) * 100) / 100;
        box.style.zoom = String(zoom);
      }
    };
    fit();
    let alive = true;
    void document.fonts?.ready.then(() => alive && fit());
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- o encaixe depende só do conteúdo e do estilo do slide
  }, deps);
  return ref;
}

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
  artStyle,
}: {
  slide: DesignedSlide;
  palette: SlidePalette;
  serif: boolean;
  animated: boolean;
  iconStyle: SlideIconStyle;
  artStyle: SlideArtStyle;
}) {
  // Ilustração ao lado do texto (capa, seção, frase e tópicos): o texto fica na parte esquerda.
  const artKey = "art" in slide && slide.art && artStyle !== "none" ? slide.art : null;
  const art = artKey && artStyle !== "none" ? { key: artKey, style: artStyle } : null;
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
          <div className="relative flex h-full flex-col justify-end-safe gap-[1.6cqw] rounded-[1.4cqw] border-[0.32cqw] border-[var(--s-on-accent)] px-[5cqw] py-[4.5cqw]">
            {art ? <ArtFigure art={art} palette={palette} onAccent animated={animated} className="right-[4cqw] top-[42%] size-[28cqw]" /> : null}
            <Reveal animated={animated}>
              <Title serif={serif} className={cn(coverTitleSize(slide.title), art ? "max-w-[58%]" : "max-w-[80%]")}>{slide.title}</Title>
            </Reveal>
            {slide.subtitle ? (
              <Reveal animated={animated} index={1}>
                <p className={cn("text-[2.3cqw] leading-snug opacity-90", art ? "max-w-[55%]" : "max-w-[70%]")}>{slide.subtitle}</p>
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
          className="absolute inset-0 flex flex-col justify-end-safe gap-[1.6cqw] px-[6.5cqw] py-[6cqw]"
          style={{ background: `radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, ${palette.glow} 22%, ${palette.background}) 0%, ${palette.background} 60%)` }}
        >
          {art ? <ArtFigure art={art} palette={palette} animated={animated} className="right-[7cqw] top-1/2 size-[30cqw]" /> : null}
          <Reveal animated={animated}>
            <span aria-hidden className="mb-[2.4cqw] block h-[0.5cqw] w-[9cqw] rounded-full bg-[var(--s-accent)]" />
            <Title serif={serif} className={cn(coverTitleSize(slide.title), art ? "max-w-[56%]" : "max-w-[82%]")}>{slide.title}</Title>
          </Reveal>
          {slide.subtitle ? (
            <Reveal animated={animated} index={1}>
              <p className={cn("text-[2.3cqw] leading-snug text-[var(--s-muted)]", art ? "max-w-[55%]" : "max-w-[70%]")}>{slide.subtitle}</p>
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
            "absolute inset-0 flex flex-col justify-center-safe gap-[2cqw] px-[6.5cqw] py-[5cqw]",
            palette.boldCover && "bg-[var(--s-accent)] text-[var(--s-on-accent)]",
          )}
        >
          {art ? <ArtFigure art={art} palette={palette} onAccent={palette.boldCover} animated={animated} className="right-[8cqw] top-1/2 size-[26cqw]" /> : null}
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
            <Title serif={serif} className={cn(sectionTitleSize(slide.title), art ? "max-w-[58%]" : "max-w-[80%]")}>{slide.title}</Title>
          </Reveal>
          {slide.subtitle ? (
            <Reveal animated={animated} index={2}>
              <p className={cn("text-[2.2cqw] leading-snug", art ? "max-w-[55%]" : "max-w-[65%]", palette.boldCover ? "opacity-90" : "text-[var(--s-muted)]")}>
                {slide.subtitle}
              </p>
            </Reveal>
          ) : null}
        </div>
      );

    case "bullets":
      return (
        <Frame title={slide.title} serif={serif} animated={animated} art={art ? <ArtFigure art={art} palette={palette} animated={animated} className="right-[6.5cqw] top-[58%] size-[22cqw]" /> : null}>
          <ul className={cn("flex flex-col gap-[0.75em] leading-snug", art && "max-w-[62%]", bulletSize(slide.bullets.map((b) => b.text)))}>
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
        <div className="absolute inset-0 flex flex-col justify-center-safe gap-[2.4cqw] px-[8cqw] py-[5cqw]">
          {art ? <ArtFigure art={art} palette={palette} animated={animated} className="right-[7cqw] top-1/2 size-[24cqw]" /> : null}
          <Reveal animated={animated}>
            <span aria-hidden className="block font-display text-[9cqw] font-extrabold leading-[0.6] text-[var(--s-accent)]">
              “
            </span>
          </Reveal>
          <Reveal animated={animated} index={1}>
            <p
              className={cn(
                "text-balance font-display font-bold leading-[1.15] tracking-[-0.01em]",
                art ? "max-w-[60%]" : "max-w-[88%]",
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

    case "stats": {
      // Mesmo tamanho para todos, o maior que cabe numa linha (o domínio calcula; 4 longos viram 2×2 deitado).
      const withIcons = iconStyle !== "none" && slide.items.some((item) => item.icon);
      const { columns, valueCqw, compact } = statsLayout(
        slide.items.map((item) => item.value),
        withIcons,
      );
      const single = slide.items.length === 1;
      const iconTile = (name: SlideIconKey | undefined) =>
        withIcons ? (
          // Sem ícone neste item, o espaço fica reservado: os números se alinham entre os cartões.
          <span
            aria-hidden
            className={cn(
              "grid shrink-0 place-items-center rounded-[0.8cqw] text-[var(--s-accent)]",
              single ? "size-[6.5cqw]" : compact ? "size-[5cqw]" : "size-[4.4cqw]",
              !compact && "mb-[0.8cqw]",
            )}
            style={name ? { background: `color-mix(in srgb, ${palette.accent} 14%, transparent)` } : undefined}
          >
            {name ? glyph(name, single ? "size-[3.8cqw]" : compact ? "size-[2.9cqw]" : "size-[2.6cqw]") : null}
          </span>
        ) : null;
      return (
        <Frame title={slide.title} serif={serif} animated={animated} center={!slide.title}>
          <div
            className={cn("grid", compact ? "gap-[1.6cqw]" : "gap-[2cqw]")}
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {slide.items.map((item, i) => (
              <Reveal
                key={i}
                animated={animated}
                index={i + 1}
                className={cn(
                  "flex rounded-[1.2cqw] border-[0.12cqw] border-[var(--s-line)] bg-[var(--s-surface)] px-[2.6cqw]",
                  compact ? "flex-row items-center gap-[2cqw] py-[2cqw]" : "flex-col gap-[1cqw] py-[3cqw]",
                )}
              >
                {iconTile(item.icon)}
                <span className={cn("flex min-w-0 flex-col", compact ? "gap-[0.7cqw]" : "gap-[1cqw]")}>
                  <span
                    className="whitespace-nowrap font-display font-extrabold leading-none tracking-[-0.03em] text-[var(--s-accent)] tabular-nums"
                    style={{ fontSize: `${valueCqw}cqw` }}
                  >
                    {item.value}
                  </span>
                  <span className={cn("text-pretty leading-snug text-[var(--s-muted)]", single ? "text-[2.8cqw]" : "text-[2.1cqw]")}>
                    {item.label}
                  </span>
                </span>
              </Reveal>
            ))}
          </div>
        </Frame>
      );
    }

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

/**
 * Ilustração do slide, à direita, centralizada no ponto dado pela classe. 3D e plano: SVG estático do Fluent
 * Emoji (MIT). Material: composição desenhada aqui com as cores do tema (círculos de fundo, cartão e o Material
 * Symbol no centro). No telão entra com uma mola leve; nas prévias fica parada.
 */
function ArtFigure({
  art,
  palette,
  onAccent = false,
  animated,
  className,
}: {
  art: { key: SlideArt; style: Exclude<SlideArtStyle, "none"> };
  palette: SlidePalette;
  /** sobre o campo na cor de destaque (capa e seção do tema Placa): as cores se invertem */
  onAccent?: boolean;
  animated: boolean;
  className: string;
}) {
  const base = cn("pointer-events-none absolute -translate-y-1/2", className);
  const motionProps = animated
    ? { initial: { opacity: 0, scale: 0.85 }, animate: { opacity: 1, scale: 1 }, transition: { ...SPRING.soft, delay: 0.18 } }
    : {};
  if (art.style === "peeps") {
    const content = <PeepScene art={art.key} palette={palette} onAccent={onAccent} />;
    return animated ? (
      <m.div className={base} {...motionProps}>
        {content}
      </m.div>
    ) : (
      <div className={base}>{content}</div>
    );
  }
  if (art.style === "material") {
    const ink = onAccent ? palette.onAccent : palette.accent;
    const card = onAccent ? palette.onAccent : palette.background;

    const content = (
      <svg viewBox="0 0 200 200" className="size-full overflow-visible" aria-hidden>
        <circle cx="104" cy="104" r="88" fill={ink} fillOpacity={0.12} />
        <circle cx="160" cy="44" r="20" fill={ink} fillOpacity={0.22} />
        <circle cx="36" cy="156" r="9" fill={ink} fillOpacity={0.35} />
        <circle cx="44" cy="52" r="10" fill="none" stroke={ink} strokeOpacity={0.35} strokeWidth="4" />
        <rect x="150" y="150" width="22" height="22" rx="6" fill={ink} fillOpacity={0.28} transform="rotate(18 161 161)" />
        <rect x="50" y="50" width="104" height="104" rx="32" fill={card} style={{ filter: "drop-shadow(0 6px 14px rgb(0 0 0 / 0.16))" }} />
        <svg
          x="66"
          y="66"
          width="72"
          height="72"
          viewBox="0 0 24 24"
          color={palette.accent}
          // SVG estático gerado em build a partir dos Material Symbols (nunca texto da IA ou do usuário)
          dangerouslySetInnerHTML={{ __html: SLIDE_ART_MATERIAL[art.key] ?? "" }}
        />
      </svg>
    );
    return animated ? (
      <m.div className={base} {...motionProps}>
        {content}
      </m.div>
    ) : (
      <div className={base}>{content}</div>
    );
  }
  const img = cn(base, "object-contain drop-shadow-[0_1.2cqw_1.6cqw_rgb(0_0_0/0.14)]");
  if (!animated) {
    // eslint-disable-next-line @next/next/no-img-element -- SVG estático pequeno, sem otimização de imagem
    return <img src={slideArtUrl(art.style, art.key)} alt="" aria-hidden className={img} />;
  }
  return <m.img src={slideArtUrl(art.style, art.key)} alt="" aria-hidden className={img} {...motionProps} />;
}

// SVG dos personagens (arquivos estáticos nossos), lido uma vez por página e reaproveitado entre slides.
const peepCache = new Map<string, Promise<string>>();
function loadPeep(peep: string): Promise<string> {
  let pending = peepCache.get(peep);
  if (!pending) {
    pending = fetch(slidePeepUrl(peep))
      .then((r) => (r.ok ? r.text() : ""))
      .catch(() => "");
    peepCache.set(peep, pending);
  }
  return pending;
}

function usePeep(peep: string): string | null {
  const [svg, setSvg] = useState<{ peep: string; markup: string } | null>(null);
  useEffect(() => {
    let alive = true;
    void loadPeep(peep).then((markup) => {
      if (alive) setSvg({ peep, markup });
    });
    return () => {
      alive = false;
    };
  }, [peep]);
  return svg?.peep === peep ? svg.markup : null;
}

/**
 * Estilo "Pessoas": personagem do Open Peeps de corpo inteiro (traço na cor do texto, roupa no fundo do tema), um
 * círculo suave atrás e um selo com o símbolo do assunto ao lado, como uma cena.
 */
function PeepScene({ art, palette, onAccent }: { art: SlideArt; palette: SlidePalette; onAccent: boolean }) {
  const peep = SLIDE_PEEPS[art];
  const markup = usePeep(peep);
  const ink = onAccent ? palette.onAccent : palette.accent;
  const badge = onAccent ? palette.onAccent : palette.accent;
  const badgeIcon = onAccent ? palette.accent : palette.onAccent;
  return (
    <div className="relative size-full">
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <circle cx="100" cy="112" r="84" fill={ink} fillOpacity={0.14} />
        <circle cx="30" cy="160" r="8" fill={ink} fillOpacity={0.35} />
        <circle cx="172" cy="150" r="5" fill={ink} fillOpacity={0.45} />
      </svg>
      {markup ? (
        <div
          aria-hidden
          className="absolute inset-x-[14%] bottom-[2%] top-[4%] [&>svg]:size-full"
          style={{ color: onAccent ? palette.foreground : palette.foreground, ["--peep-fill" as string]: onAccent ? "#ffffff" : palette.background }}
          // SVG estático gerado em build a partir do Open Peeps (nunca texto da IA ou do usuário)
          dangerouslySetInnerHTML={{ __html: markup }}
        />
      ) : null}
      <svg viewBox="0 0 48 48" className="absolute right-[2%] top-[6%] size-[28%]" aria-hidden style={{ filter: "drop-shadow(0 4px 8px rgb(0 0 0 / 0.18))" }}>
        <circle cx="24" cy="24" r="22" fill={badge} />
        <svg
          x="11"
          y="11"
          width="26"
          height="26"
          viewBox="0 0 24 24"
          color={badgeIcon}
          // SVG estático gerado em build a partir dos Material Symbols
          dangerouslySetInnerHTML={{ __html: SLIDE_ART_MATERIAL[art] ?? "" }}
        />
      </svg>
    </div>
  );
}

/** Slide de conteúdo: título em cima com um traço de destaque, conteúdo embaixo. */
function Frame({
  title,
  serif,
  animated,
  center = false,
  art = null,
  children,
}: {
  title?: string;
  serif: boolean;
  animated: boolean;
  center?: boolean;
  /** ilustração posicionada à direita (o conteúdo fica mais estreito) */
  art?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("absolute inset-0 flex flex-col gap-[3cqw] px-[6.5cqw] py-[5cqw]", center && "justify-center-safe")}>
      {art}
      {title ? (
        <Reveal animated={animated}>
          <Title serif={serif} className={cn("max-w-[90%]", frameTitleSize(title))}>{title}</Title>
          <span aria-hidden className="mt-[1.6cqw] block h-[0.4cqw] w-[7cqw] rounded-full bg-[var(--s-accent)]" />
        </Reveal>
      ) : null}
      {/* O conteúdo ocupa o meio do espaço que sobra (um pouco acima do centro), sem deixar o rodapé vazio. */}
      <div className={cn("flex flex-col", !center && "flex-1 justify-center-safe pb-[3cqw]")}>{children}</div>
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
  design: Pick<DeckDesign, "palette" | "serif" | "iconStyle" | "artStyle">;
  /** imagem da página: usada no layout "original" */
  originalUrl?: string;
  alt: string;
  animated?: boolean;
  className?: string;
}) {
  const { palette, serif } = design;
  const fitRef = useFitZoom([slide, serif, design.iconStyle, design.artStyle]);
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
        <div ref={fitRef} className="absolute inset-0 overflow-hidden">
          <Body slide={slide} palette={palette} serif={serif} animated={animated} iconStyle={design.iconStyle} artStyle={design.artStyle} />
        </div>
      )}
    </div>
  );
}
