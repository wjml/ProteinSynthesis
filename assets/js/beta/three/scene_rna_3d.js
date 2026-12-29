/**
 * assets/js/beta/three/scene_rna_3d.js
 * Cena Three.js 3D editorial de Dobramento de RNA (Nussinov -> Multi-Stem A-RNA 3D) com LOD:
 * - Extrai stems contíguos reais (corrige colapso multi-stem/bulge!)
 * - Constrói hélices A-RNA (11 pb/volta, sulco assimétrico) e arcos 3D in-loco para alças/bulges
 * - Pontes de H diferenciadas (3 G≡C, 2 A=U, 2 wobble G·U) + melting térmico progressivo por `tempC`
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { updateCurveTubeGeometry } from './mol_choreo_3d.js';

export function getRna3dTopologyKey(opts = {}) {
  return `${opts.rna || ''}|${opts.dotBracket || ''}|${(opts.pairs || []).length}|${opts.prefixLen ?? 'all'}|${opts.detailLevel || 'intermediate'}`;
}

function parseDotBracketPairs(db = '') {
  const stack = [];
  const pairs = [];
  for (let i = 0; i < db.length; i++) {
    if (db[i] === '(') stack.push(i);
    else if (db[i] === ')' && stack.length) pairs.push([stack.pop(), i]);
  }
  return pairs;
}

function extractStems(validPairs) {
  const sorted = validPairs.slice().sort((a, b) => a[0] - b[0]);
  const stems = [];
  for (const [i, j] of sorted) {
    const last = stems[stems.length - 1];
    if (last) {
      const prev = last[last.length - 1];
      if (i === prev[0] + 1 && j === prev[1] - 1) {
        last.push([i, j]);
        continue;
      }
    }
    stems.push([[i, j]]);
  }
  return stems;
}

export function buildRna3dScene(THREE, opts = {}, matBank) {
  const {
    rna = 'GGCGUGGUUUCGCCACGCCUUUUUU',
    dotBracket = '',
    pairs = [],
    tempC = 37,
    prefixLen = null,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const rawSeq = String(rna || '').toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '').slice(0, 80) || 'GGCGUGGUUUCGCCACGCCUUUUUU';
  const seq = (prefixLen !== null && prefixLen !== undefined && Number(prefixLen) >= 3) ? rawSeq.slice(0, Math.min(rawSeq.length, Number(prefixLen))) : rawSeq;
  const n = seq.length;
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const T = Number.isFinite(Number(tempC)) ? Number(tempC) : 37;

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

  // 1. Layout 3D multi-stem (A-RNA: 11 pb/volta, phaseGap = 2.15 rad) com empilhamento coaxial para stems aninhados
  const stems = extractStems(validPairs);
  const pts = new Array(n).fill(null);
  const stemMeta = stems.map((stem, sIdx) => {
    const outer = stem[0];
    let parentIdx = -1;
    for (let p = 0; p < sIdx; p++) {
      const pFirst = stems[p][0];
      if (outer[0] > pFirst[0] && outer[1] < pFirst[1]) parentIdx = p;
    }
    return { stem, parentIdx, baseOffset: null, axisDir: null, uVec: null, vVec: new THREE.Vector3(0, 0, 1), topPos: null };
  });
  const roots = stemMeta.filter((m) => m.parentIdx === -1);
  const rootCount = Math.max(1, roots.length);
  let rootCursor = 0;

  stemMeta.forEach((meta) => {
    if (meta.parentIdx === -1) {
      const rIdx = rootCursor++;
      const spreadAngle = rootCount > 1 ? ((rIdx / (rootCount - 1)) - 0.5) * 1.15 : 0;
      meta.baseOffset = new THREE.Vector3(
        rootCount > 1 ? (rIdx - (rootCount - 1) * 0.5) * 2.8 : 0,
        -1.2,
        (rIdx % 2 === 0 ? 1 : -1) * (rootCount > 1 ? 0.45 : 0)
      );
      meta.axisDir = new THREE.Vector3(Math.sin(spreadAngle), Math.cos(spreadAngle), 0).normalize();
      meta.uVec = new THREE.Vector3(Math.cos(spreadAngle), -Math.sin(spreadAngle), 0).normalize();
    } else {
      const parent = stemMeta[meta.parentIdx];
      meta.axisDir = parent.axisDir.clone();
      meta.uVec = parent.uVec.clone();
      meta.baseOffset = parent.topPos.clone().addScaledVector(meta.axisDir, 0.55);
    }

    meta.stem.forEach(([a, b], step) => {
      const ang = step * ((2 * Math.PI) / 11);
      const rad = 0.88;
      const h = step * 0.36;
      const center = meta.baseOffset.clone().addScaledVector(meta.axisDir, h);
      pts[a] = center.clone().addScaledVector(meta.uVec, Math.cos(ang) * rad).addScaledVector(meta.vVec, Math.sin(ang) * rad);
      pts[b] = center.clone().addScaledVector(meta.uVec, Math.cos(ang + 2.15) * rad).addScaledVector(meta.vVec, Math.sin(ang + 2.15) * rad);
      meta.topPos = center;
    });
  });

  // 2. Interpolar regiões não pareadas (hairpins, bulges, caudas) in-loco sem rasgar a cena!
  let i = 0;
  while (i < n) {
    if (pts[i]) { i++; continue; }
    let j = i;
    while (j < n && !pts[j]) j++;
    const prevPt = i > 0 ? pts[i - 1] : null;
    const nextPt = j < n ? pts[j] : null;
    const spanLen = j - i;

    for (let k = 0; k < spanLen; k++) {
      const idx = i + k;
      const u = (k + 1) / (spanLen + 1);
      if (prevPt && nextPt) {
        // Hairpin loop ou bulge interno: arco 3D suave entre prevPt e nextPt
        const p = new THREE.Vector3().lerpVectors(prevPt, nextPt, u);
        const bulgeH = Math.min(1.6, 0.45 + spanLen * 0.14);
        const arch = Math.sin(u * Math.PI) * bulgeH;
        p.y += arch;
        p.z += Math.sin(u * Math.PI * 2) * 0.32;
        pts[idx] = p;
      } else if (nextPt) {
        // Cauda 5'
        const dist = (spanLen - k) * 0.42;
        pts[idx] = nextPt.clone().add(new THREE.Vector3(-dist * 0.85, -dist * 0.35, Math.sin(idx * 0.7) * 0.35));
      } else if (prevPt) {
        // Cauda 3'
        const dist = (k + 1) * 0.42;
        pts[idx] = prevPt.clone().add(new THREE.Vector3(dist * 0.85, -dist * 0.35, Math.cos(idx * 0.7) * 0.35));
      } else {
        // RNA totalmente aberto (sem pares)
        const t = idx / Math.max(1, n - 1);
        pts[idx] = new THREE.Vector3((t - 0.5) * 6.4, Math.sin(t * Math.PI * 3) * 0.9, Math.cos(t * Math.PI * 3) * 0.65);
      }
    }
    i = j;
  }

  // 3. Esqueleto fosfodiéster 5' -> 3'
  const rnaGroup = new THREE.Group();
  rnaGroup.userData.animRole = 'rna-fold';
  rnaGroup.userData.tempC = T;

  const curve = new THREE.CatmullRomCurve3(pts);
  const backboneMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(48, n * 3), 0.105, 9, false), matBank.backbone);
  rnaGroup.add(backboneMesh);

  // Coordenadas desenroladas (fita aberta em alta temperatura para melting térmico real!)
  const unfoldedPts = pts.map((_, idx) => {
    const u = n > 1 ? idx / (n - 1) : 0.5;
    return new THREE.Vector3((u - 0.5) * Math.min(9.5, n * 0.34), Math.sin(u * Math.PI * 3.2) * 0.85, Math.cos(u * Math.PI * 2.4) * 0.55);
  });

  // 4. Bases (A/U/C/G) clicáveis usando materiais compartilhados do matBank
  const baseMats = {
    A: matBank.bases?.A || matBank.chains[0],
    U: matBank.bases?.U || matBank.chains[2],
    C: matBank.bases?.C || matBank.chains[4],
    G: matBank.bases?.G || matBank.chains[3]
  };
  const ntGeo = new THREE.SphereGeometry(0.17, 12, 10);
  const ntMeshes = [];
  for (let idx = 0; idx < n; idx++) {
    const ch = seq[idx];
    const m = new THREE.Mesh(ntGeo, baseMats[ch] || matBank.chains[0]);
    m.position.copy(pts[idx]);
    const p = partnerOf[idx];
    m.userData = {
      pickable: true,
      pickMeta: {
        label: p !== -1 ? `nt #${idx + 1} · ${ch} pareado com #${p + 1} (${seq[p]})` : `nt #${idx + 1} · ${ch} (alça / não pareado)`,
        title: `Base ${ch} (#${idx + 1})`,
        subtitle: p !== -1 ? `Pareada com ${seq[p]} (#${p + 1})` : 'Região de alça (hairpin / bulge)',
        body: p !== -1 ? 'Estabiliza a hélice A-RNA por empilhamento π e pontes de hidrogênio.' : 'Região flexível exposta a interações com proteínas e ribozimas.'
      }
    };
    rnaGroup.add(m);
    ntMeshes.push(m);
  }

  // 5. Placas planares de nucleobases (pool) + Pontes de H separadas por Tm real do 2D (G·U 50°C, A=U 62°C, G≡C 82°C)
  const pool = getMolGeomPool(THREE);
  const gcBondSegs = [];
  const auBondSegs = [];
  const guBondSegs = [];
  const purPl = [];
  const pyrPl = [];
  const colGc = new THREE.Color(pal.accent);
  const colAu = new THREE.Color(pal.strandLead);
  const colGu = new THREE.Color(pal.warn);
  const baseColMap = {
    A: new THREE.Color(pal.accent),
    U: new THREE.Color(pal.strandLag),
    C: new THREE.Color(pal.strandLead),
    G: new THREE.Color(pal.warn)
  };
  const bMtx = new THREE.Matrix4();

  for (const [a, b] of validPairs) {
    const chA = seq[a];
    const chB = seq[b];
    const pair = chA + chB;
    const isGc = pair === 'GC' || pair === 'CG';
    const isGu = pair === 'GU' || pair === 'UG';
    const hbCount = isBasic ? 1 : (isGc ? 3 : 2);
    const col = isGc ? colGc : (isGu ? colGu : colAu);
    const dir = new THREE.Vector3().subVectors(pts[b], pts[a]);
    const dist = dir.length();
    if (!Number.isFinite(dist) || dist < 0.1) continue;
    dir.normalize();
    const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
    if (perp.lengthSq() < 0.01) perp.set(0, 0, 1);
    perp.normalize();

    if (!isBasic) {
      const pNorm = new THREE.Vector3().crossVectors(perp, dir).normalize();
      bMtx.makeBasis(dir, pNorm, perp);
      const q = new THREE.Quaternion().setFromRotationMatrix(bMtx);
      const isPurA = chA === 'A' || chA === 'G';
      const split = isPurA ? 0.56 : 0.44;
      const mid = new THREE.Vector3().lerpVectors(pts[a], pts[b], split);
      const lenA = Math.max(0.14, pts[a].distanceTo(mid) - 0.12);
      const lenB = Math.max(0.14, pts[b].distanceTo(mid) - 0.12);
      const plA = { pos: new THREE.Vector3().addVectors(pts[a], mid).multiplyScalar(0.5), q, sc: new THREE.Vector3(lenA, 0.09, isPurA ? 0.30 : 0.22), col: baseColMap[chA] || colAu };
      const plB = { pos: new THREE.Vector3().addVectors(pts[b], mid).multiplyScalar(0.5), q, sc: new THREE.Vector3(lenB, 0.09, !isPurA ? 0.30 : 0.22), col: baseColMap[chB] || colAu };
      if (isPurA) { purPl.push(plA); pyrPl.push(plB); } else { pyrPl.push(plA); purPl.push(plB); }
    }

    const bucket = isGc ? gcBondSegs : (isGu ? guBondSegs : auBondSegs);
    for (let h = 0; h < hbCount; h++) {
      const off = (h - (hbCount - 1) / 2) * 0.085;
      bucket.push({
        a: pts[a].clone().addScaledVector(perp, off),
        b: pts[b].clone().addScaledVector(perp, off),
        col
      });
    }
  }

  const mtx = new THREE.Matrix4();
  const plateMat = matBank.basePlate || matBank.vertexRibbon;
  const plateMeshes = [];
  for (const [list, geo] of [[purPl, pool.purinePlate], [pyrPl, pool.pyrimidinePlate]]) {
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(geo, plateMat, list.length);
    list.forEach((pl, idx) => {
      mtx.compose(pl.pos, pl.q, pl.sc);
      inst.setMatrixAt(idx, mtx);
      inst.setColorAt(idx, pl.col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    rnaGroup.add(inst);
    plateMeshes.push(inst);
  }

  const buildBondMesh = (segs) => {
    if (!segs.length) return null;
    const rungMat = matBank.baseBond || matBank.hbondSolid;
    const inst = new THREE.InstancedMesh(pool.cylUnit, rungMat, segs.length);
    segs.forEach((sg, idx) => {
      placeCylinderMatrix(THREE, mtx, sg.a, sg.b, isBasic ? 0.05 : 0.028);
      inst.setMatrixAt(idx, mtx);
      inst.setColorAt(idx, sg.col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    rnaGroup.add(inst);
    return inst;
  };
  const gcInst = buildBondMesh(gcBondSegs);
  const auInst = buildBondMesh(auBondSegs);
  const guInst = buildBondMesh(guBondSegs);
  group.userData._THREE = THREE;
  group.userData.rnaGroup = rnaGroup;
  group.userData.backboneMesh = backboneMesh;
  group.userData.ntMeshes = ntMeshes;
  group.userData.foldedPts = pts;
  group.userData.unfoldedPts = unfoldedPts;
  group.userData.plateMeshes = plateMeshes;
  group.userData.gcBondInst = gcInst;
  group.userData.auBondInst = auInst;
  group.userData.guBondInst = guInst;

  updateRna3dState(group, { tempC: T }, THREE);

  group.add(rnaGroup);
  const loopIdx = stems.length ? Math.floor((stems[0][stems[0].length - 1][0] + stems[0][stems[0].length - 1][1]) * 0.5) : Math.floor(n * 0.5);
  const loopPt = pts[Math.max(0, Math.min(n - 1, loopIdx))] || pts[0];
  const stemMidPt = stems.length ? pts[stems[0][Math.floor(stems[0].length / 2)][0]] : pts[0];
  group.userData.annotations = [
    { id: 'rna-5', anchor: pts[0].clone(), label: "Extremidade 5'", basicLabel: "Início 5'", colorHex: pal.basic, priority: 1 },
    { id: 'rna-3', anchor: pts[n - 1].clone(), label: "Extremidade 3'", basicLabel: "Fim 3'", colorHex: pal.danger, priority: 1 },
    ...(stems.length ? [{ id: 'rna-stem', anchor: stemMidPt.clone(), label: `Hélice A-RNA (${stems.length} stem${stems.length > 1 ? 's' : ''})`, basicLabel: 'Haste Pareada', colorHex: pal.accent, priority: 1 }] : [])
  ];
  group.userData.legend = [
    { label: 'G≡C (3H)', colorHex: pal.accent },
    { label: 'A=U (2H)', colorHex: pal.strandLead },
    { label: 'G·U (Wobble)', colorHex: pal.warn }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 11 },
    ...(stems.length ? [{ label: 'Haste A-RNA', target: stemMidPt.clone(), radius: 5.5 }, { label: 'Alça Hairpin', target: loopPt.clone(), radius: 5.2 }] : [])
  ];

  return group;
}

export function updateRna3dState(group, opts = {}, THREE = null) {
  if (!group) return;
  const T = Number.isFinite(Number(opts.tempC)) ? Number(opts.tempC) : 37;
  const Th = THREE || group.userData._THREE;
  const meltFrac = Math.max(0, Math.min(1, (T - 45) / 45));
  if (group.userData.rnaGroup) {
    group.userData.rnaGroup.userData.tempC = T;
    // Expansão térmica progressiva (preserva contrato v169) sem encolher InstancedMesh para a origem!
    group.userData.rnaGroup.scale.set(1 + meltFrac * 0.14, 1 - meltFrac * 0.05, 1 + meltFrac * 0.14);
  }
  // Limiares exatos sincronizados ao 2D: G·U (50°C), A=U (62°C), G≡C (82°C) — zero scale no InstancedMesh!
  if (group.userData.guBondInst) group.userData.guBondInst.visible = T <= 50;
  if (group.userData.auBondInst) group.userData.auBondInst.visible = T <= 62;
  if (group.userData.gcBondInst) group.userData.gcBondInst.visible = T <= 82;

  // Desenrolamento real da cadeia de RNA quando T > 64°C (fita simples sinuosa)
  const unwindT = Math.max(0, Math.min(1, (T - 64) / 26));
  const folded = group.userData.foldedPts;
  const unfolded = group.userData.unfoldedPts;
  const ntMeshes = group.userData.ntMeshes;
  if (Th && folded?.length && unfolded?.length && group.userData.backboneMesh) {
    const curPts = folded.map((fp, i) => fp.clone().lerp(unfolded[i], unwindT));
    updateCurveTubeGeometry(Th, group.userData.backboneMesh, curPts, 0.105, Math.max(48, curPts.length * 3), 9);
    if (ntMeshes) {
      for (let i = 0; i < ntMeshes.length && i < curPts.length; i++) {
        ntMeshes[i].position.copy(curPts[i]);
      }
    }
    if (group.userData.plateMeshes) {
      group.userData.plateMeshes.forEach((pm) => { pm.visible = T <= 82; });
    }
  }
}

export function updateRna3dFrame(group, _dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  group.children.forEach((child) => {
    if (child.userData?.animRole === 'rna-fold') {
      const tempC = Number(child.userData.tempC) || 37;
      const amp = 0.015 + Math.max(0, Math.min(1, (tempC - 20) / 75)) * 0.08;
      child.position.y = Math.sin(t * (1.8 + amp * 16)) * amp;
    }
  });
}
