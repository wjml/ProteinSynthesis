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
    dark,
    cbSafe
  };
}

export function createMolMaterialBank(THREE, palette = readThemePalette3d()) {
  const all = [];
  const PhysMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;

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
      vertexColors = false
    } = opts;
    const cfg = {
      color: new THREE.Color(colorHex),
      roughness,
      metalness,
      ...(THREE.MeshPhysicalMaterial ? { clearcoat, clearcoatRoughness, sheen, sheenRoughness } : {}),
      ...(THREE.MeshPhysicalMaterial && iridescence > 0 ? { iridescence, iridescenceIOR: 1.3 } : {}),
      ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity } : {}),
      ...(transparent ? { transparent: true, opacity, depthWrite } : {}),
      ...(side !== undefined ? { side } : {}),
      ...(vertexColors ? { vertexColors: true } : {})
    };
    const m = new PhysMat(cfg);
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
    apolar: makePhys(palette.apolar, { roughness: 0.44, metalness: 0.02, clearcoat: 0.15, sheen: 0.35 }),
    polar: makePhys(palette.polar, { roughness: 0.20, metalness: 0.04, clearcoat: 0.70, clearcoatRoughness: 0.16, sheen: 0.20 }),
    acid: makePhys(palette.acid, { roughness: 0.26, metalness: 0.06, clearcoat: 0.50, iridescence: 0.22 }),
    basic: makePhys(palette.basic, { roughness: 0.26, metalness: 0.06, clearcoat: 0.50, iridescence: 0.22 }),
    backbone: makePhys(palette.muted, { roughness: 0.56, metalness: 0.08, clearcoat: 0.08, sheen: 0.10 }),
    peptideBond: makePhys(palette.fg, { roughness: 0.40, metalness: 0.12, clearcoat: 0.20 }),
    helix: makePhys(palette.accent, { roughness: 0.24, metalness: 0.04, clearcoat: 0.58, clearcoatRoughness: 0.18, sheen: 0.30, side: THREE.DoubleSide }),
    sheet: makePhys(palette.strandLead, { roughness: 0.24, metalness: 0.04, clearcoat: 0.58, clearcoatRoughness: 0.18, sheen: 0.28, side: THREE.DoubleSide }),
    coil: makePhys(palette.muted, { roughness: 0.58, metalness: 0.06, clearcoat: 0.08, sheen: 0.10 }),
    vertexRibbon: makePhys('#ffffff', { roughness: 0.24, metalness: 0.04, clearcoat: 0.58, clearcoatRoughness: 0.18, sheen: 0.28, side: THREE.DoubleSide, vertexColors: true }),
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
    basePlate: makePhys('#ffffff', { roughness: 0.25, metalness: 0.06, clearcoat: 0.58, clearcoatRoughness: 0.18 }),
    baseBond: makePhys('#ffffff', { roughness: 0.26, metalness: 0.06, clearcoat: 0.40 }),
    bases: {
      A: makePhys(palette.basic, { roughness: 0.26, metalness: 0.06 }),
      T: makePhys(palette.apolar, { roughness: 0.26, metalness: 0.06 }),
      U: makePhys(palette.strandLag, { roughness: 0.26, metalness: 0.06 }),
      C: makePhys(palette.success, { roughness: 0.26, metalness: 0.06 }),
      G: makePhys(palette.acid, { roughness: 0.26, metalness: 0.06 })
    },
    hitProxy: (() => {
      const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      m.userData.shared = true;
      all.push(m);
      return m;
    })(),
    chains: chainHexes.map((hex) => makePhys(hex, { roughness: 0.24, metalness: 0.04, clearcoat: 0.55, sheen: 0.26 })),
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
          `float psBioRim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.8);
           if (!gl_FrontFacing) {
             gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.45, vec3(0.20, 0.26, 0.32), 0.32);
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
          `float psFresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.35);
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
