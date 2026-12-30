# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

App de Windows: telas de configuração em Tauri/React (web) e HUD nativo desenhado sobre o jogo.

## Users

Principal: quem joga de tudo no PC, sente que o jogo engasga e não sabe por quê. Está no meio da partida, com a atenção no jogo, e quer uma resposta em linguagem clara, não uma tabela técnica.

Secundários: jogadores competitivos e entusiastas de hardware, atendidos pelo modo completo do HUD.

## Product Purpose

Framelode mostra o desempenho do jogo, diz o motivo provável de uma travada e prova se uma mudança melhorou. Sucesso é o jogador entender por que travou sem pesquisar e confiar na resposta.

## Positioning

Grava o que aconteceu, aponta a causa provável com o dado que a sustenta e compara antes e depois. Quando não há evidência, diz "não sei".

## Operating Context

- HUD visto de relance, por cima de jogos claros e escuros, em janela sem borda.
- App aberto antes de jogar, para ajustar, e depois, para ver o resumo da sessão.
- Máquina de teste: RX 9070, i7-14700K, 1920x1080 a 280 Hz, Windows 11.

## Capabilities and Constraints

- Padrão durante a partida normal: só o FPS. Numa travada, o motivo provável aparece sozinho e depois some.
- Um atalho alterna entre mínimo, completo e escondido.
- Três telas no app: Agora, HUD e Sessões, mais os ajustes.
- Não injeta código no jogo. Em tela cheia exclusiva o HUD não aparece.
- Dado ausente aparece como "—" com o motivo, nunca como zero.
- Sem temperatura da CPU na fase 1. Consumo da GPU depende do que a placa entrega.
- O otimizador de Windows sai do produto. Quem já aplicou algo ainda pode desfazer.
- Em aberto: precisão dos números em placa NVIDIA e Intel e em jogo pesado (o motor misto foi decidido em 30/12/2026).

## Brand Commitments

- Nome: Framelode (antes, Sable). O repositório no GitHub ainda usa o nome antigo.
- Português do Brasil e inglês, nunca misturados na mesma tela.
- Grátis e de código aberto.
- Design e movimento no nível da Apple, pedido do dono do produto.

## Evidence on Hand

- Beta publicada como Sable, 17 downloads até 29/12/2026.
- Não existem depoimentos, benchmarks publicados nem número de usuários. Não inventar.

## Product Principles

1. O jogo vem primeiro: o HUD só chama atenção quando tem algo útil a dizer.
2. Explicar antes de medir: a causa em palavras, o número como prova.
3. Honestidade: "provável" e "não sei" são respostas válidas.
4. Toda mudança no app aparece no HUD na hora.
5. O jogador manda: tudo pode ser escondido, movido e desfeito.

## Accessibility & Inclusion

Proposto, a confirmar: WCAG 2.2 AA no app, uso completo por teclado, cor nunca como único sinal e respeito ao ajuste de movimento reduzido do Windows.
