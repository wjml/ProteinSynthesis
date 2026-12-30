# Geometria Molecular Procedural, Bishop Ribbons, Cryo-EM Suave & Anti-Rebuild

## 1. Cartoon Ribbon com Bishop Parallel Transport (`buildBishopRibbonGeometry`)
- **Por que Bishop e não Frenet:** frames de Frenet sofrem flip de 180° em pontos de inflexão (loops e transições α↔β), estrangulando a fita. O transporte paralelo de Bishop propaga a normal `N_i` girando-a pelo menor ângulo entre tangentes `T_{i-1} → T_i`.
- **Perfis por estrutura secundária (na mesma `BufferGeometry`):**
  - `H` (α-hélice): seção elíptica larga e chanfrada (`w: 0.28–0.30`, `h: 0.09`).
  - `E` (folha-β): seção retangular plana (`w: 0.28–0.30`, `h: 0.075`) com **ponta de seta 3D** nos últimos sub-segmentos (`w` salta para `0.44–0.50` e afunila até `0.08–0.10` no C-terminal da fita).
  - `C` (coil / loop): seção circular fina (`w: 0.08–0.095`, `h: 0.08–0.095`).
- **Vertex Colors nativos (`vertexColors: true`):** pintar cada anel de vértices pela cor exata do resíduo (`pLDDT`, `chem`, `chain` ou `ss`) em **1 único draw call por segmento**.

## 2. Superfície Orgânica Cryo-EM Suave (`buildOrganicSurfaceGeometry`)
- **ARMADILHA CRÍTICA:** `IcosahedronGeometry(1, detail)` no Three.js é **NÃO-INDEXADA** (`geo.index === null`). Chamar `geo.computeVertexNormals()` diretamente gera normais planas por triângulo (**aspecto facetado de bola de cristal low-poly**)!
- **Solução obrigatória (`weldAndComputeSmoothNormals`):**
  1. Deformar os vértices pelo campo suave de soma de lóbulos gaussianos + micro-relevo harmônico.
  2. Soldar vértices por chave quantizada (`Math.round(x*1e4), Math.round(y*1e4), Math.round(z*1e4)`) em uma `BufferGeometry` **indexada** e chamar `computeVertexNormals()`.
  3. Gerar atributo `color` (sombreamento de cavidade Cryo-EM suave entre `0.78` nos sulcos e `1.0` nas cristas) e usar `{ vertexColors: true }` no `makeEnzymeShell` correspondente.
- Resultado: silhueta orgânica sedosa estilo mapa Cryo-EM 12 Å (ChimeraX) em ~2–4 ms, 0 assets externos.

## 3. Ácidos Nucleicos com Rigor Estrutural
- **B-DNA:** `10.5 pb/volta`, `phaseGap ≈ 2.25 rad` (sulco maior e menor distintos), esferas PO₄⁻ externas + pentoses.
- **Frame Local (nunca fixar eixo X global):** derivar o eixo local da hélice a partir dos pares adjacentes (`prevMid → nextMid`) e posicionar fosfatos PO₄⁻ radialmente a partir do ponto médio do par (`mid → pA` / `mid → pB`), funcionando em qualquer posição/orientação 3D.
- **Purinas vs. Pirimidinas (`InstancedMesh`):** purinas (A, G) ocupando ~58% do vão (placa bicíclica), pirimidinas (T, C, U) ocupando ~42% (hexágono), + **2 pontes H tracejadas** (`A=T`/`A=U`) vs **3 pontes H** (`C≡G`).
- **Cromatina:** sempre gerar a super-hélice de 1,65 volta canhota (147 pb) no **espaço local** de cada nucleossomo (`applyMatrix4(nuc.matrix)`) para nunca cortar o octâmero de histonas.
- **RNA Multi-Stem:** parsear dot-bracket em árvore de stems (suportando empilhamento coaxial para stems aninhados e leque para stems irmãos) com geometria A-RNA (11 pb/volta).

## 4. Contrato Anti-Rebuild & Pool Seguro
- **Pool de geometrias unitárias (`mol_geom_pool_3d.js`):** marcar com `geo.userData.pooled = true`.
- **Proteção no `disposeObject3dTree`:**
  ```js
  if (obj.geometry && !obj.geometry.userData?.pooled) obj.geometry.dispose?.();
  if (obj.material) {
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => { if (m && !m.userData?.shared) m.dispose?.(); });
  }
  ```
- **Separação em 3 fases:** `getTopologyKey(payload)` → `build*Scene(...)` (só quando a topologia muda) → `update*State(group, payload)` (atualiza `InstancedMesh`, transforms e visibilidade in-place em `< 0,5 ms` durante Play/sliders) → `update*Frame(group, dt, now)` (damping `1 - Math.exp(-k * dt)`, zero alocações no `rAF`).
