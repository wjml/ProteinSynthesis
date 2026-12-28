/**
 * assets/js/beta/three/scene_rna_3d.js
 * Cena Three.js 3D de Dobramento de RNA (Nussinov -> Stem-Loop / A-RNA 3D):
 * - Constrói hélice A-RNA para regiões pareadas (stems) e arcos 3D para alças (hairpin loops)
 * - Pontes de hidrogênio coloridas por par (G≡C, A=U, G·U) + esferas de bases clicáveis
 * - Vibração térmica sutil escalada por `tempC` (20–95 °C)
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';

function parseDotBracketPairs(db = '') {
  const stack = [];
  const pairs = [];
  for (let i = 0; i < db.length; i++) {
    if (db[i] === '(') stack.push(i);
    else if (db[i] === ')' && stack.length) pairs.push([stack.pop(), i]);
  }
  return pairs;
}

export function buildRna3dScene(THREE, opts = {}, matBank) {
  const {
    rna = 'GGCGUGGUUUCGCCACGCCUUUUUU',
    dotBracket = '',
    pairs = [],
    tempC = 37
  } = opts;

  const group = new THREE.Group();
  const seq = String(rna || '').toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '').slice(0, 80) || 'GGCGUGGUUUCGCCACGCCUUUUUU';
  const n = seq.length;
  const pal = matBank.palette;

  const rawPairs = (Array.isArray(pairs) && pairs.length) ? pairs : parseDotBracketPairs(dotBracket);
  const partnerOf = new Int32Array(n).fill(-1);
  const validPairs = [];
  for (const p of rawPairs) {
    const a = Array.isArray(p) ? p[0] : p?.i;
    const b = Array.isArray(p) ? p[1] : p?.j;
    if (Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b < n && a < b) {
      partnerOf[a] = b;
      partnerOf[b] = a;
      validPairs.push([a, b]);
    }
  }

  // Coordenadas 3D: posiciona pares em hélice A-RNA ascendente e alças em arco 3D
  const pts = new Array(n);
  const stemHeight = Math.max(2.2, validPairs.length * 0.42);
  let pairStep = 0;
  const pairOrder = new Map();
  validPairs.sort((p1, p2) => p1[0] - p2[0]).forEach(([a, b]) => {
    pairOrder.set(a, pairStep);
    pairOrder.set(b, pairStep);
    pairStep++;
  });

  const maxStep = Math.max(1, pairStep - 1);
  for (let i = 0; i < n; i++) {
    if (partnerOf[i] !== -1) {
      const step = pairOrder.get(i) || 0;
      const frac = step / maxStep;
      const isLeft = i < partnerOf[i];
      const ang = step * 0.56 + (isLeft ? 0 : Math.PI);
      const rad = 0.88;
      const y = (frac - 0.5) * stemHeight;
      pts[i] = new THREE.Vector3(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
    } else {
      // Alça (hairpin ou cauda 5'/3'): arco 3D contínuo ao redor do eixo
      const t = i / Math.max(1, n - 1);
      const inHairpin = validPairs.length > 0 && i > validPairs[validPairs.length - 1][0] && i < validPairs[validPairs.length - 1][1];
      if (inHairpin) {
        const a0 = validPairs[validPairs.length - 1][0];
        const b0 = validPairs[validPairs.length - 1][1];
        const u = (i - a0) / Math.max(1, b0 - a0);
        const loopAng = u * Math.PI;
        const topY = stemHeight * 0.5 + Math.sin(loopAng) * 1.15 + 0.35;
        pts[i] = new THREE.Vector3(Math.cos(loopAng) * 1.1, topY, Math.sin(loopAng) * 0.65);
      } else {
        const tailSide = i < n / 2 ? -1 : 1;
        const spread = (t - 0.5) * 6.4;
        const y = -stemHeight * 0.55 - Math.abs(t - 0.5) * 0.7;
        pts[i] = new THREE.Vector3(spread, y, tailSide * Math.sin(i * 0.6) * 0.55);
      }
    }
  }

  // Esqueleto fosfodiéster 5' -> 3'
  const riboGroup = new THREE.Group();
  riboGroup.userData.animRole = 'rna-fold';
  riboGroup.userData.tempC = Number.isFinite(Number(tempC)) ? Number(tempC) : 37;

  const curve = new THREE.CatmullRomCurve3(pts);
  riboGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(48, n * 3), 0.11, 9, false), matBank.backbone));

  // Esferas das bases (A/U/C/G) clicáveis
  const baseMats = {
    A: new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.accent), roughness: 0.32, metalness: 0.14 }),
    U: new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.strandLag), roughness: 0.32, metalness: 0.14 }),
    C: new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.strandLead), roughness: 0.32, metalness: 0.14 }),
    G: new THREE.MeshStandardMaterial({ color: new THREE.Color(pal.warn), roughness: 0.32, metalness: 0.14 })
  };
  const ntGeo = new THREE.SphereGeometry(0.18, 12, 10);
  for (let i = 0; i < n; i++) {
    const ch = seq[i];
    const m = new THREE.Mesh(ntGeo, baseMats[ch] || matBank.accent);
    m.position.copy(pts[i]);
    const p = partnerOf[i];
    m.userData = {
      pickable: true,
      pickMeta: {
        label: p !== -1
          ? `nt #${i + 1} · ${ch} pareado com #${p + 1} (${seq[p]})`
          : `nt #${i + 1} · ${ch} (alça / região não pareada)`
      }
    };
    riboGroup.add(m);
  }

  // Pontes de hidrogênio (G≡C, A=U, G·U) via InstancedMesh
  if (validPairs.length) {
    const rungGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
    const rungMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.30, metalness: 0.12 });
    const inst = new THREE.InstancedMesh(rungGeo, rungMat, validPairs.length);
    const colGc = new THREE.Color(pal.accent);
    const colAu = new THREE.Color(pal.strandLead);
    const colGu = new THREE.Color(pal.warn);
    const mtx = new THREE.Matrix4();
    validPairs.forEach(([a, b], idx) => {
      placeCylinderMatrix(THREE, mtx, pts[a], pts[b], 0.055);
      inst.setMatrixAt(idx, mtx);
      const pair = seq[a] + seq[b];
      const c = (pair === 'GC' || pair === 'CG') ? colGc : ((pair === 'GU' || pair === 'UG') ? colGu : colAu);
      inst.setColorAt(idx, c);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    riboGroup.add(inst);
  }

  group.add(riboGroup);
  return group;
}

export function updateRna3dFrame(group, _dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  group.children.forEach((child) => {
    if (child.userData?.animRole === 'rna-fold') {
      const tempC = Number(child.userData.tempC) || 37;
      const amp = 0.02 + Math.max(0, Math.min(1, (tempC - 20) / 75)) * 0.09;
      child.position.y = Math.sin(t * (1.8 + amp * 18)) * amp;
    }
  });
}
