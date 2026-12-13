import { z } from "zod";

// Ícones dos slides desenhados. Regra pura (sem I/O). A IA escolhe pela chave (palavra em inglês, estável);
// cada chave tem o desenho no Lucide (traço) e no Material Symbols (preenchido), gerado por
// `npm run icons:slides` a partir de scripts/slide-icons.map.mjs (mantenha as duas listas iguais).

export const SLIDE_ICONS = [
  "trending-up", "trending-down", "chart-bar", "chart-pie", "chart-line", "target", "flag", "rocket", "lightbulb",
  "sparkles", "brain", "bot", "users", "user", "handshake", "headset", "chat", "megaphone", "phone", "mail",
  "calendar", "clock", "timer", "hourglass", "money", "wallet", "credit-card", "cart", "store", "building",
  "factory", "briefcase", "globe", "map-pin", "map", "compass", "truck", "plane", "home", "school", "book",
  "presentation", "code", "cloud", "database", "server", "cpu", "smartphone", "laptop", "wifi", "link", "lock",
  "shield", "key", "settings", "wrench", "puzzle", "layers", "workflow", "cycle", "check", "cross", "alert",
  "info", "question", "star", "heart", "thumbs-up", "trophy", "award", "medal", "leaf", "recycle", "zap",
  "sun", "heart-pulse", "stethoscope", "scale", "file", "checklist", "search", "filter", "eye", "camera",
  "video", "mic", "image", "bell", "gift", "gauge", "percent", "sliders", "arrow-right", "share", "download",
  "upload", "dollar-up", "palette", "pen", "inbox",
] as const;
export type SlideIcon = (typeof SLIDE_ICONS)[number];

export const slideIconSchema = z.enum(SLIDE_ICONS);

/** Estilo dos ícones no deck: traço (Lucide), preenchido (Material) ou sem ícones. */
export const SLIDE_ICON_STYLES = ["lucide", "material", "none"] as const;
export type SlideIconStyle = (typeof SLIDE_ICON_STYLES)[number];

export function isSlideIcon(value: unknown): value is SlideIcon {
  return typeof value === "string" && (SLIDE_ICONS as readonly string[]).includes(value);
}

/** Chave válida ou undefined (a IA pode inventar nomes: o que não está no vocabulário some). */
export function toSlideIcon(value: unknown): SlideIcon | undefined {
  if (typeof value !== "string") return undefined;
  const key = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  return isSlideIcon(key) ? key : undefined;
}
