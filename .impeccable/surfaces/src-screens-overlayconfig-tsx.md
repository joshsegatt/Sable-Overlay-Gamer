---
version: 1
slug: "src-screens-overlayconfig-tsx"
primary_target: "src/screens/OverlayConfig.tsx"
related_targets: []
---

# HUD (tela de configuração)

- Modo: Operate. Público: quem sofre travada e não sabe o motivo.
- Tarefa: ajustar o HUD e ver o resultado antes de jogar.
- Contexto da decisão: escolhida pelo Josh em 29/12/2026 entre três esboços.
- Restrições: só controles que já funcionam; números de exemplo sempre rotulados.

## Direction contract

- **THESIS:** O HUD fala como legenda de filme: surge, explica em uma frase e some. Recusa o painel escuro com neon e medidores.
- **OWN-WORLD:** Fundo verde-névoa #CFDBD6, placas quase pretas #0E1413 com cantos de 3 px, texto branco, amarelo de legenda #FFE27A só para a linha que anuncia a travada (exceção: o nome Framelode), verde #17605A nos controles. Atkinson Hyperlegible Next.
- **STORY:** O jogador vê o HUD sobre um jogo, troca o momento, arrasta para um canto, liga o que quer e entende que a travada vem explicada.
- **FIRST VIEWPORT:** Barra com nome, Agora, HUD, Sessões e Ajustes. Prévia grande à esquerda, com a HUD arrastável no canto; três momentos (Normal, Travada, Completo) abaixo; ajustes em coluna de 320 px à direita.
- **FORM:** Legenda descritiva de cinema, terceira da lista, seed:360c98f6f51a8583.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Movimento

- Foco: arrastar a HUD. Ela segue o ponteiro, guarda o embalo ao soltar e assenta no canto sem quicar, até 500 ms. Pegar no meio do caminho funciona.
- Continuidade: trocar de momento faz a mesma pilha crescer (220 ms) ou encolher (120 ms). O número não rola.
- Resposta: controles em 120 a 150 ms.
- Movimento reduzido: sem deslocamento; o que chega esmaece, o que sai some na hora.
