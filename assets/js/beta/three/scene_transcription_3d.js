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
import { buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';
import {
  clamp,
  smoothstep,
  remap,
  applyActorPresence,
  updateCurveTubeGeometry,
  buildRnaPolClawGroup
} from './mol_choreo_3d.js';
import {
  BDNA_CONST,
  computeDnaHalfSpan,
  computeDnaOverviewRadius,
  updateSingleStrandBases,
  buildCap5Group,
  buildSpliceosomeLariatGroup
} from './mol_dogma_actors_3d.js';

const SAMPLE_DNA = 'ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGG';
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function getTranscription3dTopologyKey(opts = {}) {
  const seq = (String(opts.dna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '') || SAMPLE_DNA).slice(0, 120);
  const hasIntrons = opts.org !== 'prok' && seq.length >= 9 ? 1 : 0;
  return `${seq.length}|${seq}|${opts.org || 'euk'}|${hasIntrons}|${opts.altSplice ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function buildTranscription3dScene(THREE, opts = {}, matBank) {
  const {
    org = 'euk',
    step = 0,
    phases = {},
    altSplice = false,
    dna = '',
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const pal = matBank.palette;
  const pool = getMolGeomPool(THREE);
  const cleanDna = (String(dna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '') || SAMPLE_DNA).slice(0, 120);
  const n = Math.max(6, cleanDna.length);
  const halfSpan = computeDnaHalfSpan(n, BDNA_CONST.dx);

  // 1. Tubos dinâmicos do B-DNA e do pré-RNAm (Éxon 1 / Íntron 1 / Éxon 2 / Íntron 2 / Éxon 3 + Poli-A / Grampo)
  const topTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.backbone);
  const botTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[1]);
  const rnaExon1Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon2);
  const rnaIntronTube = new THREE.Mesh(new THREE.BufferGeometry(), altSplice ? matBank.hbVal6 : matBank.rnaIntron);
  const rnaExon2Tube = new THREE.Mesh(new THREE.BufferGeometry(), altSplice ? matBank.hbVal6 : matBank.rnaExon2);
  const rnaIntron2Tube = new THREE.Mesh(new THREE.BufferGeometry(), altSplice ? matBank.hbVal6 : matBank.rnaIntron);
  const rnaExon3Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon2);
  const polyATube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.basic);
  const termHairpinTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.hbVal6);
  const ejcMeta = {
    kind: 'ejc',
    label: 'Complexo de Junção Éxon-Éxon (EJC · −20/−24 nt)',
    title: 'Complexo EJC',
    subtitle: 'Régua molecular para NMD',
    body: 'Depositado ~20–24 nt a montante de cada junção éxon-éxon após o splicing.'
  };
  const ejcGeo = new THREE.TorusGeometry(0.18, 0.045, 8, 20);
  const ejcRing = new THREE.Mesh(ejcGeo, matBank.atpGlow);
  ejcRing.visible = false;
  ejcRing.userData = { pickable: true, pickMeta: ejcMeta };
  const ejcRing2 = new THREE.Mesh(ejcGeo, matBank.atpGlow);
  ejcRing2.visible = false;
  ejcRing2.userData = { pickable: true, pickMeta: ejcMeta };
  group.add(topTube, botTube, rnaExon1Tube, rnaIntronTube, rnaExon2Tube, rnaIntron2Tube, rnaExon3Tube, polyATube, termHairpinTube, ejcRing, ejcRing2);

  // Placas planares Purina/Pirimidina do DNA + híbrido + bases nitrogenadas do RNA emergente/maduro
  const plateMat = matBank.basePlate || matBank.vertexRibbon;
  const purInst = new THREE.InstancedMesh(pool.purinePlate, plateMat, n * 2);
  const pyrInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, n * 2);
  const rnaPurInst = new THREE.InstancedMesh(pool.purinePlate, plateMat, Math.max(48, n * 2));
  const rnaPyrInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, Math.max(48, n * 2));
  const hbInst = new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, n * 4);
  const zeroInitM = new THREE.Matrix4().makeScale(0, 0, 0);
  [purInst, pyrInst, rnaPurInst, rnaPyrInst, hbInst].forEach((inst) => {
    inst.frustumCulled = false;
    for (let i = 0; i < inst.count; i++) inst.setMatrixAt(i, zeroInitM);
    inst.instanceMatrix.needsUpdate = true;
  });
  group.add(purInst, pyrInst, rnaPurInst, rnaPyrInst, hbInst);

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

  // 2. RNA Polimerase II / Bacteriana Esculpida + TBP em sela sobre o promotor TATA
  const polGroup = buildRnaPolClawGroup(THREE, matBank, { isEuk, detailLevel });
  group.add(polGroup);

  let tbpMesh = null;
  if (isEuk && !isBasic) {
    tbpMesh = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [
        { dir: [-0.8, 0.4, 0.3], r: 0.46, sharp: 1.9 },
        { dir: [0.8, 0.4, 0.3], r: 0.46, sharp: 1.9 },
        { dir: [0, -0.5, -0.4], r: 0.34, sharp: 2.0 }
      ], 2),
      matBank.makeBioDomainMat(pal.warn, { roughness: 0.36, sheen: 0.45, vertexColors: true })
    );
    tbpMesh.position.set(-halfSpan + BDNA_CONST.dx * 2, 0.72, 0.25);
    tbpMesh.scale.set(1.15, 0.72, 0.85);
    tbpMesh.userData = {
      pickable: true,
      pickMeta: {
        kind: 'tbp',
        label: 'TBP / TFIID (Sela sobre TATA Box −30)',
        title: 'TBP (TATA-Binding Protein)',
        subtitle: 'Reconhecimento do promotor eucarioto',
        body: 'Proteína em formato de sela que dobra o TATA box (~80°) recrutando TFIIB e RNA Pol II.'
      }
    };
    group.add(tbpMesh);
  }

  // Pérolas de Adenina na Cauda Poli-A + PAP (advanced) ou Pontes H G≡C + UUUU no grampo procarioto
  const polyABeads = [];
  let papMesh = null;
  const hairpinHbInst = !isEuk ? new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, 4) : null;
  const hairpinUBeads = [];
  if (isEuk) {
    for (let k = 0; k < 6; k++) {
      const ab = new THREE.Mesh(pool.sphereLow, matBank.bases.A);
      ab.scale.setScalar(0.11);
      ab.visible = false;
      group.add(ab);
      polyABeads.push(ab);
    }
    if (isAdv) {
      papMesh = new THREE.Mesh(
        buildOrganicSurfaceGeometry(THREE, [{ dir: [0.6, 0.5, 0.2], r: 0.42, sharp: 1.8 }, { dir: [-0.6, -0.4, 0.2], r: 0.38, sharp: 1.8 }], 2),
        matBank.makeBioDomainMat(pal.basic, { roughness: 0.36, sheen: 0.44, vertexColors: true })
      );
      papMesh.visible = false;
      group.add(papMesh);
    }
  } else {
    if (hairpinHbInst) { hairpinHbInst.visible = false; group.add(hairpinHbInst); }
    for (let k = 0; k < 4; k++) {
      const ub = new THREE.Mesh(pool.sphereLow, matBank.bases.U);
      ub.scale.setScalar(0.105);
      ub.visible = false;
      group.add(ub);
      hairpinUBeads.push(ub);
    }
  }

  // NTPs voando do solvente para dentro do funil catalítico durante a elongação
  const ntpDots = [];
  for (let k = 0; k < 5; k++) {
    const d = new THREE.Mesh(pool.sphereLow, matBank.chains[k % matBank.chains.length]);
    d.scale.setScalar(0.125);
    d.visible = false;
    group.add(d);
    ntpDots.push(d);
  }

  // 3. Cap 5' (m⁷G) + Spliceossomo & Lariat (reutilizados de mol_dogma_actors_3d.js)
  const capMesh = buildCap5Group(THREE, matBank);
  group.add(capMesh);

  const spliceGroup = buildSpliceosomeLariatGroup(THREE, matBank, pool, { altSplice, isBasic });
  const lariatMesh = spliceGroup.userData.lariatMesh;
  const branchDot = spliceGroup.userData.branchDot;
  const spliceGroup2 = (isEuk && !altSplice) ? buildSpliceosomeLariatGroup(THREE, matBank, pool, { altSplice: false, isBasic }) : null;
  group.add(spliceGroup);
  if (spliceGroup2) group.add(spliceGroup2);

  const rnaLabelAnchor = new THREE.Object3D();
  const polyALabelAnchor = new THREE.Object3D();
  const promAnchor = new THREE.Object3D();
  const dirAnchor = new THREE.Object3D();
  promAnchor.position.set(-halfSpan + BDNA_CONST.dx * 1.5, -0.55, 0.15);
  dirAnchor.position.set(halfSpan - BDNA_CONST.dx * 1.5, -0.55, 0.15);
  group.add(rnaLabelAnchor, polyALabelAnchor, promAnchor, dirAnchor);

  group.userData = {
    _THREE: THREE,
    _matBank: matBank,
    isEuk,
    altSplice,
    detailLevel,
    dnaSeq: cleanDna,
    n,
    halfSpan,
    step,
    phases,
    lariatGroup: spliceGroup,
    lariatGroup2: spliceGroup2,
    supportsCutaway: true,
    cutawayOffset: 0.24,
    actors: {
      topTube, botTube, rnaExon1Tube, rnaIntronTube, rnaExon2Tube, rnaIntron2Tube, rnaExon3Tube, polyATube, termHairpinTube, ejcRing, ejcRing2,
      purInst, pyrInst, rnaPurInst, rnaPyrInst, hbInst, poInst,
      polGroup, tbpMesh, polyABeads, papMesh, hairpinHbInst, hairpinUBeads, ntpDots, capMesh, spliceGroup, spliceGroup2, lariatMesh, branchDot, rnaLabelAnchor, polyALabelAnchor, promAnchor, dirAnchor
    },
    annotations: [
      { id: 'tx-pol', anchor: polGroup, offset: [0, 0.65, 0.15], label: isEuk ? 'RNA Pol II (Garra)' : 'RNA Pol + σ⁷⁰', basicLabel: 'RNA Polimerase', subtitle: 'Síntese 5\'→3\'', body: 'Abre a bolha de transcrição e sintetiza RNA complementar ao molde de DNA 3\'→5\'.', colorHex: pal.accent, priority: 1, visibleWhen: () => polGroup.visible },
      { id: 'tx-rna', anchor: rnaLabelAnchor, offset: [0, 0.35, 0], label: isEuk ? (altSplice ? 'RNAm Alternativo (ΔÉxon 2)' : 'RNAm (Bases A/U/C/G)') : 'RNAm Bacteriano', basicLabel: 'RNAm Nascente', subtitle: 'Transcrito com bases nitrogenadas', body: 'Fita simples de RNA com Uracila (U) no lugar de Timina (T), emergindo pelo canal traseiro da polimerase.', colorHex: pal.strandLag, priority: 1, visibleWhen: () => group.userData.step > 0.08 && rnaExon1Tube.visible },
      { id: 'tx-prom', anchor: promAnchor, offset: [0, -0.30, 0], label: isEuk ? 'Promotor TATA (-30)' : 'Promotor -35 / -10', basicLabel: 'Promotor', subtitle: 'Sítio de iniciação', body: 'Região reconhecida por TBP/TFIID (eucariotos) ou fator σ⁷⁰ (procariotos) para posicionar a RNA Polimerase.', colorHex: pal.strandLead, priority: 2 },
      { id: 'tx-dir', anchor: dirAnchor, offset: [0, -0.30, 0], label: "DNA 5'→3' (Molde 3'→5')", subtitle: 'Polaridade antiparalela', body: "A RNA Polimerase lê o molde 3'→5' para polimerizar o transcrito no sentido 5'→3'.", colorHex: pal.strandLead, priority: 2, minLevel: 'intermediate' },
      ...(isEuk ? [
        { id: 'tx-cap', anchor: capMesh, offset: [0, 0.32, 0], label: "Cap 5' (m⁷G)", subtitle: 'Proteção 5\'', body: "7-metilguanosina adicionada à ponta 5' protegendo o RNAm e auxiliando a exportação nuclear.", colorHex: pal.warn, priority: 2, visibleWhen: () => capMesh.visible && capMesh.scale.x > 0.5 },
        { id: 'tx-sp', anchor: spliceGroup, offset: [0, 0.55, 0], label: altSplice ? 'Spliceossomo (ΔÉxon 2)' : 'Spliceossomo + Lariat', subtitle: 'Remoção de íntrons', body: 'Remove íntrons em formato de laço Lariat após a liberação do transcrito e une os éxons.', colorHex: pal.warn, priority: 2, visibleWhen: () => spliceGroup.visible && spliceGroup.scale.x > 0.45 },
        { id: 'tx-polya', anchor: polyALabelAnchor, offset: [0, -0.35, 0], label: "Cauda Poli-A (3')", subtitle: 'Estabilidade e tradução', body: 'Sequência de adeninas adicionada pela Poli-A Polimerase (PAP) na extremidade 3\' após clivagem.', colorHex: pal.basic, priority: 2, visibleWhen: () => polyATube.visible }
      ] : [])
    ],
    legend: [
      { label: 'DNA Molde', colorHex: pal.strandLead },
      { label: 'Éxon 1 / 2 / 3', colorHex: pal.strandLag },
      ...(isEuk ? [{ label: altSplice ? 'Íntron + Éxon 2 (Pulado)' : 'Íntron / Lariat', colorHex: altSplice ? pal.danger : pal.warn }, { label: 'Poli-A', colorHex: pal.basic, minLevel: 'intermediate' }] : [{ label: 'RNAm', colorHex: pal.strandLag }]),
      { label: isEuk ? 'RNA Pol II' : 'RNA Pol', colorHex: pal.accent }
    ],
    focusPresets: [
      { label: 'Visão Geral', target: [0, 0.5, 0], radius: computeDnaOverviewRadius(n, BDNA_CONST.dx), theta: 0.36, phi: 1.24 },
      { label: 'Bolha & Pol', target: [0, 0, 0], radius: 6.4, theta: 0.14, phi: 1.18 },
      ...(isEuk ? [{ label: 'Splicing', target: [0, 2.2, 0.3], radius: 6.4, theta: -0.35, phi: 1.12, advancedOnly: true }] : [])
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
  const inferredElong = phases.spliceInit ? phases.spliceInit - 1 : (phases.spliceAttack ? phases.spliceAttack - 2 : 6);
  const elongEnd = Math.max(1, Number(phases.elongEnd || opts.txSteps || inferredElong));
  const matureStep = Math.max(elongEnd + 1, Number(phases.mature || phases.done || opts.totalSteps || (isEuk ? elongEnd + 5 : elongEnd + 2)));
  const hasIntrons = isEuk && (phases.spliceInit != null ? phases.spliceInit < elongEnd + 50 : ud.n >= 9);
  const spliceInit = hasIntrons ? Number(phases.spliceInit || (phases.spliceAttack ? phases.spliceAttack - 1 : elongEnd + 1)) : elongEnd + 99;
  const spliceAttack = hasIntrons ? Number(phases.spliceAttack || spliceInit + 1) : elongEnd + 99;
  const spliceLariat = hasIntrons ? Number(phases.spliceLariat || spliceAttack + 1) : elongEnd + 99;
  const polyAStep = isEuk ? Number(phases.polyA || (hasIntrons ? spliceLariat + 1 : elongEnd + 1)) : elongEnd + 99;
  const prokTermStep = !isEuk ? Number(phases.terminator || elongEnd + 1) : elongEnd + 99;
  ud.step = step;

  if (opts.dna) {
    const cleaned = String(opts.dna).toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '').slice(0, 120);
    if (cleaned.length >= 6) ud.dnaSeq = cleaned;
  }
  const dnaSeq = ud.dnaSeq || SAMPLE_DNA;
  const rnaSeq = (opts.rawRna || dnaSeq.replace(/T/g, 'U')).toUpperCase();

  const n = ud.n;
  const dx = BDNA_CONST.dx;
  const helixR = BDNA_CONST.helixR;
  const halfSpan = computeDnaHalfSpan(n, dx);
  const xStart = -halfSpan;
  const elongT = step <= 0 ? 0 : clamp((step - 0.15) / Math.max(0.85, elongEnd - 0.15), 0, 1);

  // Terminação estritamente após elongEnd (Pol II sai e bolha fecha ANTES de iniciar o splicing!)
  const termT = isEuk
    ? smoothstep(elongEnd + 0.05, elongEnd + 0.70, step)
    : smoothstep(prokTermStep + 0.15, matureStep, step);
  const bubbleOpenT = smoothstep(0.05, 0.85, step) * (1 - termT);
  const sweepMin = xStart + Math.min(1.6, halfSpan * 0.45);
  const sweepMax = halfSpan - Math.min(1.4, halfSpan * 0.35);
  const bubbleCenter = sweepMin + elongT * Math.max(0.6, sweepMax - sweepMin);

  // 1. B-DNA com bolha de transcrição abrindo suavemente apenas quando step > 0
  const topPts = [];
  const botPts = [];
  const hybridRnaPts = [];
  const purItems = [];
  const pyrItems = [];
  const hbSegs = [];
  const poPts = [];
  const baseCol = {
    A: new T.Color(pal.baseA || pal.basic),
    T: new T.Color(pal.baseT || pal.apolar),
    U: new T.Color(pal.baseU || pal.strandLag),
    C: new T.Color(pal.baseC || pal.success),
    G: new T.Color(pal.baseG || pal.acid)
  };
  const promCol = new T.Color(pal.warn || '#eab308');
  const basisMtx = new T.Matrix4();
  const upRef = new T.Vector3(0, 1, 0);

  const pushPair = (pA, pB, cA, cB, isProm = false) => {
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
    const itA = { pos: new T.Vector3().addVectors(pA, mid).multiplyScalar(0.5), q, sc: new T.Vector3(lenA, 0.10, isPurA ? 0.32 : 0.24), col: isProm ? promCol : (baseCol[cA] || baseCol.A) };
    const itB = { pos: new T.Vector3().addVectors(pB, mid).multiplyScalar(0.5), q, sc: new T.Vector3(lenB, 0.10, !isPurA ? 0.32 : 0.24), col: isProm ? promCol : (baseCol[cB] || baseCol.T) };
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
    const x = xStart + i * dx;
    const dist = Math.abs(x - bubbleCenter);
    const bubHalf = Math.min(2.35, Math.max(1.45, halfSpan * 0.45));
    const inBubble = bubbleOpenT > 0.02 && dist < bubHalf;
    const open = inBubble ? Math.cos((dist / bubHalf) * (Math.PI / 2)) * 1.05 * bubbleOpenT : 0;
    const ang = i * BDNA_CONST.twistStep;
    const zAmp = inBubble ? (helixR - 0.58 * bubbleOpenT) : helixR;
    const pTop = new T.Vector3(x, Math.cos(ang) * helixR + open, Math.sin(ang) * zAmp);
    const pBot = new T.Vector3(x, Math.cos(ang + BDNA_CONST.phaseGap) * helixR - open, Math.sin(ang + BDNA_CONST.phaseGap) * zAmp);
    topPts.push(pTop);
    botPts.push(pBot);
    const b1 = dnaSeq[i] || 'A';
    const b2 = COMP[b1] || 'T';
    if (!inBubble || open < 0.28) {
      pushPair(pTop, pBot, b1, b2, i >= 1 && i <= Math.min(4, n - 2));
    } else if (x <= bubbleCenter + 0.52 && x >= bubbleCenter - 1.45) {
      const rP = pBot.clone().add(new T.Vector3(0, 0.56, 0.24));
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

  updateCurveTubeGeometry(T, A.topTube, topPts, BDNA_CONST.backboneR, Math.max(48, n * 3), 9);
  updateCurveTubeGeometry(T, A.botTube, botPts, BDNA_CONST.backboneR, Math.max(48, n * 3), 9);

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

  // 2. RNA Polimerase II / Core posicionada na bolha + saída limpa ANTES do splicing
  const polExit = termT;
  applyActorPresence(A.polGroup, 1, polExit, {
    basePos: [bubbleCenter, 0, 0],
    enterOffset: [0, 2.5, 0],
    exitOffset: [1.8, 2.8, 0]
  });
  if (A.polGroup.userData.sigmaGroup) {
    applyActorPresence(A.polGroup.userData.sigmaGroup, 1, remap(step, 1.2, 2.4), {
      basePos: [0, 0, 0],
      enterOffset: [0, 1.5, 0],
      exitOffset: [2.2, 2.4, 0.5]
    });
  }
  if (A.tbpMesh) {
    applyActorPresence(A.tbpMesh, 1, remap(step, 1.1, 2.1), {
      basePos: [xStart + dx * 2, 0.72, 0.25],
      enterOffset: [0, 1.4, 0.2],
      exitOffset: [-0.8, 1.8, 0.3],
      baseScale: 1
    });
  }
  if (Array.isArray(A.polGroup.userData.ctdPhosphos)) {
    A.polGroup.userData.ctdPhosphos.forEach((ph, idx) => {
      ph.visible = step >= (idx === 0 ? 0.8 : (idx === 1 ? Math.max(2, elongEnd * 0.6) : elongEnd));
    });
  }
  if (Array.isArray(ud.focusPresets) && ud.focusPresets.length >= 2) {
    ud.focusPresets[1].target = [bubbleCenter, 0, 0];
  }

  // NTPs entrando no funil catalítico apenas durante elongação ativa
  const showNtp = step > 0.25 && step <= elongEnd && termT < 0.15;
  A.ntpDots.forEach((d, k) => {
    d.visible = showNtp;
    if (!showNtp) return;
    const u = ((step * 0.75 + k * 0.20) % 1);
    d.position.set(bubbleCenter + 0.25 + (1 - u) * 1.4, -0.15 - (1 - u) * 1.9, 0.18 + (1 - u) * 0.9);
  });

  // 3. Pré-RNAm contínuo: sai pelo canal traseiro-esquerdo da Pol II (sem colidir com jawTop/frontShell/DNA!)
  const rnaGrow = elongT;
  const splicedT = hasIntrons ? smoothstep(spliceInit + 0.35, spliceLariat, step) : 0;

  if (step > 0.08 && rnaGrow > 0.02) {
    // Mantém comprimento estável de hybridChain durante termT > 0 para evitar salto de índice na entrada do splicing
    const hybridChain = (termT < 0.02 && hybridRnaPts.length >= 2)
      ? hybridRnaPts.map((p) => p.clone())
      : [new T.Vector3(bubbleCenter - 1.25, -0.25, 0.24), new T.Vector3(bubbleCenter + 0.35, -0.22, 0.22)];
    const exitPt = hybridChain[0];

    // Canal de saída livre atrás de jawTop (x < bubbleCenter - 1.75, z = +0.62) antes de arquear para cima!
    const tailLen = Math.min(halfSpan * 1.65, Math.max(3.2, (n * dx) * 0.72)) * rnaGrow;
    const tailCount = Math.max(10, Math.min(48, Math.round(6 + n * 0.55 * rnaGrow)));
    const emergentPts = [];
    for (let i = tailCount; i >= 1; i--) {
      const u = i / tailCount; // u=1 na ponta 5' (esquerda); u->0 no canal de saída
      const clearOut = smoothstep(0.0, 0.22, u);
      const liftUp = smoothstep(0.18, 1.0, u);
      const x = exitPt.x - clearOut * 0.85 - u * tailLen;
      const y = exitPt.y * (1 - liftUp * 0.7) + liftUp * (2.55 + Math.sin(u * Math.PI * 2.2) * 0.14);
      const z = exitPt.z + 0.58 * clearOut + Math.sin(u * Math.PI) * 0.22;
      emergentPts.push(new T.Vector3(x, y, z));
    }
    // Após liberação pela Pol II (termT -> 1), RNAm posiciona-se horizontalmente acima do DNA fechado
    const rawFullPts = [...emergentPts, ...hybridChain];
    const ribbonHalf = Math.min(halfSpan * 0.92, Math.max(2.6, n * dx * 0.44));
    const fullRnaPts = termT > 0.005
      ? rawFullPts.map((pt, idx) => {
        const u = rawFullPts.length > 1 ? idx / (rawFullPts.length - 1) : 0.5;
        const ribbonPt = new T.Vector3(-ribbonHalf + u * (ribbonHalf * 2), 2.35 + Math.sin(u * Math.PI * 3) * 0.08, 0.45);
        return pt.clone().lerp(ribbonPt, termT);
      })
      : rawFullPts;
    const emLen = emergentPts.length;

    let capAnchorPt = fullRnaPts[0];
    let rnaMidPt = fullRnaPts[Math.floor(emLen * 0.45)] || fullRnaPts[0];
    let spliceAnchorPt = fullRnaPts[Math.floor(emLen * 0.5)] || fullRnaPts[0];
    let spliceAnchorPt2 = null;
    const end3Pt = fullRnaPts[fullRnaPts.length - 1];
    let activeRnaBasePts = fullRnaPts;

    if (hasIntrons && emLen >= 8) {
      const c1 = Math.max(2, Math.floor(emLen * 0.22));
      const c2 = Math.max(c1 + 2, Math.floor(emLen * 0.42));
      const c3 = Math.max(c2 + 2, Math.floor(emLen * 0.62));
      const c4 = Math.max(c3 + 2, Math.floor(emLen * 0.80));
      const ex1Raw = fullRnaPts.slice(0, c1 + 1);
      const ex2Raw = fullRnaPts.slice(c2, c3 + 1);
      const ex3Pts = fullRnaPts.slice(c4);

      if (ud.altSplice) {
        const skipPull = fullRnaPts[c4].clone().sub(fullRnaPts[c1]);
        const ex1Slid = ex1Raw.map((pt) => pt.clone().addScaledVector(skipPull, splicedT));
        updateCurveTubeGeometry(T, A.rnaExon1Tube, ex1Slid, 0.105, 22, 8);
        updateCurveTubeGeometry(T, A.rnaExon3Tube, ex3Pts, 0.105, 26, 8);
        capAnchorPt = ex1Slid[0];
        rnaMidPt = ex1Slid[Math.floor(ex1Slid.length * 0.5)] || ex1Slid[0];
        spliceAnchorPt = new T.Vector3().lerpVectors(ex1Slid[ex1Slid.length - 1], ex3Pts[0], 0.5);
        activeRnaBasePts = [...ex1Slid, ...ex3Pts];

        if (A.ejcRing) {
          A.ejcRing.visible = splicedT > 0.78;
          if (A.ejcRing.visible) A.ejcRing.position.copy(ex3Pts[0]);
        }
        if (A.ejcRing2) A.ejcRing2.visible = false;

        if (splicedT < 0.84) {
          const buildSkipArc = (slicePts) => slicePts.map((pt, idx, arr) => {
            const fu = arr.length > 1 ? idx / (arr.length - 1) : 0.5;
            const p = pt.clone();
            p.x += skipPull.x * splicedT * (1 - fu);
            p.y += Math.sin(fu * Math.PI) * (0.30 + splicedT * 1.25);
            p.z += Math.sin(fu * Math.PI) * 0.30 * splicedT;
            return p;
          });
          updateCurveTubeGeometry(T, A.rnaIntronTube, buildSkipArc(fullRnaPts.slice(c1, c2 + 1)), 0.095 * (1 - splicedT * 0.3), 14, 8);
          updateCurveTubeGeometry(T, A.rnaExon2Tube, buildSkipArc(ex2Raw), 0.10 * (1 - splicedT * 0.25), 14, 8);
          updateCurveTubeGeometry(T, A.rnaIntron2Tube, buildSkipArc(fullRnaPts.slice(c3, c4 + 1)), 0.095 * (1 - splicedT * 0.3), 14, 8);
        } else {
          A.rnaIntronTube.visible = false;
          A.rnaExon2Tube.visible = false;
          A.rnaIntron2Tube.visible = false;
        }
      } else {
        const pull2 = fullRnaPts[c4].clone().sub(fullRnaPts[c3]);
        const pull1 = fullRnaPts[c2].clone().sub(fullRnaPts[c1]);
        const totalPull1 = pull1.clone().add(pull2);
        const ex2Slid = ex2Raw.map((pt) => pt.clone().addScaledVector(pull2, splicedT));
        const ex1Slid = ex1Raw.map((pt) => pt.clone().addScaledVector(totalPull1, splicedT));

        updateCurveTubeGeometry(T, A.rnaExon1Tube, ex1Slid, 0.105, 20, 8);
        updateCurveTubeGeometry(T, A.rnaExon2Tube, ex2Slid, 0.105, 18, 8);
        updateCurveTubeGeometry(T, A.rnaExon3Tube, ex3Pts, 0.105, 26, 8);

        capAnchorPt = ex1Slid[0];
        rnaMidPt = ex2Slid[Math.floor(ex2Slid.length * 0.5)] || ex1Slid[0];
        spliceAnchorPt = new T.Vector3().lerpVectors(ex1Slid[ex1Slid.length - 1], ex2Slid[0], 0.5);
        spliceAnchorPt2 = new T.Vector3().lerpVectors(ex2Slid[ex2Slid.length - 1], ex3Pts[0], 0.5);
        activeRnaBasePts = [...ex1Slid, ...ex2Slid, ...ex3Pts];

        if (A.ejcRing) {
          A.ejcRing.visible = splicedT > 0.78;
          if (A.ejcRing.visible) A.ejcRing.position.copy(ex2Slid[0]);
        }
        if (A.ejcRing2) {
          A.ejcRing2.visible = splicedT > 0.78;
          if (A.ejcRing2.visible) A.ejcRing2.position.copy(ex3Pts[0]);
        }

        if (splicedT < 0.84) {
          const zeroShift = new T.Vector3(0, 0, 0);
          const archIntron = (slicePts, startAnchor, endAnchor, startShift, endShift) => slicePts.map((pt, idx, arr) => {
            const fu = arr.length > 1 ? idx / (arr.length - 1) : 0.5;
            const p = pt.clone();
            if (idx === 0) p.copy(startAnchor);
            else if (idx === arr.length - 1) p.copy(endAnchor);
            else {
              const curShift = startShift.clone().lerp(endShift, fu);
              p.addScaledVector(curShift, splicedT);
              p.y += Math.sin(fu * Math.PI) * (0.28 + splicedT * 1.15);
              p.z += (1 - Math.abs(fu - 0.5) * 2) * 0.30 * splicedT;
            }
            return p;
          });
          updateCurveTubeGeometry(T, A.rnaIntronTube, archIntron(fullRnaPts.slice(c1, c2 + 1), ex1Slid[ex1Slid.length - 1], ex2Slid[0], totalPull1, pull2), 0.095 * (1 - splicedT * 0.3), 16, 8);
          updateCurveTubeGeometry(T, A.rnaIntron2Tube, archIntron(fullRnaPts.slice(c3, c4 + 1), ex2Slid[ex2Slid.length - 1], ex3Pts[0], pull2, zeroShift), 0.095 * (1 - splicedT * 0.3), 16, 8);
        } else {
          A.rnaIntronTube.visible = false;
          A.rnaIntron2Tube.visible = false;
        }
      }
    } else {
      updateCurveTubeGeometry(T, A.rnaExon1Tube, fullRnaPts, 0.105, 40, 8);
      A.rnaIntronTube.visible = false;
      A.rnaExon2Tube.visible = false;
      A.rnaIntron2Tube.visible = false;
      A.rnaExon3Tube.visible = false;
      if (A.ejcRing) A.ejcRing.visible = false;
      if (A.ejcRing2) A.ejcRing2.visible = false;
    }

    // Bases nitrogenadas reais (Purinas/Pirimidinas A/U/C/G) ao longo de toda a fita de RNA emergente/madura!
    updateSingleStrandBases(T, A.rnaPurInst, A.rnaPyrInst, activeRnaBasePts, rnaSeq, baseCol, {
      maxBases: Math.min(n, Math.max(4, Math.round(n * rnaGrow)))
    });

    if (A.rnaLabelAnchor) A.rnaLabelAnchor.position.copy(rnaMidPt);

    // Cap 5' surge suavemente quando step >= phases.cap5
    const capStep = Number(phases.cap5 || Math.max(2, Math.ceil(elongEnd * 0.35)));
    const capT = isEuk ? smoothstep(capStep - 0.35, capStep + 0.35, step) : 0;
    applyActorPresence(A.capMesh, capT, 0, {
      basePos: [capAnchorPt.x, capAnchorPt.y, capAnchorPt.z],
      enterOffset: [-0.45, 0.45, 0.18]
    });

    // Spliceossomo(s) + Laço Lariat ancorados às junções deslizantes (Lariat só cresce a partir de spliceAttack!)
    const applySpliceActor = (spGrp, anchorPt) => {
      if (!spGrp || !anchorPt) {
        if (spGrp) spGrp.visible = false;
        return;
      }
      const spEnter = smoothstep(spliceInit - 0.15, spliceInit + 0.35, step);
      const spExit = smoothstep(spliceLariat + 0.25, polyAStep + 0.35, step);
      const spFloat = smoothstep(spliceAttack, spliceLariat + 0.5, step);
      const lariatGrow = smoothstep(spliceAttack - 0.15, spliceLariat, step);
      applyActorPresence(spGrp, spEnter, spExit, {
        basePos: [anchorPt.x, anchorPt.y + 0.42 + spFloat * 0.65, anchorPt.z + 0.18],
        enterOffset: [0, 0.9, 0.25],
        exitOffset: [0, 1.9, 0.25]
      });
      const lar = spGrp.userData.lariatMesh;
      const tail = spGrp.userData.lariatTailMesh;
      const pivot = lar?.parent;
      if (pivot && pivot !== spGrp) {
        pivot.visible = lariatGrow > 0.04;
        pivot.scale.setScalar(0.15 + lariatGrow * 0.85);
      } else if (lar) {
        lar.visible = lariatGrow > 0.04;
        lar.scale.setScalar(0.15 + lariatGrow * 0.85);
        if (tail) tail.visible = lariatGrow > 0.04;
      }
      if (spGrp.userData.branchDot) {
        spGrp.userData.branchDot.scale.setScalar(0.85 + Math.sin(lariatGrow * Math.PI) * 0.45);
      }
    };
    if (hasIntrons) {
      applySpliceActor(A.spliceGroup, spliceAnchorPt);
      applySpliceActor(A.spliceGroup2, spliceAnchorPt2);
    } else {
      A.spliceGroup.visible = false;
      if (A.spliceGroup2) A.spliceGroup2.visible = false;
    }

    // Cauda Poli-A cresce APENAS em polyAStep com adeninas voltadas para o MESMO lado (-Y, +Z) das bases do RNAm!
    if (isEuk && step >= polyAStep - 0.25) {
      const pGrow = smoothstep(polyAStep - 0.25, matureStep, step);
      const pMid = end3Pt.clone().add(new T.Vector3(1.05 * pGrow, 0.06 * pGrow, 0.10 * pGrow));
      const pEnd = end3Pt.clone().add(new T.Vector3(2.15 * pGrow, 0.0, 0.16 * pGrow));
      updateCurveTubeGeometry(T, A.polyATube, [end3Pt.clone(), pMid, pEnd], 0.10, 18, 8);
      if (A.polyALabelAnchor) A.polyALabelAnchor.position.copy(pMid);
      const polyCurve = new T.CatmullRomCurve3([end3Pt.clone(), pMid, pEnd]);
      A.polyABeads?.forEach((ab, idx) => {
        const u = (idx + 1) / (A.polyABeads.length + 1);
        ab.visible = pGrow > 0.22;
        ab.position.copy(polyCurve.getPoint(u)).add(new T.Vector3(0, -0.18, 0.05));
      });
      if (A.papMesh) {
        A.papMesh.visible = pGrow > 0.15 && pGrow < 0.92;
        A.papMesh.position.copy(pEnd).add(new T.Vector3(0.38, 0, 0.1));
      }
      A.termHairpinTube.visible = false;
    } else if (!isEuk && step >= prokTermStep - 0.35) {
      const hpGrow = smoothstep(prokTermStep - 0.35, prokTermStep + 0.35, step);
      const hpAnchor = emergentPts.length ? emergentPts[Math.min(emergentPts.length - 1, Math.floor(emergentPts.length * 0.82))] : end3Pt;
      const hp = hpAnchor.clone().add(new T.Vector3(-0.35, 0.18, 0.28));
      const stemL1 = hp.clone().add(new T.Vector3(-0.22, 0.78 * hpGrow, 0.14));
      const stemR1 = hp.clone().add(new T.Vector3(0.46, 0.78 * hpGrow, 0.14));
      const uEnd = hp.clone().add(new T.Vector3(0.92 * hpGrow, 0.06, 0.08));
      updateCurveTubeGeometry(T, A.termHairpinTube, [
        hp.clone(),
        stemL1,
        hp.clone().add(new T.Vector3(0.12, 1.24 * hpGrow, 0.18)),
        stemR1,
        hp.clone().add(new T.Vector3(0.42, 0.16, 0.08)),
        uEnd
      ], 0.085, 28, 8);
      if (A.hairpinHbInst) {
        A.hairpinHbInst.visible = hpGrow > 0.3;
        for (let k = 0; k < 4; k++) {
          const u = 0.2 + k * 0.2;
          const pL = new T.Vector3().lerpVectors(hp, stemL1, u);
          const pR = new T.Vector3().lerpVectors(hp.clone().add(new T.Vector3(0.42, 0.16, 0.08)), stemR1, u);
          placeCylinderMatrix(T, mtx, pL, pR, 0.024);
          A.hairpinHbInst.setMatrixAt(k, mtx);
        }
        A.hairpinHbInst.instanceMatrix.needsUpdate = true;
      }
      A.hairpinUBeads?.forEach((ub, idx) => {
        ub.visible = hpGrow > 0.45;
        ub.position.lerpVectors(hp.clone().add(new T.Vector3(0.42, 0.16, 0.08)), uEnd, (idx + 0.5) / 4);
      });
      A.polyATube.visible = false;
    } else {
      A.polyATube.visible = false;
      A.termHairpinTube.visible = false;
      A.polyABeads?.forEach((ab) => { ab.visible = false; });
      if (A.papMesh) A.papMesh.visible = false;
      if (A.hairpinHbInst) A.hairpinHbInst.visible = false;
      A.hairpinUBeads?.forEach((ub) => { ub.visible = false; });
    }
  } else {
    updateSingleStrandBases(T, A.rnaPurInst, A.rnaPyrInst, [], '', baseCol);
    A.rnaExon1Tube.visible = false;
    A.rnaIntronTube.visible = false;
    A.rnaExon2Tube.visible = false;
    A.rnaIntron2Tube.visible = false;
    A.rnaExon3Tube.visible = false;
    A.polyATube.visible = false;
    A.termHairpinTube.visible = false;
    A.capMesh.visible = false;
    A.spliceGroup.visible = false;
    if (A.spliceGroup2) A.spliceGroup2.visible = false;
    A.polyABeads?.forEach((ab) => { ab.visible = false; });
    if (A.papMesh) A.papMesh.visible = false;
    if (A.hairpinHbInst) A.hairpinHbInst.visible = false;
    A.hairpinUBeads?.forEach((ub) => { ub.visible = false; });
    if (A.ejcRing) A.ejcRing.visible = false;
    if (A.ejcRing2) A.ejcRing2.visible = false;
  }
}

export function updateTranscription3dFrame(group, _dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  // Flutuação orgânica suave do Lariat (sem girar como moeda!)
  const lar = group.userData.lariatGroup;
  if (lar?.visible) {
    lar.rotation.z = Math.sin(t * 1.35) * 0.065;
    lar.rotation.x = Math.cos(t * 1.05) * 0.045;
  }
  const lar2 = group.userData.lariatGroup2;
  if (lar2?.visible) {
    lar2.rotation.z = Math.sin(t * 1.35 + 1.1) * 0.065;
    lar2.rotation.x = Math.cos(t * 1.05 + 0.9) * 0.045;
  }
  const pol = group.userData.actors?.polGroup;
  if (pol?.visible && pol.userData.mg) {
    pol.userData.mg.scale.setScalar(1 + Math.sin(t * 5.8) * 0.18);
  }
}
