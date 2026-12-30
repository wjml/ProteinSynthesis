/**
 * assets/js/beta/three/scene_aminoacid_3d.js
 * Expansão E1: Visualizador 3D Molecular dos 20 Aminoácidos Proteinogênicos (#aa-dialog, 100% lazy):
 * - Geometria tetraédrica exata (109,47°) com quiralidade L-CORN / CIP (S) verdadeira
 * - Ligações duplas (C=O, C=NH₂⁺), anéis aromáticos (Phe/Tyr/Trp/His), imina secundária (Pro)
 * - Hidrogênios completos no backbone e cadeias laterais + carga líquida exata (Henderson-Hasselbalch)
 * - Atualização in-place de pH (updateAminoAcid3dState), modos Ball-and-Stick / CPK, Espelho L/D e WT→Mut
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';

const CPK_HEX = { C: '#475569', N: '#2563eb', O: '#dc2626', S: '#eab308', H: '#e2e8f0' };
const CPK_HEX_CB = { C: '#475569', N: '#0072b2', O: '#d55e00', S: '#e69f00', H: '#e2e8f0' };
const CPK_RAD = { C: 0.34, N: 0.32, O: 0.30, S: 0.42, H: 0.21 };

const SIDE_PKA = { ASP: 3.65, GLU: 4.25, HIS: 6.00, CYS: 8.18, TYR: 10.07, LYS: 10.53, ARG: 12.48 };
const ACID_SIDE = new Set(['ASP', 'GLU', 'CYS', 'TYR']);
const BASE_SIDE = new Set(['HIS', 'LYS', 'ARG']);

export function computeAminoAcidNetCharge(abbr = 'ALA', pH = 7.4) {
  const code = String(abbr || 'ALA').toUpperCase();
  const ph = Number.isFinite(Number(pH)) ? Number(pH) : 7.4;
  const pKaC = 2.2;
  const pKaN = code === 'PRO' ? 10.6 : 9.4;
  let q = 1 / (1 + Math.pow(10, ph - pKaN)) - 1 / (1 + Math.pow(10, pKaC - ph));
  const pKaR = SIDE_PKA[code];
  if (pKaR !== undefined) {
    if (ACID_SIDE.has(code)) q -= 1 / (1 + Math.pow(10, pKaR - ph));
    else if (BASE_SIDE.has(code)) q += 1 / (1 + Math.pow(10, ph - pKaR));
  }
  return q;
}

function formatChargeBadge(abbr, pH) {
  const q = computeAminoAcidNetCharge(abbr, pH);
  const rounded = Math.abs(q) < 0.05 ? 0 : q;
  const sign = rounded > 0 ? '+' : '';
  const state = Math.abs(rounded) < 0.15 ? 'Zwitterion' : (rounded > 0 ? 'Catiônico' : 'Aniônico');
  return `${state} (${sign}${rounded.toFixed(2)} · pH ${Number(pH).toFixed(1)})`;
}

function buildSideChainCoords(abbr, pH) {
  // Cα está em [0, 0, 0]; Cβ parte exatamente para baixo [0, -1.18, 0] (ângulo exato 109,47° com N, C e Hα!)
  const atoms = [];
  const bonds = [];
  const aromaticRings = [];
  const add = (el, x, y, z, parentIdx = 0, opts = {}) => {
    const idx = atoms.length + 5; // offset após backbone (0=CA, 1=N, 2=C, 3=O1, 4=O2)
    atoms.push({ el, pos: [x, y, z], ...opts });
    if (parentIdx !== null && parentIdx !== undefined) {
      bonds.push([parentIdx, idx, opts.order || 1]);
    }
    return idx;
  };
  const link = (a, b, order = 1) => bonds.push([a, b, order]);

  if (abbr === 'GLY') {
    add('H', 0, -1.02, 0, 0);
    return { atoms, bonds, aromaticRings, achiral: true };
  }
  const cb = add('C', 0, -1.18, 0, 0);
  if (abbr === 'ALA') return { atoms, bonds, aromaticRings };
  if (abbr === 'SER') {
    const og = add('O', 0.74, -1.88, 0.28, cb);
    add('H', 1.26, -1.62, 0.48, og);
  } else if (abbr === 'CYS') {
    const sg = add('S', 0.84, -1.96, 0.30, cb);
    add('H', 1.40, -1.68, 0.52, sg, { phRole: 'r_acid', pKa: SIDE_PKA.CYS });
  } else if (abbr === 'THR') {
    const og = add('O', -0.78, -1.86, 0.30, cb);
    add('H', -1.28, -1.58, 0.50, og);
    add('C', 0.82, -1.90, 0.24, cb);
  } else if (abbr === 'VAL') {
    add('C', -0.82, -1.96, 0.26, cb);
    add('C', 0.82, -1.96, 0.26, cb);
  } else if (abbr === 'LEU') {
    const cg = add('C', 0.35, -2.12, 0.30, cb);
    add('C', -0.45, -2.92, 0.56, cg);
    add('C', 1.22, -2.66, 0.02, cg);
  } else if (abbr === 'ILE') {
    add('C', -0.85, -1.82, 0.36, cb);
    const cg1 = add('C', 0.78, -1.96, 0.12, cb);
    add('C', 1.35, -2.82, 0.48, cg1);
  } else if (abbr === 'MET') {
    const cg = add('C', 0.52, -2.06, 0.22, cb);
    const sd = add('S', -0.18, -2.96, 0.52, cg);
    add('C', 0.75, -3.58, 0.78, sd);
  } else if (abbr === 'ASP') {
    const cg = add('C', 0.35, -2.14, 0.26, cb);
    add('O', -0.42, -2.84, 0.52, cg, { order: 2 });
    const o2 = add('O', 1.22, -2.46, 0.12, cg);
    add('H', 1.72, -2.08, 0.02, o2, { phRole: 'r_acid', pKa: SIDE_PKA.ASP });
  } else if (abbr === 'ASN') {
    const cg = add('C', 0.35, -2.14, 0.26, cb);
    add('O', -0.42, -2.84, 0.52, cg, { order: 2 });
    const nd = add('N', 1.22, -2.46, 0.12, cg);
    add('H', 1.75, -2.08, -0.04, nd);
    add('H', 1.35, -3.16, 0.18, nd);
  } else if (abbr === 'GLU') {
    const cg = add('C', 0.45, -2.08, 0.22, cb);
    const cd = add('C', -0.12, -2.98, 0.48, cg);
    add('O', -0.95, -3.48, 0.66, cd, { order: 2 });
    const o2 = add('O', 0.78, -3.50, 0.52, cd);
    add('H', 1.26, -3.14, 0.66, o2, { phRole: 'r_acid', pKa: SIDE_PKA.GLU });
  } else if (abbr === 'GLN') {
    const cg = add('C', 0.45, -2.08, 0.22, cb);
    const cd = add('C', -0.12, -2.98, 0.48, cg);
    add('O', -0.95, -3.48, 0.66, cd, { order: 2 });
    const ne = add('N', 0.78, -3.50, 0.52, cd);
    add('H', 1.32, -3.14, 0.66, ne);
    add('H', 0.78, -4.20, 0.40, ne);
  } else if (abbr === 'LYS') {
    const cg = add('C', 0.45, -2.06, 0.18, cb);
    const cd = add('C', -0.10, -2.96, 0.40, cg);
    const ce = add('C', 0.48, -3.86, 0.58, cd);
    const nz = add('N', -0.08, -4.68, 0.78, ce);
    add('H', -0.68, -4.88, 0.88, nz);
    add('H', 0.45, -5.15, 0.90, nz);
    add('H', -0.20, -4.88, 0.16, nz, { phRole: 'r_base', pKa: SIDE_PKA.LYS });
  } else if (abbr === 'ARG') {
    const cg = add('C', 0.45, -2.04, 0.18, cb);
    const cd = add('C', -0.08, -2.94, 0.38, cg);
    const ne = add('N', 0.48, -3.76, 0.54, cd);
    add('H', 1.12, -3.72, 0.58, ne);
    const cz = add('C', -0.05, -4.62, 0.72, ne);
    const nh1 = add('N', -0.98, -4.86, 0.82, cz, { order: 2 });
    const nh2 = add('N', 0.62, -5.36, 0.82, cz);
    add('H', -1.46, -4.48, 0.90, nh1);
    add('H', -1.24, -5.52, 0.86, nh1, { phRole: 'r_base', pKa: SIDE_PKA.ARG });
    add('H', 1.24, -5.26, 0.90, nh2);
    add('H', 0.36, -6.02, 0.86, nh2);
  } else if (abbr === 'PRO') {
    const cg = add('C', -0.88, -1.72, -0.35, cb);
    const cd = add('C', -1.45, -0.78, -0.78, cg);
    link(cd, 1, 1); // fecha anel pirrolidina no nitrogênio α (amina secundária)!
  } else if (abbr === 'PHE' || abbr === 'TYR') {
    const r = 0.84;
    const cx = 0.25; const cy = -2.48; const cz = 0.30;
    const ring = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 2;
      const idx = add('C', cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + Math.cos(a) * 0.10, k === 0 ? cb : ring[k - 1]);
      ring.push(idx);
    }
    link(ring[5], ring[0]);
    aromaticRings.push({ center: [cx, cy, cz], radius: 0.50, vIdx: [ring[0], ring[1], ring[2]] });
    if (abbr === 'TYR') {
      const oh = add('O', cx, cy - r - 0.72, cz, ring[3]);
      add('H', cx + 0.52, cy - r - 0.95, cz + 0.10, oh, { phRole: 'r_acid', pKa: SIDE_PKA.TYR });
    }
  } else if (abbr === 'HIS') {
    const cg = add('C', 0.22, -2.08, 0.22, cb);
    const nd1 = add('N', -0.58, -2.68, 0.36, cg);
    const ce1 = add('C', -0.25, -3.55, 0.50, nd1);
    const ne2 = add('N', 0.68, -3.49, 0.48, ce1);
    const cd2 = add('C', 0.95, -2.58, 0.30, ne2);
    link(cd2, cg);
    add('H', 1.18, -3.96, 0.58, ne2);
    add('H', -1.18, -2.46, 0.42, nd1, { phRole: 'r_base', pKa: SIDE_PKA.HIS });
    aromaticRings.push({ center: [0.20, -2.88, 0.38], radius: 0.38, vIdx: [cg, nd1, ce1] });
  } else if (abbr === 'TRP') {
    const cg = add('C', 0.18, -2.06, 0.20, cb);
    const cd1 = add('C', -0.68, -2.62, 0.34, cg);
    const ne1 = add('N', -0.35, -3.50, 0.46, cd1);
    add('H', -0.82, -4.02, 0.56, ne1);
    const ce2 = add('C', 0.62, -3.44, 0.44, ne1);
    const cd2 = add('C', 0.92, -2.52, 0.28, ce2);
    link(cd2, cg);
    const cz2 = add('C', 1.32, -4.16, 0.54, ce2);
    const ch2 = add('C', 2.25, -3.92, 0.48, cz2);
    const cz3 = add('C', 2.52, -3.00, 0.34, ch2);
    const ce3 = add('C', 1.85, -2.30, 0.22, cz3);
    link(ce3, cd2);
    aromaticRings.push({ center: [0.14, -2.84, 0.34], radius: 0.38, vIdx: [cg, cd1, ne1] });
    aromaticRings.push({ center: [1.58, -3.22, 0.38], radius: 0.48, vIdx: [ce2, cz2, ch2] });
  }
  void pH;
  return { atoms, bonds, aromaticRings };
}

function createSharedCpkMaterials(THREE, matBank) {
  const cpkBase = matBank.palette.cbSafe ? CPK_HEX_CB : CPK_HEX;
  const cpkCols = { ...cpkBase, C: matBank.palette.dark ? '#94a3b8' : '#475569' };
  const PhysMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const mats = {};
  const cols = {};
  for (const [el, hex] of Object.entries(cpkCols)) {
    cols[el] = new THREE.Color(hex);
    mats[el] = el === 'S'
      ? matBank.disulfide
      : new PhysMat({
        color: new THREE.Color(hex),
        roughness: el === 'H' ? 0.18 : 0.22,
        metalness: 0.04,
        ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.72, clearcoatRoughness: 0.18 } : {})
      });
  }
  return { mats, cols };
}

function buildSingleAaMolecule(THREE, { abbr = 'ALA', pH = 7.4, repr = 'ballstick', chirality = 'L', detailLevel = 'intermediate' }, matBank, pool, sharedCpk = null) {
  const grp = new THREE.Group();
  const isCpk = repr === 'cpk';
  const isBasic = detailLevel === 'basic';
  const isPro = abbr === 'PRO';
  const mirrorX = chirality === 'D' ? -1 : 1;
  const cpk = sharedCpk || createSharedCpkMaterials(THREE, matBank);

  // Tetraedro regular exato (109,47°) em torno de Cα [0,0,0] com CIP (S) = L-enantiômero:
  // u_R=(0,-1,0), u_H=(0,+1/3,+0.9428) [frente], u_N=(-0.8165,+1/3,-0.4714), u_C=(+0.8165,+1/3,-0.4714)
  const baseAtoms = [
    { el: 'C', pos: [0, 0, 0], label: 'Carbono α (Cα · centro quiral 109,5°)' },
    { el: 'N', pos: [-1.18 * mirrorX, 0.48, -0.68], label: isPro ? 'Grupo Imina Secundária (Pro)' : (pH < 9.4 ? 'Grupo Amino (⁺H₃N)' : 'Grupo Amino (H₂N)') },
    { el: 'C', pos: [1.22 * mirrorX, 0.50, -0.70], label: 'Carbono Carboxílico' },
    { el: 'O', pos: [2.02 * mirrorX, 0.14, -1.25], label: 'Oxigênio Carbonila (=O)' },
    { el: 'O', pos: [1.36 * mirrorX, 1.48, -0.25], label: pH > 2.2 ? 'Carboxilato (–COO⁻)' : 'Carboxila (–COOH)' }
  ];
  const baseBonds = [[0, 1, 1], [0, 2, 1], [2, 3, 2], [2, 4, 1]];

  const side = buildSideChainCoords(abbr, pH);
  const allAtoms = [
    ...baseAtoms,
    ...side.atoms.map((a) => ({ ...a, pos: [a.pos[0] * mirrorX, a.pos[1], a.pos[2]], label: `Cadeia lateral R (${abbr})` }))
  ];
  const allBonds = [...baseBonds, ...side.bonds];

  // Hidrogênio α apontando para FRENTE (+z) -> completa tetraedro 109,47° e garante quiralidade L verdadeira!
  const hAlphaIdx = allAtoms.length;
  allAtoms.push({ el: 'H', pos: [0, 0.36, 1.02], label: 'Hidrogênio α (–H)' });
  allBonds.push([0, hAlphaIdx, 1]);

  if (!isBasic) {
    // Prótons permanentes + próton titulável no grupo α-amino (Prolina = amina secundária: 1 fixo + 1 titulável!)
    const hN1 = allAtoms.length;
    allAtoms.push({ el: 'H', pos: [-1.52 * mirrorX, 1.02, -0.20], label: isPro ? 'Hidrogênio Imina (Pro)' : 'Hidrogênio Amino' });
    allBonds.push([1, hN1, 1]);
    if (!isPro) {
      const hN2 = allAtoms.length;
      allAtoms.push({ el: 'H', pos: [-1.72 * mirrorX, -0.04, -1.04], label: 'Hidrogênio Amino' });
      allBonds.push([1, hN2, 1]);
    }
    const hN3 = allAtoms.length;
    allAtoms.push({ el: 'H', pos: [-0.94 * mirrorX, 0.94, -1.32], label: isPro ? 'Próton ⁺H₂N (Pro)' : 'Próton ⁺H₃N', phRole: 'n_proton', pKa: isPro ? 10.6 : 9.4 });
    allBonds.push([1, hN3, 1]);

    // Próton titulável na carboxila (pKa ~2.2)
    const hO = allAtoms.length;
    allAtoms.push({ el: 'H', pos: [1.96 * mirrorX, 1.88, -0.36], label: 'Próton –COOH (pH ácido)', phRole: 'c_proton', pKa: 2.2 });
    allBonds.push([4, hO, 1]);

    // Hidrogênios alifáticos na cadeia lateral (completa valência sp3 de Cβ/Cγ em modo CPK e Ball-and-Stick)
    const heavyCount = allAtoms.length;
    const degMap = new Int32Array(heavyCount);
    const neighborVecs = Array.from({ length: heavyCount }, () => []);
    for (const [iA, iB, order = 1] of allBonds) {
      if (iA < heavyCount && iB < heavyCount) {
        degMap[iA] += order;
        degMap[iB] += order;
        neighborVecs[iA].push(allAtoms[iB].pos);
        neighborVecs[iB].push(allAtoms[iA].pos);
      }
    }
    const ringSet = new Set();
    for (const ring of side.aromaticRings || []) {
      if (ring.vIdx) ring.vIdx.forEach((vi) => ringSet.add(vi));
    }
    for (let idx = 5; idx < heavyCount; idx++) {
      const a = allAtoms[idx];
      if (a.el !== 'C' || degMap[idx] >= 4) continue;
      const isArom = ringSet.has(idx) || (abbr === 'PHE' || abbr === 'TYR' || abbr === 'TRP' || abbr === 'HIS') && idx >= 6;
      const needed = isArom ? Math.max(0, 3 - degMap[idx]) : Math.max(0, 4 - degMap[idx]);
      if (needed <= 0) continue;
      const cPos = new THREE.Vector3(...a.pos);
      const avgDir = new THREE.Vector3();
      for (const np of neighborVecs[idx]) {
        avgDir.add(new THREE.Vector3(np[0] - cPos.x, np[1] - cPos.y, np[2] - cPos.z).normalize());
      }
      if (avgDir.lengthSq() < 1e-4) avgDir.set(0, 1, 0);
      avgDir.normalize().negate();
      const perp1 = new THREE.Vector3().crossVectors(avgDir, new THREE.Vector3(0, 0, 1));
      if (perp1.lengthSq() < 0.01) perp1.crossVectors(avgDir, new THREE.Vector3(1, 0, 0));
      perp1.normalize();
      const perp2 = new THREE.Vector3().crossVectors(avgDir, perp1).normalize();
      const hLen = 0.72;
      for (let h = 0; h < needed; h++) {
        const ang = (h / needed) * Math.PI * 2 + 0.4;
        const spread = needed === 1 ? 0 : 0.72;
        const hDir = avgDir.clone()
          .addScaledVector(perp1, Math.cos(ang) * spread)
          .addScaledVector(perp2, Math.sin(ang) * spread)
          .normalize();
        const hIdx = allAtoms.length;
        allAtoms.push({ el: 'H', pos: [cPos.x + hDir.x * hLen, cPos.y + hDir.y * hLen, cPos.z + hDir.z * hLen], label: `Hidrogênio alifático (${abbr})` });
        allBonds.push([idx, hIdx, 1]);
      }
    }
  }

  const getElMat = (el) => cpk.mats[el] || cpk.mats.C;
  const getElCol = (el) => cpk.cols[el] || cpk.cols.C;

  const mtx = new THREE.Matrix4();
  const phAtoms = [];
  const atomMeshes = [];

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
        subtitle: `${chirality}-enantiômero · pH ${Number(pH).toFixed(1)}`,
        body: a.label || 'Átomo da estrutura tridimensional do aminoácido.'
      }
    };
    if (a.phRole) {
      mesh.userData.phRole = a.phRole;
      mesh.userData.pKa = a.pKa;
      phAtoms.push({ mesh, bondMeshes: [], phRole: a.phRole, pKa: a.pKa });
    }
    grp.add(mesh);
    atomMeshes.push(mesh);
  });

  // Ligações covalentes half-bond CPK (cada metade herda a cor CPK do átomo conectado · omitidas no modo CPK puro)
  if (!isCpk && allBonds.length) {
    const staticSegs = [];
    const phAtomByIdx = new Map();
    allAtoms.forEach((a, idx) => {
      if (a.phRole) phAtomByIdx.set(idx, phAtoms.find((p) => p.mesh === atomMeshes[idx]));
    });

    for (let i = 0; i < allBonds.length; i++) {
      const [iA, iB, order = 1] = allBonds[i];
      const a = allAtoms[iA];
      const b = allAtoms[iB];
      if (!a || !b) continue;
      const vA = new THREE.Vector3(...a.pos);
      const vB = new THREE.Vector3(...b.pos);
      const vMid = new THREE.Vector3().addVectors(vA, vB).multiplyScalar(0.5);
      const colA = getElCol(a.el);
      const colB = getElCol(b.el);
      const phOwner = phAtomByIdx.get(iB) || phAtomByIdx.get(iA);
      if (phOwner) {
        const bmA = new THREE.Mesh(pool.cylUnit, getElMat(a.el));
        placeCylinderMatrix(THREE, mtx, vA, vMid, 0.082);
        bmA.applyMatrix4(mtx);
        const bmB = new THREE.Mesh(pool.cylUnit, getElMat(b.el));
        placeCylinderMatrix(THREE, mtx, vMid, vB, 0.082);
        bmB.applyMatrix4(mtx);
        grp.add(bmA, bmB);
        phOwner.bondMeshes.push(bmA, bmB);
      } else if (order === 2) {
        const dir = new THREE.Vector3().subVectors(vB, vA).normalize();
        const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 0, 1));
        if (perp.lengthSq() < 0.01) perp.crossVectors(dir, new THREE.Vector3(0, 1, 0));
        perp.normalize().multiplyScalar(0.055);
        staticSegs.push([vA.clone().add(perp), vMid.clone().add(perp), 0.054, colA]);
        staticSegs.push([vMid.clone().add(perp), vB.clone().add(perp), 0.054, colB]);
        staticSegs.push([vA.clone().sub(perp), vMid.clone().sub(perp), 0.054, colA]);
        staticSegs.push([vMid.clone().sub(perp), vB.clone().sub(perp), 0.054, colB]);
      } else {
        const isHBond = a.el === 'H' || b.el === 'H';
        const rad = isHBond ? 0.068 : 0.088;
        staticSegs.push([vA, vMid, rad, colA]);
        staticSegs.push([vMid, vB, rad, colB]);
      }
    }

    if (staticSegs.length) {
      const bondMat = matBank.baseBond || matBank.backbone;
      const bInst = new THREE.InstancedMesh(pool.cylUnit, bondMat, staticSegs.length);
      for (let i = 0; i < staticSegs.length; i++) {
        placeCylinderMatrix(THREE, mtx, staticSegs[i][0], staticSegs[i][1], staticSegs[i][2]);
        bInst.setMatrixAt(i, mtx);
        bInst.setColorAt(i, staticSegs[i][3]);
      }
      bInst.instanceMatrix.needsUpdate = true;
      if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
      grp.add(bInst);
    }

    // Anel aromático interno exatamente coplanar ao plano (v1-v0)×(v2-v0) após mirrorX!
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (const ring of side.aromaticRings || []) {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 0.042, 8, 24), matBank.disulfide);
      torus.position.set(ring.center[0] * mirrorX, ring.center[1], ring.center[2]);
      if (Array.isArray(ring.vIdx) && ring.vIdx.length === 3) {
        const p0 = allAtoms[ring.vIdx[0]]?.pos;
        const p1 = allAtoms[ring.vIdx[1]]?.pos;
        const p2 = allAtoms[ring.vIdx[2]]?.pos;
        if (p0 && p1 && p2) {
          const e1 = new THREE.Vector3(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
          const e2 = new THREE.Vector3(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
          const norm = new THREE.Vector3().crossVectors(e1, e2);
          if (norm.lengthSq() > 1e-6) {
            norm.normalize();
            torus.quaternion.setFromUnitVectors(zAxis, norm);
          }
        }
      }
      grp.add(torus);
    }
  }

  return {
    grp,
    achiral: Boolean(side.achiral),
    phAtoms,
    atomMeshes,
    backbonePos: {
      ca: baseAtoms[0].pos,
      n: baseAtoms[1].pos,
      c: baseAtoms[2].pos,
      hAlpha: allAtoms[hAlphaIdx].pos,
      cb: side.atoms[0]?.pos ? [side.atoms[0].pos[0] * mirrorX, side.atoms[0].pos[1], side.atoms[0].pos[2]] : [0, -1.02, 0]
    }
  };
}

export function getAminoAcid3dTopologyKey(opts = {}) {
  return `${opts.abbr || 'ALA'}|${opts.wildAbbr || ''}|${opts.repr || 'ballstick'}|${opts.showMirror ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function updateAminoAcid3dState(group, opts = {}) {
  if (!group?.userData) return;
  const ud = group.userData;
  const ph = Number.isFinite(Number(opts.pH)) ? Number(opts.pH) : (ud.pH ?? 7.4);
  ud.pH = ph;
  const phAtoms = ud.phAtoms || [];
  for (let i = 0; i < phAtoms.length; i++) {
    const it = phAtoms[i];
    const vis = ph < (it.pKa ?? 7.0);
    it.mesh.visible = vis;
    for (const bm of it.bondMeshes) bm.visible = vis;
  }
  const atomMeshes = ud.atomMeshes || [];
  for (let i = 0; i < atomMeshes.length; i++) {
    const pm = atomMeshes[i]?.userData?.pickMeta;
    if (pm?.subtitle && pm.subtitle.includes('pH ')) {
      pm.subtitle = pm.subtitle.replace(/pH\s+[\d.]+/, `pH ${ph.toFixed(1)}`);
    }
  }
  if (Array.isArray(ud.legend) && ud.legend.length >= 4 && ud.code) {
    ud.legend[3].label = formatChargeBadge(ud.code, ph);
  }
  const isPro = ud.code === 'PRO';
  const nAnno = (ud.annotations || []).find((a) => a.id === 'aa-n');
  if (nAnno) nAnno.label = isPro ? (ph < 10.6 ? '⁺H₂N (Imina)' : 'HN (Imina)') : (ph < 9.4 ? '⁺H₃N (Amina)' : 'H₂N (Amina)');
  const cAnno = (ud.annotations || []).find((a) => a.id === 'aa-c');
  if (cAnno) cAnno.label = ph > 2.2 ? 'COO⁻ (Carboxilato)' : 'COOH (Ácido)';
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
  const sharedCpk = createSharedCpkMaterials(THREE, matBank);
  const main = buildSingleAaMolecule(THREE, { abbr: code, pH, repr, chirality: 'L', detailLevel }, matBank, pool, sharedCpk);
  const allPhAtoms = [...main.phAtoms];
  const allAtomMeshes = [...main.atomMeshes];
  const isWtMut = Boolean(!showMirror && wildAbbr && wildAbbr.toUpperCase() !== code);

  if (showMirror) {
    main.grp.position.x = -2.25;
    const mirror = buildSingleAaMolecule(THREE, { abbr: code, pH, repr, chirality: 'D', detailLevel }, matBank, pool, sharedCpk);
    mirror.grp.position.x = 2.25;
    allPhAtoms.push(...mirror.phAtoms);
    allAtomMeshes.push(...mirror.atomMeshes);
    const planeMat = matBank.makeEnzymeShell(pal.iridescentEnd, { opacity: 0.24 });
    planeMat.side = THREE.DoubleSide;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 5.2), planeMat);
    plane.rotation.y = Math.PI / 2;
    // Moldura fina ao redor do plano de espelho σ
    const framePts = [
      new THREE.Vector3(0, -2.6, -2.4), new THREE.Vector3(0, 2.6, -2.4),
      new THREE.Vector3(0, 2.6, 2.4), new THREE.Vector3(0, -2.6, 2.4), new THREE.Vector3(0, -2.6, -2.4)
    ];
    const frameMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(framePts), 40, 0.035, 6, false), matBank.backbone);
    molRoot.add(main.grp, mirror.grp, plane, frameMesh);
  } else if (isWtMut) {
    const wt = buildSingleAaMolecule(THREE, { abbr: wildAbbr.toUpperCase(), pH, repr, chirality: 'L', detailLevel }, matBank, pool, sharedCpk);
    wt.grp.position.x = -2.35;
    main.grp.position.x = 2.35;
    allPhAtoms.push(...wt.phAtoms);
    allAtomMeshes.push(...wt.atomMeshes);
    // Seta 3D discreta WT -> Mutante entre as duas moléculas
    const arrowShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8), matBank.atpGlow);
    arrowShaft.rotation.z = Math.PI / 2;
    arrowShaft.position.set(-0.1, 0, 0);
    const arrowTip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.16, 0.34, 8), matBank.atpGlow);
    arrowTip.rotation.z = -Math.PI / 2;
    arrowTip.position.set(0.55, 0, 0);
    molRoot.add(wt.grp, main.grp, arrowShaft, arrowTip);
  } else {
    molRoot.add(main.grp);
  }

  // Halo hidrofóbico / polar apenas no modo superfície (nunca cortar o tetraedro Cα em ballstick/cpk)
  if (detailLevel === 'advanced' && repr === 'surface' && !showMirror && !isWtMut) {
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 18, 14),
      matBank.makeEnzymeShell(type.toLowerCase().includes('polar') && !type.toLowerCase().includes('apolar') ? pal.polar : pal.apolar, { opacity: 0.10 })
    );
    halo.position.set(0, -1.1, 0.15);
    halo.renderOrder = 2;
    molRoot.add(halo);
  }

  // Âncoras vivas dentro de molRoot (acompanham órbita / Auto-girar!)
  const makeAnchor = (x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    molRoot.add(o);
    return o;
  };

  group.add(molRoot);
  group.userData.code = code;
  group.userData.pH = pH;
  group.userData.phAtoms = allPhAtoms;
  group.userData.atomMeshes = allAtomMeshes;
  group.userData.backbonePos = main.backbonePos;

  if (showMirror) {
    group.userData.annotations = [
      { id: 'aa-l', anchor: makeAnchor(-2.25, 1.55, 0), label: `L-${code} (Natural · S)`, colorHex: pal.accent, priority: 1 },
      { id: 'aa-d', anchor: makeAnchor(2.25, 1.55, 0), label: main.achiral ? `${code} (Aquiral)` : `D-${code} (Espelho · R)`, colorHex: pal.strandLag, priority: 1 }
    ];
  } else if (isWtMut) {
    group.userData.annotations = [
      { id: 'aa-wt', anchor: makeAnchor(-2.35, 1.55, 0), label: `WT: L-${wildAbbr.toUpperCase()}`, colorHex: pal.accent, priority: 1 },
      { id: 'aa-mut', anchor: makeAnchor(2.35, 1.55, 0), label: `Mutante: L-${code}`, colorHex: pal.danger, priority: 1 }
    ];
  } else {
    let minY = -1.05;
    let rPos = [0, -1.05, 0.1];
    for (const am of allAtomMeshes) {
      if (am.position.y < minY) {
        minY = am.position.y;
        rPos = [am.position.x, am.position.y, am.position.z];
      }
    }
    group.userData.annotations = [
      { id: 'aa-ca', anchor: makeAnchor(0, 0.25, 0), label: 'Cα (Tetraedro 109,5°)', basicLabel: 'Centro Cα', subtitle: 'Carbono alfa quiral', body: 'Carbono central ligado ao grupo amino, carboxila, hidrogênio e cadeia lateral R.', colorHex: pal.accent, priority: 1 },
      { id: 'aa-n', anchor: makeAnchor(-1.18, 0.85, -0.68), label: code === 'PRO' ? '⁺H₂N (Imina)' : '⁺H₃N (Amina)', basicLabel: 'Grupo Amina', colorHex: pal.basic, priority: 1 },
      { id: 'aa-c', anchor: makeAnchor(1.45, 1.05, -0.55), label: 'COO⁻ (Carboxilato)', basicLabel: 'Grupo Ácido', colorHex: pal.danger, priority: 1 },
      { id: 'aa-r', anchor: makeAnchor(rPos[0], rPos[1], rPos[2]), label: `Cadeia R (${code})`, basicLabel: 'Cadeia Lateral R', subtitle: 'Determina propriedades químicas', body: 'Define polaridade, carga, tamanho e papel estrutural do aminoácido na proteína.', colorHex: pal.apolar, priority: 2 }
    ];
  }

  group.userData.legend = [
    { label: 'C', colorHex: pal.dark ? '#94a3b8' : '#475569' },
    { label: 'N', colorHex: pal.basic },
    { label: 'O', colorHex: pal.danger },
    { label: formatChargeBadge(code, pH), colorHex: pal.accent, minLevel: 'intermediate' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, -0.5, 0], radius: showMirror || isWtMut ? 11.5 : 8.2 },
    { label: 'Centro Cα', target: [0, 0.1, 0], radius: 4.5, advancedOnly: true }
  ];

  updateAminoAcid3dState(group, { pH });
  return group;
}

export function updateAminoAcid3dFrame(_group, _dt) {
  // Sem giro forçado incondicional: respeita o botão "Auto-girar" do palco 3D!
}
