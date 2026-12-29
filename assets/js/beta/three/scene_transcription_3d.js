/**
 * assets/js/beta/three/scene_transcription_3d.js
 * Cena Three.js 3D Cinematográfica de Transcrição & Spliceossomo (v169):
 * - Zero "pré-RNA saindo do além": em step === 0 o B-DNA está 100% fechado e o pré-RNAm está oculto;
 *   o pré-RNAm nasce estritamente de dentro do sítio ativo Mg²⁺ da bolha conforme step > 0!
 * - RNA Polimerase II / Core esculpida em garra de caranguejo opaca acetinada (buildRnaPolClawGroup)
 *   + Bridge Helix + funil de NTPs entrantes + fator σ⁷⁰ que desacopla após iniciação
 * - Processamento co-transcricional contínuo sem rebuilds:
 *   Cap 5' (m⁷G) voando para a ponta 5', snRNPs entrando e dobrando o íntron em Laço Lariat que sai,
 *   Éxons 1+2 unindo-se e Cauda Poli-A estendendo-se na ponta 3' (ou grampo terminador GC em procariotos).
 * - Fosfatos PO₄⁻ integrados sobre o eixo fosfodiéster no Nível Avançado (zero bolinhas soltas!).
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import {
  clamp,
  smoothstep,
  remap,
  applyActorPresence,
  updateCurveTubeGeometry,
  buildRnaPolClawGroup
} from './mol_choreo_3d.js';

const SAMPLE_DNA = 'ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGG';
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function getTranscription3dTopologyKey(opts = {}) {
  return `${opts.org || 'euk'}|${opts.altSplice ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function buildTranscription3dScene(THREE, opts = {}, matBank) {
  const {
    org = 'euk',
    step = 0,
    phases = {},
    altSplice = false,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const pal = matBank.palette;
  const pool = getMolGeomPool(THREE);
  const n = 34;

  // 1. Tubos dinâmicos do B-DNA e do pré-RNAm (Éxon 1 / Íntron / Éxon 2 + Poli-A / Grampo)
  const topTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.backbone);
  const botTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[1]);
  const rnaExon1Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon1);
  const rnaIntronTube = new THREE.Mesh(new THREE.BufferGeometry(), altSplice ? matBank.hbVal6 : matBank.rnaIntron);
  const rnaExon2Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon2);
  const polyATube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.basic);
  const termHairpinTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.hbVal6);
  group.add(topTube, botTube, rnaExon1Tube, rnaIntronTube, rnaExon2Tube, polyATube, termHairpinTube);

  // Placas planares Purina/Pirimidina + Pontes H + Fosfatos integrados no eixo (advanced)
  const plateMat = new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.06,
    ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.58, clearcoatRoughness: 0.20 } : {})
  });
  const purInst = new THREE.InstancedMesh(pool.purinePlate, plateMat, n * 2);
  const pyrInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, n * 2);
  const hbInst = new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, n * 4);
  group.add(purInst, pyrInst, hbInst);

  let poInst = null;
  if (isAdv) {
    poInst = new THREE.InstancedMesh(pool.sphereLow, matBank.phosphate, n * 2);
    poInst.userData = {
      pickable: true,
      pickMeta: {
        kind: 'phosphate',
        label: "Grupo Fosfato (PO₄⁻) · ligação fosfodiéster 3'→5'",
        title: 'Grupo Fosfato (PO₄⁻)',
        subtitle: 'Integrado ao esqueleto açúcar-fosfato',
        body: "Une os nucleotídeos da fita molde e codificadora sem se destacar externamente."
      }
    };
    group.add(poInst);
  }

  // 2. RNA Polimerase II / Bacteriana Esculpida (Garra de Caranguejo + Bridge Helix + σ⁷⁰/CTD)
  const polGroup = buildRnaPolClawGroup(THREE, matBank, { isEuk, detailLevel });
  group.add(polGroup);

  // NTPs voando do solvente para dentro do funil catalítico durante a elongação
  const ntpDots = [];
  for (let k = 0; k < 5; k++) {
    const d = new THREE.Mesh(pool.sphereLow, matBank.chains[k % matBank.chains.length]);
    d.scale.setScalar(0.125);
    d.visible = false;
    group.add(d);
    ntpDots.push(d);
  }

  // 3. Cap 5' (m⁷G)
  const capMesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), matBank.atpGlow);
  capMesh.userData = {
    pickable: true,
    pickMeta: {
      kind: 'cap5',
      label: "Cap 5' (7-metilguanosina · m⁷G)",
      title: "Cap 5' (m⁷G)",
      subtitle: 'Proteção contra exonucleases + exportação',
      body: "Adicionado co-transcricionalmente por ligação trifosfato 5'–5' assim que a ponta 5' emerge da Pol II."
    }
  };
  capMesh.visible = false;
  group.add(capMesh);

  // 4. Spliceossomo (5 snRNPs U1/U2/U4/U5/U6 + Laço Lariat contínuo)
  const spliceGroup = new THREE.Group();
  const lariatPts = [];
  for (let k = 0; k <= 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    lariatPts.push(new THREE.Vector3(Math.sin(a) * 0.52, Math.cos(a) * 0.52 + 0.45, Math.sin(a * 2) * 0.12));
  }
  const lariatMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lariatPts), 32, 0.08, 8, false),
    altSplice ? matBank.hbVal6 : matBank.rnaIntron
  );
  spliceGroup.add(lariatMesh);
  if (!isBasic) {
    const snGeo = new THREE.SphereGeometry(0.22, 12, 10);
    const spMeta = {
      kind: 'lariat',
      label: altSplice ? 'Spliceossomo · Exon Skipping (Isoforma Alternativa)' : 'Spliceossomo (U1–U6) + Laço Lariat',
      title: 'Spliceossomo & Laço Lariat',
      subtitle: 'Transesterificação GU–A–AG',
      body: 'Remove íntrons com precisão de 1 nucleotídeo formando o laço Lariat na adenosina branchpoint.'
    };
    for (let u = 0; u < 5; u++) {
      const ang = (u / 5) * Math.PI * 2;
      const sn = new THREE.Mesh(snGeo, matBank.makeBioDomainMat(
        [pal.accent, pal.strandLead, pal.strandLag, pal.success, pal.warn][u],
        { roughness: 0.36, sheen: 0.44, vertexColors: false }
      ));
      sn.position.set(Math.cos(ang) * 0.38, Math.sin(ang) * 0.25, Math.sin(ang) * 0.24);
      sn.userData = { pickable: true, pickMeta: spMeta };
      spliceGroup.add(sn);
    }
  }
  spliceGroup.visible = false;
  group.add(spliceGroup);

  group.userData = {
    _THREE: THREE,
    _matBank: matBank,
    isEuk,
    altSplice,
    detailLevel,
    n,
    step,
    phases,
    lariatGroup: spliceGroup,
    supportsCutaway: true,
    cutawayOffset: 0.24,
    actors: {
      topTube, botTube, rnaExon1Tube, rnaIntronTube, rnaExon2Tube, polyATube, termHairpinTube,
      purInst, pyrInst, hbInst, poInst,
      polGroup, ntpDots, capMesh, spliceGroup, lariatMesh
    },
    annotations: [
      { id: 'tx-pol', anchor: polGroup, offset: [0, 1.55, 0.2], label: isEuk ? 'RNA Pol II (Garra)' : 'RNA Pol + σ⁷⁰', basicLabel: 'RNA Polimerase', colorHex: pal.accent, priority: 1 },
      { id: 'tx-rna', anchor: capMesh, offset: [0, 0.55, 0], label: isEuk ? "Pré-RNAm + Cap 5'" : 'RNAm Bacteriano', basicLabel: 'RNAm Nascente', colorHex: pal.strandLag, priority: 1 },
      ...(isEuk ? [{ id: 'tx-sp', anchor: spliceGroup, offset: [0, 1.05, 0], label: 'Spliceossomo + Lariat', colorHex: '#eab308', priority: 2 }] : [])
    ],
    legend: [
      { label: 'DNA Molde', colorHex: pal.strandLead },
      { label: 'Éxon 1 / 2', colorHex: pal.strandLag },
      ...(isEuk ? [{ label: 'Íntron / Lariat', colorHex: '#eab308' }] : [{ label: 'RNAm', colorHex: pal.strandLag }]),
      { label: isEuk ? 'RNA Pol II' : 'RNA Pol', colorHex: pal.accent }
    ],
    focusPresets: [
      { label: 'Visão Geral', target: [0, 0.4, 0], radius: 13.5 },
      { label: 'Bolha & Pol', target: [0, 0, 0], radius: 6.4 },
      ...(isEuk ? [{ label: 'Splicing', target: [-1.6, 2.0, 0.3], radius: 5.8, advancedOnly: true }] : [])
    ]
  };

  updateTranscription3dState(group, opts, THREE, matBank);
  return group;
}

export function updateTranscription3dState(group, opts = {}, THREE = null, matBank = null) {
  if (!group?.userData?.actors) return;
  const ud = group.userData;
  const T = THREE || ud._THREE;
  const mb = matBank || ud._matBank;
  if (!T || !mb) return;

  const A = ud.actors;
  const pal = mb.palette;
  const isEuk = ud.isEuk;
  const isBasic = ud.detailLevel === 'basic';
  const phases = opts.phases || ud.phases || {};
  const step = Math.max(0, Number(opts.step ?? ud.step ?? 0));
  const maxStep = Math.max(1, phases.done || phases.polyA || 10);
  const frac = clamp(step / maxStep, 0, 1);
  ud.step = step;

  const n = ud.n;
  const bubbleOpenT = smoothstep(0.05, 0.95, step);
  const bubbleCenter = -3.0 + clamp(frac * 1.32, 0, 1) * 5.6;

  // 1. B-DNA com bolha de transcrição abrindo suavemente apenas quando step > 0
  const topPts = [];
  const botPts = [];
  const hybridRnaPts = [];
  const purItems = [];
  const pyrItems = [];
  const hbSegs = [];
  const poPts = [];
  const baseCol = {
    A: new T.Color(pal.basic),
    T: new T.Color(pal.apolar),
    U: new T.Color(pal.strandLag),
    C: new T.Color(pal.success),
    G: new T.Color(pal.acid)
  };
  const basisMtx = new T.Matrix4();
  const upRef = new T.Vector3(0, 1, 0);

  const pushPair = (pA, pB, cA, cB) => {
    const dir = new T.Vector3().subVectors(pB, pA);
    const dist = dir.length();
    if (dist < 0.1) return;
    dir.normalize();
    const perp = new T.Vector3().crossVectors(dir, new T.Vector3(1, 0, 0));
    if (perp.lengthSq() < 1e-4) perp.crossVectors(dir, upRef);
    perp.normalize();
    const pNorm = new T.Vector3().crossVectors(perp, dir).normalize();
    basisMtx.makeBasis(dir, pNorm, perp);
    const q = new T.Quaternion().setFromRotationMatrix(basisMtx);
    const isPurA = cA === 'A' || cA === 'G';
    const split = isBasic ? 0.50 : (isPurA ? 0.58 : 0.42);
    const mid = new T.Vector3().lerpVectors(pA, pB, split);
    const lenA = Math.max(0.12, pA.distanceTo(mid) - 0.08);
    const lenB = Math.max(0.12, pB.distanceTo(mid) - 0.08);
    const itA = { pos: new T.Vector3().addVectors(pA, mid).multiplyScalar(0.5), q, sc: new T.Vector3(lenA, 0.10, isPurA ? 0.32 : 0.24), col: baseCol[cA] || baseCol.A };
    const itB = { pos: new T.Vector3().addVectors(pB, mid).multiplyScalar(0.5), q, sc: new T.Vector3(lenB, 0.10, !isPurA ? 0.32 : 0.24), col: baseCol[cB] || baseCol.T };
    if (isPurA) { purItems.push(itA); pyrItems.push(itB); } else { pyrItems.push(itA); purItems.push(itB); }
    if (!isBasic) {
      const hc = (cA === 'G' || cA === 'C') ? 3 : 2;
      for (let h = 0; h < hc; h++) {
        const off = (h - (hc - 1) / 2) * 0.08;
        hbSegs.push([
          mid.clone().addScaledVector(dir, -0.08).addScaledVector(perp, off),
          mid.clone().addScaledVector(dir, 0.08).addScaledVector(perp, off)
        ]);
      }
    }
  };

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = (t - 0.5) * 11.4;
    const dist = Math.abs(x - bubbleCenter);
    const inBubble = bubbleOpenT > 0.02 && dist < 2.25;
    const open = inBubble ? Math.cos((dist / 2.25) * (Math.PI / 2)) * 1.15 * bubbleOpenT : 0;
    const ang = i * 0.62;
    const zAmp = inBubble ? (0.62 - 0.40 * bubbleOpenT) : 0.62;
    const pTop = new T.Vector3(x, Math.cos(ang) * 0.62 + open, Math.sin(ang) * zAmp);
    const pBot = new T.Vector3(x, Math.cos(ang + 2.25) * 0.62 - open, Math.sin(ang + 2.25) * zAmp);
    topPts.push(pTop);
    botPts.push(pBot);
    const b1 = SAMPLE_DNA[i % SAMPLE_DNA.length];
    const b2 = COMP[b1];
    if (!inBubble || open < 0.28) {
      pushPair(pTop, pBot, b1, b2);
    } else if (x <= bubbleCenter + 0.55 && x >= bubbleCenter - 1.55) {
      const rP = pBot.clone().add(new T.Vector3(0, 0.56, 0.22));
      hybridRnaPts.push(rP);
      pushPair(pBot, rP, b2, b1 === 'T' ? 'U' : b1);
    }
  }

  if (A.poInst) {
    for (let i = 0; i < n - 1; i++) {
      poPts.push(new T.Vector3().addVectors(topPts[i], topPts[i + 1]).multiplyScalar(0.5));
      poPts.push(new T.Vector3().addVectors(botPts[i], botPts[i + 1]).multiplyScalar(0.5));
    }
  }

  updateCurveTubeGeometry(T, A.topTube, topPts, 0.11, 72, 9);
  updateCurveTubeGeometry(T, A.botTube, botPts, 0.11, 72, 9);

  const mtx = new T.Matrix4();
  const qId = new T.Quaternion();
  const zeroPos = new T.Vector3(0, 0, 0);
  const zeroSc = new T.Vector3(0, 0, 0);
  const writePlates = (inst, list) => {
    for (let i = 0; i < inst.count; i++) {
      if (i < list.length) {
        mtx.compose(list[i].pos, list[i].q, list[i].sc);
        inst.setMatrixAt(i, mtx);
        inst.setColorAt(i, list[i].col);
      } else {
        mtx.compose(zeroPos, qId, zeroSc);
        inst.setMatrixAt(i, mtx);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  };
  writePlates(A.purInst, purItems);
  writePlates(A.pyrInst, pyrItems);

  for (let i = 0; i < A.hbInst.count; i++) {
    if (i < hbSegs.length) {
      placeCylinderMatrix(T, mtx, hbSegs[i][0], hbSegs[i][1], 0.022);
      A.hbInst.setMatrixAt(i, mtx);
    } else {
      mtx.compose(zeroPos, qId, zeroSc);
      A.hbInst.setMatrixAt(i, mtx);
    }
  }
  A.hbInst.instanceMatrix.needsUpdate = true;

  if (A.poInst) {
    const pSc = new T.Vector3(0.105, 0.105, 0.105);
    for (let i = 0; i < A.poInst.count; i++) {
      if (i < poPts.length) mtx.compose(poPts[i], qId, pSc);
      else mtx.compose(zeroPos, qId, zeroSc);
      A.poInst.setMatrixAt(i, mtx);
    }
    A.poInst.instanceMatrix.needsUpdate = true;
  }

  // 2. RNA Polimerase II / Core posicionada na bolha + σ⁷⁰ saindo após iniciação
  const polExit = !isEuk ? remap(frac, 0.88, 1.0) : 0;
  applyActorPresence(A.polGroup, 1, polExit, {
    basePos: [bubbleCenter, 0, 0],
    enterOffset: [0, 2.5, 0],
    exitOffset: [1.8, 2.8, 0]
  });
  if (A.polGroup.userData.sigmaGroup) {
    applyActorPresence(A.polGroup.userData.sigmaGroup, 1, remap(step, 1.2, 2.6), {
      basePos: [0, 0, 0],
      enterOffset: [0, 1.5, 0],
      exitOffset: [2.2, 2.4, 0.5]
    });
  }

  // NTPs entrando no funil catalítico durante elongação
  const showNtp = step > 0.25 && frac < 0.82;
  A.ntpDots.forEach((d, k) => {
    d.visible = showNtp;
    if (!showNtp) return;
    const u = ((step * 0.75 + k * 0.20) % 1);
    d.position.set(bubbleCenter + 0.25 + (1 - u) * 1.4, -0.15 - (1 - u) * 1.9, 0.18 + (1 - u) * 0.9);
  });

  // 3. Pré-RNAm: ZERO RNA em step === 0! Cresce suavemente a partir do sítio ativo na bolha
  const rnaGrow = smoothstep(0.12, 0.85, frac * 1.45);
  const spliceStep = phases.spliceInit || phases.spliceAttack || phases.spliceLariat || Math.max(3, maxStep * 0.55);
  const splicedT = isEuk ? smoothstep(spliceStep - 0.5, spliceStep + 1.4, step) : 0;

  if (step > 0.08 && rnaGrow > 0.02) {
    const startPt = hybridRnaPts.length ? hybridRnaPts[0] : new T.Vector3(bubbleCenter - 0.4, -0.15, 0.22);
    const totalPts = Math.max(4, Math.round(4 + rnaGrow * 16));
    const rnaPts = [];
    for (let i = 0; i < totalPts; i++) {
      const u = i / Math.max(1, totalPts - 1);
      rnaPts.push(new T.Vector3(
        startPt.x - u * (4.4 * rnaGrow),
        startPt.y + u * (2.65 * rnaGrow) + Math.sin(u * Math.PI * 3) * 0.20,
        startPt.z + Math.cos(u * Math.PI * 2) * 0.26
      ));
    }
    if (isEuk && rnaPts.length >= 6) {
      const c1 = Math.max(2, Math.floor(rnaPts.length * (ud.altSplice ? 0.28 : 0.36)));
      const c2 = Math.max(c1 + 2, Math.floor(rnaPts.length * (ud.altSplice ? 0.74 : 0.68)));
      const ex1Pts = rnaPts.slice(0, c1 + 1);
      const ex2Pts = rnaPts.slice(c2).map((pt) => pt.clone().lerp(rnaPts[c1], splicedT * 0.45));
      updateCurveTubeGeometry(T, A.rnaExon1Tube, ex1Pts, 0.10, 18, 8);
      if (splicedT < 0.88) {
        // Arqueamento físico real do íntron em forma de ômega/Lariat antes da excisão!
        const intPts = rnaPts.slice(c1, c2 + 1).map((pt, idx, arr) => {
          const fu = arr.length > 1 ? idx / (arr.length - 1) : 0.5;
          const arch = Math.sin(fu * Math.PI) * (0.25 + splicedT * 1.15);
          return new T.Vector3(pt.x, pt.y + arch, pt.z + Math.sin(fu * Math.PI) * 0.32 * splicedT);
        });
        updateCurveTubeGeometry(T, A.rnaIntronTube, intPts, 0.095 * (1 - splicedT * 0.35), 16, 8);
      } else {
        A.rnaIntronTube.visible = false;
      }
      updateCurveTubeGeometry(T, A.rnaExon2Tube, ex2Pts, 0.10, 18, 8);
    } else {
      updateCurveTubeGeometry(T, A.rnaExon1Tube, rnaPts, 0.10, 36, 8);
      A.rnaIntronTube.visible = false;
      A.rnaExon2Tube.visible = false;
    }

    // Cap 5' voando até a ponta 5' do pré-RNAm
    const capTarget = rnaPts[rnaPts.length - 1];
    const capT = isEuk ? smoothstep((phases.cap5 || 1) - 0.4, (phases.cap5 || 1) + 0.6, step) : 0;
    applyActorPresence(A.capMesh, capT, 0, {
      basePos: [capTarget.x, capTarget.y, capTarget.z],
      enterOffset: [-1.4, 1.8, 0.6]
    });

    // Spliceossomo + Laço Lariat entrando sobre o íntron a partir de spliceInit e flutuando após excisão
    if (isEuk) {
      const spAnchor = rnaPts[Math.floor(rnaPts.length * 0.52)] || capTarget;
      const spEnter = smoothstep(spliceStep - 1.1, spliceStep - 0.1, step);
      const spFloat = smoothstep(spliceStep + 0.8, maxStep, step);
      applyActorPresence(A.spliceGroup, spEnter, 0, {
        basePos: [spAnchor.x, spAnchor.y + 0.55 + spFloat * 1.15, spAnchor.z + 0.15],
        enterOffset: [0, 2.2, 0.6]
      });
    } else {
      A.spliceGroup.visible = false;
    }

    // Cauda Poli-A (Euk) ou Grampo Terminador GC (Prok)
    const polyStep = phases.polyA || maxStep - 1;
    if (isEuk && step >= polyStep - 0.3) {
      const pGrow = smoothstep(polyStep - 0.3, maxStep, step);
      const tb = rnaPts[0];
      updateCurveTubeGeometry(T, A.polyATube, [
        tb.clone(),
        tb.clone().add(new T.Vector3(1.1 * pGrow, -0.52 * pGrow, 0.42 * pGrow)),
        tb.clone().add(new T.Vector3(2.2 * pGrow, -0.82 * pGrow, 0.24 * pGrow))
      ], 0.095, 16, 8);
      A.termHairpinTube.visible = false;
    } else if (!isEuk && frac > 0.65) {
      const hp = rnaPts[rnaPts.length - 1];
      updateCurveTubeGeometry(T, A.termHairpinTube, [
        hp.clone(),
        hp.clone().add(new T.Vector3(-0.35, 0.85, 0.1)),
        hp.clone().add(new T.Vector3(0.05, 1.25, 0.15)),
        hp.clone().add(new T.Vector3(0.45, 0.85, 0.1)),
        hp.clone().add(new T.Vector3(0.25, 0.15, 0.05))
      ], 0.085, 24, 8);
      A.polyATube.visible = false;
    } else {
      A.polyATube.visible = false;
      A.termHairpinTube.visible = false;
    }
  } else {
    // Em step === 0: NENHUM pré-RNAm, Cap, Spliceossomo ou Poli-A existe!
    A.rnaExon1Tube.visible = false;
    A.rnaIntronTube.visible = false;
    A.rnaExon2Tube.visible = false;
    A.polyATube.visible = false;
    A.termHairpinTube.visible = false;
    A.capMesh.visible = false;
    A.spliceGroup.visible = false;
  }
}

export function updateTranscription3dFrame(group, dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  if (group.userData.lariatGroup?.visible) {
    group.userData.lariatGroup.rotation.y += dt * 0.85;
  }
  const pol = group.userData.actors?.polGroup;
  if (pol?.visible && pol.userData.mg) {
    pol.userData.mg.scale.setScalar(1 + Math.sin(t * 5.8) * 0.18);
  }
}
