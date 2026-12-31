---
name: threejs-molecular-sciviz
description: Padrão ouro de visualização molecular científica 3D em Three.js WebGL para o ProteinSynthesis 3.0. Usar sempre que criar, refatorar ou polir cenas 3D em assets/js/beta/three/, materiais PBR, iluminação PMREM, ribbons Bishop, rótulos 3D projetados ou animações cinemáticas respeitando os gates de build/SW.
---

# Three.js Molecular Sci-Viz — Padrão Ouro (ProteinSynthesis 3.0)

Esta skill define os padrões técnicos, estéticos e pedagógicos obrigatórios para todas as cenas 3D do **ProteinSynthesis 3.0**, mirando fidelidade e acabamento visual de nível **Mol* / ChimeraX / BioRender / David Goodsell**, 100% procedural e offline.

## 1. Guardrails Invioláveis do Projeto

- **Orçamento do vendor (`assets/js/vendor/three.bundle.mjs`):** `< 600 KB` raw e `dist/assets/b/v-three-*.js.br < 165 KB`, `0 eval` / `0 new Function`, `0` CDN.
  - **NUNCA** exportar `ExtrudeGeometry`/`Shape` (+21 KB raw) nem `EffectComposer`/`OrbitControls`. Use `BufferGeometry` paramétrica (Bishop frames) em JS puro nos módulos lazy.
- **Orçamento do Core (`BETA_CORE_ASSETS` em `sw.js`):** `<= 1.050.000 B`.
  - Todo módulo em `assets/js/beta/three/*.js` DEVE ficar em `BETA_LAZY_ASSETS` (impacto zero no boot).
  - Evitar crescer `beta.html` ou CSS core (`utilities.css`) acima de `~1,2 KB`; preferir montagem DOM lazy nos controladores 3D.
- **Limites de arquivo:** `< 1.500` linhas por `.js` sob `assets/js/beta/` (aviso `>= 1.300`); `< 1.050` linhas por `.css` (exceto `tokens.css`, aviso `>= 900`); zero `style="..."` inline em `beta.html`.
- **100% Node-safe:** `build*Scene`, `update*State` e `update*Frame` jamais acessam `window` ou `document` diretamente (testados diretamente em `node --test`).
- **Portão de i18n 3D (12 idiomas) + 12 temas + `cb-safe` + WCAG AA:** toda string em `annotations` (`label`/`basicLabel`/`body`), `legend`, `focusPresets`, `pickMeta` e HUD 3D DEVE estar registrada nos 11 pacotes `assets/i18n/<lang>/*.json`, reagir a `beta:settings-changed` e preservar contraste `>= 4.5:1`.

## 2. Regras de Ouro de Qualidade Visual, Científica e GPU

1. **Nunca deixar `scene.environment = null` com PBR:** sempre gerar um environment map procedural com `PMREMGenerator` (light-box de estúdio com faixa `--iridescent-end`), `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap` + `ShadowMaterial`, e recalcular `FogExp2` após o fit da câmera (ver `references/pbr_lighting_and_materials.md`).
2. **Nunca renderizar Cryo-EM facetado, "bolhas de sabão" translúcidas nem Fresnel invisível no Tema Claro:** `IcosahedronGeometry` no Three.js é **não-indexada** (`index === null`). Em `buildOrganicSurfaceGeometry`, SEMPRE soldar vértices (`weldAndComputeSmoothNormals`) para normais suaves + vertex colors de cavidade AO (`vertexColors: true`). Para enzimas catalíticas (Ribossomo 60S/40S, RNA Pol II, DNA Pol III/ε/δ, Helicase, Topoisomerase, Cas9/Cas12a), usar **domínios opacos acetinados** (`makeBioDomainMat` com `roughness ~0.42`, `sheen ~0.45`, sombras reais e canal catalítico frontal aberto) reservando `makeEnzymeShell` Fresnel dual (`uIsDark`, `depthWrite: false`, `customProgramCacheKey`) para membranas, túneis e tampas frontais cortáveis (`✂ Corte`).
3. **Coreografia Contínua com Entrada/Saída e Reaproveitamento de Atores (`mol_choreo_3d.js`):**
   - **Proibido reconstruir cena inteira a cada passo de Play/scrubber:** exportar `get*3dTopologyKey` (independente de `progress`/`step`/`subPhase`) + `update*3dState` atualizando curvas (`updateCurveTubeGeometry`), instâncias e atores in-place a 60 fps.
   - **Entrada/saída biológica:** enzimas só aparecem quando pertinentes (`applyActorPresence`) e saem suavemente ao concluir; **nunca** renderizar pré-RNAm ou produtos antes de `step > 0` ("saindo do além").
   - **Reaproveitamento de moléculas Hero:** no Dogma Central e Dobramento Proteico (1ª→2ª→3ª→4ª), a **mesma cadeia** transforma-se continuamente (morph 3D + causas físicas visíveis como pontes de H fechando em zíper e subunidades parceiras acoplando).
   - **Fosfatos PO₄⁻ integrados:** no Nível Avançado, posicionar nós PO₄⁻ exatamente sobre o eixo do esqueleto açúcar-fosfato (ponto médio fosfodiéster entre pares consecutivos) com `pickMeta` — nunca bolinhas soltas flutuando fora da fita!
4. **Nunca usar `TubeGeometry` cilíndrico genérico para α-hélices e folhas-β:** usar `buildBishopRibbonGeometry` com **Bishop Parallel Transport**, fita chanfrada para α-hélice, fita plana com **ponta de seta 3D** para folha-β e **vertex colors** para pLDDT/bioquímica/cadeia (ver `references/bishop_ribbons_and_instancing.md`).
4. **Nunca desenhar purinas e pirimidinas iguais, nunca fixar eixo X global e NUNCA adicionar "fitas/tubos fantasma" de guia de sulco:** purinas (A, G) ocupam ~58% do vão (placa bicíclica), pirimidinas (T, C, U) ocupam ~42% (hexágono), com **2 pontes H tracejadas** em A=T/A=U e **3 pontes H** em C≡G, sempre orientadas pelo eixo local da hélice. Uma dupla-hélice de DNA deve ter **EXATAMENTE 2 backbones `TubeGeometry`** (sulcos Maior/Menor são espaço negativo vazio indicados por rótulos/âncoras — jamais tubos Fresnel translúcidos extras); igualmente, evitar halos esféricos grandes cortando ligações em moléculas pequenas (`ballstick`/`cpk`) e anéis-fantasma deslocados atrás de plasmídeos válidos.
5. **Enquadramento por Caixa Projetada (Box Fit) + Câmera Respeitosa:** usar projeção dos 8 cantos da `Box3` no plano da câmera descontando header/HUD para preencher **60–75%** da área útil (jamais bounding sphere genérico que encolhe moléculas horizontais para 25%). Usar `fit: 'initial'` na carga inicial (garantindo `immediate: true` no primeiro fit), `fit: 'always'` apenas na troca de nível/preset/PDB, e `fit: 'none'` em Play/scrubber/sliders.
6. **Higiene de GPU e Recursos Compartilhados:**
   - `IntersectionObserver` obrigatório + registro global de palcos ativos em `mol_stage_3d.js` (0 fps desperdiçados quando oculto/fora da tela).
   - Hit-test invisível SEMPRE via `matBank.hitProxy` (`MeshBasicMaterial({ colorWrite: false, depthWrite: false })` compartilhado) — **nunca** `makeEnzymeShell({ opacity: 0.01 })`.
   - Marcar materiais do `matBank` com `userData.shared = true` e geometrias de pool com `userData.pooled = true`; nunca dar `.dispose()` neles em `disposeObject3dTree`.
7. **Rótulos 3D Legíveis, Sem Colisões e Sem `ndc.z > 0.96`:**
   - Jamais usar `ndc.z > 0.96` (em perspectiva `near=0.1, far=260`, `d=14` já dá `z_ndc ≈ 0.986`, lavando 100% dos rótulos!). Usar distância em espaço de câmera relativa ao `target` (`opacity: 1` na frente, mínimo `0.80` atrás).
   - Agrupar Legenda e Chips de Foco num único header flex (`.three-top-bar`) para 0 sobreposições; empurrar rótulos radialmente para fora da silhueta com `topSafe`/`bottomSafe` reais, `halfW` real e terminação da linha líder na borda da pílula; só projetar quando câmera/âncoras mudarem (dirty check).
   - Interceptar `Escape` quando o inspetor 3D estiver aberto (não fechar `<dialog>` pai) e sincronizar a tecla `L` com `aria-pressed` do botão `Rótulos`.
8. **Nível de Detalhamento 3D Adaptativo (`detailLevel`: `basic` / `intermediate` / `advanced`):** toda cena recebe `detailLevel = readDetailLevel3d()` sincronizado a `data-layer` / `beta:settings-changed`:
   - `basic`: silhuetas limpas, cores claras, até 3 rótulos essenciais (`basicLabel`), sem poluição microscópica.
   - `intermediate`: ribbons Bishop α/β + setas 3D, purinas vs. pirimidinas + 2/3 pontes H, Cryo-EM Fresnel suave, até 5 rótulos funcionais e foco guiado.
   - `advanced`: detalhamento máximo (planos peptídicos, cadeias laterais, PO₄⁻ externos, Mg²⁺/Fe²⁺/O₂, sub-domínios HNH/RuvC/CTD/H1, pLDDT na fita e corte transversal `localClippingEnabled` com `Plane` persistente).

## 3. Referências Técnicas

- Iluminação PBR, PMREM, Fresnel dual, hitProxy e corte transversal: [references/pbr_lighting_and_materials.md](./references/pbr_lighting_and_materials.md)
- Ribbons Bishop, superfícies Cryo-EM soldadas, `InstancedMesh` e anti-rebuild: [references/bishop_ribbons_and_instancing.md](./references/bishop_ribbons_and_instancing.md)
- Checklist de QA visual (incluindo Playwright WebGL real) e comandos de verificação: [references/visual_qa_checklist.md](./references/visual_qa_checklist.md)
- Pipeline completo de QA visual quadro a quadro 2D + 3D em grades 3×3 e tiras 2×2: skill `visual-animation-qa` (`.agents/skills/visual-animation-qa/SKILL.md`)
