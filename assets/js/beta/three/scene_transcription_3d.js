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
    dna = '',
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const pal = matBank.palette;
  const pool = getMolGeomPool(THREE);
  const n = 34;
  const cleanDna = String(dna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '') || SAMPLE_DNA;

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

  // Placas planares Purina/Pirimidina + Pontes H + Fosfatos integrados no eixo (advanced)
  const plateMat = matBank.basePlate || matBank.vertexRibbon;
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
    tbpMesh.position.set(-4.35, 0.65, 0.25);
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

  // 3. Cap 5' (m⁷G) com anel trifosfato 5'–5' soldado à ponta 5' do Éxon 1
  const capMesh = new THREE.Group();
  const capSphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), matBank.atpGlow);
  const capCollar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 18), matBank.disulfide);
  capCollar.position.set(0.16, -0.06, 0);
  capCollar.rotation.y = Math.PI / 2;
  const capMeta = {
    kind: 'cap5',
    label: "Cap 5' (7-metilguanosina · m⁷G)",
    title: "Cap 5' (m⁷G)",
    subtitle: 'Proteção contra exonucleases + exportação',
    body: "Adicionado co-transcricionalmente por ligação trifosfato 5'–5' assim que a ponta 5' emerge da Pol II."
  };
  capSphere.userData = { pickable: true, pickMeta: capMeta };
  capMesh.add(capSphere, capCollar);
  capMesh.visible = false;
  group.add(capMesh);

  // 4. Spliceossomo (5 snRNPs U1/U2/U4/U5/U6 em berço catalítico + Laço Lariat em gota com cauda 3'-OH + Adenosina branchpoint)
  const spliceGroup = new THREE.Group();
  const lariatMat = altSplice ? matBank.hbVal6 : matBank.rnaIntron;
  const spMeta = {
    kind: 'lariat',
    label: altSplice ? 'Spliceossomo · Exon Skipping (Isoforma Alternativa)' : 'Spliceossomo (U1–U6) + Laço Lariat',
    title: 'Spliceossomo & Laço Lariat',
    subtitle: 'Transesterificação GU–A–AG',
    body: 'Remove íntrons com precisão de 1 nucleotídeo formando o laço Lariat (alça + cauda 3\') na adenosina branchpoint.'
  };
  // Alça Lariat em forma de gota fechada no nó 2'–5' (0, 0.12, 0)
  const lariatLoopPts = [
    new THREE.Vector3(0.0, 0.12, 0.0),
    new THREE.Vector3(-0.36, 0.42, 0.08),
    new THREE.Vector3(-0.42, 0.88, 0.04),
    new THREE.Vector3(0.0, 1.12, -0.04),
    new THREE.Vector3(0.42, 0.88, 0.04),
    new THREE.Vector3(0.36, 0.42, 0.08),
    new THREE.Vector3(0.0, 0.12, 0.0)
  ];
  const lariatMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lariatLoopPts, false), 36, 0.085, 8, false),
    lariatMat
  );
  lariatMesh.userData = { pickable: true, pickMeta: spMeta };
  // Cauda 3'-OH livre pendente do nó 2'–5' (formato real de laço / Lariat!)
  const lariatTailPts = [
    new THREE.Vector3(0.0, 0.12, 0.0),
    new THREE.Vector3(0.28, -0.14, 0.08),
    new THREE.Vector3(0.58, -0.28, 0.02)
  ];
  const lariatTailMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lariatTailPts), 16, 0.075, 8, false),
    lariatMat
  );
  lariatTailMesh.userData = { pickable: true, pickMeta: spMeta };
  // Adenosina Branchpoint (nó 2'–5')
  const branchDot = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), matBank.atpGlow);
  branchDot.position.set(0.0, 0.12, 0.0);
  branchDot.userData = { pickable: true, pickMeta: spMeta };
  spliceGroup.add(lariatMesh, lariatTailMesh, branchDot);

  if (!isBasic) {
    // Berço catalítico orgânico bi-lobado (U2/U6 + U5) + partículas de snRNP diferenciadas
    const cradleMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.40, sheen: 0.45, vertexColors: true });
    const cradle = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
      { dir: [-0.8, -0.2, -0.3], r: 0.44, sharp: 1.8 },
      { dir: [0.8, -0.2, -0.3], r: 0.44, sharp: 1.8 }
    ], 2), cradleMat);
    cradle.position.set(0, -0.10, -0.22);
    cradle.scale.set(1.15, 0.62, 0.58);
    cradle.userData = { pickable: true, pickMeta: spMeta };
    spliceGroup.add(cradle);

    const snOffsets = [
      [-0.32, -0.02, -0.10, 0.17],
      [-0.14, -0.16, -0.12, 0.15],
      [0.06, -0.18, -0.10, 0.19],
      [0.26, -0.10, -0.10, 0.16],
      [0.18, 0.08, -0.12, 0.14]
    ];
    for (let u = 0; u < 5; u++) {
      const sn = new THREE.Mesh(pool.sphereLow, matBank.makeBioDomainMat(
        [pal.accent, pal.strandLead, pal.strandLag, pal.success, pal.warn][u],
        { roughness: 0.36, sheen: 0.44, vertexColors: false }
      ));
      sn.position.set(snOffsets[u][0], snOffsets[u][1], snOffsets[u][2]);
      sn.scale.setScalar(snOffsets[u][3]);
      sn.userData = { pickable: true, pickMeta: spMeta };
      spliceGroup.add(sn);
    }
  }
  spliceGroup.visible = false;
  group.add(spliceGroup);

  const rnaLabelAnchor = new THREE.Object3D();
  const polyALabelAnchor = new THREE.Object3D();
  group.add(rnaLabelAnchor, polyALabelAnchor);

  group.userData = {
    _THREE: THREE,
    _matBank: matBank,
    isEuk,
    altSplice,
    detailLevel,
    dnaSeq: cleanDna,
    n,
    step,
    phases,
    lariatGroup: spliceGroup,
    supportsCutaway: true,
    cutawayOffset: 0.24,
    actors: {
      topTube, botTube, rnaExon1Tube, rnaIntronTube, rnaExon2Tube, rnaIntron2Tube, rnaExon3Tube, polyATube, termHairpinTube, ejcRing, ejcRing2,
      purInst, pyrInst, hbInst, poInst,
      polGroup, tbpMesh, polyABeads, papMesh, hairpinHbInst, hairpinUBeads, ntpDots, capMesh, spliceGroup, lariatMesh, branchDot, rnaLabelAnchor, polyALabelAnchor
    },
    annotations: [
      { id: 'tx-pol', anchor: polGroup, offset: [0, 1.45, 0.2], label: isEuk ? 'RNA Pol II (Garra)' : 'RNA Pol + σ⁷⁰', basicLabel: 'RNA Polimerase', colorHex: pal.accent, priority: 1, visibleWhen: () => polGroup.visible },
      { id: 'tx-rna', anchor: rnaLabelAnchor, offset: [0, 0.55, 0], label: isEuk ? (altSplice ? "RNAm Alternativo (ΔÉxon 2)" : "Pré-RNAm / RNAm + Cap 5'") : 'RNAm Bacteriano', basicLabel: 'RNAm Nascente', colorHex: pal.strandLag, priority: 1, visibleWhen: () => group.userData.step > 0.08 && rnaExon1Tube.visible },
      { id: 'tx-prom', anchor: [-4.8, -0.95, 0.2], label: isEuk ? 'Promotor TATA (-30)' : 'Promotor -35 / -10', basicLabel: 'Promotor', colorHex: pal.strandLead, priority: 2 },
      { id: 'tx-dir', anchor: [4.8, -0.95, 0.2], label: "DNA 5'→3' (Molde 3'→5')", colorHex: pal.strandLead, priority: 2, minLevel: 'intermediate' },
      ...(isEuk ? [
        { id: 'tx-sp', anchor: spliceGroup, offset: [0, 1.05, 0], label: altSplice ? 'Spliceossomo (ΔÉxon 2)' : 'Spliceossomo + Lariat', colorHex: pal.warn, priority: 2, visibleWhen: () => spliceGroup.visible },
        { id: 'tx-polya', anchor: polyALabelAnchor, offset: [0, -0.55, 0], label: "Cauda Poli-A (3')", colorHex: pal.basic, priority: 2, visibleWhen: () => polyATube.visible }
      ] : [])
    ],
    legend: [
      { label: 'DNA Molde', colorHex: pal.strandLead },
      { label: 'Éxon 1 / 2 / 3', colorHex: pal.strandLag },
      ...(isEuk ? [{ label: altSplice ? 'Íntron + Éxon 2 (Pulado)' : 'Íntron / Lariat', colorHex: altSplice ? pal.danger : pal.warn }, { label: 'Poli-A', colorHex: pal.basic, minLevel: 'intermediate' }] : [{ label: 'RNAm', colorHex: pal.strandLag }]),
      { label: isEuk ? 'RNA Pol II' : 'RNA Pol', colorHex: pal.accent }
    ],
    focusPresets: [
      { label: 'Visão Geral', target: [0, 0.4, 0], radius: 13.5, theta: 0.36, phi: 1.24 },
      { label: 'Bolha & Pol', target: [0, 0, 0], radius: 6.4, theta: 0.14, phi: 1.18 },
      ...(isEuk ? [{ label: 'Splicing', target: [-1.6, 2.0, 0.3], radius: 5.8, theta: -0.45, phi: 1.10, advancedOnly: true }] : [])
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

  if (opts.dna) {
    const cleaned = String(opts.dna).toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
    if (cleaned.length >= 6) ud.dnaSeq = cleaned;
  }
  const dnaSeq = ud.dnaSeq || SAMPLE_DNA;

  const n = ud.n;
  const spliceStep = phases.spliceInit || phases.spliceAttack || phases.spliceLariat || Math.max(3, maxStep * 0.55);
  const termStart = Math.max(spliceStep + 1.6, maxStep - 1.1);
  const termT = smoothstep(termStart, maxStep, step);
  const bubbleOpenT = smoothstep(0.05, 0.95, step) * (1 - termT);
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
    const b1 = dnaSeq[i % dnaSeq.length];
    const b2 = COMP[b1] || 'T';
    if (!inBubble || open < 0.28) {
      pushPair(pTop, pBot, b1, b2, i >= 2 && i <= 6);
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

  // 2. RNA Polimerase II / Core posicionada na bolha + saída na terminação + σ⁷⁰ saindo após iniciação
  const polExit = isEuk ? termT : remap(frac, 0.86, 0.98);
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
  if (A.tbpMesh) {
    applyActorPresence(A.tbpMesh, 1, remap(step, 1.2, 2.2), {
      basePos: [-4.35, 0.65, 0.25],
      enterOffset: [0, 1.4, 0.2],
      exitOffset: [-0.8, 1.8, 0.3],
      baseScale: 1
    });
  }
  if (Array.isArray(A.polGroup.userData.ctdPhosphos)) {
    A.polGroup.userData.ctdPhosphos.forEach((ph, idx) => {
      ph.visible = step >= (idx === 0 ? 0.8 : (idx === 1 ? spliceStep - 0.8 : spliceStep + 0.2));
    });
  }

  // NTPs entrando no funil catalítico durante elongação
  const showNtp = step > 0.25 && frac < 0.82 && termT < 0.2;
  A.ntpDots.forEach((d, k) => {
    d.visible = showNtp;
    if (!showNtp) return;
    const u = ((step * 0.75 + k * 0.20) % 1);
    d.position.set(bubbleCenter + 0.25 + (1 - u) * 1.4, -0.15 - (1 - u) * 1.9, 0.18 + (1 - u) * 0.9);
  });

  // 3. Pré-RNAm contínuo: nasce DENTRO do híbrido RNA:DNA no sítio ativo Mg²⁺ da Pol II (ordem 5' [0] -> 3' [fim])
  const rnaGrow = smoothstep(0.08, 0.80, frac * 1.45);
  const splicedT = isEuk ? smoothstep(spliceStep - 0.5, spliceStep + 1.3, step) : 0;

  if (step > 0.08 && rnaGrow > 0.02) {
    // Pontos internos do híbrido RNA:DNA dentro da bolha (do canal de saída esquerdo até o sítio ativo 3' direito)
    const hybridChain = hybridRnaPts.length >= 2
      ? hybridRnaPts.map((p) => p.clone())
      : [new T.Vector3(bubbleCenter - 1.25, -0.25, 0.24), new T.Vector3(bubbleCenter + 0.35, -0.22, 0.22)];
    const exitPt = hybridChain[0];

    // Trilha emergente saindo pelo canal superior-esquerdo da RNA Pol II até a ponta 5' à esquerda
    const tailCount = Math.max(8, Math.round(8 + rnaGrow * 14));
    const emergentPts = [];
    for (let i = tailCount; i >= 1; i--) {
      const u = i / tailCount; // u=1 na ponta 5' (esquerda); u->0 no canal de saída da Pol II
      const x = exitPt.x - u * (4.6 * rnaGrow);
      const y = exitPt.y + 0.55 * Math.sqrt(u) + u * (1.85 * rnaGrow) + Math.sin(u * Math.PI * 2.5) * 0.16;
      const z = exitPt.z + 0.28 * Math.sin(u * Math.PI) + 0.18;
      emergentPts.push(new T.Vector3(x, y, z));
    }
    // Na terminação (termT -> 1), o RNAm maduro se destaca suavemente em fita horizontal limpa acima do DNA fechado
    const rawFullPts = [...emergentPts, ...hybridChain];
    const fullRnaPts = termT > 0.005
      ? rawFullPts.map((pt, idx) => {
        const u = rawFullPts.length > 1 ? idx / (rawFullPts.length - 1) : 0.5;
        const ribbonPt = new T.Vector3(-4.2 + u * 7.4, 2.05 + Math.sin(u * Math.PI * 3) * 0.09, 0.24);
        return pt.clone().lerp(ribbonPt, termT);
      })
      : rawFullPts;
    const emLen = emergentPts.length;

    let capAnchorPt = fullRnaPts[0];
    let rnaMidPt = fullRnaPts[Math.floor(emLen * 0.45)] || fullRnaPts[0];
    let spliceAnchorPt = fullRnaPts[Math.floor(emLen * 0.5)] || fullRnaPts[0];
    const end3Pt = fullRnaPts[fullRnaPts.length - 1];

    if (isEuk && emLen >= 8) {
      // Arquitetura real 3 Éxons / 2 Íntrons (5'->3'): Éxon 1 | Íntron 1 | Éxon 2 | Íntron 2 | Éxon 3 (+ híbrido)
      const c1 = Math.max(2, Math.floor(emLen * 0.22));
      const c2 = Math.max(c1 + 2, Math.floor(emLen * 0.42));
      const c3 = Math.max(c2 + 2, Math.floor(emLen * 0.62));
      const c4 = Math.max(c3 + 2, Math.floor(emLen * 0.80));
      const ex1Raw = fullRnaPts.slice(0, c1 + 1);
      const ex2Raw = fullRnaPts.slice(c2, c3 + 1);
      const ex3Pts = fullRnaPts.slice(c4);

      if (ud.altSplice) {
        // Splicing Alternativo (Exon 2 Skipping): Éxon 1 solda diretamente em Éxon 3; Íntron 1 + Éxon 2 + Íntron 2 excisados!
        const skipPull = fullRnaPts[c4].clone().sub(fullRnaPts[c1]);
        const ex1Slid = ex1Raw.map((pt) => pt.clone().addScaledVector(skipPull, splicedT));
        updateCurveTubeGeometry(T, A.rnaExon1Tube, ex1Slid, 0.105, 22, 8);
        updateCurveTubeGeometry(T, A.rnaExon3Tube, ex3Pts, 0.105, 26, 8);
        capAnchorPt = ex1Slid[0];
        rnaMidPt = ex1Slid[Math.floor(ex1Slid.length * 0.5)] || ex1Slid[0];
        spliceAnchorPt = fullRnaPts[Math.floor((c1 + c4) * 0.5)] || ex3Pts[0];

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
        // Splicing Canônico (Éxons 1–2–3): remove Íntron 1 e Íntron 2; solda E1->E2->E3 com 2 EJCs!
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
        spliceAnchorPt = fullRnaPts[Math.floor((c1 + c2) * 0.5)] || ex2Slid[0];

        if (A.ejcRing) {
          A.ejcRing.visible = splicedT > 0.78;
          if (A.ejcRing.visible) A.ejcRing.position.copy(ex2Slid[0]);
        }
        if (A.ejcRing2) {
          A.ejcRing2.visible = splicedT > 0.78;
          if (A.ejcRing2.visible) A.ejcRing2.position.copy(ex3Pts[0]);
        }

        if (splicedT < 0.84) {
          const archIntron = (slicePts, startAnchor, endAnchor, shiftVec) => slicePts.map((pt, idx, arr) => {
            const fu = arr.length > 1 ? idx / (arr.length - 1) : 0.5;
            const p = pt.clone();
            if (idx === 0) p.copy(startAnchor);
            else if (idx === arr.length - 1) p.copy(endAnchor);
            else {
              p.addScaledVector(shiftVec, splicedT * (1 - fu));
              p.y += Math.sin(fu * Math.PI) * (0.28 + splicedT * 1.15);
              p.z += (1 - Math.abs(fu - 0.5) * 2) * 0.30 * splicedT;
            }
            return p;
          });
          updateCurveTubeGeometry(T, A.rnaIntronTube, archIntron(fullRnaPts.slice(c1, c2 + 1), ex1Slid[ex1Slid.length - 1], ex2Slid[0], totalPull1), 0.095 * (1 - splicedT * 0.3), 16, 8);
          updateCurveTubeGeometry(T, A.rnaIntron2Tube, archIntron(fullRnaPts.slice(c3, c4 + 1), ex2Slid[ex2Slid.length - 1], ex3Pts[0], pull2), 0.095 * (1 - splicedT * 0.3), 16, 8);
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

    // Atualizar âncora do rótulo de RNA exatamente sobre a fita magenta visível
    if (A.rnaLabelAnchor) A.rnaLabelAnchor.position.copy(rnaMidPt);

    // Cap 5' soldado exatamente à ponta 5' viva de Éxon 1 (acompanha o deslizamento do splicing!)
    const capT = isEuk ? smoothstep((phases.cap5 || 1) - 0.35, (phases.cap5 || 1) + 0.35, step) : 0;
    applyActorPresence(A.capMesh, capT, 0, {
      basePos: [capAnchorPt.x, capAnchorPt.y, capAnchorPt.z],
      enterOffset: [-0.45, 0.45, 0.18]
    });

    // Spliceossomo + Laço Lariat progressivo acoplado a splicedT
    if (isEuk) {
      const spEnter = smoothstep(spliceStep - 0.9, spliceStep - 0.05, step);
      const spFloat = smoothstep(spliceStep + 0.7, maxStep, step);
      applyActorPresence(A.spliceGroup, spEnter, termT, {
        basePos: [spliceAnchorPt.x, spliceAnchorPt.y + 0.45 + spFloat * 0.55, spliceAnchorPt.z + 0.12],
        enterOffset: [0, 1.1, 0.30],
        exitOffset: [-0.6, 2.2, 0.25]
      });
      if (A.lariatMesh) A.lariatMesh.scale.setScalar(0.45 + splicedT * 0.55);
      if (A.branchDot) A.branchDot.scale.setScalar(0.85 + Math.sin(splicedT * Math.PI) * 0.45);
    } else {
      A.spliceGroup.visible = false;
    }

    // Cauda Poli-A + pérolas A + PAP (Euk) ou Grampo GC com pontes H + UUUU (Prok)
    const polyStep = phases.polyA || maxStep - 1;
    if (isEuk && step >= polyStep - 0.3) {
      const pGrow = smoothstep(polyStep - 0.3, maxStep, step);
      const pMid = end3Pt.clone().add(new T.Vector3(0.95 * pGrow, -0.45 * pGrow * (1 - termT), 0.35 * pGrow));
      const pEnd = end3Pt.clone().add(new T.Vector3(2.05 * pGrow, -0.72 * pGrow * (1 - termT), 0.42 * pGrow));
      updateCurveTubeGeometry(T, A.polyATube, [end3Pt.clone(), pMid, pEnd], 0.10, 18, 8);
      if (A.polyALabelAnchor) A.polyALabelAnchor.position.copy(pMid);
      A.polyABeads?.forEach((ab, idx) => {
        const u = (idx + 1) / (A.polyABeads.length + 1);
        ab.visible = pGrow > 0.25;
        ab.position.lerpVectors(end3Pt, pEnd, u).add(new T.Vector3(0, 0.16, 0));
      });
      if (A.papMesh) {
        A.papMesh.visible = pGrow > 0.2 && termT < 0.85;
        A.papMesh.position.copy(pEnd).add(new T.Vector3(0.35, 0, 0.1));
      }
      A.termHairpinTube.visible = false;
    } else if (!isEuk && frac > 0.65) {
      const hp = end3Pt;
      const stemL1 = hp.clone().add(new T.Vector3(0.28, 0.78, 0.14));
      const stemR1 = hp.clone().add(new T.Vector3(0.96, 0.78, 0.14));
      const uEnd = hp.clone().add(new T.Vector3(1.42, 0.06, 0.08));
      updateCurveTubeGeometry(T, A.termHairpinTube, [
        hp.clone(),
        stemL1,
        hp.clone().add(new T.Vector3(0.62, 1.26, 0.20)),
        stemR1,
        hp.clone().add(new T.Vector3(0.86, 0.16, 0.08)),
        uEnd
      ], 0.085, 28, 8);
      if (A.hairpinHbInst) {
        A.hairpinHbInst.visible = true;
        for (let k = 0; k < 4; k++) {
          const u = 0.2 + k * 0.2;
          const pL = new T.Vector3().lerpVectors(hp, stemL1, u);
          const pR = new T.Vector3().lerpVectors(hp.clone().add(new T.Vector3(0.86, 0.16, 0.08)), stemR1, u);
          placeCylinderMatrix(T, mtx, pL, pR, 0.024);
          A.hairpinHbInst.setMatrixAt(k, mtx);
        }
        A.hairpinHbInst.instanceMatrix.needsUpdate = true;
      }
      A.hairpinUBeads?.forEach((ub, idx) => {
        ub.visible = true;
        ub.position.lerpVectors(hp.clone().add(new T.Vector3(0.86, 0.16, 0.08)), uEnd, (idx + 0.5) / 4);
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
    // Em step === 0: NENHUM pré-RNAm, Cap, Spliceossomo ou Poli-A existe!
    A.rnaExon1Tube.visible = false;
    A.rnaIntronTube.visible = false;
    A.rnaExon2Tube.visible = false;
    A.rnaIntron2Tube.visible = false;
    A.rnaExon3Tube.visible = false;
    A.polyATube.visible = false;
    A.termHairpinTube.visible = false;
    A.capMesh.visible = false;
    A.spliceGroup.visible = false;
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
  const pol = group.userData.actors?.polGroup;
  if (pol?.visible && pol.userData.mg) {
    pol.userData.mg.scale.setScalar(1 + Math.sin(t * 5.8) * 0.18);
  }
}
