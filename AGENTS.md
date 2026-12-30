# Regras do Workspace - ProteinSynthesis

Este arquivo define regras permanentes do projeto, carregadas automaticamente em todas as sessoes do Antigravity neste repositorio.

## Padrao Obrigatorio de Commits

- **Formato:** `<type>: v<N> - <resumo conciso em portugues>`
  - Exemplos validos:
    - `feat: v121 - reconstrucao 3D do Dogma Central na Bancada e no Atlas`
    - `fix: v122 - correcao de contraste no modo noturno do Cariotipo`
    - `chore: v121 - tokens UV no mini-gel clinico, piso tipografico SVG >= 7.5px e limpeza scratch`
- **Versao obrigatoria:** incluir sempre a versao atual do `sw.js` (`v<N>`) logo apos `<type>: `.
- **Proibicoes no texto do commit:**
  - **NAO** usar escopo `(beta)` (a aplicacao principal e a versao 3.0; `/classic` e `index.html` permanecem apenas como recordacao historica).
  - **NAO** usar `"Série 0x"`, `"Serie X"` ou `"Rodada X"`.
  - **NAO** usar travessao (`—` / `–`); usar sempre hifen simples (` - `).

## Diretrizes Gerais do Projeto

- Trabalhar exclusivamente sobre a aplicacao principal (`beta.html`, `assets/js/beta/`, `assets/style/beta/`, `sw.js`, `tests/`); nao alterar `/classic` nem `index.html`.
- Nunca executar `git push` sem solicitacao explicita do usuario.
- Nunca versionar arquivos ou pastas temporarias de auditoria (como `scratch/`).
- Preservar os portoes de engenharia de `npm run verify`: `0` estilos inline em `beta.html`, `0` CDNs, todo `.js` sob `assets/js/beta/` `< 1.250` linhas e listado no `sw.js`, todo `.css` (exceto `tokens.css`) `< 800` linhas, `BETA_CORE_ASSETS < 1,05 MB`, `0` `NaN`/`Infinity`/`undefined` em SVGs e `0` violacoes `axe-core` WCAG AA.

## Contexto e Logs (`docs/`)

- **Cold-start economico:** ao iniciar uma nova conversa, ler primeiro `docs/PROJECT_STATE.md` (e consultar `docs/logs/INDEX.md` / `docs/logs/v<N>.md` apenas sob demanda).
- **Fechamento de rodada:** ao concluir mudancas relevantes, atualizar `docs/logs/v<N>.md`, `docs/logs/INDEX.md` e `docs/PROJECT_STATE.md` seguindo a skill `project-log-context`.

## QA Visual 2D + 3D Obrigatorio

- Toda alteracao em animacoes 2D/3D, estudios, laboratorios ou Atlas exige executar `npm run qa:visual` (grades 3x3 + tiras 2x2 em `docs/logs/evidence/v<N>/`) e inspecionar visualmente as imagens com IA antes do commit, seguindo a skill `visual-animation-qa`.
