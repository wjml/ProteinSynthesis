# Armadilhas Criticas e Invariantes — ProteinSynthesis 3.0

> **Nivel 1.5 (sob demanda, `<= 140` linhas):** consulte apenas a secao do subsistema em que for mexer para evitar regressoes ja resolvidas em versoes anteriores.

## 3D / Three.js (`assets/js/beta/three/`)

- **`Matrix4.decompose()` com escala zero:** retorna `scale = [1, 1, 1]` para `makeScale(0, 0, 0)`. Em testes/invariantes de `InstancedMesh`, medir sempre a norma das colunas da matriz.
- **Zero geometria fantasma no B/A/Z-DNA (`scene_bdna_canon_3d.js`):** a dupla-helice deve ter **exatamente 2** backbones `TubeGeometry`; nunca criar tubos Fresnel de "guia de sulco" (sulcos sao espaco negativo vazio).
- **Halos e aneis translucidos (`scene_aminoacid_3d.js`, `scene_plasmid_3d.js`):** restringir `halo` esferico de AA a `repr === 'surface'` e `vecRing` do plasmideo a `!valid` (0 halos gigantes em `ballstick` e 0 aneis fantasma em Golden Gate valido).
- **Animacao 60fps sem `setInterval`:** todo controlador 3D deve usar `onFrame` / `requestAnimationFrame`; `lint_and_check.mjs` bloqueia `setInterval(` em controladores 3D.
- **Vendor Three.js:** `assets/js/vendor/three.bundle.mjs` deve ficar `< 600 KB` raw; rebuild apenas via `npm run build:vendor`.
- **Ciclo WebGL sem leak e HiDPI:** manter `canvas <= 1` ativo por vez no ciclo de troca de cenas e altura travada em `dpr=2`.

## 2D SVG (`assets/js/beta/*_renderer.js`)

- **`0` `NaN`/`Infinity` em SVGs:** validar todos os `path`, `x/y`, `width/height` e `viewBox` em bordas curtas (`n = 4`) e longas (`90 pb`).
- **Proporcao por comprimento em Transcricao `2D+3D` (`transcription_renderer.js`):** nunca sobrescrever `viewBox` proporcional `0 0 ${totalW} 396` com `0 0 920 396` fixo; limpar `style.width` inline no modo `both` e preservar `display: block` em `#tx-scene-svg`.
- **Tokens semanticos em mini-gel (`pedagogy_studio.js`, `pedagogy_visuals.js`):** proibido usar hexes fixos (`#0b1220`, `#111c32`, `#38bdf8`, `#34d399`, `#f87171`); usar `var(--gel-*)` de `tokens.css`.

## CSS & Cascata Lazy (`assets/style/beta/`)

- **`@layer components` obrigatorio:** todo CSS lazy (`studios_core.css`, `studios.css`, `labs.css`, `labs_research.css`, `atlas_eval.css`, `eval_pedagogy.css`, `guides.css`, `three_view_mode.css`) deve envolver regras em `@layer components { ... }` para impedir inversao de cascata independente da ordem de carregamento (ex.: Atlas TOC antes vs. depois de Avaliacao).
- **Isolamento de seletores:** `eval_pedagogy.css` nao pode conter `.atlas-`/`#atlas-`/`.codon-cell`/`.wb-`; `labs.css`/`labs_research.css` nao podem conter `.atlas-`/`#atlas-`.
- **Split-stages horizontais (`three_view_mode.css`):** manter `stackBoth: true` em Replicacao e Transcricao no modo `2D+3D`.
- **Orcamento:** cada `.css` (exceto `tokens.css`) `< 1.050` linhas (aviso `>= 900`); `beta.html` com `0` atributos `style="..."` e `0` `<style>`.

## Service Worker, Build & PWA (`sw.js`, `beta.html`)

- **Cobertura total no `sw.js`:** todo `.js` sob `assets/js/beta/` deve ter `< 1.500` linhas (aviso `>= 1.300`) e constar em `BETA_CORE_ASSETS` ou `BETA_LAZY_ASSETS` (nunca nos dois, sem duplicatas).
- **Orcamento de precache:** `BETA_CORE_ASSETS <= 1,05 MB` raw; `0` CDNs externos em `beta.html`; minimo 8 `<template data-lazy-tpl>`.
- **Icones (`icons.js`):** proibido `MutationObserver` global; toda classe `fa-*` usada em `beta.html` ou `assets/js/beta/` precisa existir em `icons.js`.
- **Nao tocar legado:** nunca alterar `index.html` nem `/classic`.

## i18n (12 Idiomas) & Acessibilidade

- **Auditoria obrigatoria:** rodar `npm run i18n:audit` sempre que alterar chaves ou textos; manter RTL arabe (`?lang=ar`), tema escuro e `cb-safe` com `0` violacoes `axe-core` WCAG AA.

## Playwright, QA Visual & Logs

- **Nao sobrescrever `--reporter`:** passar `--reporter=list` isolado na CLI desativa `scripts/playwright_evidence_reporter.mjs` e deixa de arquivar prints em `docs/logs/evidence/v<N>/playwright/`.
- **Merge parcial no `qa:visual`:** sempre usar `scripts/qa_visual_animations.mjs` (agora mescla grades `2x2`/`3x3`/`5x6` sem apagar outras grades) e conferir `npm run logs:sync` antes de fechar o log `docs/logs/v<N>.md`.
- **Governanca de contexto:** `AGENTS.md <= 45L`, `docs/PROJECT_STATE.md <= 95L`, `docs/logs/v*.md <= 140L`, `docs/PITFALLS.md <= 140L`, e versao sincronizada entre `sw.js`, `PROJECT_STATE.md` e `INDEX.md` (validados em `npm run check`).
