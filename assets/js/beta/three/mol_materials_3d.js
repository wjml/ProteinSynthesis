/**
 * assets/js/beta/three/mol_materials_3d.js
 * Paleta sincronizada aos 12 temas + cb-safe, banco de materiais PBR MeshPhysicalMaterial,
 * factory Cryo-EM Fresnel (depthWrite: false), LOD pedagógico (basic/intermediate/advanced)
 * e helpers de posicionamento + dispose seguro (protege recursos compartilhados).
 */

const FALLBACK_PALETTE = Object.freeze({
  surface: '#ffffff',
  bg: '#f8f7f4',
  fg: '#1c1917',
  muted: '#57534e',
  accent: '#0f766e',
  iridescentEnd: '#0369a1',
  strandLead: '#0369a1',
  strandLag: '#be185d',
  apolar: '#9a5b00',
  polar: '#0f766e',
  acid: '#b91c1c',
  basic: '#2563eb',
  supercoil: '#9a3412',
  danger: '#b91c1c',
  success: '#147538',
  warn: '#d97706',
  baseA: '#2563eb',
  baseT: '#9a5b00',
  baseC: '#15803d',
  baseG: '#b91c1c',
  baseU: '#7e22ce',
  dark: false
});

function readVar(cs, name, fallback) {
  const v = cs?.getPropertyValue(name)?.trim();
  return v || fallback;
}

export function readDetailLevel3d() {
  if (typeof document === 'undefined' || !document.body) return 'intermediate';
  const layer = document.body.getAttribute('data-layer');
  if (layer === 'basic' || layer === 'intermediate' || layer === 'advanced') return layer;
  return 'intermediate';
}

export function readThemePalette3d() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) {
    return { ...FALLBACK_PALETTE };
  }
  const cs = window.getComputedStyle(document.body);
  const dark = document.body.classList.contains('dark-theme');
  const cbSafe = document.body.classList.contains('cb-safe');
  const strandLead = readVar(cs, '--strand-lead', FALLBACK_PALETTE.strandLead);
  return {
    surface: readVar(cs, '--surface', dark ? '#161b22' : FALLBACK_PALETTE.surface),
    bg: readVar(cs, '--bg', dark ? '#0d1117' : FALLBACK_PALETTE.bg),
    fg: readVar(cs, '--fg', dark ? '#e6edf3' : FALLBACK_PALETTE.fg),
    muted: readVar(cs, '--muted', dark ? '#8b949e' : FALLBACK_PALETTE.muted),
    accent: readVar(cs, '--accent', dark ? '#2dd4bf' : FALLBACK_PALETTE.accent),
    iridescentEnd: readVar(cs, '--iridescent-end', strandLead),
    strandLead,
    strandLag: readVar(cs, '--strand-lag', FALLBACK_PALETTE.strandLag),
    apolar: readVar(cs, '--chem-apolar', FALLBACK_PALETTE.apolar),
    polar: readVar(cs, '--chem-polar', FALLBACK_PALETTE.polar),
    acid: readVar(cs, '--chem-acid', FALLBACK_PALETTE.acid),
    basic: readVar(cs, '--chem-basic', FALLBACK_PALETTE.basic),
    supercoil: readVar(cs, '--supercoil', FALLBACK_PALETTE.supercoil),
    danger: readVar(cs, '--danger', FALLBACK_PALETTE.danger),
    success: readVar(cs, '--success', FALLBACK_PALETTE.success),
    warn: readVar(cs, '--warn', FALLBACK_PALETTE.warn),
    baseA: readVar(cs, '--base-a', FALLBACK_PALETTE.baseA),
    baseT: readVar(cs, '--base-t', FALLBACK_PALETTE.baseT),
    baseC: readVar(cs, '--base-c', FALLBACK_PALETTE.baseC),
    baseG: readVar(cs, '--base-g', FALLBACK_PALETTE.baseG),
    baseU: readVar(cs, '--base-u', FALLBACK_PALETTE.baseU),
    dark,
    cbSafe
  };
}

export function createStudioEnvMap(THREE, renderer, pal = readThemePalette3d()) {
  if (!THREE.PMREMGenerator || !renderer) return null;
  const isDark = Boolean(pal.dark);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const domeCol = new THREE.Color(pal.bg).lerp(new THREE.Color(pal.surface), isDark ? 0.35 : 0.60);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(18, 24, 16),
    new THREE.MeshBasicMaterial({ color: domeCol, side: THREE.BackSide })
  );
  envScene.add(dome);

  const mkPanel = (col, pos, scale) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(col) })
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(scale[0], scale[1], scale[2]);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };

  // Anel zenital difuso para reflexos contínuos suaves
  if (THREE.TorusGeometry) {
    const zenith = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.55, 8, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(isDark ? '#e2f1ff' : '#ffffff') })
    );
    zenith.position.set(0, 9.6, 0);
    zenith.rotation.x = Math.PI / 2;
    envScene.add(zenith);
  }

  // Softboxes balanceados + 2º rim-strip bilateral harmonizados ao tema
  const keyTint = isDark ? '#fffaf0' : '#ffffff';
  const fillTint = new THREE.Color(pal.accent || '#38bdf8').lerp(new THREE.Color('#ffffff'), isDark ? 0.55 : 0.72);
  const rimTint1 = new THREE.Color(pal.strandLead || '#93c5fd').lerp(new THREE.Color('#ffffff'), isDark ? 0.40 : 0.65);
  const rimTint2 = new THREE.Color(pal.iridescentEnd || pal.accent || '#a7f3d0').lerp(new THREE.Color('#ffffff'), isDark ? 0.45 : 0.68);
  const bounceTint = new THREE.Color(pal.surface).lerp(new THREE.Color(pal.bg), 0.45);

  mkPanel(keyTint, [8.5, 9.0, 7.5], [7.2, 4.8, 0.2]);
  mkPanel(fillTint, [-9.5, 4.5, 6.0], [6.4, 4.2, 0.2]);
  mkPanel(rimTint1, [7.8, 3.2, -7.8], [5.8, 3.6, 0.2]);
  mkPanel(rimTint2, [-7.8, 3.2, -7.8], [5.4, 3.4, 0.2]);
  mkPanel(bounceTint, [0, -9.0, 0], [11.0, 11.0, 0.2]);

  const target = pmrem.fromScene(envScene, 0.065);
  envScene.traverse((o) => {
    o.geometry?.dispose?.();
    o.material?.dispose?.();
  });
  pmrem.dispose();
  return target;
}

export function createContactAoMaterial(THREE, isDark = false) {
  if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, isDark ? 'rgba(0,0,0,0.48)' : 'rgba(15,23,42,0.28)');
  g.addColorStop(0.55, isDark ? 'rgba(0,0,0,0.18)' : 'rgba(15,23,42,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: isDark ? 0.85 : 0.78
  });
  return mat;
}

export function createMolMaterialBank(THREE, palette = readThemePalette3d()) {
  const all = [];
  const PhysMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;

  const isDarkTheme = Boolean(palette.dark);
  const applySoftContour = (m) => {
    const darkFlag = isDarkTheme ? 1.0 : 0.0;
    const baseKey = m.vertexColors ? 'ps-ribbon-contour-vc-v1' : 'ps-ribbon-contour-v1';
    m.customProgramCacheKey = () => baseKey;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uIsDarkRib = { value: darkFlag };
      shader.fragmentShader = 'uniform float uIsDarkRib;\n' + shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `float psRibRim = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.2);
         if (uIsDarkRib > 0.5) {
           gl_FragColor.rgb += gl_FragColor.rgb * psRibRim * 0.16;
         } else {
           gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.68, psRibRim * 0.36);
         }
         #include <dithering_fragment>`
      );
    };
    return m;
  };

  const makePhys = (colorHex, opts = {}) => {
    const {
      roughness = 0.28,
      metalness = 0.04,
      clearcoat = 0.45,
      clearcoatRoughness = 0.22,
      sheen = 0.22,
      sheenRoughness = 0.55,
      iridescence = 0,
      emissive = null,
      emissiveIntensity = 0,
      opacity = 1,
      transparent = false,
      depthWrite = true,
      side = undefined,
      vertexColors = false,
      softContour = false
    } = opts;
    const baseCol = new THREE.Color(colorHex);
    const sheenCol = baseCol.clone().lerp(new THREE.Color(isDarkTheme ? '#ffffff' : '#f8fafc'), 0.48);
    const cfg = {
      color: baseCol,
      roughness,
      metalness,
      ...(THREE.MeshPhysicalMaterial ? { clearcoat, clearcoatRoughness, sheen, sheenRoughness, sheenColor: sheenCol } : {}),
      ...(THREE.MeshPhysicalMaterial && iridescence > 0 ? { iridescence, iridescenceIOR: 1.3 } : {}),
      ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity } : {}),
      ...(transparent ? { transparent: true, opacity, depthWrite } : {}),
      ...(side !== undefined ? { side } : {}),
      ...(vertexColors ? { vertexColors: true } : {})
    };
    const m = new PhysMat(cfg);
    if (softContour) applySoftContour(m);
    m.userData.shared = true;
    all.push(m);
    return m;
  };

  const makeLine = (colorHex, opacity = 0.65) => {
    const m = new THREE.LineBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: opacity < 1,
      opacity
    });
    m.userData.shared = true;
    all.push(m);
    return m;
  };

  const chainHexes = [
    palette.accent,
    palette.strandLead,
    palette.strandLag,
    palette.apolar,
    palette.success,
    palette.iridescentEnd
  ];

  // AlphaFold pLDDT confidence tiers (Okabe-Ito high-contrast fallback under cb-safe)
  const isCb = Boolean(palette.cbSafe);
  const plddtHexes = isCb ? ['#0072b2', '#56b4e9', '#f0e442', '#d55e00'] : ['#0053d6', '#65cbf3', '#ffdb13', '#ff7d45'];
  const goldHex = isCb ? '#e69f00' : '#eab308';
  const hemeHex = isCb ? '#d55e00' : '#dc2626';
  const ironHex = isCb ? '#f0e442' : '#f59e0b';
  const hbSolidHex = isCb ? '#f0e442' : '#facc15';
  const po4Hex = isCb ? '#e69f00' : '#f59e0b';

  const bank = {
    palette,
    apolar: makePhys(palette.apolar, { roughness: 0.52, metalness: 0.02, clearcoat: 0.08, sheen: 0.35 }),
    polar: makePhys(palette.polar, { roughness: 0.18, metalness: 0.04, clearcoat: 0.76, clearcoatRoughness: 0.14, sheen: 0.18 }),
    acid: makePhys(palette.acid, { roughness: 0.26, metalness: 0.06, clearcoat: 0.50, iridescence: 0.22 }),
    basic: makePhys(palette.basic, { roughness: 0.26, metalness: 0.06, clearcoat: 0.50, iridescence: 0.22 }),
    backbone: makePhys(palette.muted, { roughness: 0.50, metalness: 0.06, clearcoat: 0.12, sheen: 0.10 }),
    peptideBond: makePhys(palette.fg, { roughness: 0.40, metalness: 0.12, clearcoat: 0.20 }),
    helix: makePhys(palette.accent, { roughness: 0.24, metalness: 0.04, clearcoat: 0.58, clearcoatRoughness: 0.18, sheen: 0.30, side: THREE.DoubleSide, softContour: true }),
    sheet: makePhys(palette.baseC || palette.success || palette.strandLead, { roughness: 0.24, metalness: 0.04, clearcoat: 0.58, clearcoatRoughness: 0.18, sheen: 0.28, side: THREE.DoubleSide, softContour: true }),
    coil: makePhys(palette.muted, { roughness: 0.58, metalness: 0.06, clearcoat: 0.08, sheen: 0.10 }),
    vertexRibbon: makePhys('#ffffff', { roughness: 0.24, metalness: 0.04, clearcoat: 0.58, clearcoatRoughness: 0.18, sheen: 0.28, side: THREE.DoubleSide, vertexColors: true, softContour: true }),
    disulfide: makePhys(goldHex, { roughness: 0.20, metalness: 0.72, clearcoat: 0.35, emissive: '#ca8a04', emissiveIntensity: 0.14 }),
    hbHeme: makePhys(hemeHex, { roughness: 0.20, metalness: 0.38, clearcoat: 0.80, emissive: '#991b1b', emissiveIntensity: 0.20 }),
    hbIron: makePhys(ironHex, { roughness: 0.15, metalness: 0.88, clearcoat: 0.45, emissive: '#b45309', emissiveIntensity: 0.18 }),
    hbVal6: makePhys(palette.danger, { roughness: 0.22, metalness: 0.18, clearcoat: 0.65, emissive: palette.danger, emissiveIntensity: 0.42 }),
    nTerm: makePhys(palette.basic, { roughness: 0.24, metalness: 0.10, clearcoat: 0.55 }),
    cTerm: makePhys(palette.danger, { roughness: 0.24, metalness: 0.10, clearcoat: 0.55 }),
    hbond: makeLine(palette.iridescentEnd, palette.dark ? 0.78 : 0.62),
    hbondSolid: makePhys(hbSolidHex, { roughness: 0.24, metalness: 0.08, clearcoat: 0.50, emissive: '#d97706', emissiveIntensity: 0.28 }),
    phosphate: makePhys(po4Hex, { roughness: 0.28, metalness: 0.14, clearcoat: 0.52 }),
    atpGlow: makePhys(ironHex, { roughness: 0.20, metalness: 0.12, clearcoat: 0.65, emissive: po4Hex, emissiveIntensity: 0.45 }),
    rnaExon1: makePhys(palette.accent, { roughness: 0.26, metalness: 0.04, clearcoat: 0.52, sheen: 0.28 }),
    rnaIntron: makePhys(goldHex, { roughness: 0.28, metalness: 0.08, clearcoat: 0.48, emissive: '#b45309', emissiveIntensity: 0.16 }),
    rnaExon2: makePhys(palette.strandLag, { roughness: 0.26, metalness: 0.04, clearcoat: 0.52, sheen: 0.28 }),
    acMark: makePhys(palette.success, { roughness: 0.24, metalness: 0.08, emissive: palette.success, emissiveIntensity: 0.24 }),
    meMark: makePhys(palette.danger, { roughness: 0.26, metalness: 0.10, emissive: palette.danger, emissiveIntensity: 0.24 }),
    h1Linker: makePhys(palette.warn, { roughness: 0.30, metalness: 0.14 }),
    basePlate: makePhys('#ffffff', { roughness: 0.25, metalness: 0.06, clearcoat: 0.58, clearcoatRoughness: 0.18, softContour: true }),
    baseBond: makePhys('#ffffff', { roughness: 0.26, metalness: 0.06, clearcoat: 0.40 }),
    bases: {
      A: makePhys(palette.baseA || palette.basic, { roughness: 0.26, metalness: 0.06 }),
      T: makePhys(palette.baseT || palette.apolar, { roughness: 0.26, metalness: 0.06 }),
      U: makePhys(palette.baseU || palette.strandLag, { roughness: 0.26, metalness: 0.06 }),
      C: makePhys(palette.baseC || palette.success, { roughness: 0.26, metalness: 0.06 }),
      G: makePhys(palette.baseG || palette.acid, { roughness: 0.26, metalness: 0.06 })
    },
    hitProxy: (() => {
      const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      m.userData.shared = true;
      all.push(m);
      return m;
    })(),
    chains: chainHexes.map((hex) => makePhys(hex, { roughness: 0.24, metalness: 0.04, clearcoat: 0.55, sheen: 0.26, softContour: true })),
    plddt: plddtHexes.map((hex) => makePhys(hex, { roughness: 0.26, metalness: 0.04, clearcoat: 0.48, sheen: 0.22 })),
    clipPlane: null,
    setClipPlane(plane) {
      bank.clipPlane = plane || null;
    },
    makeBioDomainMat(colorHex = palette.accent, {
      roughness = 0.42,
      metalness = 0.02,
      clearcoat = 0.18,
      clearcoatRoughness = 0.32,
      sheen = 0.45,
      sheenRoughness = 0.48,
      vertexColors = true,
      clippingPlanes = null,
      allowClip = true,
      emissive = null,
      emissiveIntensity = 0
    } = {}) {
      const isDark = Boolean(palette.dark);
      const planes = clippingPlanes || (allowClip && bank.clipPlane ? [bank.clipPlane] : null);
      const m = new PhysMat({
        color: new THREE.Color(colorHex),
        roughness,
        metalness,
        ...(planes ? { side: THREE.DoubleSide } : {}),
        ...(THREE.MeshPhysicalMaterial ? {
          clearcoat,
          clearcoatRoughness,
          sheen,
          sheenRoughness,
          sheenColor: new THREE.Color(colorHex).lerp(new THREE.Color(isDark ? '#ffffff' : '#f8fafc'), 0.42)
        } : {}),
        ...(vertexColors ? { vertexColors: true } : {}),
        ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity } : {}),
        ...(planes ? { clippingPlanes: planes, clipShadows: false } : {})
      });
      const darkFlag = isDark ? 1.0 : 0.0;
      m.customProgramCacheKey = () => {
        const cTag = planes ? 'clip' : 'noclip';
        return vertexColors ? `ps-bio-vc-${cTag}-v4` : `ps-bio-${cTag}-v4`;
      };
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uIsDarkBio = { value: darkFlag };
        shader.fragmentShader = 'uniform float uIsDarkBio;\n' + shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `float psBioRim = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.8);
           if (!gl_FrontFacing) {
             gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.68, vec3(0.14, 0.18, 0.24), 0.18);
           } else if (uIsDarkBio > 0.5) {
             gl_FragColor.rgb += gl_FragColor.rgb * psBioRim * 0.28;
           } else {
             gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.58, psBioRim * 0.42);
           }
           #include <dithering_fragment>`
        );
      };
      m.userData.shared = false;
      return m;
    },
    makeEnzymeShell(colorHex = palette.accent, { rimHex = palette.iridescentEnd || colorHex, opacity = null, clippingPlanes = null, vertexColors = false } = {}) {
      const isDark = Boolean(palette.dark);
      const baseOp = opacity == null
        ? (isDark ? 0.16 : 0.24)
        : (isDark ? opacity : Math.min(0.34, opacity < 0.22 ? opacity + 0.08 : opacity));
      const planes = clippingPlanes || (bank.clipPlane ? [bank.clipPlane] : null);
      const m = new PhysMat({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: baseOp,
        depthWrite: false,
        side: THREE.FrontSide ?? THREE.DoubleSide,
        roughness: isDark ? 0.16 : 0.24,
        metalness: 0.0,
        ...(THREE.MeshPhysicalMaterial ? {
          clearcoat: isDark ? 1.0 : 0.72,
          clearcoatRoughness: isDark ? 0.10 : 0.18,
          sheen: isDark ? 1.0 : 0.55,
          sheenRoughness: 0.28,
          sheenColor: new THREE.Color(rimHex).lerp(new THREE.Color(isDark ? '#ffffff' : '#0f172a'), isDark ? 0.55 : 0.25)
        } : {}),
        ...(vertexColors ? { vertexColors: true } : {}),
        ...(planes ? { clippingPlanes: planes, clipShadows: false } : {})
      });
      const rimCol = new THREE.Color(rimHex);
      const darkFlag = isDark ? 1.0 : 0.0;
      const cTag = planes ? 'clip' : 'noclip';
      m.customProgramCacheKey = () => (vertexColors ? `ps-enz-vc-${cTag}-v3` : `ps-enz-${cTag}-v3`);
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uRimColor = { value: rimCol };
        shader.uniforms.uIsDark = { value: darkFlag };
        shader.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uIsDark;\n' + shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `float psFresnel = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.35);
           if (uIsDark > 0.5) {
             gl_FragColor.rgb += uRimColor * psFresnel * 0.58;
             gl_FragColor.a = clamp(gl_FragColor.a + psFresnel * 0.52, 0.0, 0.86);
           } else {
             gl_FragColor.rgb = mix(gl_FragColor.rgb, uRimColor * 0.50, psFresnel * 0.72);
             gl_FragColor.a = clamp(gl_FragColor.a + psFresnel * 0.56, 0.0, 0.88);
           }
           #include <dithering_fragment>`
        );
      };
      m.userData.shared = false;
      return m;
    },
    chemForType(typeStr = '') {
      const t = String(typeStr || '').toLowerCase();
      if (t.includes('ácid') || t.includes('acid')) return bank.acid;
      if (t.includes('básic') || t.includes('basic')) return bank.basic;
      if (t.includes('polar') && !t.includes('apolar')) return bank.polar;
      return bank.apolar;
    },
    plddtForScore(score = 0) {
      if (score >= 90) return bank.plddt[0];
      if (score >= 70) return bank.plddt[1];
      if (score >= 50) return bank.plddt[2];
      return bank.plddt[3];
    },
    dispose() {
      for (const m of all) m.dispose?.();
      all.length = 0;
    }
  };
  return bank;
}

const cylScratchByThree = new WeakMap();
function getCylScratch(THREE) {
  let s = cylScratchByThree.get(THREE);
  if (!s) {
    s = {
      dir: new THREE.Vector3(),
      mid: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      scale: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0)
    };
    cylScratchByThree.set(THREE, s);
  }
  return s;
}

export function placeCylinderMatrix(THREE, outMatrix, pA, pB, radius = 0.08) {
  const s = getCylScratch(THREE);
  s.dir.subVectors(pB, pA);
  const len = s.dir.length();
  if (!Number.isFinite(len) || len < 1e-5) {
    outMatrix.makeScale(0, 0, 0);
    return;
  }
  s.mid.addVectors(pA, pB).multiplyScalar(0.5);
  s.quat.setFromUnitVectors(s.up, s.dir.multiplyScalar(1 / len));
  s.scale.set(radius, len, radius);
  outMatrix.compose(s.mid, s.quat, s.scale);
}

function disposeMaterialSafe(m) {
  if (!m || m.userData?.shared) return;
  for (const key of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) {
    if (m[key] && !m[key].userData?.shared) m[key].dispose?.();
  }
  m.dispose?.();
}

export function disposeObject3dTree(root) {
  if (!root) return;
  root.traverse?.((obj) => {
    if (obj.geometry && !obj.geometry.userData?.pooled) {
      obj.geometry.dispose?.();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach(disposeMaterialSafe);
      } else {
        disposeMaterialSafe(obj.material);
      }
    }
  });
}
