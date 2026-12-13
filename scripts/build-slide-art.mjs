// Gera public/slide-art/{3d,flat}/{chave}.svg com as ilustrações do vocabulário dos slides, tiradas do
// Microsoft Fluent Emoji (MIT) via Iconify. Arquivos estáticos: o navegador baixa só as que aparecem.
// Uso: npm run art:slides
import { createRequire } from "node:module";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { SLIDE_ART_MAP } from "./slide-art.map.mjs";
import { SLIDE_ART_MATERIAL_MAP } from "./slide-art-material.map.mjs";

const require = createRequire(import.meta.url);
const sets = {
  "3d": require("@iconify-json/fluent-emoji/icons.json"),
  flat: require("@iconify-json/fluent-emoji-flat/icons.json"),
};
const root = new URL("../public/slide-art/", import.meta.url);

function svg(set, name) {
  const icon = set.icons[name] ?? (set.aliases?.[name] ? set.icons[set.aliases[name].parent] : undefined);
  if (!icon) throw new Error(`Ilustração não encontrada: ${name}`);
  const w = icon.width ?? set.width ?? 32;
  const h = icon.height ?? set.height ?? 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${icon.body}</svg>\n`;
}

rmSync(root, { recursive: true, force: true });
for (const [style, set] of Object.entries(sets)) {
  const dir = new URL(`${style}/`, root);
  mkdirSync(dir, { recursive: true });
  for (const [key, name] of Object.entries(SLIDE_ART_MAP)) writeFileSync(new URL(`${key}.svg`, dir), svg(set, name));
}
writeFileSync(
  new URL("LICENSE.txt", root),
  "Ilustrações: Microsoft Fluent Emoji (https://github.com/microsoft/fluentui-emoji), MIT License,\nCopyright (c) Microsoft Corporation. Geradas por scripts/build-slide-art.mjs.\n",
);
// Estilo "Material": o símbolo vai no centro de uma composição desenhada no app com as cores do tema, então
// sai como dado (SVG interno do símbolo), não como arquivo.
const material = require("@iconify-json/material-symbols/icons.json");
const symbol = (name) => {
  for (const n of [`${name}-rounded`, name]) {
    const icon = material.icons[n] ?? (material.aliases?.[n] ? material.icons[material.aliases[n].parent] : undefined);
    if (icon) return icon.body;
  }
  throw new Error(`Material Symbol não encontrado: ${name}`);
};
const entries = Object.keys(SLIDE_ART_MAP).map((key) => {
  const name = SLIDE_ART_MATERIAL_MAP[key];
  if (!name) throw new Error(`Sem símbolo Material para: ${key}`);
  return `  ${JSON.stringify(key)}: ${JSON.stringify(symbol(name))},`;
});
writeFileSync(
  new URL("../src/components/slides/slide-art-material.generated.ts", import.meta.url),
  `// Gerado por scripts/build-slide-art.mjs (npm run art:slides). Não edite à mão.
// Material Symbols (Google, Apache 2.0), arredondado e preenchido, via Iconify. SVG interno de 24×24 (currentColor).
export const SLIDE_ART_MATERIAL: Record<string, string> = {
${entries.join("\n")}
};
`,
);
console.log(`${Object.keys(SLIDE_ART_MAP).length} ilustrações × ${Object.keys(sets).length + 1} estilos (3D, plano e Material).`);
