# Regras do Workspace - ProteinSynthesis

Este arquivo define regras permanentes do projeto, carregadas automaticamente em todas as sessoes (manter enxuto `<= 45` linhas para economia de tokens).

## Padrao Obrigatorio de Commits

- **Formato:** `<type>: v<N> - <resumo conciso em portugues>` (incluir sempre a versao atual do `sw.js` `v<N>` logo apos `<type>: `).
- **Proibicoes:** NAO usar escopo `(beta)`, NAO usar `"Serie X"` / `"Rodada X"`, NAO usar travessao (`—` / `–`); usar sempre hifen simples (` - `).

## Diretrizes Gerais e Portoes

- Trabalhar exclusivamente na aplicacao principal 3.0 (`beta.html`, `assets/js/beta/`, `assets/style/beta/`, `sw.js`, `tests/`); nao alterar `/classic` nem `index.html`.
- Nunca executar `git push` sem solicitacao explicita do usuario. Nunca versionar `scratch/`, `docs/HANDOFF.md` nem `docs/logs/evidence/`.
- Preservar os portoes de `npm run verify:quiet` (preferir versao compacta para economizar tokens): `0` inline styles em `beta.html`, `0` CDNs, todo `.js` sob `assets/js/beta/` `< 1.500` linhas (aviso `>= 1.300`) e listado no `sw.js`, todo `.css` (exceto `tokens.css`) `< 1.050` linhas (aviso `>= 900`), CSS lazy em `@layer components`, `0` `setInterval` em controladores 3D, `BETA_CORE_ASSETS <= 1,05 MB`, `0` `NaN`/`Infinity` em SVGs, `0` violacoes `axe-core` WCAG AA e sincronia de logs/contexto.

## Contexto Progressivo, Hooks e Logs (`docs/`, `.agents/`)

- **Cold-start economico:** o hook `SessionStart` (`.agents/hooks.json`) injeta snapshot inicial; ler `docs/PROJECT_STATE.md` (`<= 95` linhas) primeiro e abrir sob demanda `docs/CODE_INDEX.md`, `docs/DOM_IDS_MAP.md`, `docs/PITFALLS.md`, `docs/logs/INDEX.md` e `docs/logs/v<N>.md` (skill `project-log-context`).
- **Handoff entre sessoes:** ao pausar tarefa longa ou antes de abrir novo chat/`/compact`, registrar estado em voo em `docs/HANDOFF.md` (`<= 35` linhas, gitignored).
- **Qualquer alteracao relevante:** rodar `npm run test:affected` / `npm run verify:quiet` / `npm run lint:ox` / `npm run logs:sync`, registrar em `docs/logs/v<N>.md` (`<= 140` linhas), atualizar `docs/logs/INDEX.md` e `docs/PROJECT_STATE.md`.
- **Prints automaticos:** execucoes Playwright arquivam prints em `docs/logs/evidence/v<N>/playwright/` via `scripts/playwright_evidence_reporter.mjs` (nao passar `--reporter=list` isolado).

## QA Visual 3 Camadas (2x2 + 3x3 + 5x6)

- Toda alteracao em animacoes, simulacoes ou esquemas visuais 2D/3D exige `npm run qa:visual` (grades `2x2` PNG HD + `3x3`/`5x6` WebP em `docs/logs/evidence/v<N>/`) e inspecao visual com IA antes do commit (skill `visual-animation-qa`).

## Evolucao Continua

- Skills (`.agents/skills/`), regras (`AGENTS.md`), hooks (`.agents/hooks.json`), scripts de QA e suites de testes sao ativos vivos: aprimorar sempre que melhorar qualidade, rigor cientifico ou economia de tokens.
