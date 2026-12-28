/**
 * assets/js/beta/three/mol_materials_3d.js
 * Paleta sincronizada aos 12 temas + cb-safe, banco de materiais PBR acetinados/metalizados
 * e helpers de posicionamento para InstancedMesh 60 fps.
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

export function readThemePalette3d() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) {
    return { ...FALLBACK_PALETTE };
  }
  const cs = window.getComputedStyle(document.body);
  const dark = document.body.classList.contains('dark-theme');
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
    dark
  };
}

export function createMolMaterialBank(THREE, palette = readThemePalette3d()) {
  const all = [];
  const makeStd = (colorHex, { roughness = 0.34, metalness = 0.16, emissive = null, emissiveIntensity = 0, opacity = 1, transparent = false, side = undefined } = {}) => {
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness,
      metalness,
      ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity } : {}),
      ...(transparent ? { transparent: true, opacity } : {}),
      ...(side !== undefined ? { side } : {})
    });
    all.push(m);
    return m;
  };

  const makeLine = (colorHex, opacity = 0.65) => {
    const m = new THREE.LineBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: opacity < 1,
      opacity
    });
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

  // AlphaFold pLDDT confidence tiers: >90 very high, 70-90 confident, 50-70 low, <50 very low
  const plddtHexes = ['#0053d6', '#65cbf3', '#ffdb13', '#ff7d45'];

  const bank = {
    palette,
    apolar: makeStd(palette.apolar, { roughness: 0.32, metalness: 0.18 }),
    polar: makeStd(palette.polar, { roughness: 0.30, metalness: 0.18 }),
    acid: makeStd(palette.acid, { roughness: 0.32, metalness: 0.16 }),
    basic: makeStd(palette.basic, { roughness: 0.30, metalness: 0.20 }),
    backbone: makeStd(palette.muted, { roughness: 0.42, metalness: 0.22 }),
    peptideBond: makeStd(palette.fg, { roughness: 0.38, metalness: 0.25 }),
    helix: makeStd(palette.accent, { roughness: 0.28, metalness: 0.24, side: THREE.DoubleSide }),
    sheet: makeStd(palette.strandLead, { roughness: 0.30, metalness: 0.22, side: THREE.DoubleSide }),
    coil: makeStd(palette.muted, { roughness: 0.45, metalness: 0.14 }),
    disulfide: makeStd('#eab308', { roughness: 0.22, metalness: 0.55, emissive: '#ca8a04', emissiveIntensity: 0.18 }),
    hbHeme: makeStd('#dc2626', { roughness: 0.24, metalness: 0.45, emissive: '#991b1b', emissiveIntensity: 0.22 }),
    hbIron: makeStd('#f59e0b', { roughness: 0.18, metalness: 0.72, emissive: '#b45309', emissiveIntensity: 0.25 }),
    hbVal6: makeStd(palette.danger, { roughness: 0.22, metalness: 0.32, emissive: palette.danger, emissiveIntensity: 0.38 }),
    nTerm: makeStd(palette.basic, { roughness: 0.26, metalness: 0.28 }),
    cTerm: makeStd(palette.danger, { roughness: 0.26, metalness: 0.28 }),
    hbond: makeLine(palette.iridescentEnd, palette.dark ? 0.78 : 0.62),
    chains: chainHexes.map((hex) => makeStd(hex, { roughness: 0.30, metalness: 0.22 })),
    plddt: plddtHexes.map((hex) => makeStd(hex, { roughness: 0.32, metalness: 0.18 })),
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

export function placeCylinderMatrix(THREE, outMatrix, pA, pB, radius = 0.08) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  if (!Number.isFinite(len) || len < 1e-5) {
    outMatrix.makeScale(0, 0, 0);
    return;
  }
  const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const scale = new THREE.Vector3(radius, len, radius);
  outMatrix.compose(mid, quat, scale);
}

export function disposeObject3dTree(root) {
  if (!root) return;
  root.traverse?.((obj) => {
    if (obj.geometry) obj.geometry.dispose?.();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m?.dispose?.());
      else obj.material.dispose?.();
    }
  });
}
