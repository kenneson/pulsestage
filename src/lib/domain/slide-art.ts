import { z } from "zod";

// Ilustrações dos slides desenhados. Regra pura (sem I/O). A IA escolhe pela chave; cada chave tem um SVG
// estático do Microsoft Fluent Emoji (MIT) em public/slide-art/{3d,flat}/ e um Material Symbol (Apache 2.0)
// para o estilo Material, gerados por `npm run art:slides` a partir de scripts/slide-art.map.mjs e
// scripts/slide-art-material.map.mjs (mantenha as listas iguais).

export const SLIDE_ART = [
  "rocket", "idea", "growth", "decline", "chart", "trophy", "target", "handshake", "team", "person", "raising-hand",
  "wave", "applause", "strength", "thumbs-up", "celebrate", "world", "map", "compass", "money", "bank", "card",
  "cart", "package", "truck", "plane", "office", "factory", "house", "calendar", "clock", "hourglass", "stopwatch",
  "school", "books", "teacher", "technologist", "laptop", "phone", "robot", "brain", "gear", "tools", "puzzle",
  "lock", "shield", "key", "link", "seedling", "recycle", "energy", "sun", "megaphone", "chat", "question",
  "check", "warning", "sparkles", "fire", "star", "gem", "search", "microscope", "health", "clipboard", "memo",
  "envelope", "finish", "mountain", "balance", "eyes", "gift",
] as const;
export type SlideArt = (typeof SLIDE_ART)[number];

export const slideArtSchema = z.enum(SLIDE_ART);

/**
 * Estilo das ilustrações no deck: Material (símbolo do Google numa composição com as cores do tema; padrão),
 * pessoas (Open Peeps, CC0, desenhadas à mão e pintadas com as cores do tema, com o símbolo do assunto ao lado),
 * 3D (Fluent, com volume e luz), plano (Fluent) ou nenhuma.
 */
export const SLIDE_ART_STYLES = ["material", "peeps", "3d", "flat", "none"] as const;
export type SlideArtStyle = (typeof SLIDE_ART_STYLES)[number];

export function isSlideArt(value: unknown): value is SlideArt {
  return typeof value === "string" && (SLIDE_ART as readonly string[]).includes(value);
}

/** Chave válida ou undefined (nome fora do vocabulário some). */
export function toSlideArt(value: unknown): SlideArt | undefined {
  if (typeof value !== "string") return undefined;
  const key = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  return isSlideArt(key) ? key : undefined;
}

/** Personagem do estilo "Pessoas" (arquivo em public/slide-peeps/, gerado por `npm run peeps:slides`). */
export function slidePeepUrl(peep: string): string {
  return `/slide-peeps/${peep}.svg`;
}

/** Caminho público do SVG (arquivo estático, baixado só quando a ilustração aparece). */
export function slideArtUrl(style: "3d" | "flat", art: SlideArt): string {
  return `/slide-art/${style}/${art}.svg`;
}
