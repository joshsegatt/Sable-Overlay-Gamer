# Armadilhas do Framelode (2026-12-29)

- Resposta do serviço vem embrulhada (`{"Telemetry": {...}}`, enum do serde) e o front lê sem desembrulhar: dashboard, jogos e presets ficam vazios. `src-tauri/src/lib.rs:193`, `src/lib/api.ts:210`.
- Tauri 2 espera argumento em camelCase; o front manda `preset_id`, `game_id`, `session_id`. Aplicar preset e benchmark falham. `src/lib/api.ts`.
- "Start minimized" esconde a janela e não existe ícone na bandeja: não há como reabrir pelo app.
- Falha no meio de um preset NÃO desfaz: `rollback_from_value` recebe o snapshot inteiro em vez de `.state`. O snapshot só vai a disco depois de aplicar, e reaplicar sobrescreve o original. `crates/framelode-presets/src/lib.rs:103`.
- VRAM usada via `QueryVideoMemoryInfo` é só a do próprio processo (dá 0). Usar PDH `GPU Adapter Memory`. `crates/framelode-gpu/src/lib.rs:128`.
- Uso de GPU sem NVAPI é média de todas as instâncias 3D: tende a 0%. O certo é somar por engine e pegar a maior. `crates/framelode-gpu/src/lib.rs:419`.
- FPS é média de até 3600 frames (quase 1 min a 60 fps), não o valor atual. `crates/framelode-etw/src/lib.rs:20`.
- Sem jogo no catálogo, o alvo vira o último processo que apresentou frame (pegou claude.exe e electron.exe), sem priorizar a janela em foco. `crates/framelode-etw/src/lib.rs:232`.
- O pipe do serviço elevado aceita qualquer usuário autenticado e não recusa cliente remoto. `crates/framelode-service/src/main.rs:187`.
- O updater aponta para `releases.sable.app`; o domínio usa nameserver da Afternic (revenda). `src-tauri/tauri.conf.json`.
- Clone limpo não compila o crate `framelode` (nem `cargo test --workspace`): antes rode `cargo build --release -p framelode-service -p framelode-overlay` e `node scripts/prep-binaries.mjs`.
- VRAM do PresentMon na AMD vem em MiB × 1.000.000, não em bytes: divida por 1e6. `crates/framelode-presentmon`.
- Se o `framelode-overlay.exe` cair sozinho, o app acha que ele ainda está aberto e não religa até desligar e ligar o HUD. `src-tauri/src/lib.rs`, `cmd_set_overlay_visible`.
- Botão de janela novo no Tauri precisa da permissão em `src-tauri/capabilities/default.json`; no navegador não dá erro.
- PresentMon 2.6.1 perde ~60% dos quadros do CS2 em Vulkan (RX 9070): 160 FPS contra 396 reais. Não use o FPS dele sem comparar com o ETW do Sable. Detalhe em `docs/plano-fase-1.md`, etapa 1.
