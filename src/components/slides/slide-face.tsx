"use client";

import { slideTexts, type DeckDesign } from "@/lib/domain/slide-design";
import { cn } from "@/lib/utils";
import { DesignedSlideView } from "./designed-slide";

/**
 * Um slide do deck: a versão desenhada (quando a sessão usa uma) ou a imagem da página.
 * `fit`: ocupa o espaço disponível mantendo 16:9 (telão); sem `fit`, a largura do pai (miniaturas, sala ao vivo).
 */
export function SlideFace({
  index,
  url,
  design,
  alt,
  animated = false,
  fit = false,
  className,
  imageClassName,
}: {
  index: number;
  url: string | undefined;
  design: DeckDesign | null;
  alt: string;
  animated?: boolean;
  fit?: boolean;
  className?: string;
  imageClassName?: string;
}) {
  const slide = design?.slides[index];
  if (!design || !slide || slide.layout === "original") {
    if (!url) return null;
    // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Storage, já em 1920 px
    return <img src={url} alt={alt} className={imageClassName} />;
  }
  // Texto alternativo: o rótulo de quem chama ("Slide 3") e os textos do slide desenhado.
  const label = alt ? `${alt}: ${slideTexts(slide).join(". ")}` : slideTexts(slide).join(". ");
  const view = <DesignedSlideView key={index} slide={slide} design={design} originalUrl={url} alt={label} animated={animated} className={className} />;
  if (!fit) return view;
  // Maior 16:9 que cabe no espaço (largura limitada pela altura disponível).
  return (
    <div className="flex size-full items-center justify-center [container-type:size]">
      <div className={cn("w-[min(100cqw,177.78cqh)]")}>{view}</div>
    </div>
  );
}
