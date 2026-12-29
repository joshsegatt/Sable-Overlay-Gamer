# Armadilhas do Sable (2026-12-29)

- Resposta do serviço vem embrulhada (`{"Telemetry": {...}}`, enum do serde) e o front lê sem desembrulhar: dashboard, jogos e presets ficam vazios. `src-tauri/src/lib.rs:193`, `src/lib/api.ts:210`.
- Tauri 2 espera argumento em camelCase; o front manda `preset_id`, `game_id`, `session_id`. Aplicar preset e benchmark falham. `src/lib/api.ts`.
- Nenhuma tela chama `setOverlayVisible` nem `setOverlayConfig`: salvar na tela Overlay só grava JSON, não abre nem muda o HUD.
- `cmd_get_settings` devolve o padrão em memória, não lê o disco: salvar de novo apaga as preferências.
- "Start minimized" esconde a janela e não existe ícone na bandeja: não há como reabrir pelo app.
- Falha no meio de um preset NÃO desfaz: `rollback_from_value` recebe o snapshot inteiro em vez de `.state`. O snapshot só vai a disco depois de aplicar, e reaplicar sobrescreve o original. `crates/sable-presets/src/lib.rs:103`.
- VRAM usada via `QueryVideoMemoryInfo` é só a do próprio processo (dá 0). Usar PDH `GPU Adapter Memory`. `crates/sable-gpu/src/lib.rs:128`.
- Uso de GPU sem NVAPI é média de todas as instâncias 3D: tende a 0%. O certo é somar por engine e pegar a maior. `crates/sable-gpu/src/lib.rs:419`.
- FPS é média de até 3600 frames (quase 1 min a 60 fps), não o valor atual. `crates/sable-etw/src/lib.rs:20`.
- Sem jogo no catálogo, o alvo vira o último processo que apresentou frame (pegou claude.exe e electron.exe), sem priorizar a janela em foco. `crates/sable-etw/src/lib.rs:232`.
- `extract_vdf_value` deixa aspa no fim: caminho de todo jogo Steam fica inválido. Teste falhando. `crates/sable-games/src/lib.rs:166`.
- O pipe do serviço elevado aceita qualquer usuário autenticado e não recusa cliente remoto. `crates/sable-service/src/main.rs:187`.
- O updater aponta para `releases.sable.app`; o domínio usa nameserver da Afternic (revenda). `src-tauri/tauri.conf.json`.
- Clone limpo não compila o crate `sable`: faltam `src-tauri/binaries/*.exe`. `Cargo.lock` também está desatualizado.
