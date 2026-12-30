# Regras do Workspace - ProteinSynthesis

Este arquivo define regras permanentes do projeto, carregadas automaticamente em todas as sessoes (manter enxuto `<= 45` linhas para economia de tokens).

## Padrao Obrigatorio de Commits

- **Formato:** `<type>: v<N> - <resumo conciso em portugues>` (incluir sempre a versao atual do `sw.js` `v<N>` logo apos `<type>: `).
- **Proibicoes:** NAO usar escopo `(beta)`, NAO usar `"Serie X"` / `"Rodada X"`, NAO usar travessao (`—` / `–`); usar sempre hifen simples (` - `).

## Diretrizes Gerais e Portoes

- Trabalhar exclusivamente na aplicacao principal 3.0 (`beta.html`, `assets/js/beta/`, `assets/style/beta/`, `sw.js`, `tests/`); nao alterar `/classic` nem `index.html`.
- Nunca executar `git push` sem solicitacao explicita do usuario. Nunca versionar `scratch/` nem PNGs de `docs/logs/evidence/`.
- Preservar os portoes de `npm run verify`: `0` inline styles em `beta.html`, `0` CDNs, todo `.js` sob `assets/js/beta/` `< 1.250` linhas e listado no `sw.js`, todo `.css` (exceto `tokens.css`) `< 800` linhas, CSS lazy em `@layer components`, `0` `setInterval` em controladores 3D, `BETA_CORE_ASSETS <= 1,05 MB`, `0` `NaN`/`Infinity` em SVGs e `0` violacoes `axe-core` WCAG AA.

## Logs Universais, Contexto e Prints de Testes (`docs/`)

- **Cold-start economico:** ao iniciar nova sessao, ler primeiro `docs/PROJECT_STATE.md` (`<= 95` linhas); consultar `docs/logs/INDEX.md` e `docs/logs/v<N>.md` apenas sob demanda (skill `project-log-context`).
- **Qualquer alteracao relevante:** registrar em `docs/logs/v<N>.md` (features, fixes, UI, backend, i18n, performance, seguranca, refatoracoes, testes ou docs), atualizar `docs/logs/INDEX.md` e `docs/PROJECT_STATE.md`.
- **Prints automaticos:** todas as execucoes Playwright arquivam automaticamente seus prints em `docs/logs/evidence/v<N>/playwright/` via `scripts/playwright_evidence_reporter.mjs`.

## QA Visual 3 Camadas (2x2 + 3x3 + 5x6)

- Toda alteracao em animacoes, simulacoes ou esquemas visuais 2D/3D exige `npm run qa:visual` (grades `2x2`, `3x3` e `5x6` de 30 frames em `docs/logs/evidence/v<N>/`) e inspecao visual com IA antes do commit (skill `visual-animation-qa`).

## Evolucao Continua (Regras, Skills e Otimizacao)

- Skills (`.agents/skills/`), regras (`AGENTS.md`), scripts de QA e suites de testes sao ativos vivos: aprimorar, limpar ou reestruturar sempre que melhorar qualidade, rigor cientifico, desempenho ou economia de tokens sem perda de qualidade.
