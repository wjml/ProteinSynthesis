---
name: visual-animation-qa
description: Padrao obrigatorio de QA visual em 3 camadas (2x2, 3x3 e 5x6 de 30 frames) para TODAS as animacoes, simulacoes e esquemas visuais 2D e 3D do ProteinSynthesis 3.0, otimizando tokens sem perda de qualidade. Usar sempre que alterar animacoes, estudios, labs, Atlas ou antes de fechar uma versao.
---

# QA Visual 3 Camadas (`2x2` + `3x3` + `5x6`) — Fluidez Real & Economia de Tokens

Testes unitarios nao capturam pecas soltas, fitas fantasmas, flicker entre quadros, colisoes visuais ou cortes de HUD. Este padrao gera **3 niveis de evidencia em passada unica** (30 quadros capturados uma vez -> `2x2`, `3x3` e `5x6` compostos em memoria).

## 1. Piramide de Evidencias e Estrategia de Tokens

| Grade | Quadros | Resolucao / Formato | Uso Principal | Economia de Tokens |
| :--- | :---: | :---: | :--- | :--- |
| **`5x6`** | **30** | `2000x1560` WebP q88 | Auditoria completa de **fluidez, continuidade, flicker e geometria fantasma** em 30 angulos/etapas | **30x** menos tokens vs. prints soltos |
| **`3x3`** | **9** | `1920x1170` WebP q88 | Visao geral balanceada de marcos da timeline (`0%..100%`) para revisao rapida | **9x** menos tokens |
| **`2x2`** | **4** | `1920x1080` PNG HD | Close-ups de ultra alta definicao (bases, pontes H, tipografia, HUD, curta vs. longa) | Detalhe maximo |

- **Fluxo inteligente de leitura com IA:** inspecionar primeiro **`*_5x6.webp`** (ou `.png` em versoes anteriores — 30 quadros em 1 unica leitura!) em `MediaResolution: "high"` + **`*_2x2.png`** para detalhes finos; consultar `*_3x3.webp` em resumos/comparacoes rapidas. (`--format png` disponivel se precisar PNG em todas as grades.)

## 2. Comandos

```bash
npm run qa:visual                        # Todos os 20 modulos x 3 grades (2x2 PNG + 3x3/5x6 WebP; poda auto > 2 versoes)
npm run qa:visual:fast                   # Apenas grades 5x6 (mescla manifest.json preservando 2x2/3x3)
npm run qa:visual -- --from 17 --to 18   # Re-captura cirurgica de modulos especificos (mescla manifest.json)
npm run qa:visual -- --suite studios|labs|atlas|2d|3d
npm run test:anim                        # E2E Playwright (arquiva prints automaticamente em playwright/)
```

## 3. Rubrica Obrigatoria de Inspecao Visual com IA (10 Criterios)

1. **Conectividade Geometrica:** zero pecas flutuantes/desconectadas ou instancias gigantes em `(0,0,0)`.
2. **Contagem Anatomica & Zero Geometria Fantasma:** dupla-helice de DNA tem **EXATAMENTE 2 fitas** (proibido tubos Fresnel de "guia de sulco" simulando 3a/4a fita fantasma; sulcos sao espaco negativo vazio); zero halos esfericos cortando atomos em `ballstick`; zero aneis-fantasma deslocados atras de plasmideos validos.
3. **Polaridade & Rigor Biologico:** bases voltadas ao lado correto (RNAm `+Y` no ribossomo, Poli-A `-Y` na Transcricao, purina 58% vs pirimidina 42%, 2 vs 3 pontes H, quiralidade B/A destra vs Z levogira).
4. **Fluidez Real (`5x6` — 30 quadros):** progressao suave sem micro-pulos, flicker, saltos de largura de ribbon na desnaturacao ou congelamentos (`Δ% > 0.04%`).
5. **Sincronizacao 2D + 3D:** mesma fase biologica nos quadros equivalentes.
6. **Ausencia de Colisoes / Atravessamentos:** RNA nao atravessa ribossomo/polimerase; DNA nao atravessa enzimas/histonas.
7. **Rotulos, Legendas & HUD:** `0` sobreposicao na barra superior, `0` corte nas bordas, linhas-lider ancoradas na estrutura certa.
8. **Proporcao por Comprimento & Estabilidade HiDPI:** DNA 2D/3D visivelmente maior em 90 pb vs 18 pb; altura travada em `dpr=2`.
9. **Contraste & Clareza:** zero quadros em branco, legibilidade claro/escuro e Atlas TOC consistente pre/pos-Avaliacao.
10. **Prints Playwright:** conferir `docs/logs/evidence/v<N>/playwright/run_manifest.json` apos execucao da suite E2E.

## 4. Evolucao Continua

- Sempre que um bug visual escapar dos testes, adicionar um invariante permanente em `tests/unit/` e aprimorar esta rubrica ou o `scripts/qa_visual_animations.mjs` para que a classe de defeito jamais retorne.
