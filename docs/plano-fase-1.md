# Framelode: plano da fase 1

Rumo: a caixa-preta do jogo (grava, diz por que travou, prova se melhorou).
Fase 1: um HUD com números certos, bonito e calmo, e um app que controla ele de verdade.

## O que fica pronto

1. Abrir o jogo mostra o HUD sozinho, no monitor certo.
2. Um atalho alterna entre mínimo, completo e escondido.
3. FPS atual, 1% low, frametime, uso e temperatura da GPU corretos. Temperatura da CPU fica fora: exige driver extra.
4. Quando trava, aparece o motivo provável. Sem evidência, aparece "não sei".
5. FPS real separado do gerado por FSR/DLSS, quando o jogo ou driver informa isso.
6. Mudar o visual no app muda o HUD na hora.
7. Ao fechar o jogo, um resumo e a comparação com a última vez.

Fora da fase 1: replay dos últimos 30 s, sugestão de ajuste, comunidade, injeção no jogo.

## Arquitetura

Hoje: app + serviço próprio como admin + HUD.
Proposta: app + HUD, os dois sem admin, com **motor misto** (decidido em 30/12/2026):

- **ETW do Framelode:** FPS, 1% low e tempo de quadro. Acertou em todos os testes da etapa 1.
- **PresentMon (Intel, MIT):** sensores da GPU e da CPU, shaders compilados, tempo de GPU, atraso até a tela e FPS gerado.
- **Regra de confiança:** as duas contagens de FPS são comparadas na mesma janela de tempo. Se divergirem mais de 5%, os dados por quadro do PresentMon (tempo de GPU, atraso, FPS gerado) viram "—" com o motivo, e não entram na causa da travada. Os sensores continuam. A contagem de shaders também some nesse caso, até confirmarmos que ela não depende dos quadros perdidos.

- O PresentMon lê os sensores com o serviço dele. Some o serviço elevado do Framelode e, com ele, o pipe aberto a qualquer usuário.
- O HUD lê os dados e grava a sessão. O app (Tauri) cuida de bandeja, ajustes e histórico.
- O código próprio de NVAPI e PDH é apagado depois que os sensores do PresentMon estiverem ligados no app. O `framelode-etw` fica.
- O `framelode-etw` precisa de um conserto antes de ir para o HUD: hoje a média cobre até 3.600 quadros; tem que cobrir o último segundo.
- Em aberto: contar quadros sem admin exige o usuário no grupo Performance Log Users do Windows. O instalador teria que incluir a pessoa, com aviso claro. Decidir antes da etapa 5.
- O PresentMon tem um módulo de instalação só do serviço, sem a interface dele. O tamanho final é medido na etapa 1.

Plano B, se os sensores do PresentMon falharem em outra placa: somar ADLX (AMD) e NVML (NVIDIA).

## Etapas (uma branch e um PR cada)

### 1. Prova do motor: concluída, com motor misto
Programa de teste fora do app, em 2 jogos reais: um DirectX 12 e um Vulkan.
- Compara FPS, VRAM e temperatura com o painel da AMD.
- Confere se funciona sem admin, quais métricas a RX 9070 entrega, se o FPS gerado aparece e o tamanho do serviço.
- **Passa se** FPS ficar a até 2% e VRAM a até 5% da referência. Reprovou, vai para o plano B.

**Parcial (29/12/2026, RX 9070, PresentMon 2.6.1, sem jogo):**
- O serviço instalado ocupa 5,2 MB em disco. O cliente do Framelode conecta sem admin (usuário já no grupo Performance Log Users; falta testar fora dele).
- A API declara disponíveis: FPS apresentado, exibido e do jogo, tipo de frame, uso, temperatura, clock e VRAM da GPU, uso e clock da CPU, compilação de shader. Valores ainda não medidos.
- Indisponíveis aqui: consumo e limites de energia e temperatura da GPU, temperatura da CPU.
- Cena 3D no Chrome (Direct3D pelo WebGL, 280 e 70 FPS), 10 s cada, contra o contador da própria cena e os sensores do driver da AMD (ADLX): FPS a 0,06%, temperatura a 0,2%, clock a até 2%, uso a até 0,5 ponto. O ETW do Framelode também bateu (0,04%).
- VRAM: o PresentMon devolve o valor da AMD (MiB) multiplicado por 1.000.000. Dividir por 1.000.000 dá o número exato do painel; por 1.048.576 sai 4,63% a menos.
- O ADLX entrega o consumo da placa (65 W na cena), que o PresentMon não dá aqui.
- **Nightreign (DirectX 12), 2 medidas de 20 s, sem entrar em partida:** VRAM a 0% e temperatura a até 0,3% do sensor da AMD. FPS 30,0 contra 30,0 do ETW do Framelode; o painel da AMD marca 29 porque corta a parte decimal (29,99), então sozinho não prova os 2%. Uso a cerca de 1 ponto e clock a 3% na média.
- O jogo ficou travado em 30 FPS nessa tela, com a GPU a 10%. Falta medir em partida, com carga alta.
- A contagem de shaders compilados funciona (até 5,4 no carregamento, 0 depois): serve para o motivo "o jogo preparava gráficos novos".
- O FPS do ADLX só aparece com o jogo na frente.
- **CS2 em Vulkan (bots, `-insecure`, 30/12/2026): FPS REPROVADO.** O PresentMon marcou 160 FPS; o sensor da AMD, 396; o ETW do Framelode, 396,5. VRAM (0,01%), temperatura (0,04%), clock (1,6%) e uso (3 pontos) passaram.
- É perda de quadros do PresentMon 2.6.1, não erro de leitura nosso: o programa de linha de comando dele perde igual, com fila maior, sem rastreio de tela, sem rastreio de GPU e com as métricas antigas. Os eventos crus do Windows mostram 1.717 quadros em 5,9 s, todos com sucesso e numa só swapchain.
- FPS alto não é a causa: um gerador de quadros em DirectX 11, no mesmo modo de tela (Composed: Flip), deu 280, 400 e 992 para 280, 400 e 1.000 reais; o ETW do Framelode acertou os três. Não testado: CS2 em DirectX 11, outro jogo em Vulkan e outra placa. Por isso "Vulkan na AMD" é a suspeita, não a prova.
- Tempo por quadro, tempo de GPU e atraso até a tela do PresentMon também não valem nesse caso, porque saem dos mesmos quadros.
- **Decisão (30/12/2026):** motor misto, descrito em Arquitetura. Continua sem medição: jogo pesado em partida, placa NVIDIA ou Intel e CS2 em DirectX 11. Entram nos 5 jogos da etapa 8.
- Comando: `cargo run -p framelode-presentmon --example probe -- <pid>`.

### 2. Produto e direção visual
- Pode andar antes da medição da etapa 1: não depende do motor.
- Nome novo: **Framelode** (escolhido em 29/12/2026). Falta conferir INPI e EUIPO antes de gastar com marca.
- `PRODUCT.md` pelo `/impeccable init`, com a sua confirmação.
- Rodada da impeccable com 3 esboços diferentes de HUD + app. Você escolhe olhando.
- O `DESIGN.md` é gravado a partir do que foi construído, como a impeccable pede.

### 3. App ligado de verdade: feito, falta o repositório
Conferido em 30/12/2026 no app real, com `node .claude/skills/verify/app.cjs`. O nome do repositório no GitHub espera o seu sim. A cópia dos dados foi testada em uma pasta separada, ainda não no instalador.
- Troca do nome num PR próprio, antes do resto: app, executáveis, repositório e pasta de dados.
- Quem usou a beta não perde nada: ajustes e registros de "desfazer" são copiados da pasta antiga, que não é apagada.
- Um só contrato entre Rust e tela, com teste que falha se os formatos divergirem.
- Ajustes lidos do disco e aplicados na hora, sem botão "salvar".
- Ícone na bandeja, abrir e fechar o HUD, uma instância só.
- Sem dado, mostra "—" e o motivo. Nunca 0% ou 0 °C falso.

### 4. Achar o jogo certo
- Alvo é a janela em foco que apresenta frames, e não o último processo da lista.
- Corrige o leitor da Steam (teste que já falha hoje) e tira programas comuns da lista.
- ID fixo por jogo, para o histórico sobreviver ao reinício.

### 5. HUD novo
- Desenho com Windows Composition e Direct2D: transparência real, texto nítido em qualquer escala, animação feita pelo compositor do Windows.
- Modos mínimo, completo e escondido. Atalho configurável.
- Motivo da travada por regras com dados: shader, VRAM cheia, CPU ou GPU no limite. Temperatura e energia só entram se a biblioteca da AMD (ADLX) entregar o dado.
- Limite conhecido: tela cheia exclusiva não mostra o HUD. O app avisa e sugere janela sem borda.

### 6. App redesenhado
- Três telas: **Agora**, **HUD**, **Sessões**. Ajustes viram uma tela só.
- O otimizador sai. Quem já aplicou algo continua podendo desfazer.
- Português e inglês, sem misturar.

### 7. Resumo da sessão
- Grava a sessão inteira, com limite de espaço, e compara com a anterior do mesmo jogo.
- Essa gravação é a base da caixa-preta da fase 2.

### 8. Fechamento
- 5 jogos reais, instalador limpo, desinstalação sem sobra.
- Atualizador apontando para as releases do GitHub, não para `sable.app` (domínio registrado por terceiros ou à venda; confirmar).
- CI rodando teste, tipo e build em todo PR (hoje só roda ao criar tag).

## Design e movimento

Régua: Apple HIG. A aparência (cores, forma) sai da rodada da etapa 2. O que já é regra:

- **O HUD some na jogada.** Uma informação principal por vez; o resto é apoio.
- **Número não dança.** Dígitos de largura fixa e atualização em ritmo legível. Nada de contador rolando.
- **Cor só com significado.** Estado normal é neutro; cor aparece quando algo pede atenção, sempre com texto ou forma junto.
- **Momento de assinatura:** arrastar o HUD como o vídeo flutuante do iPhone. Ele segue o mouse, guarda o embalo ao soltar e encaixa no canto.
- **Mola, não curva fixa.** Toda animação pode ser interrompida e continua de onde está, sem quicar.
- **Trocar de modo transforma o mesmo painel.** Ele cresce e encolhe; não some e reaparece.
- **Tempos:** 100 a 150 ms para resposta, 150 a 300 ms para mudança de estado, até 500 ms para o encaixe. Saída mais rápida que entrada.
- **Movimento reduzido:** segue o ajuste do Windows e troca deslocamento por esmaecer.
- **Sem desfoque sobre o jogo:** custa GPU e pode aumentar a latência.
- **Fonte:** Segoe UI Variable. A da Apple (SF) não é licenciada para apps de Windows.

O que derruba a nota hoje: painel inicial com blocos desmontados, português e inglês na mesma tela, 0% e 0 °C com o serviço desligado, texto de 9 px, 10 botões liga/desliga sem acesso por teclado e nenhum suporte a movimento reduzido.

## Portões da impeccable (etapas 5, 6 e 7)

Nenhuma etapa visual fecha sem:
1. `/impeccable critique`: sem problema grave aberto.
2. `/impeccable audit`: acessibilidade, desempenho e telas pequenas.
3. Gravação do movimento, normal e reduzido, avaliada pelo revisor de motion.
4. Revisor final comparando com o esboço que você escolheu.
5. Print e vídeo do app rodando, para o seu OK.

As ferramentas automáticas da impeccable medem web. No HUD, que é nativo, a revisão usa quadros gravados dentro do jogo.

## Metas de desempenho (a medir, ainda não provadas)

- FPS com e sem HUD dentro da variação normal, em 3 rodadas de cada.
- O HUD não muda o modo de apresentação do jogo. Se mudar, medimos a latência antes de seguir.
- HUD abaixo de 1% de CPU e de 50 MB de RAM.
- Animação na taxa do monitor (280 Hz no seu).

## Riscos

- **PresentMon perder quadros (aconteceu no CS2 em Vulkan):** o FPS não depende dele, e a regra de confiança esconde o resto.
- **Motivo errado da travada:** sempre "provável", com o dado que sustenta.
- **Anti-cheat:** não injetar reduz o risco, mas não garante nada. Testar em jogo offline antes de online, e nunca com a FACEIT aberta até sabermos como ela reage.
- **Instalador sem assinatura:** o Windows mostra aviso. Certificado custa dinheiro e fica para sua decisão na etapa 8.

## Como desfazer

Cada etapa é um PR reversível. NVAPI e PDH só são apagados depois que os sensores novos estiverem funcionando no app. Nada vai para release sem o seu sim.
