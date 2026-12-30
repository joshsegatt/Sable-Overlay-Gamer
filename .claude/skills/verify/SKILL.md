---
name: verify
description: Use para provar que uma mudança no Framelode funciona no app rodando: antes de dizer pronto em mudança de tela, HUD, bandeja, serviço ou ajustes, ou quando pedirem print ou prova. Não use para mudança que não aparece no app (README, CI).
---

# Verificar o Framelode rodando

**Regra:** só está pronto com o roteiro passando no app de verdade e os prints abertos e conferidos. O navegador sozinho não prova nada: não tem serviço, HUD nem bandeja.

## 1. Subir

- Tela: servidor `app-web` de `.claude/launch.json` (`npm run dev`, porta 1420). Se já responde, use esse e não o desligue.
- Programas: `cargo build --workspace`. Em clone limpo, antes: `cargo build --release -p framelode-service -p framelode-overlay` e `node scripts/prep-binaries.mjs`.
- Feche o Framelode instalado: só abre uma cópia por vez.

## 2. Rodar

```bash
node .claude/skills/verify/app.cjs
```

Leva cerca de 40 s. Usa uma pasta de dados própria em `.verify/`, com dados falsos da beta; não toca nos ajustes de quem usa o PC. Precisa do `playwright-cli` global e de Python com Pillow. Sem administrador, o usuário precisa estar no grupo Performance Log Users.

Cada linha sai com `ok` ou `FALHOU`. Para um fluxo novo, acrescente a linha dele no roteiro.

## 3. Conferir

- Abra os prints de `.verify/` com Read. Tela preta é página carregando, não prova.
- "Not allowed to load local resource" na tela de jogos é conhecido (ver `.claude/footguns.md`). Qualquer outro erro conta como falha.
- FPS exato: abra um jogo ou gerador de ritmo conhecido e compare.

## 4. Relatar

Prints, o que conferiu em cada um, falhas. Pare só o servidor que você subiu.

## Mapa de telas

- Início | `/` | sem serviço, tudo em "—" com motivo; com serviço, números reais
- HUD | `/overlay` | canto, tamanho e linhas mudam no HUD em menos de 1 s
- Jogos | `/games` | lista, ou o motivo de não haver
- Sessões | `/benchmarks` | gravar e parar cria uma sessão
- Otimizador | `/optimizer` | o que tem registro de desfazer aparece como aplicado
- Sistema | `/system` | placa, processador, memória
- Ajustes | `/settings` | sem botão salvar; muda no disco sozinho
