import type { SlideIcon as SlideIconKey, SlideIconStyle } from "@/lib/domain/slide-icons";
import { cn } from "@/lib/utils";
import { SLIDE_ICON_SVGS } from "./slide-icons.generated";

/**
 * Ícone do vocabulário dos slides no estilo do deck (Lucide = traço, Material = preenchido).
 * O SVG vem do arquivo gerado a partir dos pacotes oficiais (nunca de texto da IA ou do usuário):
 * a IA só escolhe a chave, validada pelo domínio.
 */
export function SlideIcon({ name, variant, className }: { name: SlideIconKey; variant: Exclude<SlideIconStyle, "none">; className?: string }) {
  const svg = SLIDE_ICON_SVGS[name]?.[variant];
  if (!svg) return null;
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={cn("shrink-0", className)}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
