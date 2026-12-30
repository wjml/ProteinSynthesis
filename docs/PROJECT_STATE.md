# Estado do Projeto — ProteinSynthesis 3.0

> **Cold-Start (Nivel 0, `< 800` tokens):** leia primeiro este arquivo. Consulte [docs/logs/INDEX.md](logs/INDEX.md) e [docs/logs/v192.md](logs/v192.md) apenas sob demanda.

- **Versao atual (`sw.js`):** `v192`
- **Ultimo marco:** Remocao de fitas fantasmas B/A/Z-DNA 3D + limpeza AA/Plasmideo; invariantes de alto nivel em todas as 16 cenas 3D + 2D; reporter automatico de prints Playwright; QA visual 3 camadas (`2x2`/`3x3`/`5x6` — 20 modulos / 600 quadros); logs universais e skills evolutivas.
- **Portoes atuais:** `build:fast` OK (`v192`), `check` OK (231 JS, 0 inline styles, 0 CDNs, `940.9 KB`), `test:unit` 273/273 OK, `i18n:audit` OK (12 idiomas), Playwright 14/14 OK (13 prints arquivados automaticamente).
- **Log mais recente:** [docs/logs/v192.md](logs/v192.md) | **Indice:** [docs/logs/INDEX.md](logs/INDEX.md)

## Mapa de Arquitetura (App Principal 3.0)

| Camada | Caminhos Principais | Observacoes |
| :--- | :--- | :--- |
| **Entrada / PWA** | `beta.html`, `sw.js`, `server.js` | `<template data-lazy-tpl>` (17); nunca alterar `/classic` ou `index.html`. |
| **Core & UI** | `assets/js/beta/core/`, `assets/js/beta/app.js`, `assets/style/beta/` | `theme_boot.js`, `view_mode_3d.js` (`2d`/`both`/`3d`), CSS lazy em `@layer components`. |
| **Motor Bio** | `assets/js/shared/bioinformatics.js`, `assets/js/beta/bio.js` | Isomorfico (cliente + Web Worker + API REST `/api/v1/analyze`). |
| **Estudios 2D** | `replication_renderer.js`, `transcription_renderer.js`, `ribosome_renderer.js`, `protein_structure_renderer.js`, `dogma_central_renderer.js` | SVG 2D sincronizado aos palcos 3D; escala proporcional ao comprimento. |
| **Cenas 3D** | `assets/js/beta/three/` (26 modulos lazy, 16 cenas) | Vendor `< 600 KB`, PMREM PBR, ribbons Bishop, 60fps `onFrame`. |
| **Labs & Atlas** | `workbench/`, `advanced_genomics_studio.js`, `atlas_studio.js`, `visuals_atlas_*.js` | 10 labs + Atlas Vivo 11 capitulos + Avaliacao/ENEM. |
| **QA & Evidencias** | `scripts/qa_visual_animations.mjs`, `scripts/playwright_evidence_reporter.mjs`, `tests/` | `2x2`/`3x3`/`5x6` + prints Playwright em `docs/logs/evidence/v<N>/` (gitignored). |

## Comandos Essenciais

```bash
npm run build:fast     # Build dist/ rapido
npm run verify         # Portoes estaticos + 273 testes unitarios Node
npm run i18n:audit     # Integridade dos 12 idiomas
npm run qa:visual      # 20 modulos x 3 camadas (2x2, 3x3, 5x6 = 60 folhas / 600 quadros)
npm run qa:visual:fast # Apenas grades 5x6 (fluidez 30 quadros)
npm run test:anim      # Playwright animacoes 2D+3D (arquiva prints automaticamente)
```

## Armadilhas Criticas Conhecidas

- **`Matrix4.decompose()` no Three.js:** retorna `scale = [1, 1, 1]` para `makeScale(0, 0, 0)`; usar norma das colunas em testes de `InstancedMesh`.
- **Geometria fantasma em DNA 3D:** dupla-helice deve ter **exatamente 2** backbones `TubeGeometry` (nunca tubos Fresnel de "guia de sulco"); sulcos sao espaco negativo vazio.
- **Cascata CSS lazy:** manter todo CSS lazy em `@layer components { ... }` e `stackBoth: true` nos split-stages horizontais (Replicacao/Transcricao).
- **Playwright reporter:** nao passar `--reporter=list` isolado na CLI ao rodar testes se quiser arquivar prints em `docs/logs/evidence/v<N>/playwright/` (usar configuracao padrao do `playwright.config.js`).
- **Retencao local:** manter no maximo as 2 versoes mais recentes em `docs/logs/evidence/` e limpar `tests/report/` / `tests/test-results/` apos rodadas.
