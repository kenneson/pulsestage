import type { InteractionType } from "./interactions.ts";

// Os 12 tipos em grupos (escolha de tipo no painel e linhas de recursos na landing; a ordem dentro do grupo
// é a de uso mais comum). Fica fora de componentes "use client" para também servir a Server Components.
export const TYPE_GROUPS = [
  { id: "opinion", types: ["multiple_choice", "rating", "ranking", "points_100", "matrix_2x2"] },
  { id: "open", types: ["word_cloud", "open_text", "pin_image"] },
  { id: "competition", types: ["quiz", "quiz_text", "guess_number"] },
  { id: "content", types: ["content"] },
] as const satisfies readonly { id: string; types: readonly InteractionType[] }[];

export type TypeGroupId = (typeof TYPE_GROUPS)[number]["id"];

// Tipo novo sem grupo não compila (some da escolha de tipo).
type Ungrouped = Exclude<InteractionType, (typeof TYPE_GROUPS)[number]["types"][number]>;
const everyTypeGrouped: [Ungrouped] extends [never] ? true : false = true;
void everyTypeGrouped;
