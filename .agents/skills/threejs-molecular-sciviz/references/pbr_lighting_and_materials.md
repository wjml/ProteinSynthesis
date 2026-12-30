# Iluminação PBR, PMREM Procedural, Fresnel Dual & Materiais Moleculares

## 1. Pipeline do `WebGLRenderer`
```js
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false // exportPng() já renderiza sincronamente antes do drawImage
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = pal.dark ? 1.12 : 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
```

## 2. Environment Map Procedural Zero-Asset (`PMREMGenerator`)
Criar 1× por palco (e recriar apenas em `syncTheme()`, descartando o `envRT` anterior):
- Caixa invertida (`BoxGeometry(22, 16, 22)`, `MeshBasicMaterial({ side: THREE.BackSide })`) em `#0b1222` (escuro) ou `#dfe7f2` (claro).
- 4 softboxes emissivos HDR (`.color.multiplyScalar(intensity)`):
  1. Overhead Key Strip `(0, 6.6, 2.4)` escala `(9.5, 0.2, 4.6)` `#fff7ed × 3.5 / 2.8`
  2. Side Cool Fill `(-8.8, 1.6, 4.0)` escala `(0.2, 6.2, 7.2)` `#e0f2fe × 1.9 / 1.5`
  3. Iridescent Rim Strip `(7.8, 3.0, -7.8)` escala `(6.2, 4.0, 0.2)` `pal.iridescentEnd × 2.7 / 2.1`
  4. Floor Bounce `(0, -6.6, 0)` escala `(12, 0.2, 12)` `#1e293b/#cbd5e1 × 0.72`
- Compilar `const envRT = pmrem.fromScene(envScene, 0.04)`, descartar `envScene` e `pmrem`, aplicar `scene.environment = envRT.texture; scene.environmentIntensity = pal.dark ? 0.90 : 0.76`.

## 3. Rig 3-Point + Sombras Suaves + Fog Dinâmico
- **Sem `AmbientLight`** (evita lavar sulcos e cavidades).
- `HemisphereLight`: intensidade `0.30` (dark) / `0.42` (light).
- **Key Light (`DirectionalLight`)**: `#fff9f0`, intensidade `1.82 / 1.58`, `(10, 15, 12)`, `castShadow = true`, `shadow.mapSize(1024, 1024)`, `bias = -0.0004`, `normalBias = 0.032`, `radius = 3`, frustum ajustado ao `boundingSphere.radius * 1.45`.
- **Fill Light**: `#dbeafe`, intensidade `0.42 / 0.50`, `(-12, 3, 9)` (sem sombra).
- **Rim Light**: `pal.iridescentEnd || pal.accent`, intensidade `1.32 / 0.90`, `(-9, 7, -14)`.
- **Shadow Catcher**: `PlaneGeometry(44, 44)` em `y = box.min.y - 0.22` com `ShadowMaterial({ opacity: pal.dark ? 0.34 : 0.16, transparent: true, depthWrite: false })`.
- **`FogExp2` Dinâmico**: atualizar `scene.fog.density = baseDens * (14 / Math.max(9, cam.def.radius))` **tanto** em `syncTheme()` **quanto** em `setSceneGroup()` após o Box Fit!

## 4. Perfis `MeshPhysicalMaterial` e `hitProxy`
Marcar todos os materiais do banco com `m.userData.shared = true`:
- **Hit-test Invisível (`bank.hitProxy`)**: usar **1 único** `new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })` compartilhado para esferas Cα ou proxies clicáveis invisíveis. **NUNCA** usar `makeEnzymeShell({ opacity: 0.01 })` (gera bolhas Fresnel fantasmas e dezenas de shaders!).
- **Ribbons / Cadeias (`helix`, `sheet`, `chains`, `vertexRibbon`)**: `roughness: 0.24`, `metalness: 0.04`, `clearcoat: 0.58`, `clearcoatRoughness: 0.18`, `sheen: 0.28`.
- **Apolares**: `roughness: 0.44`, `metalness: 0.02`, `clearcoat: 0.15`, `sheen: 0.35`.
- **Polares**: `roughness: 0.20`, `metalness: 0.04`, `clearcoat: 0.70`, `clearcoatRoughness: 0.16`.
- **Ácidos / Básicos**: `roughness: 0.26`, `metalness: 0.06`, `clearcoat: 0.50`, `iridescence: 0.22`.
- **Dissulfeto (S–S)**: `roughness: 0.20`, `metalness: 0.72`, `clearcoat: 0.35`, `emissiveIntensity: 0.14`.
- **Ferro Heme (Fe²⁺)**: `roughness: 0.15`, `metalness: 0.88`, `clearcoat: 0.45`.

## 5. Envelopes Translúcidos de Enzimas (`makeEnzymeShell` Dual Claro/Escuro)
- **Nunca usar `transmission: 1`** com canvas `alpha: true`.
- **Opt-in `vertexColors`:** passar `{ vertexColors: true }` somente em malhas de `buildOrganicSurfaceGeometry` (que trazem atributo `color` de cavidade AO); jamais em `PlaneGeometry` ou `CylinderGeometry` sem atributo `color`.
- **Shader Fresnel Dual (`uIsDark`) + `customProgramCacheKey`:**
  - Em **tema escuro (`uIsDark > 0.5`)**: `opacity ~0.16`, rim luminoso aditivo `gl_FragColor.rgb += uRimColor * psFresnel * 0.58`.
  - Em **tema claro (`uIsDark <= 0.5`)**: `opacity ~0.24`, rim escurecido/saturado (contorno Goodsell/ChimeraX) `gl_FragColor.rgb = mix(gl_FragColor.rgb, uRimColor * 0.50, psFresnel * 0.72)` para não desaparecer no fundo claro!
  - Definir `m.customProgramCacheKey = () => (vertexColors ? 'ps-enz-vc-v2' : 'ps-enz-v2')`.
- **Corte Transversal Zero-Recompile (`localClippingEnabled`):** manter um `THREE.Plane(new THREE.Vector3(0, 0, -1), 999)` persistente anexado aos materiais elegíveis; ao ativar Corte no Nível Avançado, animar `plane.constant` de `999` para `~0.15` sem recompilar shaders.
- Definir `mesh.renderOrder = 2` e `mesh.castShadow = false` nos envelopes translúcidos.
