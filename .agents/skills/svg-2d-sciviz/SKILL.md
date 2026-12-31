---
name: svg-2d-sciviz
description: Padrao tecnico para os 17 renderizadores cientificos 2D SVG do ProteinSynthesis 3.0 (estudios, labs e Atlas). Usar sempre que criar, refatorar ou corrigir SVGs em assets/js/beta/*_renderer.js, visuals_*.js ou estilos 2D em assets/style/beta/.
---

# Visualizacao Cientifica 2D SVG — ProteinSynthesis 3.0

Os estudios e labs 2D do ProteinSynthesis 3.0 usam SVG vetorial sincronizado com os palcos 3D, 100% offline, responsivo e acessivel em 12 temas + `cb-safe`.

## 1. Helpers Compartilhados (Nao Reimplementar!)

- `assets/js/beta/svg_3d_defs.js`: gradientes/sombras (`build3dDefs`, `wrap3dDefs`), curvas suaves (`catmullRomPath`), esferas (`emit3dSphere`) e cores por classe (`classSphereFill`).
- `assets/js/beta/svg_scene_pool.js`: pool/memoizacao (`createSvgScenePool`, `createMemoCache`) para animacao 60fps sem recriar DOM inteiro.
- `assets/js/beta/dna_glyphs.js`: contorno de bases purina/pirimidina (`buildContouredBasePath`, `BASE_COLORS`, `baseInk`).
- `assets/js/beta/core/svg_export.js`: criacao de elementos (`elSvg`) e exportacao standalone PNG/SVG.

## 2. Invariantes Obrigatorios

- **Zero `NaN` / `Infinity`:** proteger toda divisao e interpolacao em sequencias curtas (`n = 4`) e longas (`90 pb+`).
- **`viewBox` proporcional em `2D+3D`:** nunca sobrescrever `viewBox` calculado dinamicamente (`0 0 ${totalW} H`) por um `viewBox` fixo; no modo `both`, limpar `style.width` inline, preservar `display: block` no `<svg>` e manter `stackBoth: true` em split-stages horizontais (Replicacao/Transcricao).
- **Tokens semanticos (zero hex fixo):** usar variaveis CSS de `assets/style/beta/tokens.css` (ex.: `var(--gel-bg)`, `var(--gel-band-wt)`, `var(--gel-band-mut)` em mini-geis) para suportar os 12 temas e `cb-safe`.
- **Cascata CSS lazy:** toda regra CSS de estudio/lab/Atlas deve ficar dentro de `@layer components { ... }` (`< 1.050` linhas por CSS, aviso `>= 900`).
- **Limites de modulo:** `< 1.500` linhas por `.js` (aviso `>= 1.300`) e cadastrado no `sw.js`.

## 3. Verificacao

- Rodar `npm run verify:quiet` e, para qualquer mudanca visual/animacao 2D, rodar `npm run qa:visual -- --suite 2d` (ou `--from N --to N`) e inspecionar as folhas `5x6`/`2x2` (skill `visual-animation-qa`).
