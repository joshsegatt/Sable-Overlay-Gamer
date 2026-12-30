---
name: Framelode
description: O HUD fala como legenda de filme. Surge, explica em uma frase e some.
colors:
  mist: "#cfdbd6"
  mist-line: "#a9bbb5"
  ink: "#13201e"
  ink-soft: "#33443f"
  plate: "#0e1413"
  caption: "#ffe27a"
  control: "#17605a"
  control-off: "#62756f"
typography:
  title:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  brand:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.45
  heading:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.45
  body:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
  nav:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.45
  hint:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  hud-number:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "2.55em"
    fontWeight: 600
    lineHeight: 1.2
  hud-line:
    fontFamily: "Atkinson Hyperlegible Next, Segoe UI, sans-serif"
    fontSize: "1em"
    fontWeight: 400
    lineHeight: 1.3
rounded:
  plate: "3px"
  thumb: "9px"
  stage: "12px"
  switch: "13px"
spacing:
  tight: "8px"
  block: "12px"
  gap: "16px"
  edge: "28px"
components:
  brand-plate:
    backgroundColor: "{colors.plate}"
    textColor: "{colors.caption}"
    typography: "{typography.brand}"
    rounded: "{rounded.plate}"
    padding: "3px 10px 4px"
  nav-link:
    textColor: "{colors.ink}"
    typography: "{typography.nav}"
    rounded: "{rounded.plate}"
    padding: "8px 14px"
  nav-link-hover:
    backgroundColor: "#bccbc5"
  nav-link-active:
    backgroundColor: "{colors.mist-line}"
  nav-link-current:
    backgroundColor: "{colors.plate}"
    textColor: "#ffffff"
  notice:
    backgroundColor: "{colors.plate}"
    textColor: "#ffffff"
    typography: "{typography.body}"
    rounded: "{rounded.plate}"
    padding: "10px 12px 12px"
  notice-button:
    backgroundColor: "#ffffff"
    textColor: "{colors.plate}"
    rounded: "{rounded.plate}"
    padding: "6px 12px 7px"
  notice-button-hover:
    backgroundColor: "#dfe8e5"
  notice-button-disabled:
    backgroundColor: "{colors.mist-line}"
  switch:
    backgroundColor: "{colors.control-off}"
    rounded: "{rounded.switch}"
    width: "42px"
    height: "25px"
  switch-checked:
    backgroundColor: "{colors.control}"
  corner-picker:
    backgroundColor: "{colors.plate}"
    rounded: "{rounded.plate}"
    padding: "5px"
    width: "124px"
    height: "74px"
  hud-plate:
    backgroundColor: "rgb(11 16 15 / 0.9)"
    textColor: "#ffffff"
    typography: "{typography.hud-line}"
    rounded: "0.14em"
    padding: "0.1em 0.55em 0.18em"
  hud-plate-event:
    textColor: "{colors.caption}"
---

# Design System: Framelode

## Overview

**Creative North Star: "Legenda de filme"**

O HUD (as informações desenhadas sobre o jogo) se comporta como legenda de cinema. Placas quase pretas, texto claro, uma frase por linha. Ele surge quando tem algo a dizer e depois some. A tela em volta é clara e calma, em verde-névoa. Assim o contraste forte fica só nas placas.

Este mundo recusa o painel escuro com neon e medidores. O que acontece é dito em palavras; o número serve de prova.

**Onde vale hoje.** Só dentro da classe CSS `.legenda`, usada apenas na tela HUD (`src/screens/OverlayConfig.tsx`). As outras telas ainda usam os tokens escuros antigos de `src/tokens/tokens.css` e migram depois. Token é um valor de design com nome, como uma cor.

**HUD nativo.** O HUD real, desenhado sobre o jogo por `crates/framelode-overlay` com GDI (o desenho básico do Windows), ainda mostra o painel antigo. Para ele, os valores do HUD aqui são o alvo, não o estado atual. A prévia no app já usa esses valores.

**Key Characteristics:**
- Fundo claro, placas escuras, texto grande e legível.
- Uma informação por placa. A placa tem a largura do texto.
- Amarelo raro. Verde só nos controles.
- Uma família de letra em tudo.
- O HUD se arrasta com a mão e assenta no canto sem quicar.

## Colors

Névoa esverdeada, tinta escura, amarelo de legenda e um verde de controle. São oito cores funcionais, declaradas em `src/tokens/legenda.css`.

### Primary
- **Placa** (#0e1413): fundo do nome, da aba atual, dos avisos e do seletor de canto. Também é o anel do momento escolhido.
- **Amarelo de legenda** (#ffe27a): a linha que anuncia a travada, o nome Framelode e o texto selecionado. Sempre sobre placa.

### Secondary
- **Verde de controle** (#17605a): interruptor ligado, parte preenchida do controle de tamanho e anel de foco das miniaturas.
- **Controle desligado** (#62756f): interruptor desligado, trilho do controle de tamanho e barra de rolagem.

### Neutral
- **Névoa** (#cfdbd6): fundo da tela.
- **Linha de névoa** (#a9bbb5): linhas divisórias, contorno ao passar o mouse nas miniaturas, estado pressionado e botão desativado.
- **Tinta** (#13201e): texto principal e anel de foco.
- **Tinta suave** (#33443f): texto de apoio e opção desativada.

Branco puro (#ffffff) é o texto sobre placa e o botão das partes móveis. Os tons de passagem do mouse aparecem só nos componentes e não contam como cor da paleta. O vermelho #b3261e existe só no botão de fechar a janela.

### Named Rules

**A Regra do Amarelo.** O amarelo anuncia o evento da travada. A explicação que vem depois é branca. A única exceção fixa é o nome Framelode. O amarelo nunca fica direto na névoa, onde o contraste é só 1,1:1; sobre placa é 14,6:1.

**A Regra do Verde.** Verde indica controle ligado, valor preenchido ou foco. Não é cor de texto nem de enfeite.

## Typography

**Display Font:** Atkinson Hyperlegible Next (reserva: Segoe UI, sans-serif)
**Body Font:** a mesma família

Letra feita para leitura fácil, com formas que não se confundem, como o zero cortado. Os arquivos ficam no app (`src/assets/fonts`), com pesos de 200 a 800. Os números têm largura igual (`tabular-nums`) e por isso não dançam quando mudam.

### Hierarchy
- **Title** (700, 26px, 1.2, -0.015em): título da tela. Um por tela.
- **Brand** (700, 17px, 1.45): só o nome Framelode.
- **Heading** (700, 15px, 1.45): título de um grupo de ajustes.
- **Body** (400, 15px, 1.45): rótulos e texto geral. Os rótulos das miniaturas usam peso 600.
- **Nav** (500, 15px, 1.45): links da barra.
- **Hint** (400, 14px, 1.45): explicação curta de um ajuste, em Tinta suave. Até 28 caracteres de largura na coluna de ajustes.
- **HUD number** (600, 2.55em, 1.2): o FPS. Fica numa placa de 0.82em; na prática, cerca de 2,1 vezes a altura de uma linha.
- **HUD line** (400, 1em, 1.3): cada legenda. Largura máxima de 21em.

No HUD tudo é medido em `em` (proporção do tamanho da letra). Mudar o tamanho do HUD muda uma coisa só: o `font-size`, igual a `min(3.8cqh, 2.6cqw)` vezes a escala. `cqh` e `cqw` são porcentagens da altura e da largura da prévia. A escala vai de 80% a 160%, em passos de 5%. A miniatura usa `12cqh`.

## Layout

A janela abre em 1200 × 750 e não fica menor que 960 × 600. Não há pontos de quebra (larguras em que o layout muda): a prévia estica e a coluna de ajustes fica fixa.

- **Barra:** 60px de altura, 28px à esquerda, 28px entre o nome e os links, 4px entre links.
- **Corpo:** duas colunas, `minmax(0, 1fr)` para a prévia e 320px para os ajustes. Só os ajustes rolam.
- **Prévia:** ocupa a altura que sobra. Abaixo dela, três miniaturas iguais com 16px entre elas e altura de `clamp(84px, 15vh, 128px)` (varia entre 84 e 128px).
- **Ajustes:** grupos separados por linha de 1px, com 12px em cima e embaixo. Cada linha tem no mínimo 40px de altura.

O código não tem escala de espaçamento em variáveis. Os quatro nomes do cabeçalho deste arquivo registram os valores que mais se repetem: 8px entre itens colados, 12px dentro de grupos, 16px entre itens e 28px na borda da janela.

## Elevation & Depth

A tela é plana. A profundidade vem do contraste entre placa escura e névoa clara. O HUD usa uma placa um pouco transparente, `rgb(11 16 15 / 0.9)`, para ler sobre qualquer jogo sem sombra nem desfoque.

### Shadow Vocabulary
- **Botão do interruptor** (`0 1px 2px rgb(0 0 0 / 0.3)`): a única sombra. Separa a peça móvel do trilho.
- **Anel de foco da miniatura** (`0 0 0 8px #cfdbd6, 0 0 0 11px #17605a`): não é profundidade. É um segundo anel, fora do anel que marca a escolha.

### Named Rules

**A Regra do Plano.** Placas, avisos e prévia não têm sombra. Só a peça que desliza tem.

## Shapes

- **Placa** (3px): quase reta, como faixa de legenda. Vale para nome, links, avisos, botões e seletor de canto. No HUD o canto é proporcional: 0.14em.
- **Imagem** (12px na prévia, 9px nas miniaturas): a cena do jogo tem canto mais macio que as placas.
- **Peça de controle** (13px no interruptor): forma de pílula. A peça que desliza no interruptor é um círculo de 19px, e a do controle de tamanho, de 21px.

A imagem da prévia (`src/assets/cena.svg`) é uma paisagem de jogo desenhada em formas chapadas. Ela mostra céu claro e chão escuro, para provar que a placa lê nos dois. As cores dela não fazem parte da paleta.

## Components

Foco pelo teclado, salvo nas miniaturas: contorno de 2px em Tinta, a 3px de distância. Dentro de uma placa escura (aviso e seletor de canto), o contorno é branco.

### Placa de legenda do HUD (componente principal)
Uma pilha de placas soltas, cada uma com a largura do seu texto.
- **Número:** o FPS em branco, com "FPS" em #c9d4d1. Espaço interno `0 0.55em 0.12em`.
- **Linha:** espaço interno `0.1em 0.55em 0.18em`, com 0.18em entre placas.
- **Evento:** texto em Amarelo de legenda, entre colchetes: `[travada de 84 ms]`. A causa vem na placa seguinte, em branco, e começa com "Provável:".
- **Posição:** a 1.1em da borda, em um dos quatro cantos. À direita, a pilha alinha à direita. Embaixo, a ordem inverte e o número fica colado na borda.
- **Momentos:** Normal (só o FPS), Travada (evento e causa) e Completo (as medidas ligadas).
- **Arraste:** cursor de mão aberta, e fechada enquanto segura.

### Navigation
Texto simples na barra; a página atual vira placa.
- **Repouso:** Tinta, espaço interno de 8px por 14px.
- **Mouse por cima:** fundo #bccbc5. **Pressionado:** Linha de névoa.
- **Atual:** fundo Placa, texto branco.
- **Botões da janela:** 40 × 60px, ícones de linha. Fechar fica vermelho (#b3261e) com o mouse por cima.

### Interruptor
A linha inteira é clicável.
- **Trilho:** 42 × 25px, Controle desligado ou Verde de controle.
- **Peça:** círculo branco de 19px, a 3px da borda, que anda 17px.
- **Desativado:** trilho a 55% de opacidade e rótulo em Tinta suave.

### Seletor de canto
Uma tela em miniatura: placa de 124 × 74px com quatro marcas.
- **Marca:** aparece com 30 × 16px, mas aceita clique em 40 × 26px.
- **Cores:** #5d706b em repouso, #8b9e99 com o mouse por cima, branco na escolhida.
- É também o caminho por teclado para quem não pode arrastar.

### Controle de tamanho
- **Trilho:** 6px de altura, verde até o valor e Controle desligado depois.
- **Peça:** círculo branco de 21px com borda verde de 3px. O valor aparece em porcentagem, à direita do rótulo.

### Miniatura de momento
A mesma cena e o mesmo HUD, pequenos, com o rótulo embaixo.
- **Escolhida:** contorno de 3px em Placa, a 3px de distância. **Mouse por cima:** Linha de névoa.
- **Foco:** segundo anel, verde, por fora.
- **Desativada:** 55% de opacidade.

### Aviso com botão
Placa com texto branco: diz o problema e traz a ação que resolve.
- **Botão:** branco com texto em Placa, peso 600. Mouse por cima #dfe8e5; pressionado e desativado em Linha de névoa.
- **Esperando:** o botão fica desativado e o texto muda para "Ligando…".

### Movimento
Movimento só responde a uma ação ou mostra mudança de estado.
- **Resposta (130ms):** cor de controles, links e miniaturas.
- **Entrada (220ms, `cubic-bezier(0.16, 1, 0.3, 1)`):** a pilha do HUD cresce para abrir uma legenda. A curva sai rápido e freia suave.
- **Saída (120ms, `ease-out`):** a legenda fecha. Sair é mais rápido que entrar.
- **Assentar no canto (500ms):** mola com amortecimento crítico, ou seja, que para sem quicar (`src/lib/spring.ts`, ômega 20). O HUD segue o ponteiro, guarda o embalo ao soltar e vai ao canto mais próximo de onde ele chegaria. Dá para pegá-lo no meio do caminho.
- **Troca entre cima e baixo:** as legendas apagam no caminho para não cruzar o número.
- **Movimento reduzido:** nada se desloca sozinho. O que chega esmaece em 150ms; o que sai some na hora.

## Do's and Don'ts

### Do:
- **Faça** cada informação do HUD em sua própria placa, com a largura do texto.
- **Faça** a causa de uma travada em palavras, com "Provável:" quando não houver certeza.
- **Faça** texto sobre placa em branco ou amarelo, e texto sobre névoa em Tinta (#13201e) ou Tinta suave (#33443f).
- **Faça** o tamanho do HUD mudar só pelo `font-size`; as medidas internas ficam em `em`.
- **Faça** um caminho por teclado para tudo que se arrasta.
- **Faça** o rótulo "dados de exemplo" aparecer junto de números que não são reais.

### Don't:
- **Não faça** painel escuro com neon, brilho ou medidores.
- **Não faça** texto amarelo (#ffe27a) direto na névoa (#cfdbd6).
- **Não faça** o HUD quicar nem o número rolar ao trocar de momento.
- **Não faça** sombra ou desfoque para separar uma placa do fundo.
- **Não faça** uso dos tokens escuros antigos em componentes dentro de `.legenda`.
- **Não faça** uso destas regras como descrição das telas que ainda não migraram.
