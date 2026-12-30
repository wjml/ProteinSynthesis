# Estado do Projeto — ProteinSynthesis 3.0

> **Leitura de Cold-Start:** leia apenas este documento ao iniciar uma nova sessao (`< 900` tokens). Consulte [docs/logs/INDEX.md](logs/INDEX.md) e o log mais recente apenas quando precisar de historico detalhado ou evidencias visuais.

- **Versao atual (`sw.js`):** `v191`
- **Ultimo marco:** QA visual quadro a quadro 2D+3D completo (17 folhas / 133 quadros aprovados), pipeline `qa:visual`, varredura `test:anim`, limpeza do repositorio e fix Transcricao `2D+3D` 90pb (`stackBoth` + `viewBox`).
- **Portoes atuais:** `npm run check` OK (229 JS, 0 inline styles, 0 CDNs, `BETA_CORE_ASSETS = 940.9 KB`), `test:unit` 269/269 OK, `i18n:audit` OK (12 idiomas), Playwright `beta` + `beta_3d` + `beta_animations_qa` OK.
- **Log mais recente:** [docs/logs/v191.md](logs/v191.md) | **Indice:** [docs/logs/INDEX.md](logs/INDEX.md)

## Mapa de Arquitetura (App Principal 3.0)

| Camada | Caminhos Principais | Observacoes |
| :--- | :--- | :--- |
| **Entrada / PWA** | `beta.html`, `sw.js`, `server.js` | `<template data-lazy-tpl>` (17); nunca alterar `/classic` ou `index.html`. |
| **Core & UI** | `assets/js/beta/core/`, `assets/js/beta/app.js`, `assets/style/beta/` | `theme_boot.js` (anti-FOUC), `view_mode_3d.js` (`2d`/`both`/`3d`), CSS lazy em `@layer components`. |
| **Motor Bio** | `assets/js/shared/bioinformatics.js`, `assets/js/beta/bio.js` | Isomorfico (cliente + Web Worker + API REST `/api/v1/analyze`). |
| **Estudios 2D** | `replication_renderer.js`, `transcription_renderer.js`, `ribosome_renderer.js`, `protein_structure_renderer.js`, `dogma_central_renderer.js` | Renderizacao SVG 2D sincronizada com os palcos 3D. |
| **Cenas 3D** | `assets/js/beta/three/` (26 modulos lazy) | Three.js vendor `< 600 KB`, PMREM PBR, ribbons Bishop, coreografia 60fps `onFrame`. |
| **Labs & Atlas** | `workbench/`, `advanced_genomics_studio.js`, `atlas_studio.js`, `visuals_atlas_*.js` | 10 labs + Atlas Vivo 11 capitulos + Avaliacao/ENEM. |
| **QA & Build** | `scripts/lint_and_check.mjs`, `scripts/qa_visual_animations.mjs`, `tests/` | Grades 3x3 + tiras 2x2 em `docs/logs/evidence/v<N>/` (gitignored). |

## Inventario de Animacoes 2D + 3D & Folhas de QA

| Modulo | 2D SVG | 3D WebGL | Folhas de Contato (`evidence/v<N>/`) |
| :--- | :--- | :--- | :--- |
| **Replicacao** | `replication_renderer.js` | `scene_dna_helix_3d.js` | `01_replication_2d_3x3.png`, `02_replication_3d_3x3.png`, `14_split_seq_length_2x2.png` |
| **Transcricao & Splicing** | `transcription_renderer.js` | `scene_transcription_3d.js` | `03_transcription_2d_3x3.png`, `04_transcription_3d_3x3.png`, `14_split_seq_length_2x2.png` |
| **Traducao / Ribossomo** | `ribosome_renderer.js` | `scene_ribosome_3d.js` | `05_ribosome_2d_3x3.png`, `06_ribosome_3d_3x3.png` |
| **Estrutura Proteica (1a-4a)** | `protein_structure_renderer.js` | `scene_protein_3d.js` | `07_protein_2d_3x3.png`, `08_protein_3d_3x3.png`, `15_protein_presets_2x2.png` |
| **Dogma Central (5 Atos)** | `dogma_central_renderer.js` | `scene_dogma_3d.js` + `mol_dogma_actors_3d.js` | `09_dogma_2d_3x3.png`, `10_dogma_3d_3x3.png` |
| **Cariotipo / Citogenetica** | `visuals_atlas_cytogen.js` | `scene_chromosome_3d.js` | `11_karyotype_3d_3x3.png`, `16_regulation_2d_and_cytogen_2x2.png` |
| **Regulacao, Epigen. & Reparo** | `labs_extra.js` / `research_svg_renderers.js` | `scene_operon_3d.js`, `scene_chromatin_3d.js`, `scene_dna_repair_3d.js` | `12_regulation_3d_3x3.png`, `16_regulation_2d_and_cytogen_2x2.png` |
| **CRISPR, Plasmideo, AA, RNA** | `lab_crispr_karyo.js`, `nextgen_synbio_svg_renderers.js` | `scene_crispr_3d.js`, `scene_plasmid_3d.js`, `scene_aminoacid_3d.js`, `scene_rna_3d.js` | `13_labs_extra_3d_3x3.png` |
| **Atlas Vivo & Patologias** | `atlas_studio.js`, `visuals_atlas_*.js` | `atlas_3d_bridge.js`, `scene_bdna_canon_3d.js`, `scene_pathology_3d.js` | `17_atlas_ui_and_3d_2x2.png` |

## Comandos e Portoes Obrigatorios

```bash
npm run build:fast       # Build dist/ rapido para verificacao
npm run verify           # Lint estatico + todos os testes unitarios Node
npm run i18n:audit       # Integridade dos 12 idiomas
npm run qa:visual        # Gera 17 folhas 3x3 e 2x2 + manifest.json (2D + 3D)
npm run test:anim        # Playwright E2E de progressao e fluidez 2D + 3D
npm run test:smoke       # Playwright beta.spec.js + beta_3d.spec.js
```

- **Portoes inviolaveis:** `0` estilos inline em `beta.html`, `0` CDNs, `.js` em `assets/js/beta/` `< 1.250` linhas e no `sw.js`, `.css` (exceto `tokens.css`) `< 800` linhas, CSS lazy em `@layer components`, `0` `setInterval` em controladores 3D, `BETA_CORE_ASSETS <= 1,05 MB`, `0` `NaN`/`Infinity` em SVGs, `0` `axe-core` WCAG AA.

## Armadilhas Criticas Conhecidas

- **`Matrix4.decompose()` no Three.js:** retorna `scale = [1, 1, 1]` para `makeScale(0, 0, 0)`. Sempre inspecionar norma das colunas da matriz em testes de `InstancedMesh`.
- **Cascata CSS lazy:** todo CSS lazy carregado dinamicamente deve permanecer dentro de `@layer components { ... }` para nunca sobrescrever regras base do Atlas/Bancada fora de ordem.
- **HiDPI (`dpr = 2`):** containers de palcos 3D devem ter altura travada/limitada via CSS para evitar loop de crescimento infinito no `ResizeObserver`.
- **QA visual obrigatorio:** testes unitarios de 2 pontos nao capturam peças soltas, congelamento ou dessincronia 2D+3D — sempre rodar `npm run qa:visual` e inspecionar as grades 3x3 com visao IA.
