# Checklist de QA Visual (WebGL Real), Didática e Verificação 3D

Testes unitários em Node (`node --test`) **não** detectam facetas low-poly, Fresnel lavado no tema claro, rótulos com `opacity: 0.52`, colisões de HUD ou vazamento de GPU em background. Antes de considerar qualquer cena ou upgrade Three.js pronto, validar TODOS os itens abaixo:

## 1. Qualidade Visual & Materiais (Validar em Screenshots WebGL Reais)
- [ ] `scene.environment` ativo via `PMREMGenerator` (nenhum metal refletindo preto).
- [ ] `ACESFilmicToneMapping` + `SRGBColorSpace` ativos + `FogExp2` calibrado após o Box Fit.
- [ ] Superfícies Cryo-EM soldadas com normais suaves (zero facetas low-poly de `IcosahedronGeometry` não-indexada).
- [ ] Envelopes translúcidos usam `depthWrite: false` + Fresnel dual (`uIsDark`): silhueta nítida tanto em **tema claro** quanto em **tema escuro** e **`cb-safe`**, reagindo a `beta:settings-changed`.
- [ ] Zero bolhas fantasmas em hit-test invisíveis (uso obrigatório de `matBank.hitProxy`).
- [ ] Projected Box Fit preenchendo **60–75%** da área livre (moléculas horizontais nunca minúsculas).

## 2. Rigor Científico & Geometria
- [ ] Zero `NaN` / `Infinity` em `position`, `normal`, `color` e `instanceMatrix` de todas as malhas e instâncias.
- [ ] α-hélices em fita chanfrada e folhas-β com ponta de seta 3D; pLDDT/bioquímica pintados via vertex colors na própria fita.
- [ ] Purinas (~58%) e pirimidinas (~42%) diferenciadas + 2 vs 3 pontes de hidrogênio em frame local.
- [ ] Nenhum descolamento de átomos Cα durante vibração térmica nem DNA cortando histonas.

## 3. Didática, Rótulos 3D, GPU & Acessibilidade
- [ ] `fit: 'initial'` (com `immediate: true` no primeiro fit) na carga inicial; `fit: 'always'` ao trocar nível/preset/PDB; `fit: 'none'` durante Play, scrubber e sliders.
- [ ] Rótulos 3D com `opacity >= 0.80` (`1.0` na frente — jamais `ndc.z > 0.96`), `0` `topBarOverlap`, `0` `pinOverlaps`, `0` `pinHudOverlap`, `0` `clippedPins`, linha líder terminando na borda da pílula.
- [ ] `IntersectionObserver` + pausa de palcos ocultos ativos (0 fps desperdiçados fora da tela).
- [ ] `Escape` fecha o inspetor 3D sem fechar `<dialog>` pai; tecla `L` sincroniza `aria-pressed` do botão `Rótulos`; `Auto-girar` sincronizado ao estado real.
- [ ] Zero violações `axe-core` WCAG AA; layout funcional em desktop e mobile (`375px`).

## 4. Portões de Engenharia & i18n
- [ ] Se alterou `scripts/build_vendor_three.mjs`: rodar `npm run build:vendor` e checar `< 600 KB raw`, `< 165 KB .br`, `0 eval`.
- [ ] Todo arquivo em `assets/js/beta/three/` listado em `BETA_LAZY_ASSETS` no `sw.js`; `BETA_CORE_ASSETS <= 1.050.000 B`.
- [ ] Todas as strings 3D (`annotations`, `legend`, `focusPresets`, `pickMeta`, HUD) traduzidas nos 11 pacotes `assets/i18n/<lang>/*.json`.
- [ ] Rodadas intermediárias: `npm run check && node --test tests/unit/v16*.test.mjs && npm run i18n:audit` + captura visual WebGL em Chromium.
- [ ] Fechamento: `npm run build && npm run verify && node scripts/i18n_dom_audit.mjs` + Playwright `beta.spec.js` & `beta_3d.spec.js` (dev e `SERVE_DIST=true`).
