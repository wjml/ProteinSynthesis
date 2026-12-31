---
name: project-log-context
description: Protocolo universal e economico em tokens para contexto, cold-start, handoff entre sessoes, arquivamento automatico de prints de testes e registro de logs para QUALQUER tipo de alteracao no ProteinSynthesis 3.0. Usar ao iniciar uma nova conversa, consultar historico, pausar tarefas longas ou encerrar qualquer rodada relevante.
---

# Protocolo Universal de Logs e Contexto Economico em Tokens

Este protocolo aplica-se a **qualquer tipo de mudanca** no projeto (`feat`, `fix`, `ui`, `backend`, `perf`, `i18n`, `security`, `refactor`, `test`, `chore`, `docs`) — nao apenas animacoes.

## 1. Carregamento Progressivo em 5 Niveis (Economia Inteligente de Tokens)

1. **Nivel 0 (~350 + 700 tokens — SEMPRE no cold-start):** o hook `SessionStart` (`.agents/hooks.json`) injeta automaticamente versao `sw.js`, drift, `git status`, ultimos 5 commits e `docs/HANDOFF.md` (se existir); ler `docs/PROJECT_STATE.md` (`<= 95` linhas) em seguida.
2. **Nivel 1 (~250 tokens — sob demanda):** ler `docs/logs/INDEX.md` (1 linha por versao, com coluna `Modulos/Tags` para grep rapido).
3. **Nivel 1.5 (sob demanda por dominio):**
   - `docs/CODE_INDEX.md` (`npm run context:index`): localizar arquivo, contagem de linhas e exports principais sem multiplas buscas exploratorias.
   - `docs/DOM_IDS_MAP.md` (`npm run context:dom`): localizar `<template data-lazy-tpl>`, `<dialog>`, labs, Atlas e palcos 2D/3D sem ler as ~4.050 linhas de `beta.html`.
   - `docs/PITFALLS.md` (`<= 140` linhas): armadilhas e invariantes por subsistema (`3D`, `2D SVG`, `CSS @layer`, `SW`, `i18n`, `Playwright`).
4. **Nivel 2 (~1.200 tokens — sob demanda):** abrir apenas o `docs/logs/v<N>.md` relevante ao modulo ou regressao investigada.
5. **Nivel 3 (visual sob demanda):** abrir apenas as folhas `5x6` (30 frames em 1 imagem) / `2x2` (detalhes HD) ou prints em `docs/logs/evidence/v<N>/playwright/` pertinentes ao problema.

## 2. Protocolo de Handoff entre Sessoes (`docs/HANDOFF.md`)

- Quando pausar uma tarefa multi-etapa ou antes de abrir um novo chat / rodar `/compact`, gravar **`docs/HANDOFF.md`** (`<= 35` linhas, gitignored) com:
  1. **Objetivo atual** (1 linha)
  2. **Estado atual & arquivos tocados**
  3. **Proximo passo exato**
  4. **Hipoteses ja descartadas** (evita repetir tentativas que falharam na proxima sessao)
- Ao concluir a tarefa, apagar ou esvaziar `docs/HANDOFF.md`.

## 3. Arquivamento Automatico de Prints & Saida Compacta

- **Testes unitarios economicos:** preferir `npm run verify:quiet` (usa `--test-reporter=dot` em vez de ~270 linhas de stdout verde).
- **Playwright:** `playwright.config.js` usa `scripts/playwright_evidence_reporter.mjs` (`screenshot: 'on'` local, `'only-on-failure'` no CI), salvando prints em `docs/logs/evidence/v<N>/playwright/<projeto>/` + `run_manifest.json` (nao passar `--reporter=list` isolado).
- **QA Visual 2D+3D:** `npm run qa:visual` salva `2x2` PNG HD + `3x3`/`5x6` WebP q88 + `manifest.json` em `docs/logs/evidence/v<N>/` com merge seguro em rodadas parciais.

## 4. Fechamento de Rodada / Versao e Higiene Local

1. Executar `npm run verify:quiet`, `npm run i18n:audit` e, se houver impacto visual, `npm run qa:visual`.
2. Rodar `npm run logs:sync` (ou `npm run logs:sync -- --init` para nova versao) para puxar metricas reais de `sw.js`, `git log`, `manifest.json` e `run_manifest.json` sem transcricao manual.
3. Atualizar `docs/logs/v<N>.md` (`<= 140` linhas), a 1 linha de topo em `docs/logs/INDEX.md`, `docs/PROJECT_STATE.md` (`<= 95` linhas) e, se houver novos arquivos/exports/IDs, rodar `npm run context:all`.
4. **Retencao automatica:** `qa_visual_animations.mjs` e `playwright_evidence_reporter.mjs` podam automaticamente versoes alem das **2 mais recentes** em `docs/logs/evidence/`; use `npm run evidence:prune` para limpar tambem `tests/report/` e `tests/test-results/`.
