---
name: project-log-context
description: Protocolo universal e economico em tokens para contexto, cold-start, arquivamento automatico de prints de testes e registro de logs para QUALQUER tipo de alteracao no ProteinSynthesis 3.0. Usar ao iniciar uma nova conversa, consultar historico ou encerrar qualquer rodada relevante.
---

# Protocolo Universal de Logs e Contexto Economico em Tokens

Este protocolo aplica-se a **qualquer tipo de mudanca** no projeto (`feat`, `fix`, `ui`, `backend`, `perf`, `i18n`, `security`, `refactor`, `test`, `chore`, `docs`) — nao apenas animacoes.

## 1. Carregamento Progressivo em 4 Niveis (Economia Inteligente de Tokens)

1. **Nivel 0 (~700 tokens — SEMPRE no cold-start):** ler `docs/PROJECT_STATE.md` (`<= 95` linhas).
2. **Nivel 1 (~200 tokens — sob demanda):** ler `docs/logs/INDEX.md` (1 linha por versao) para localizar marcos anteriores.
3. **Nivel 2 (~1.200 tokens — sob demanda):** abrir apenas o `docs/logs/v<N>.md` relevante ao modulo ou regressao investigada.
4. **Nivel 3 (visual sob demanda):** abrir apenas as folhas `5x6` (30 frames em 1 imagem) / `2x2` (detalhes finos) ou prints em `docs/logs/evidence/v<N>/playwright/` pertinentes ao problema.

## 2. Arquivamento Automatico de Prints de Testes

- **Playwright:** `playwright.config.js` usa `screenshot: 'on'` e `scripts/playwright_evidence_reporter.mjs`, salvando automaticamente TODOS os prints (aprovados e falhos) em `docs/logs/evidence/v<N>/playwright/<projeto>/` + `run_manifest.json`.
  - Atencao: ao rodar Playwright pela CLI, **nao** passar `--reporter=list` isolado (sobrescreve o config e desativa o reporter de evidencias).
- **QA Visual 2D+3D:** `npm run qa:visual` salva `*_2x2.png`, `*_3x3.png`, `*_5x6.png` e `manifest.json` em `docs/logs/evidence/v<N>/`.

## 3. Fechamento de Rodada / Versao (Qualquer Tipo de Mudanca)

1. Executar as verificacoes pertinentes (`npm run verify`, `npm run i18n:audit`, Playwright e, se houver impacto visual/animacao, `npm run qa:visual`).
2. Criar/atualizar `docs/logs/v<N>.md` a partir de `docs/logs/TEMPLATE.md` (`<= 140` linhas), registrando categoria(s), alteracoes, causas-raiz, prints Playwright (`run_manifest.json`), evidencias `2x2`/`3x3`/`5x6` (quando aplicavel) e melhorias em skills/regras.
3. Adicionar/atualizar **1 linha** no topo de `docs/logs/INDEX.md` e atualizar `docs/PROJECT_STATE.md` (`<= 95` linhas).

## 4. Higiene Local, Retencao e Evolucao Continua

- `docs/PROJECT_STATE.md` e `docs/logs/*.md` sao versionados no git; `docs/logs/evidence/` e gitignored.
- **Politica de retencao local:** manter localmente no maximo as **2 versoes mais recentes** em `docs/logs/evidence/` e remover pastas antigas duplicadas, alem de `tests/report/` e `tests/test-results/` residuais.
- **Evolucao continua:** esta skill, o `TEMPLATE.md` e as regras do workspace devem ser refinados sempre que surgir uma forma mais limpa, rapida ou economica em tokens de manter contexto e rastreabilidade sem perder qualidade.
