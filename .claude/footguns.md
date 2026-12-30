# Armadilhas do Framelode (2026-12-29)

- Sem jogo no catálogo, o alvo vira o último processo que apresentou frame (pegou claude.exe e electron.exe), sem priorizar a janela em foco. `crates/framelode-etw/src/lib.rs:232`.
- A lista de jogos traz programas comuns (AIDA64, instaladores), e o ícone deles não carrega: a tela tenta abrir `file:///` e o navegador bloqueia ("Not allowed to load local resource"). `crates/framelode-games`, `src/components/GameTile.tsx`.
- "Cores / Threads" mostra 28 / 28 num i7-14700K (são 20 / 28), e o Windows 11 aparece como "Windows 10". `crates/framelode-service/src/main.rs`, `get_cpu_core_count` e `get_os_version`.
- O pipe do serviço elevado aceita qualquer usuário autenticado. `crates/framelode-service/src/main.rs:187`.
- O updater aponta para `releases.sable.app`; o domínio usa nameserver da Afternic (revenda). `src-tauri/tauri.conf.json`.
- Clone limpo não compila o crate `framelode` (nem `cargo test --workspace`): antes rode `cargo build --release -p framelode-service -p framelode-overlay` e `node scripts/prep-binaries.mjs`.
- VRAM do PresentMon na AMD vem em MiB × 1.000.000, não em bytes: divida por 1e6. `crates/framelode-presentmon`.
- Botão de janela novo no Tauri precisa da permissão em `src-tauri/capabilities/default.json`; no navegador não dá erro.
- PresentMon 2.6.1 perde ~60% dos quadros do CS2 em Vulkan (RX 9070): 160 FPS contra 396 reais. Não use o FPS dele sem comparar com o ETW do Framelode. Detalhe em `docs/plano-fase-1.md`, etapa 1.
- Mudou um tipo em `framelode-core`? O teste do contrato falha até rodar `UPDATE_CONTRACT=1 cargo test -p framelode-core contract`, que regrava `src/lib/contract.ts`.
- Só abre uma cópia do app por vez: com o Framelode instalado aberto, o de desenvolvimento fecha sozinho e mostra a janela do outro.
- Pasta com arquivos do WebView2 dentro do projeto derruba o Vite (EBUSY). Deixe-a em `watch.ignored`, no `vite.config.ts`.
