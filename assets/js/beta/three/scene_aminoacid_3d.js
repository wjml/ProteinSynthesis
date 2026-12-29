/**
 * assets/js/beta/three/scene_aminoacid_3d.js
 * Expansão E1: Visualizador 3D Molecular dos 20 Aminoácidos Proteinogênicos (#aa-dialog, 100% lazy):
 * - Geometria tetraédrica real no Cα (109,5°), planos aromáticos (Phe/Tyr/Trp/His), anel pirrolidina (Pro)
 * - Modos Ball-and-Stick e Space-Fill (CPK), Espelho de Quiralidade L vs. D (Gly aquiral),
 *   Comparação WT → Mutante lado a lado e Protonação dinâmica por pH (1–13) via pKa reais!
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';

const CPK_HEX = { C: '#475569', N: '#2563eb', O: '#dc2626', S: '#eab308', H: '#e2e8f0' };
const CPK_HEX_CB = { C: '#475569', N: '#0072b2', O: '#d55e00', S: '#e69f00', H: '#e2e8f0' };
const CPK_RAD = { C: 0.34, N: 0.32, O: 0.30, S: 0.42, H: 0.21 };

const SIDE_PKA = { ASP: 3.65, GLU: 4.25, HIS: 6.00, CYS: 8.18, TYR: 10.07, LYS: 10.53, ARG: 12.48 };

function buildSideChainCoords(abbr, pH) {
  // Cα está em [0, 0, 0]; ligação Cα -> Cβ parte para [0, -1.12, 0.28]
  const atoms = [];
  const bonds = [];
  const add = (el, x, y, z, parentIdx = 0) => {
    const idx = atoms.length + 5; // offset após backbone (0=CA, 1=N, 2=C, 3=O1, 4=O2)
    atoms.push({ el, pos: [x, y, z] });
    bonds.push([parentIdx, idx]);
    return idx;
  };
  const link = (a, b) => bonds.push([a, b]);

  if (abbr === 'GLY') {
    add('H', 0, -0.92, 0.26, 0);
    return { atoms, bonds, achiral: true };
  }
  const cb = add('C', 0, -1.12, 0.28, 0);
  if (abbr === 'ALA') return { atoms, bonds };
  if (abbr === 'SER') {
    const og = add('O', 0.72, -1.85, 0.52, cb);
    add('H', 1.25, -1.55, 0.72, og);
  } else if (abbr === 'CYS') {
    const sg = add('S', 0.82, -1.92, 0.56, cb);
    if (pH < SIDE_PKA.CYS) add('H', 1.38, -1.62, 0.78, sg);
  } else if (abbr === 'THR') {
    const og = add('O', -0.78, -1.82, 0.55, cb);
    add('H', -1.28, -1.52, 0.75, og);
    add('C', 0.82, -1.86, 0.48, cb);
  } else if (abbr === 'VAL') {
    add('C', -0.82, -1.92, 0.52, cb);
    add('C', 0.82, -1.92, 0.52, cb);
  } else if (abbr === 'LEU') {
    const cg = add('C', 0.35, -2.08, 0.55, cb);
    add('C', -0.45, -2.88, 0.82, cg);
    add('C', 1.22, -2.62, 0.22, cg);
  } else if (abbr === 'ILE') {
    add('C', -0.85, -1.78, 0.62, cb);
    const cg1 = add('C', 0.78, -1.92, 0.35, cb);
    add('C', 1.35, -2.78, 0.72, cg1);
  } else if (abbr === 'MET') {
    const cg = add('C', 0.52, -2.02, 0.45, cb);
    const sd = add('S', -0.18, -2.92, 0.78, cg);
    add('C', 0.75, -3.55, 1.05, sd);
  } else if (abbr === 'ASP') {
    const cg = add('C', 0.35, -2.10, 0.52, cb);
    add('O', -0.42, -2.80, 0.78, cg);
    const o2 = add('O', 1.22, -2.42, 0.35, cg);
    if (pH < SIDE_PKA.ASP) add('H', 1.72, -2.05, 0.25, o2);
  } else if (abbr === 'ASN') {
    const cg = add('C', 0.35, -2.10, 0.52, cb);
    add('O', -0.42, -2.80, 0.78, cg);
    const nd = add('N', 1.22, -2.42, 0.35, cg);
    add('H', 1.75, -2.05, 0.20, nd);
    add('H', 1.35, -3.12, 0.42, nd);
  } else if (abbr === 'GLU') {
    const cg = add('C', 0.45, -2.05, 0.45, cb);
    const cd = add('C', -0.12, -2.96, 0.74, cg);
    add('O', -0.95, -3.45, 0.92, cd);
    const o2 = add('O', 0.78, -3.48, 0.78, cd);
    if (pH < SIDE_PKA.GLU) add('H', 1.25, -3.12, 0.92, o2);
  } else if (abbr === 'GLN') {
    const cg = add('C', 0.45, -2.05, 0.45, cb);
    const cd = add('C', -0.12, -2.96, 0.74, cg);
    add('O', -0.95, -3.45, 0.92, cd);
    const ne = add('N', 0.78, -3.48, 0.78, cd);
    add('H', 1.32, -3.12, 0.92, ne);
    add('H', 0.78, -4.18, 0.65, ne);
  } else if (abbr === 'LYS') {
    const cg = add('C', 0.45, -2.02, 0.42, cb);
    const cd = add('C', -0.10, -2.92, 0.65, cg);
    const ce = add('C', 0.48, -3.82, 0.85, cd);
    const nz = add('N', -0.08, -4.65, 1.05, ce);
    add('H', -0.68, -4.85, 1.15, nz);
    add('H', 0.45, -5.12, 1.18, nz);
    if (pH < SIDE_PKA.LYS) add('H', -0.20, -4.85, 0.42, nz);
  } else if (abbr === 'ARG') {
    const cg = add('C', 0.45, -2.00, 0.42, cb);
    const cd = add('C', -0.08, -2.90, 0.62, cg);
    const ne = add('N', 0.48, -3.72, 0.80, cd);
    const cz = add('C', -0.05, -4.58, 0.98, ne);
    const nh1 = add('N', -0.98, -4.82, 1.08, cz);
    const nh2 = add('N', 0.62, -5.32, 1.08, cz);
    if (pH < SIDE_PKA.ARG) {
      add('H', -1.45, -4.45, 1.18, nh1);
      add('H', 1.25, -5.22, 1.18, nh2);
    }
  } else if (abbr === 'PRO') {
    const cg = add('C', -0.82, -1.85, 0.15, cb);
    const cd = add('C', -1.48, -0.95, -0.18, cg);
    link(cd, 1); // fecha anel pirrolidina no nitrogênio α (índice 1)!
  } else if (abbr === 'PHE' || abbr === 'TYR') {
    const r = 0.84;
    const cx = 0.25; const cy = -2.42; const cz = 0.55;
    const ring = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 2;
      const idx = add('C', cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + Math.cos(a) * 0.12, k === 0 ? cb : ring[k - 1]);
      ring.push(idx);
    }
    link(ring[5], ring[0]);
    if (abbr === 'TYR') {
      const oh = add('O', cx, cy - r - 0.72, cz, ring[3]);
      if (pH < SIDE_PKA.TYR) add('H', cx + 0.52, cy - r - 0.95, cz + 0.12, oh);
    }
  } else if (abbr === 'HIS') {
    const cg = add('C', 0.22, -2.05, 0.46, cb);
    const nd1 = add('N', -0.58, -2.65, 0.62, cg);
    const ce1 = add('C', -0.25, -3.52, 0.78, nd1);
    const ne2 = add('N', 0.68, -3.46, 0.74, ce1);
    const cd2 = add('C', 0.95, -2.55, 0.54, ne2);
    link(cd2, cg);
    if (pH < SIDE_PKA.HIS) add('H', -1.18, -2.42, 0.68, nd1);
  } else if (abbr === 'TRP') {
    const cg = add('C', 0.18, -2.02, 0.44, cb);
    const cd1 = add('C', -0.68, -2.58, 0.58, cg);
    const ne1 = add('N', -0.35, -3.46, 0.72, cd1);
    const ce2 = add('C', 0.62, -3.40, 0.68, ne1);
    const cd2 = add('C', 0.92, -2.48, 0.52, ce2);
    link(cd2, cg);
    const cz2 = add('C', 1.32, -4.12, 0.80, ce2);
    const ch2 = add('C', 2.25, -3.88, 0.74, cz2);
    const cz3 = add('C', 2.52, -2.96, 0.58, ch2);
    const ce3 = add('C', 1.85, -2.26, 0.46, cz3);
    link(ce3, cd2);
  }
  return { atoms, bonds };
}

function buildSingleAaMolecule(THREE, { abbr = 'ALA', pH = 7.4, repr = 'ballstick', chirality = 'L', detailLevel = 'intermediate' }, matBank, pool) {
  const grp = new THREE.Group();
  const isCpk = repr === 'cpk';
  const isBasic = detailLevel === 'basic';
  const mirrorX = chirality === 'D' ? -1 : 1;
  const cpkCols = matBank.palette.cbSafe ? CPK_HEX_CB : CPK_HEX;

  // Backbone tetraédrico em torno do Cα [0,0,0] (ângulo ~109,5°)
  const baseAtoms = [
    { el: 'C', pos: [0, 0, 0], label: 'Carbono α (Cα · centro quiral 109,5°)' },
    { el: 'N', pos: [-1.18 * mirrorX, 0.62, 0.34], label: pH < 9.4 ? 'Grupo Amino (⁺H₃N)' : 'Grupo Amino (H₂N)' },
    { el: 'C', pos: [1.18 * mirrorX, 0.62, 0.34], label: 'Carbono Carboxílico' },
    { el: 'O', pos: [1.98 * mirrorX, 0.18, 0.72], label: 'Oxigênio Carbonila (=O)' },
    { el: 'O', pos: [1.26 * mirrorX, 1.56, -0.08], label: pH > 2.2 ? 'Carboxilato (–COO⁻)' : 'Carboxila (–COOH)' }
  ];
  const baseBonds = [[0, 1], [0, 2], [2, 3], [2, 4]];

  const side = buildSideChainCoords(abbr, pH);
  const allAtoms = [
    ...baseAtoms,
    ...side.atoms.map((a) => ({ el: a.el, pos: [a.pos[0] * mirrorX, a.pos[1], a.pos[2]], label: `Cadeia lateral R (${abbr})` }))
  ];
  const allBonds = [...baseBonds, ...side.bonds];

  // Hidrogênio α (apontando para trás completando o tetraedro) + prótons de pH no N/O
  const hAlphaIdx = allAtoms.length;
  allAtoms.push({ el: 'H', pos: [0, 0.42, -0.96], label: 'Hidrogênio α (–H)' });
  allBonds.push([0, hAlphaIdx]);

  if (!isBasic) {
    if (pH < 9.4) {
      const hN1 = allAtoms.length;
      allAtoms.push({ el: 'H', pos: [-1.62 * mirrorX, 1.12, 0.68], label: 'Próton NH₃⁺' });
      allBonds.push([1, hN1]);
    }
    if (pH <= 2.2) {
      const hO = allAtoms.length;
      allAtoms.push({ el: 'H', pos: [1.92 * mirrorX, 1.92, -0.22], label: 'Próton –COOH (pH ácido)' });
      allBonds.push([4, hO]);
    }
  }

  const matCache = {};
  const getElMat = (el) => {
    if (matCache[el]) return matCache[el];
    if (el === 'S') return matBank.disulfide;
    const hex = cpkCols[el] || '#64748b';
    matCache[el] = matBank.makeBioDomainMat(hex, { roughness: el === 'H' ? 0.22 : 0.28, clearcoat: 0.55, vertexColors: false, allowClip: false });
    return matCache[el];
  };

  const mtx = new THREE.Matrix4();
  const qId = new THREE.Quaternion();
  const scV = new THREE.Vector3();

  // Átomos
  allAtoms.forEach((a, idx) => {
    const r = (CPK_RAD[a.el] || 0.30) * (isCpk ? 2.15 : 1.0);
    const mesh = new THREE.Mesh(pool.sphereMed, getElMat(a.el));
    mesh.position.set(a.pos[0], a.pos[1], a.pos[2]);
    mesh.scale.setScalar(r);
    mesh.userData = {
      pickable: true,
      pickMeta: {
        kind: idx === 0 ? 'ca' : 'atom',
        label: a.label || `${a.el} (${abbr})`,
        title: `${abbr} · Átomo ${a.el}`,
        subtitle: `${chirality}-enantiômero · pH ${pH.toFixed(1)}`,
        body: a.label || 'Átomo da estrutura tridimensional do aminoácido.'
      }
    };
    grp.add(mesh);
  });

  // Ligações covalentes (omitidas no modo CPK puro)
  if (!isCpk && allBonds.length) {
    const bInst = new THREE.InstancedMesh(pool.cylUnit, matBank.backbone, allBonds.length);
    for (let i = 0; i < allBonds.length; i++) {
      const a = allAtoms[allBonds[i][0]];
      const b = allAtoms[allBonds[i][1]];
      if (!a || !b) continue;
      placeCylinderMatrix(
        THREE,
        mtx,
        new THREE.Vector3(...a.pos),
        new THREE.Vector3(...b.pos),
        0.095
      );
      bInst.setMatrixAt(i, mtx);
    }
    bInst.instanceMatrix.needsUpdate = true;
    grp.add(bInst);
  }
  void scV; void qId;
  return { grp, achiral: Boolean(side.achiral) };
}

export function getAminoAcid3dTopologyKey(opts = {}) {
  return `${opts.abbr || 'ALA'}|${opts.wildAbbr || ''}|${opts.repr || 'ballstick'}|${opts.showMirror ? 1 : 0}|${Number(opts.pH ?? 7.4).toFixed(1)}|${opts.detailLevel || 'intermediate'}`;
}

export function buildAminoAcid3dScene(THREE, opts = {}, matBank) {
  const {
    abbr = 'ALA',
    type = 'Apolar',
    wildAbbr = '',
    pH = 7.4,
    repr = 'ballstick',
    showMirror = false,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const pool = getMolGeomPool(THREE);
  const code = String(abbr || 'ALA').toUpperCase().replace(/[^A-Z]/g, '');

  if (code === 'STOP') {
    const stopRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.18, 12, 28), matBank.hbVal6);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 10), matBank.hbVal6);
    bar.rotation.z = Math.PI / 4;
    group.add(stopRing, bar);
    group.userData.annotations = [
      { id: 'aa-stop', anchor: [0, 1.35, 0], label: 'Códon STOP (eRF1)', basicLabel: 'Sinal de Parada', colorHex: pal.danger, priority: 1 }
    ];
    return group;
  }

  const molRoot = new THREE.Group();
  molRoot.userData.animRole = 'aa-spin';
  const main = buildSingleAaMolecule(THREE, { abbr: code, pH, repr, chirality: 'L', detailLevel }, matBank, pool);

  if (showMirror) {
    main.grp.position.x = -2.25;
    const mirror = buildSingleAaMolecule(THREE, { abbr: code, pH, repr, chirality: 'D', detailLevel }, matBank, pool);
    mirror.grp.position.x = 2.25;
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.04, 5.2),
      matBank.makeEnzymeShell(pal.iridescentEnd, { opacity: 0.28 })
    );
    plane.rotation.y = Math.PI / 2;
    plane.scale.set(120, 1, 1);
    molRoot.add(main.grp, mirror.grp, plane);
  } else if (wildAbbr && wildAbbr.toUpperCase() !== code) {
    const wt = buildSingleAaMolecule(THREE, { abbr: wildAbbr.toUpperCase(), pH, repr, chirality: 'L', detailLevel }, matBank, pool);
    wt.grp.position.x = -2.35;
    main.grp.position.x = 2.35;
    molRoot.add(wt.grp, main.grp);
  } else {
    molRoot.add(main.grp);
  }

  // Halo hidrofóbico / polar no Nível Avançado
  if (detailLevel === 'advanced' && !showMirror && !wildAbbr) {
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 18, 14),
      matBank.makeEnzymeShell(type.toLowerCase().includes('polar') && !type.toLowerCase().includes('apolar') ? pal.polar : pal.apolar, { opacity: 0.10 })
    );
    halo.position.set(0, -1.1, 0.25);
    halo.renderOrder = 2;
    molRoot.add(halo);
  }

  group.add(molRoot);
  const chargeLabel = pH <= 2.2 ? 'Forma Catiônica (+1)' : (pH >= 9.4 ? 'Forma Aniônica (−1)' : 'Zwitterion (pH 7,4)');
  group.userData.annotations = showMirror
    ? [
      { id: 'aa-l', anchor: [-2.25, 1.45, 0], label: `L-${code} (Natural)`, colorHex: pal.accent, priority: 1 },
      { id: 'aa-d', anchor: [2.25, 1.45, 0], label: main.achiral ? `${code} (Aquiral)` : `D-${code} (Espelho)`, colorHex: pal.strandLag, priority: 1 }
    ]
    : [
      { id: 'aa-ca', anchor: [0, 0.25, 0], label: 'Cα (Tetraedro 109,5°)', basicLabel: 'Centro Cα', colorHex: pal.accent, priority: 1 },
      { id: 'aa-n', anchor: [-1.18, 0.95, 0.34], label: pH < 9.4 ? '⁺H₃N (Amina)' : 'H₂N (Amina)', basicLabel: 'Grupo Amina', colorHex: pal.basic, priority: 1 },
      { id: 'aa-c', anchor: [1.45, 1.25, 0.34], label: pH > 2.2 ? 'COO⁻ (Carboxilato)' : 'COOH (Ácido)', basicLabel: 'Grupo Ácido', colorHex: pal.danger, priority: 1 },
      { id: 'aa-r', anchor: [0.2, -1.85, 0.45], label: `Cadeia R (${code})`, basicLabel: 'Cadeia Lateral R', colorHex: pal.apolar, priority: 2 }
    ];
  group.userData.legend = [
    { label: 'C', colorHex: '#475569' },
    { label: 'N', colorHex: pal.basic },
    { label: 'O', colorHex: pal.danger },
    { label: chargeLabel, colorHex: pal.accent, minLevel: 'advanced' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, -0.5, 0], radius: showMirror || wildAbbr ? 11.5 : 8.2 },
    { label: 'Centro Cα', target: [0, 0.1, 0], radius: 4.5, advancedOnly: true }
  ];

  return group;
}

export function updateAminoAcid3dFrame(group, dt) {
  if (!group) return;
  group.children.forEach((c) => {
    if (c.userData?.animRole === 'aa-spin') c.rotation.y += dt * 0.22;
  });
}
