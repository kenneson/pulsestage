import { slideArtUrl, slidePeepUrl, type SlideArt, type SlideArtStyle } from "@/lib/domain/slide-art";
import { SLIDE_PEEPS } from "./slide-peeps.generated";
import { cn } from "@/lib/utils";
import { SLIDE_ART_MATERIAL } from "./slide-art-material.generated";

/**
 * Miniatura de uma ilustração nos seletores: 3D e plano mostram o SVG do Fluent Emoji; Material mostra o símbolo
 * num círculo com a cor de ação do painel (no slide, a composição usa as cores do tema).
 */
export function ArtThumb({ art, variant, className }: { art: SlideArt; variant: Exclude<SlideArtStyle, "none">; className?: string }) {
  if (variant === "peeps") {
    // eslint-disable-next-line @next/next/no-img-element -- SVG estático (traço em currentColor: preto na miniatura)
    return <img src={slidePeepUrl(SLIDE_PEEPS[art])} alt="" aria-hidden loading="lazy" className={cn("rounded-full bg-white", className)} />;
  }
  if (variant === "material") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className={cn("text-primary", className)}>
        <circle cx="12" cy="12" r="12" fill="currentColor" fillOpacity={0.14} />
        <svg
          x="5"
          y="5"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          // SVG estático gerado em build a partir dos Material Symbols
          dangerouslySetInnerHTML={{ __html: SLIDE_ART_MATERIAL[art] ?? "" }}
        />
      </svg>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- SVG estático pequeno
  return <img src={slideArtUrl(variant, art)} alt="" aria-hidden loading="lazy" className={className} />;
}
