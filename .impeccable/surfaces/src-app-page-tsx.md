---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/components/landing/stage-demo.tsx","src/components/landing/report-preview.tsx","messages/pt-BR/landing.json"]
---

# Landing page — PulseStage

Scope: `src/app/page.tsx` (home pública). Mode: **Persuade**.
Audience: professores (universidade e escola), coordenação de escolas e universidades, RH/treinamento e eventos, com o mesmo peso; avaliando no notebook ou no celular, de dia.
Job: em segundos, a pessoa entende que é interação ao vivo para aula, palestra e treinamento e acredita que é fácil e rápido (monta em minutos, a plateia entra pelo QR Code sem app, funciona com os slides).
Action: criar conta ("Criar minha sessão grátis", grátis durante o beta, sem cartão); ação secundária funcional no hero: participante digita o código.
Proof: o próprio mecanismo demonstrado (palco com telão e celular: enquete, nuvem, quiz e ranking, sorteio; dados simulados e rotulados). Sem depoimentos, logos ou números de uso: não existem.
Constraints (respostas do dono, 2026-12-11): nada infantil, nada corporativo frio, nada poluído, nada genérico; poucas seções.

## Direction contract

THESIS (2026-12-11): a página é uma placa de sinalização: diz para onde ir em um segundo. Recusa o SaaS genérico (fundo branco, botão azul, fileira de cards iguais) e a "Campus" anterior.

OWN-WORLD: branco de placa como fundo, tinta preta de sinalização, verde de placa de orientação (o verde das placas de estrada do Brasil, com borda branca embutida) como o campo que carrega a ação, amarelo de sinal de atenção só para atenção e destaque, uma cor de linha de metrô por grupo de tipo de pergunta. Overpass (desenhada a partir da Highway Gothic) em todo o produto: pesos altos para títulos, números e códigos, regulares no texto e na interface (adaptação de 2026-12-11: a Atkinson Hyperlegible Next, prevista para o texto, só tem zero cortado e deixava datas como 2Ø26; uma família só fica mais legível e mais placa). Setas de placa (SVG) só onde apontam um destino. Divisões por linhas, não por sombras. Cantos de placa (8–14px) com borda branca embutida nos painéis verdes.

STORY: entende o que é (interação ao vivo em aula, palestra e treinamento), acredita que é fácil e rápido (três estações: crie, a plateia entra pelo QR Code, veja o resultado no telão e o relatório depois), cria a sessão grátis; quem veio participar digita o código na própria placa.

FIRST VIEWPORT: barra do topo branca com marca, links curtos para as seções (Como funciona, Para quem, Recursos) e "Criar conta grátis". Logo abaixo, uma grande placa verde na largura do contêiner (borda branca embutida): a manchete em Overpass branco ocupa a placa; embaixo, dentro da placa, duas saídas lado a lado, cada uma com seta de placa: "Criar minha sessão grátis" (ação principal, painel branco com texto verde) e "Vai participar? Digite o código" (campo de código e Entrar). Linha pequena: grátis durante o beta, sem cartão, já tenho conta. Abaixo da placa, o palco de demonstração (telão escuro como um painel de informações de estação, celular ao lado).

FORM: Placa de sinalização (sinalização de campus e metrô), escolha do dono no pick card; position 1 of 7 (assigned was 6); seed:3322988ccc44043d. Raises kept from the round: zine (explicar mostrando, passo a passo: "Como funciona" é uma linha de metrô com três estações, cada uma demonstrando), console (separar por linhas finas, não por sombras), molde de costura (o que já foi escolhido em traço cheio, o resto tracejado).

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
