// Gera public/slide-peeps/{personagem}.svg (estilo "Pessoas" das ilustrações dos slides) a partir do Open Peeps
// (Pablo Stanley, CC0) com as peças do pacote react-peeps (MIT). O traço sai em currentColor e o preenchimento
// numa variável CSS: o app embute o SVG no slide e as cores seguem o tema.
// Uso: npm run peeps:slides
import { createRequire } from "node:module";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { PEEP_PRESETS, SLIDE_PEEPS_MAP } from "./slide-peeps.map.mjs";

const require = createRequire(import.meta.url);
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const Peep = require("react-peeps").default;

const STROKE = "#000001";
const FILL = "#FFFFFE";
const PAD = 40;
const root = new URL("../public/slide-peeps/", import.meta.url);

rmSync(root, { recursive: true, force: true });
mkdirSync(root, { recursive: true });
for (const [name, { box, ...parts }] of Object.entries(PEEP_PRESETS)) {
  const markup = renderToStaticMarkup(React.createElement(Peep, { ...parts, strokeColor: STROKE, backgroundColor: FILL }));
  const inner = markup
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "")
    .replaceAll(`fill="${STROKE}"`, 'fill="currentColor"')
    .replaceAll(`fill="${FILL}"`, 'style="fill:var(--peep-fill,#fff)"');
  if (inner.includes(STROKE) || inner.includes(FILL)) throw new Error(`Cor não trocada em ${name}`);
  const [x, y, w, h] = box;
  const viewBox = `${x - PAD} ${y - PAD} ${w + PAD * 2} ${h + PAD * 2}`;
  writeFileSync(new URL(`${name}.svg`, root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inner}</svg>\n`);
}
writeFileSync(
  new URL("LICENSE.txt", root),
  "Personagens: Open Peeps, de Pablo Stanley (https://www.openpeeps.com), CC0. Peças do pacote react-peeps\n(https://github.com/CeamKrier/react-peeps), MIT License, Copyright (c) 2020-present Emre Çakır.\nGerados por scripts/build-slide-peeps.mjs.\n",
);
// Qual personagem vai em cada ilustração (o app escolhe o arquivo pela chave).
writeFileSync(
  new URL("../src/components/slides/slide-peeps.generated.ts", import.meta.url),
  `// Gerado por scripts/build-slide-peeps.mjs (npm run peeps:slides). Não edite à mão.\nimport type { SlideArt } from "@/lib/domain/slide-art";\n\nexport const SLIDE_PEEPS: Record<SlideArt, string> = ${JSON.stringify(SLIDE_PEEPS_MAP, null, 2)};\n`,
);
console.log(`${Object.keys(PEEP_PRESETS).length} personagens em public/slide-peeps/`);
