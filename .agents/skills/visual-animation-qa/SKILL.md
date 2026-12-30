---
name: visual-animation-qa
description: Padrao obrigatorio de QA visual quadro a quadro para TODAS as animacoes 2D (SVG) e 3D (WebGL) do ProteinSynthesis 3.0 com economia de tokens via grades 3x3 (9 frames) e tiras 2x2 de alta definicao. Usar sempre que alterar animacoes, estudios, laboratorios, Atlas ou antes de fechar uma versao.
---

# QA Visual Quadro a Quadro (2D + 3D) — Economia de Tokens

Testes unitarios em Node nao detectam pecas soltas, colisoes visuais, congelamento de animacao, desalinhamento de legendas ou dessincronia 2D+3D. Esta skill padroniza a captura e inspecao visual completa de todas as animacoes.

## 1. Estrategia de Economia de Tokens

- **Grades 3x3 (`1920x1170` px — 9 frames por imagem):** cobrem `0%..100%` da timeline de cada animacao 2D e 3D em 1 unico arquivo PNG (~9x menos tokens de imagem do que prints individuais, mantendo nitidez para inspecao em `MediaResolution: "high"`).
- **Tiras 2x2 (`1920x1080` px — 4 frames de alta definicao):** usadas para estados-chave que exigem detalhe fino (split 2D+3D curta vs. longa, presets proteicos 1a-4a ordem, SVGs 2D dos labs, Atlas TOC antes/depois da Avaliacao).
- **Telemetria embutida no cabecalho de cada celula:** indice `#1..#9`, rotulo da etapa/tempo e `Δ%` de pixels alterados em relacao ao quadro anterior (destaque de alerta automatico se `Δ < 0.05%` em animacao continua).

## 2. Comandos

```bash
# Gerar todas as 17 folhas (13 grades 3x3 + 4 tiras 2x2 = 133 quadros) + manifest.json
npm run qa:visual

# Filtrar por subconjunto durante iteracao rapida
npm run qa:visual -- --suite studios
npm run qa:visual -- --suite labs
npm run qa:visual -- --suite atlas
npm run qa:visual -- --suite 2d
npm run qa:visual -- --suite 3d

# Destino customizado (default: docs/logs/evidence/v<N> lido de sw.js)
npm run qa:visual -- --out docs/logs/evidence/v191

# Teste E2E automatizado de progressao e fluidez 2D + 3D
npm run test:anim
```

## 3. Rubrica Obrigatoria de Inspecao Visual com IA (8 Criterios)

Abrir todas as folhas geradas com `read_file(..., ImageOptions: { MediaResolution: "high" })` em lotes paralelos de 4-5 imagens e conferir os 8 criterios:

1. **Geometria & Conectividade:** zero pecas flutuantes/desconectadas (ex.: aneis aromaticos, esferas Ca vazando no ribbon, instancias gigantes presas em `(0,0,0)`).
2. **Polaridade & Rigor Biologico:** bases nitrogenadas voltadas para o lado correto (RNAm +Y no ribossomo, Poli-A no mesmo lado das bases do RNAm, purina vs pirimidina, 2 vs 3 pontes H, fita 5'->3').
3. **Continuidade & Fluidez:** progressao suave entre quadros sem teleporte, sem pulos abruptos de largura do ribbon na desnaturacao e sem congelamento (`Δ% > 0.05%`).
4. **Sincronizacao 2D + 3D:** mesma fase biologica nos quadros equivalentes (nunca pos-processar RNAm antes de concluir a elongacao).
5. **Ausencia de Colisoes / Atravessamentos:** RNA nao atravessa ribossomo ou polimerase; DNA nao atravessa enzimas nem histonas.
6. **Rotulos, Legendas & HUD:** `0` sobreposicao de barra superior, `0` corte na borda direita/inferior, linhas-lider apontando para a estrutura correta.
7. **Proporcao por Comprimento & Estabilidade HiDPI:** DNA 2D e 3D visivelmente mais extenso em sequencia longa (90 pb) do que curta (18 pb), com scroll 2D preservando tamanho dos elementos e sem crescimento infinito de altura em `dpr=2`.
8. **Contraste & Clareza:** zero quadros em branco, legibilidade em tema claro/escuro e Atlas TOC consistente antes e depois de visitar Avaliacao.

## 4. Fechamento

- Qualquer defeito encontrado deve ser corrigido na causa-raiz, blindado em `tests/unit/` ou `tests/specs/beta_animations_qa.spec.js`, re-capturado com `npm run qa:visual` e re-inspecionado antes do commit.
- Registrar os vereditos das 17 folhas na tabela de `docs/logs/v<N>.md` (ver skill `project-log-context`).
