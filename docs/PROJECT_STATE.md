# Estado do Projeto — ProteinSynthesis 3.0

> **Cold-Start (Nivel 0, `< 800` tokens):** leia primeiro este arquivo. Sob demanda (Nivel 1/1.5): [docs/CODE_INDEX.md](CODE_INDEX.md) (modulos/exports), [docs/DOM_IDS_MAP.md](DOM_IDS_MAP.md) (IDs de `beta.html`), [docs/PITFALLS.md](PITFALLS.md) (armadilhas), [docs/logs/INDEX.md](logs/INDEX.md) e [docs/logs/v192.md](logs/v192.md).

- **Versao atual (`sw.js`):** `v192`
- **Ultimo marco:** Remocao de fitas fantasmas B/A/Z-DNA 3D + limpeza AA/Plasmideo; QA 3 camadas (`2x2` PNG + `3x3`/`5x6` WebP); hooks Antigravity + git `commit-msg`; 6 skills de dominio; `CODE_INDEX.md`, `DOM_IDS_MAP.md`, `PITFALLS.md`, `HANDOFF.md`; tetos JS `< 1.500L` / CSS `< 1.050L`; `oxlint`, `knip` e `fast-check`.
- **Portoes atuais:** `verify:quiet` OK (check + unitarios + property-based + seguranca + hooks), `lint:ox` OK, `i18n:audit` OK (12 idiomas), Playwright 14/14 OK.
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
| **QA & Contexto** | `scripts/qa_visual_animations.mjs`, `scripts/hooks/`, `.agents/hooks.json` | 6 skills, hooks `SessionStart`/`PreToolUse`/`Stop`, `oxlint`, `knip`, `fast-check`. |

## Comandos Essenciais

```bash
npm run verify:quiet   # Portoes estaticos + unitarios em modo compacto (preferir para IA)
npm run test:affected  # Roda apenas testes unitarios impactados pelo git status (-- --dry-run)
npm run lint:ox        # Linter ultrarrapido (oxlint) em assets/js/beta, shared, src e scripts
npm run audit:deadcode # Auditoria de codigo morto / exports orfaos (knip)
npm run context:all    # Regenera docs/CODE_INDEX.md e docs/DOM_IDS_MAP.md
npm run logs:sync      # Consolida metricas reais de sw.js/git/QA/Playwright (-- --init cria log)
npm run evidence:prune # Mantem apenas 2 versoes em evidence/ e limpa tests/report + test-results
npm run i18n:audit     # Integridade dos 12 idiomas
npm run qa:visual      # 20 modulos x 3 camadas (2x2 PNG + 3x3/5x6 WebP)
```

## Armadilhas Criticas (Resumo — completo em [docs/PITFALLS.md](PITFALLS.md))

- **`Matrix4.decompose()` no Three.js:** retorna `scale = [1, 1, 1]` para `makeScale(0, 0, 0)`; usar norma das colunas em testes de `InstancedMesh`.
- **Zero geometria fantasma em DNA 3D:** exatamente **2** backbones `TubeGeometry` (nunca tubos Fresnel de "guia de sulco").
- **Cascata CSS lazy:** todo CSS lazy em `@layer components { ... }` e `stackBoth: true` em Replicacao/Transcricao.
- **Playwright reporter:** nao passar `--reporter=list` isolado na CLI se quiser arquivar prints em `docs/logs/evidence/v<N>/playwright/`.
