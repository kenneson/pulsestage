// Limite da versão desenhada por speaker: páginas pedidas à IA numa janela de tempo. Regra pura (sem I/O).
// Um deck de 300 slides cabe duas vezes por hora; gerar de novo um slide conta uma página.

export const DESIGN_WINDOW_MS = 60 * 60 * 1000;
export const DESIGN_PAGES_PER_WINDOW = 600;

/** `history`: instantes (ms) de cada página já pedida. Devolve se cabe e o histórico atualizado. */
export function allowDesignPages(
  history: readonly number[],
  pages: number,
  now: number,
): { allowed: boolean; history: number[] } {
  const recent = history.filter((at) => now - at < DESIGN_WINDOW_MS);
  if (recent.length + pages > DESIGN_PAGES_PER_WINDOW) return { allowed: false, history: recent };
  return { allowed: true, history: [...recent, ...Array.from({ length: pages }, () => now)] };
}
