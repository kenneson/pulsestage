---
name: PulseStage
description: "Placa de sinalização: interação ao vivo para aulas, palestras e treinamentos, clara como uma placa de orientação."
colors:
  background: "oklch(0.985 0.002 160)"
  foreground: "oklch(0.2 0.01 160)"
  card: "oklch(1 0 0)"
  primary: "oklch(0.47 0.13 152)"
  primary-foreground: "oklch(1 0 0)"
  placa: "oklch(0.47 0.13 152)"
  placa-foreground: "oklch(1 0 0)"
  placa-muted: "oklch(0.9 0.04 150)"
  muted: "oklch(0.955 0.004 160)"
  muted-foreground: "oklch(0.48 0.012 160)"
  accent: "oklch(0.95 0.008 155)"
  border: "oklch(0.89 0.006 160)"
  input: "oklch(0.82 0.008 160)"
  ring: "oklch(0.55 0.13 152)"
  destructive: "oklch(0.55 0.2 27)"
  standby: "oklch(0.78 0.15 70)"
  standby-foreground: "oklch(0.3 0.06 60)"
  highlight: "oklch(0.87 0.17 95)"
  highlight-foreground: "oklch(0.2 0.01 160)"
  chart-1: "oklch(0.47 0.13 152)"
  chart-2: "oklch(0.5 0.15 255)"
  chart-3: "oklch(0.62 0.17 45)"
  chart-4: "oklch(0.72 0.15 85)"
  rev-blue: "oklch(0.91 0.045 240)"
  rev-pink: "oklch(0.92 0.045 5)"
  rev-yellow: "oklch(0.95 0.08 100)"
  rev-green: "oklch(0.92 0.055 152)"
  rev-gold: "oklch(0.88 0.09 78)"
  rev-violet: "oklch(0.9 0.05 300)"
  rev-foreground: "oklch(0.22 0.012 260)"
  background-dark: "oklch(0.19 0 0)"
  foreground-dark: "oklch(0.96 0 0)"
  card-dark: "oklch(0.215 0 0)"
  muted-dark: "oklch(0.25 0 0)"
  muted-foreground-dark: "oklch(0.7 0 0)"
  primary-dark: "oklch(0.47 0.11 160)"
  primary-foreground-dark: "oklch(0.99 0 0)"
  primary-ink-dark: "oklch(0.78 0.14 162)"
  placa-dark: "oklch(0.215 0 0)"
  live-dark: "oklch(0.76 0.15 162)"
typography:
  display:
    fontFamily: "Overpass, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.3rem, 5.6vw, 4.9rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Overpass, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.9rem, 3.4vw, 2.9rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Overpass, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.2
  body:
    fontFamily: "Overpass, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  body-lead:
    fontFamily: "Overpass, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.625
  ui-label:
    fontFamily: "Overpass, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1
  code:
    fontFamily: "Overpass, ui-sans-serif, system-ui, sans-serif"
    fontSize: "6rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.16em"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  placa-inner: "14px"
  placa: "20px"
  full: "9999px"
spacing:
  gutter: "16px"
  gutter-md: "24px"
  section: "80px"
  section-md: "96px"
  container: "1152px"
  placa-inset: "7px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-placa-exit:
    backgroundColor: "{colors.card}"
    textColor: "{colors.placa}"
    typography: "{typography.title}"
    rounded: "{rounded.lg}"
    padding: "12px 20px"
    height: "64px"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "40px"
  placa:
    backgroundColor: "{colors.placa}"
    textColor: "{colors.placa-foreground}"
    rounded: "{rounded.placa}"
    padding: "{spacing.placa-inset}"
  type-tag:
    backgroundColor: "{colors.rev-blue}"
    textColor: "{colors.rev-foreground}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
---

# Design System: PulseStage

## Overview

**Creative North Star: "Placa de sinalização"**

A interface diz para onde ir em um segundo, como a placa verde de orientação na estrada ou a sinalização de um campus e de uma estação de metrô. Quem chega à landing vê uma placa: a manchete é o destino e as duas saídas são ações reais (criar a sessão em frente, entrar com o código à direita). Dentro do produto, a mesma clareza: um verde que só aparece onde há ação, tinta preta de sinalização sobre branco de placa, linhas de metrô para os caminhos em etapas.

O mundo é um sistema de comunicação pública, não um enfeite: setas de placa só quando apontam um destino, linhas só quando ligam estações reais (etapas da sessão, paradas do "Como funciona", tipos de pergunta), placa verde só onde mora a ação principal. O resto fica em silêncio. Rejeita o SaaS genérico (azul, cards brancos iguais, gradiente), o infantil, o corporativo frio e a página carregada.

No escuro (e no telão) o sistema vira preto neutro, com cara de produto premium (referências: Supabase, Linear, Resend): fundo sem matiz, cartões um tom acima, bordas sólidas discretas. A marca continua verde, mas fechada e precisa: botão principal em esmeralda escuro com texto branco e um fio esmeralda por dentro; texto, links, bordas e o ao vivo em esmeralda claro (`--primary-ink`, `live`). A placa perde a moldura branca e vira um cartão de linha fina com brilho esmeralda no canto (`.placa-plate`); o código de entrada do telão aparece nela.

**Key Characteristics:**
- Branco de placa e tinta preta; verde de placa de orientação na ação e no "ao vivo"; amarelo de sinal só para destaque.
- Overpass em todo o produto, a fonte desenhada a partir das placas de estrada: pesos altos para títulos, números e códigos.
- Placa verde com borda branca embutida como o lugar da ação principal (hero e chamada final da landing, código no telão).
- Linhas de metrô para caminhos: trecho cheio = feito, tracejado = falta.
- Divisões por linhas, não por sombras.

## Colors

Paleta de sinalização: neutros frios levemente esverdeados, um verde que carrega a ação, um amarelo de sinal e uma cor de papel por tipo de pergunta.

### Primary
- **Verde de placa** (oklch(0.47 0.13 152)): ação principal, estado "ao vivo", foco, estação atual. É também o campo da placa (`placa`). Texto branco por cima (6,4:1).
- **Esmeralda fechado** (oklch(0.47 0.11 160), escuro): ação principal no tema escuro e no telão, texto branco (6,3:1) e fio interno de `live` a 45%. Como texto, borda ou anel, o escuro usa o **esmeralda claro** `--primary-ink` (oklch(0.78 0.14 162)).
- **Verde ao vivo** (`live`; oklch(0.47 0.13 152) no claro, oklch(0.76 0.15 162) no escuro): só o estado "ao vivo" (selos, pontos, chamadas da sessão em andamento).

### Secondary
- **Amarelo de sinal** (oklch(0.87 0.17 95)): destaque e seleção de texto, sempre com tinta preta por cima. Nunca decoração.
- **Âmbar de atenção** (oklch(0.78 0.15 70)): próximo item, pausa, alertas.

### Tertiary
- **Papéis de tipo** (`rev-*`, pastéis claros): uma cor por tipo de pergunta, igual no construtor, na sala ao vivo, nas linhas da landing e na análise.

### Neutral
- **Branco de placa** (oklch(0.985 0.002 160)): fundo de página. Cartões em branco puro.
- **Tinta de sinalização** (oklch(0.2 0.01 160)): texto, linhas das estações, bordas de destaque (diretório, perguntas frequentes).
- **Cinza de legenda** (oklch(0.48 0.012 160)): texto secundário (6,2:1 sobre o fundo).
- **Preto neutro** (oklch(0.19 0 0)): fundo do tema escuro e do telão; cartões em oklch(0.215 0 0), bordas sólidas em oklch(0.29 0 0). Sem matiz: nada de fundo esverdeado ou azulado.

### Named Rules
**The One Meaning Rule.** Verde é ação e ao vivo, amarelo é destaque, âmbar é atenção, vermelho é perigo. Uma cor nunca muda de significado entre telas.

**The Type Color Rule.** Cada tipo de pergunta tem uma cor de papel, a mesma em todo o produto; a forma ou o rótulo sempre acompanham a cor.

## Typography

**Fonte única:** Overpass (fallback ui-sans-serif, system-ui), desenhada a partir da Highway Gothic das placas de estrada. Legível de longe, com zero comum (datas e horários ficam limpos).

### Hierarchy
- **Display** (800, clamp(2.3rem, 5.6vw, 4.9rem), 1.02, −0.02em): manchete da placa na landing. Medida curta (~17ch).
- **Headline** (800, clamp(1.9rem, 3.4vw, 2.9rem), 1.05, −0.02em): título de seção.
- **Title** (800, 1.5rem, 1.2): paradas, diretório, títulos de cartão.
- **Body** (400, 1rem, 1.625): texto corrido, até ~65ch. **Body lead** (1.125rem) para o subtítulo.
- **UI label** (500, 0.875rem): botões, abas, campos.
- **Code** (800, até 6rem, +0.16em): código de entrada no telão e no celular.

### Named Rules
**The No Kicker Rule.** Nada de rótulo pequeno em caixa alta acima de um título, nem rótulos de grupo em caixa alta: grupos usam texto pequeno em negrito, em caixa normal. Só as etiquetas de tipo de pergunta usam caixa alta, porque são etiquetas, não títulos.

## Layout

Contêiner de 1152px centrado, com margem lateral de 16px (24px a partir de md). Seções da landing com 80px de respiro (96px a partir de md), separadas por uma linha de borda; fundos alternados entre branco de placa e cinza claro (`muted/60`). A landing tem sete partes: placa, palco de demonstração, como funciona, para quem, recursos, relatório, perguntas frequentes e placa final. No app: barra lateral de 288px recolhível para 76px, conteúdo até 1152px; no celular, barra de abas embaixo e alvos de 44px.

## Elevation & Depth

Plano por princípio: a profundidade vem de linhas e de contraste, não de sombras.

### Shadow Vocabulary
- **Cartão do painel** (`0 10px 28px -18px` de 32% do `--shadow-ink`): cartões soltos do app. A sombra usa `--shadow-ink` (tinta no claro, preto no escuro), nunca `--foreground`, que no escuro viraria brilho branco.
- **Telão do demo** (`0 30px 60px -30px` de 55% da tinta): só o telão de demonstração da landing.

### Named Rules
**The Lines Not Shadows Rule.** Listas, diretório, perguntas frequentes e grupos de recursos se separam por linhas (1px, ou 2px na borda do conjunto), nunca por cartões com sombra.

## Shapes

Cantos de placa: 8px em botões e campos, 10px em cartões, 14px nos painéis grandes; a placa tem 20px por fora e uma borda branca de 3px embutida a 7px da beira, com 14px por dentro. Estações são círculos com anel grosso (4–6px); linhas de metrô têm 4–6px de espessura e ponta arredondada. A seta de placa é uma seta cheia de haste grossa (SVG), virada para cima ("siga em frente") ou para a direita ("saída").

## Components

### Placa
**A placa de orientação.** Campo verde de placa com borda branca embutida, texto branco em Overpass 800. Carrega a ação principal: manchete e saídas na landing, chamada final, código de entrada no telão. Uma por região; nunca como enfeite de seção.

### Botões
**Ação clara, sem enfeite.** Primário em verde de placa com texto branco (36px; 44px no celular), outline com borda cinza, ghost para ações terciárias. Foco com anel do `ring`. Sobre a placa, a saída é um painel branco de 64px com seta de placa e texto verde em Overpass 800.

### Campos
Borda cinza (`input`), 40px (44px no celular), anel de foco verde. Sobre a placa, campo e botão brancos sem borda.

### Linha de metrô (assinatura)
**Caminhos em estações.** Etapas da sessão, paradas do "Como funciona" e grupos de tipos de pergunta. Estação atual cheia em verde; feitas com anel verde e linha cheia até a próxima; pendentes com anel e linha tracejados.

### Etiquetas de tipo
Papel do tipo (`rev-*`), Overpass 800 em caixa alta pequena, cantos de 6px.

### Diretório
Lista com borda de 2px em cima e embaixo, linhas de 1px entre os itens, marcador quadrado colorido por público.

## Do's and Don'ts

### Do:
- **Do** usar o verde de placa só para ação principal, ao vivo, foco e estação atual.
- **Do** pôr a ação principal dentro de uma placa quando ela for o assunto da região (landing, telão).
- **Do** desenhar caminhos como linhas de metrô: cheio = feito, tracejado = falta.
- **Do** escrever o estado ao lado de toda cor de estado.
- **Do** rotular dados de demonstração como simulados.
- **Do** respeitar `prefers-reduced-motion`.
- **Do** no painel, mover só o que mudou: página nova entra subindo 8 px; cartões e listas em sequência (40 ms entre
  itens, no máximo 360 ms); menus e diálogos abrem com escala de 0,97 a 1 (no celular, sobem de baixo); a linha de
  metrô preenche o trecho feito; slide desenhado entra com mola quando chega da IA. Nada em loop no painel.

### Don't:
- **Don't** inventar depoimentos, logos ou números de uso.
- **Don't** usar o amarelo de sinal, o âmbar ou o verde como decoração.
- **Don't** usar setas de placa que não apontam para um destino real, nem linhas que não ligam estações reais.
- **Don't** separar listas com cartões e sombras; use linhas.
- **Don't** pôr rótulos em caixa alta acima de títulos.
- **Don't** infantilizar a interface: a diversão vem do quiz, do ranking e do sorteio, não de enfeites.
