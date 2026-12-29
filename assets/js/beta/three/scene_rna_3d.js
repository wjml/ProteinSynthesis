/**
 * assets/js/beta/three/scene_rna_3d.js
 * Cena Three.js 3D editorial de Dobramento de RNA (Nussinov -> Multi-Stem A-RNA 3D) com LOD:
 * - Extrai stems contíguos reais (corrige colapso multi-stem/bulge!)
 * - Constrói hélices A-RNA (11 pb/volta, sulco assimétrico) e arcos 3D in-loco para alças/bulges
 * - Pontes de H diferenciadas (3 G≡C, 2 A=U, 2 wobble G·U) + melting térmico progressivo por `tempC`
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { updateCurveTubeGeometry, buildRnaPolClawGroup } from './mol_choreo_3d.js';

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
      // Hélice A-RNA destra (right-handed): ao avançar em +axisDir, gira no sentido anti-horário em (uVec, vVec) -> ang negativo!
      const ang = -step * ((2 * Math.PI) / 11);
      const rad = 0.88;
      const h = step * 0.36;
      const center = meta.baseOffset.clone().addScaledVector(meta.axisDir, h);
      pts[a] = center.clone().addScaledVector(meta.uVec, Math.cos(ang) * rad).addScaledVector(meta.vVec, Math.sin(ang) * rad);
      pts[b] = center.clone().addScaledVector(meta.uVec, Math.cos(ang - 2.15) * rad).addScaledVector(meta.vVec, Math.sin(ang - 2.15) * rad);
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

  // 4. Bases (A/U/C/G) consolidadas em 1 único InstancedMesh com pickItems (até 80 draw calls -> 1!)
  const pool = getMolGeomPool(THREE);
  const colGc = new THREE.Color(pal.accent);
  const colAu = new THREE.Color(pal.strandLead);
  const colGu = new THREE.Color(pal.warn);
  const baseColMap = {
    A: new THREE.Color(pal.basic),
    U: new THREE.Color(pal.strandLag),
    C: new THREE.Color(pal.success),
    G: new THREE.Color(pal.acid)
  };
  const ntInst = new THREE.InstancedMesh(pool.sphereLow, matBank.basePlate || matBank.vertexRibbon, n);
  const ntPickItems = new Array(n);
  const initMtx = new THREE.Matrix4();
  const initQ = new THREE.Quaternion();
  const initSc = new THREE.Vector3(0.17, 0.17, 0.17);
  for (let idx = 0; idx < n; idx++) {
    const ch = seq[idx];
    const p = partnerOf[idx];
    initMtx.compose(pts[idx], initQ, initSc);
    ntInst.setMatrixAt(idx, initMtx);
    ntInst.setColorAt(idx, baseColMap[ch] || colAu);
    ntPickItems[idx] = {
      kind: 'rna_nt',
      ntIdx: idx,
      label: p !== -1 ? `nt #${idx + 1} · ${ch} pareado com #${p + 1} (${seq[p]}) · clique para mutar` : `nt #${idx + 1} · ${ch} (alça / não pareado) · clique para mutar`,
      title: `Base ${ch} (#${idx + 1})`,
      subtitle: p !== -1 ? `Pareada com ${seq[p]} (#${p + 1})` : 'Região de alça (hairpin / bulge)',
      body: p !== -1 ? 'Estabiliza a hélice A-RNA por empilhamento π e pontes de hidrogênio. Clique para simular mutação pontual.' : 'Região flexível exposta a interações com proteínas e ribozimas. Clique para simular mutação pontual.'
    };
  }
  ntInst.instanceMatrix.needsUpdate = true;
  if (ntInst.instanceColor) ntInst.instanceColor.needsUpdate = true;
  ntInst.userData = { pickable: true, pickItems: ntPickItems };
  rnaGroup.add(ntInst);

  // 5. Placas planares de nucleobases (pareadas + não pareadas em hairpins/bulges) + Pontes de H por Tm real
  const unpairedIndices = [];
  for (let idx = 0; idx < n; idx++) {
    if (partnerOf[idx] === -1) unpairedIndices.push(idx);
  }

  let purCount = 0;
  let pyrCount = 0;
  let gcCount = 0;
  let auCount = 0;
  let guCount = 0;
  for (const [a, b] of validPairs) {
    const chA = seq[a];
    const chB = seq[b];
    const pair = chA + chB;
    const isGc = pair === 'GC' || pair === 'CG';
    const isGu = pair === 'GU' || pair === 'UG';
    const hbCount = isBasic ? 1 : (isGc ? 3 : 2);
    if (!isBasic) {
      if (chA === 'A' || chA === 'G') purCount++; else pyrCount++;
      if (chB === 'A' || chB === 'G') purCount++; else pyrCount++;
    }
    if (isGc) gcCount += hbCount;
    else if (isGu) guCount += hbCount;
    else auCount += hbCount;
  }
  if (!isBasic) {
    for (const idx of unpairedIndices) {
      const ch = seq[idx];
      if (ch === 'A' || ch === 'G') purCount++; else pyrCount++;
    }
  }

  const plateMat = matBank.basePlate || matBank.vertexRibbon;
  const purInst = purCount > 0 ? new THREE.InstancedMesh(pool.purinePlate, plateMat, purCount) : null;
  const pyrInst = pyrCount > 0 ? new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, pyrCount) : null;
  const plateMeshes = [];
  if (purInst) { rnaGroup.add(purInst); plateMeshes.push(purInst); }
  if (pyrInst) { rnaGroup.add(pyrInst); plateMeshes.push(pyrInst); }

  const rungMat = matBank.baseBond || matBank.hbondSolid;
  const makeBondInst = (cnt) => {
    if (!cnt) return null;
    const inst = new THREE.InstancedMesh(pool.cylUnit, rungMat, cnt);
    rnaGroup.add(inst);
    return inst;
  };
  const gcInst = makeBondInst(gcCount);
  const auInst = makeBondInst(auCount);
  const guInst = makeBondInst(guCount);

  // Garra esculpida da RNA Polimerase na ponta 3' durante dobramento co-transcricional (prefixLen ativo)
  let polTipMesh = null;
  if (prefixLen !== null && prefixLen !== undefined && Number(prefixLen) < rawSeq.length) {
    polTipMesh = buildRnaPolClawGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
    polTipMesh.scale.setScalar(0.38);
    polTipMesh.position.copy(pts[n - 1]);
    polTipMesh.userData.pickable = true;
    polTipMesh.userData.pickMeta = { kind: 'rna_pol_tip', label: "RNA Polimerase (síntese co-transcricional 5'→3')", title: 'Síntese Co-transcricional', subtitle: `${n}/${rawSeq.length} nt sintetizados`, body: 'O RNA dobra-se em tempo real à medida que emerge da RNA Polimerase na extremidade 3\'.' };
    rnaGroup.add(polTipMesh);
  }

  // Âncoras vivas Object3D dentro de rnaGroup (acompanham o desenrolamento térmico em tempo real!)
  const loopIdx = stems.length ? Math.floor((stems[0][stems[0].length - 1][0] + stems[0][stems[0].length - 1][1]) * 0.5) : Math.floor(n * 0.5);
  const loopPt = pts[Math.max(0, Math.min(n - 1, loopIdx))] || pts[0];
  const stemMidIdx = stems.length ? stems[0][Math.floor(stems[0].length / 2)][0] : 0;
  const stemMidPt = pts[stemMidIdx] || pts[0];
  const anchor5 = new THREE.Object3D();
  anchor5.position.copy(pts[0]);
  const anchor3 = new THREE.Object3D();
  anchor3.position.copy(pts[n - 1]);
  const anchorStem = new THREE.Object3D();
  anchorStem.position.copy(stemMidPt);
  rnaGroup.add(anchor5, anchor3, anchorStem);

  const stemBaseLabel = `Hélice A-RNA (${stems.length} stem${stems.length > 1 ? 's' : ''})`;
  group.userData._THREE = THREE;
  group.userData.rnaGroup = rnaGroup;
  group.userData.backboneMesh = backboneMesh;
  group.userData.ntInst = ntInst;
  group.userData.unpairedIndices = unpairedIndices;
  group.userData.foldedPts = pts;
  group.userData.unfoldedPts = unfoldedPts;
  group.userData.validPairs = validPairs;
  group.userData.seq = seq;
  group.userData.isBasic = isBasic;
  group.userData.baseColMap = baseColMap;
  group.userData.colGc = colGc;
  group.userData.colAu = colAu;
  group.userData.colGu = colGu;
  group.userData.purInst = purInst;
  group.userData.pyrInst = pyrInst;
  group.userData.plateMeshes = plateMeshes;
  group.userData.gcBondInst = gcInst;
  group.userData.auBondInst = auInst;
  group.userData.guBondInst = guInst;
  group.userData.polTipMesh = polTipMesh;
  group.userData.anchor5 = anchor5;
  group.userData.anchor3 = anchor3;
  group.userData.anchorStem = anchorStem;
  group.userData.stemMidIdx = stemMidIdx;
  group.userData.stemBaseLabel = stemBaseLabel;

  group.add(rnaGroup);
  group.userData.annotations = [
    { id: 'rna-5', anchor: anchor5, label: "Extremidade 5'", basicLabel: "Início 5'", colorHex: pal.basic, priority: 1 },
    { id: 'rna-3', anchor: anchor3, label: "Extremidade 3'", basicLabel: "Fim 3'", colorHex: pal.danger, priority: 1 },
    ...(stems.length ? [{ id: 'rna-stem', anchor: anchorStem, label: stemBaseLabel, basicLabel: 'Haste Pareada', colorHex: pal.accent, priority: 1 }] : [])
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

  updateRna3dState(group, { tempC: T }, THREE);
  return group;
}

export function updateRna3dState(group, opts = {}, THREE = null) {
  if (!group) return;
  const ud = group.userData;
  const T = Number.isFinite(Number(opts.tempC)) ? Number(opts.tempC) : 37;
  const Th = THREE || ud._THREE;
  const meltFrac = Math.max(0, Math.min(1, (T - 45) / 45));
  if (ud.rnaGroup) {
    ud.rnaGroup.userData.tempC = T;
    // Expansão térmica progressiva (preserva contrato v169) sem encolher InstancedMesh para a origem!
    ud.rnaGroup.scale.set(1 + meltFrac * 0.14, 1 - meltFrac * 0.05, 1 + meltFrac * 0.14);
  }
  // Limiares exatos sincronizados ao 2D: G·U (50°C), A=U (62°C), G≡C (82°C) — zero scale no InstancedMesh!
  if (ud.guBondInst) ud.guBondInst.visible = T <= 50;
  if (ud.auBondInst) ud.auBondInst.visible = T <= 62;
  if (ud.gcBondInst) ud.gcBondInst.visible = T <= 82;

  // Desenrolamento real da cadeia de RNA quando T > 64°C (fita simples sinuosa) com scratch reutilizado (0 GC em loop)
  const unwindT = Math.max(0, Math.min(1, (T - 64) / 26));
  const folded = ud.foldedPts;
  const unfolded = ud.unfoldedPts;
  if (Th && folded?.length && unfolded?.length && ud.backboneMesh) {
    if (!ud._scratch) {
      ud._scratch = {
        mtx: new Th.Matrix4(),
        bMtx: new Th.Matrix4(),
        upY: new Th.Vector3(0, 1, 0),
        qId: new Th.Quaternion(),
        qTmp: new Th.Quaternion(),
        ntSc: new Th.Vector3(0.17, 0.17, 0.17),
        dir: new Th.Vector3(),
        perp: new Th.Vector3(),
        pNorm: new Th.Vector3(),
        mid: new Th.Vector3(),
        posA: new Th.Vector3(),
        posB: new Th.Vector3(),
        scA: new Th.Vector3(),
        scB: new Th.Vector3(),
        offA: new Th.Vector3(),
        offB: new Th.Vector3(),
        tan: new Th.Vector3()
      };
    }
    const sc = ud._scratch;
    const curPts = folded.map((fp, i) => fp.clone().lerp(unfolded[i], unwindT));
    updateCurveTubeGeometry(Th, ud.backboneMesh, curPts, 0.105, Math.max(48, curPts.length * 3), 9);
    if (ud.ntInst) {
      for (let i = 0; i < ud.ntInst.count && i < curPts.length; i++) {
        sc.mtx.compose(curPts[i], sc.qId, sc.ntSc);
        ud.ntInst.setMatrixAt(i, sc.mtx);
      }
      ud.ntInst.instanceMatrix.needsUpdate = true;
    }
    if (ud.anchor5) ud.anchor5.position.copy(curPts[0]);
    if (ud.anchor3) ud.anchor3.position.copy(curPts[curPts.length - 1]);
    if (ud.anchorStem && curPts[ud.stemMidIdx]) ud.anchorStem.position.copy(curPts[ud.stemMidIdx]);
    if (ud.polTipMesh) ud.polTipMesh.position.copy(curPts[curPts.length - 1]);

    // Recalcula placas (pareadas + não pareadas) e pontes de H diretamente a partir de curPts
    const validPairs = ud.validPairs || [];
    const unpairedIndices = ud.unpairedIndices || [];
    const seq = ud.seq || '';
    const isBasic = Boolean(ud.isBasic);
    const baseColMap = ud.baseColMap || {};
    let purIdx = 0;
    let pyrIdx = 0;
    let gcIdx = 0;
    let auIdx = 0;
    let guIdx = 0;

    for (let k = 0; k < validPairs.length; k++) {
      const [a, b] = validPairs[k];
      const pA = curPts[a];
      const pB = curPts[b];
      if (!pA || !pB) continue;
      const chA = seq[a];
      const chB = seq[b];
      const pair = chA + chB;
      const isGc = pair === 'GC' || pair === 'CG';
      const isGu = pair === 'GU' || pair === 'UG';
      const hbCount = isBasic ? 1 : (isGc ? 3 : 2);
      const col = isGc ? ud.colGc : (isGu ? ud.colGu : ud.colAu);
      sc.dir.subVectors(pB, pA);
      const dist = sc.dir.length();
      if (!Number.isFinite(dist) || dist < 0.1) continue;
      sc.dir.divideScalar(dist);
      sc.perp.crossVectors(sc.dir, sc.upY);
      if (sc.perp.lengthSq() < 0.01) sc.perp.set(0, 0, 1);
      sc.perp.normalize();

      if (!isBasic) {
        sc.pNorm.crossVectors(sc.perp, sc.dir).normalize();
        sc.bMtx.makeBasis(sc.dir, sc.pNorm, sc.perp);
        sc.qTmp.setFromRotationMatrix(sc.bMtx);
        const isPurA = chA === 'A' || chA === 'G';
        const isPurB = chB === 'A' || chB === 'G';
        const split = isPurA ? 0.56 : 0.44;
        sc.mid.lerpVectors(pA, pB, split);
        const lenA = Math.max(0.14, pA.distanceTo(sc.mid) - 0.12);
        const lenB = Math.max(0.14, pB.distanceTo(sc.mid) - 0.12);
        sc.posA.addVectors(pA, sc.mid).multiplyScalar(0.5);
        sc.posB.addVectors(pB, sc.mid).multiplyScalar(0.5);
        sc.scA.set(lenA, 0.09, isPurA ? 0.30 : 0.22);
        sc.scB.set(lenB, 0.09, isPurB ? 0.30 : 0.22);
        if (isPurA && ud.purInst && purIdx < ud.purInst.count) {
          sc.mtx.compose(sc.posA, sc.qTmp, sc.scA);
          ud.purInst.setMatrixAt(purIdx, sc.mtx);
          ud.purInst.setColorAt(purIdx, baseColMap[chA] || ud.colAu);
          purIdx++;
        } else if (!isPurA && ud.pyrInst && pyrIdx < ud.pyrInst.count) {
          sc.mtx.compose(sc.posA, sc.qTmp, sc.scA);
          ud.pyrInst.setMatrixAt(pyrIdx, sc.mtx);
          ud.pyrInst.setColorAt(pyrIdx, baseColMap[chA] || ud.colAu);
          pyrIdx++;
        }
        if (isPurB && ud.purInst && purIdx < ud.purInst.count) {
          sc.mtx.compose(sc.posB, sc.qTmp, sc.scB);
          ud.purInst.setMatrixAt(purIdx, sc.mtx);
          ud.purInst.setColorAt(purIdx, baseColMap[chB] || ud.colAu);
          purIdx++;
        } else if (!isPurB && ud.pyrInst && pyrIdx < ud.pyrInst.count) {
          sc.mtx.compose(sc.posB, sc.qTmp, sc.scB);
          ud.pyrInst.setMatrixAt(pyrIdx, sc.mtx);
          ud.pyrInst.setColorAt(pyrIdx, baseColMap[chB] || ud.colAu);
          pyrIdx++;
        }
      }

      const inst = isGc ? ud.gcBondInst : (isGu ? ud.guBondInst : ud.auBondInst);
      if (inst) {
        for (let h = 0; h < hbCount; h++) {
          const off = (h - (hbCount - 1) / 2) * 0.085;
          const bIdx = isGc ? gcIdx++ : (isGu ? guIdx++ : auIdx++);
          if (bIdx < inst.count) {
            sc.offA.copy(pA).addScaledVector(sc.perp, off);
            sc.offB.copy(pB).addScaledVector(sc.perp, off);
            placeCylinderMatrix(Th, sc.mtx, sc.offA, sc.offB, isBasic ? 0.05 : 0.028);
            inst.setMatrixAt(bIdx, sc.mtx);
            if (col) inst.setColorAt(bIdx, col);
          }
        }
      }
    }

    // Placas planares radiais nas bases não pareadas (empilhamento de tetraloop/hairpin/bulge)
    if (!isBasic) {
      for (let u = 0; u < unpairedIndices.length; u++) {
        const idx = unpairedIndices[u];
        const pt = curPts[idx];
        if (!pt) continue;
        const pPrev = curPts[Math.max(0, idx - 1)];
        const pNext = curPts[Math.min(curPts.length - 1, idx + 1)];
        sc.tan.subVectors(pNext, pPrev);
        if (sc.tan.lengthSq() < 1e-6) sc.tan.set(1, 0, 0);
        else sc.tan.normalize();
        sc.dir.crossVectors(sc.tan, sc.upY);
        if (sc.dir.lengthSq() < 0.01) sc.dir.set(0, 0, 1);
        sc.dir.normalize();
        sc.pNorm.crossVectors(sc.dir, sc.tan).normalize();
        sc.bMtx.makeBasis(sc.dir, sc.pNorm, sc.tan);
        sc.qTmp.setFromRotationMatrix(sc.bMtx);
        const ch = seq[idx];
        const isPur = ch === 'A' || ch === 'G';
        const len = isPur ? 0.34 : 0.26;
        sc.posA.copy(pt).addScaledVector(sc.dir, len * 0.55);
        sc.scA.set(len, 0.08, isPur ? 0.24 : 0.18);
        if (isPur && ud.purInst && purIdx < ud.purInst.count) {
          sc.mtx.compose(sc.posA, sc.qTmp, sc.scA);
          ud.purInst.setMatrixAt(purIdx, sc.mtx);
          ud.purInst.setColorAt(purIdx, baseColMap[ch] || ud.colAu);
          purIdx++;
        } else if (!isPur && ud.pyrInst && pyrIdx < ud.pyrInst.count) {
          sc.mtx.compose(sc.posA, sc.qTmp, sc.scA);
          ud.pyrInst.setMatrixAt(pyrIdx, sc.mtx);
          ud.pyrInst.setColorAt(pyrIdx, baseColMap[ch] || ud.colAu);
          pyrIdx++;
        }
      }
    }

    for (const inst of [ud.purInst, ud.pyrInst, ud.gcBondInst, ud.auBondInst, ud.guBondInst]) {
      if (!inst) continue;
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
    if (ud.plateMeshes) {
      ud.plateMeshes.forEach((pm) => { pm.visible = T <= 82; });
    }
  }
  const stemAnno = (ud.annotations || []).find((a) => a.id === 'rna-stem');
  if (stemAnno && ud.stemBaseLabel) {
    stemAnno.label = T > 82 ? 'RNA Desnaturado (Fita Simples)' : ud.stemBaseLabel;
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
