# Log de Versao — v<N>

> **Orcamento:** `<= 140` linhas. Aplicavel a **qualquer tipo de mudanca** (`feat`, `fix`, `ui`, `backend`, `perf`, `i18n`, `security`, `refactor`, `test`, `chore`, `docs`).

## 1. Metadados

- **Versao `sw.js`:** `v<N>` | **Data:** `YYYY-MM-DD`
- **Categorias:** `<feat | fix | ui | backend | perf | i18n | security | refactor | test | chore | docs>`
- **Modulos/Tags:** `<tag1, tag2>`
- **Commits:** `<hash1>`, `<hash2>`
- **Portoes:** `build:fast` OK | `verify:quiet` OK | `i18n:audit` OK | Playwright OK

> Dica: rode `npm run logs:sync` (ou `npm run logs:sync -- --init` para criar o rascunho) para preencher commits, prints Playwright e matriz QA Visual diretamente dos manifestos sem erro de transcricao.

## 2. Alteracoes e Decisoes Tecnicas

- **[categoria] Area:** resumo objetivo (`caminho/do/arquivo`).

## 3. Causas-Raiz Resolvidas

- **Sintoma:** descricao curta -> **Causa:** motivo raiz -> **Correcao:** mudanca -> **Blindagem:** teste/invariante.

## 4. Prints Automaticos da Suite Playwright (`evidence/v<N>/playwright/`)

- Manifesto: [run_manifest.json](evidence/v<N>/playwright/run_manifest.json)
- Resumo: `N` testes executados (`N` aprovados, `0` falhos) | `M` screenshots arquivados automaticamente.

## 5. Matriz de QA Visual 3 Camadas (`2x2` + `3x3` + `5x6` — `evidence/v<N>/`)

> Preencher quando houver alteracao visual, de animacao, estudio, lab ou Atlas (manifesto em [manifest.json](evidence/v<N>/manifest.json)).

| # | Modulo | `5x6` (30f Fluidez) | `3x3` (9f) | `2x2` (4f HD) | `Δ%` | Veredito IA | Notas |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| 01 | Exemplo | [5x6](evidence/v<N>/01_exemplo_5x6.png) | [3x3](evidence/v<N>/01_exemplo_3x3.png) | [2x2](evidence/v<N>/01_exemplo_2x2.png) | — | Pendente | |

## 6. Evolucao de Skills, Regras e Otimizacao de Tokens

- Registrar melhorias feitas em `AGENTS.md`, `.agents/skills/`, scripts de QA ou limpeza local (ou `Sem alteracoes nesta rodada`).

## 7. Pendencias / Proximos Passos

- Nenhum item critico pendente.
