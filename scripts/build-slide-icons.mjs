// Gera src/components/slides/slide-icons.generated.ts com o SVG dos ícones do vocabulário dos slides, tirados
// dos pacotes oficiais (Iconify: Lucide e Material Symbols). Só os ~100 ícones usados entram no app.
// Uso: npm run icons:slides
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { SLIDE_ICON_MAP } from "./slide-icons.map.mjs";

const require = createRequire(import.meta.url);
const lucide = require("@iconify-json/lucide/icons.json");
const material = require("@iconify-json/material-symbols/icons.json");

function body(set, names) {
  for (const name of names) {
    const icon = set.icons[name] ?? (set.aliases?.[name] ? set.icons[set.aliases[name].parent] : undefined);
    if (icon) return icon.body;
  }
  throw new Error(`Ícone não encontrado: ${names.join(", ")}`);
}

const entries = Object.entries(SLIDE_ICON_MAP).map(([key, [lucideName, materialName]]) => {
  const l = body(lucide, [lucideName]);
  // Material: arredondado e preenchido (combina com a Overpass); sem a variante, o padrão.
  const m = body(material, [`${materialName}-rounded`, materialName]);
  return `  ${JSON.stringify(key)}: { lucide: ${JSON.stringify(l)}, material: ${JSON.stringify(m)} },`;
});

const out = `// Gerado por scripts/build-slide-icons.mjs (npm run icons:slides). Não edite à mão.
// Lucide (ISC) e Material Symbols (Apache 2.0), via Iconify. SVG de 24×24, cor por currentColor.
export const SLIDE_ICON_SVGS: Record<string, { lucide: string; material: string }> = {
${entries.join("\n")}
};
`;
writeFileSync(new URL("../src/components/slides/slide-icons.generated.ts", import.meta.url), out);
console.log(`${entries.length} ícones gerados.`);
