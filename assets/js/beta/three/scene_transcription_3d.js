/**
 * assets/js/beta/three/scene_transcription_3d.js
 * Cena Three.js 3D editorial de Transcrição & Spliceossomo com LOD (basic/intermediate/advanced):
 * - B-DNA com placas Purina/Pirimidina + 2/3 pontes H abrindo em bolha de transcrição
 * - RNA Pol II em "garra de caranguejo" Cryo-EM Fresnel + Mg²⁺ catalítico + cauda CTD (ou fator σ⁷⁰)
 * - Híbrido RNA:DNA, pré-RNAm com Éxons/Íntrons, Cap 5' (m⁷G), Spliceossomo multi-snRNP + Laço Lariat contínuo e Poli-A
 */

import { addDnaBasePairVisuals, buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';

function addTube(THREE, parent, pts, radius, mat, segs = 48) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat));
}

const SAMPLE_DNA = 'ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGG';
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function buildTranscription3dScene(THREE, opts = {}, matBank) {
  const {
    org = 'euk',
    step = 0,
    phases = {},
    altSplice = false,
    rnaLen = 18,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const pal = matBank.palette;
  const maxStep = Math.max(1, phases.done || phases.polyA || 10);
  const frac = Math.max(0, Math.min(1, step / maxStep));

  // 1. Dupla-hélice B-DNA com bolha de transcrição deslizante + pares de bases reais
  const bubbleCenter = -3.0 + Math.min(1, frac * 1.35) * 5.2;
  const topPts = [];
  const botPts = [];
  const closedPairs = [];
  const hybridPairs = [];
  const hybridRnaPts = [];

  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const x = (t - 0.5) * 11.4;
    const dist = Math.abs(x - bubbleCenter);
    const inBubble = step > 0 && dist < 2.2;
    const open = inBubble ? Math.cos((dist / 2.2) * (Math.PI / 2)) * 1.15 : 0;
    const ang = i * 0.62;
    const pTop = new THREE.Vector3(x, Math.cos(ang) * 0.62 + open, Math.sin(ang) * (inBubble ? 0.22 : 0.62));
    const pBot = new THREE.Vector3(x, Math.cos(ang + 2.25) * 0.62 - open, Math.sin(ang + 2.25) * (inBubble ? 0.22 : 0.62));
    topPts.push(pTop);
    botPts.push(pBot);
    const b1 = SAMPLE_DNA[i % SAMPLE_DNA.length];
    const b2 = COMP[b1];
    if (!inBubble) {
      closedPairs.push({ pA: pTop, pB: pBot, b1, b2 });
    } else if (x <= bubbleCenter + 0.6 && x >= bubbleCenter - 1.5) {
      const rP = pBot.clone().add(new THREE.Vector3(0, 0.56, 0.22));
      hybridRnaPts.push(rP);
      hybridPairs.push({ pA: pBot, pB: rP, b1: b2, b2: b1 === 'T' ? 'U' : b1 });
    }
  }
  addDnaBasePairVisuals(THREE, group, closedPairs, matBank, { detailLevel });
  if (hybridPairs.length) addDnaBasePairVisuals(THREE, group, hybridPairs, matBank, { detailLevel: isBasic ? 'basic' : 'intermediate' });
  addTube(THREE, group, topPts, 0.11, matBank.backbone, 72);
  addTube(THREE, group, botPts, 0.11, matBank.chains[1], 72);

  // 2. RNA Polimerase em "Garra de Caranguejo" Cryo-EM Fresnel (2 mandíbulas) + Mg²⁺ + CTD/σ⁷⁰
  const jawTopGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.8, 0.8, 0.2], r: 1.45, sharp: 1.8 },
    { dir: [0.9, 0.6, -0.2], r: 1.35, sharp: 1.9 },
    { dir: [0, -0.9, 0], r: 0.55, sharp: 2.2 }
  ], isBasic ? 2 : 3);
  const jawBotGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [0.8, -0.7, 0.2], r: 1.42, sharp: 1.8 },
    { dir: [-0.8, -0.7, -0.2], r: 1.32, sharp: 1.9 },
    { dir: [0, 0.9, 0], r: 0.55, sharp: 2.2 }
  ], isBasic ? 2 : 3);
  const polShellMat = matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.15, vertexColors: true });
  const polGroup = new THREE.Group();
  polGroup.position.set(bubbleCenter, 0, 0);
  const jawTop = new THREE.Mesh(jawTopGeo, polShellMat);
  jawTop.position.y = 0.72;
  jawTop.scale.set(1.32, 0.74, 0.88);
  jawTop.renderOrder = 2;
  jawTop.userData = {
    pickable: true,
    pickMeta: {
      kind: 'rnapol',
      label: isEuk ? 'RNA Polimerase II (Garra Clamp/Wall + CTD)' : 'RNA Polimerase (core + fator σ⁷⁰)',
      title: isEuk ? 'RNA Polimerase II' : 'RNA Polimerase Bacteriana',
      subtitle: 'Síntese 5\'→3\' sem necessidade de primer',
      body: isEuk ? 'Abre a bolha de ~12 pb e recruta fatores de capeamento e splicing via cauda CTD fosforilada.' : 'Fator σ⁷⁰ reconhece o promotor −35/−10 e posiciona o núcleo catalítico.'
    }
  };
  const jawBot = new THREE.Mesh(jawBotGeo, polShellMat);
  jawBot.position.y = -0.72;
  jawBot.scale.set(1.28, 0.70, 0.88);
  jawBot.renderOrder = 2;
  // Corpo posterior conectando as 2 mandíbulas em verdadeira "garra de caranguejo"
  const backGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, 0.7, -0.7], r: 1.15, sharp: 1.7 },
    { dir: [0, -0.7, -0.7], r: 1.15, sharp: 1.7 }
  ], isBasic ? 2 : 3);
  const backHinge = new THREE.Mesh(backGeo, polShellMat);
  backHinge.position.set(0.15, 0, -0.72);
  backHinge.scale.set(1.18, 1.08, 0.62);
  backHinge.renderOrder = 2;
  polGroup.add(jawTop, jawBot, backHinge);

  if (isAdv) {
    // Íon Mg²⁺ catalítico no sítio ativo
    const mg = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matBank.hbIron);
    mg.position.set(0.25, -0.15, 0.18);
    polGroup.add(mg);
  }
  if (!isBasic) {
    if (isEuk) {
      // Cauda CTD sinuosa com fosfatos Ser5P/Ser2P
      addTube(THREE, polGroup, [
        new THREE.Vector3(-1.1, 0.95, 0.2),
        new THREE.Vector3(-1.7, 1.45, 0.4),
        new THREE.Vector3(-2.3, 1.25, 0.2)
      ], 0.06, matBank.disulfide, 18);
    } else {
      // Fator σ⁷⁰ bilobado (domínios σ₂ e σ₄ conectados sobre o promotor)
      const sigMat = matBank.makeEnzymeShell(pal.warn, { opacity: 0.26, vertexColors: true });
      const sig2 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [1, 0.3, 0], r: 0.55, sharp: 1.6 }], 2), sigMat);
      sig2.position.set(1.15, 0.88, 0.25);
      sig2.scale.set(0.75, 0.58, 0.58);
      const sig4 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [-1, 0.2, 0], r: 0.52, sharp: 1.6 }], 2), sigMat);
      sig4.position.set(2.05, 0.68, 0.18);
      sig4.scale.set(0.70, 0.52, 0.52);
      addTube(THREE, polGroup, [sig2.position.clone(), sig4.position.clone()], 0.055, matBank.disulfide, 10);
      polGroup.add(sig2, sig4);
    }
  }
  group.add(polGroup);
  group.userData.supportsCutaway = true;
  group.userData.cutawayOffset = 0.22;

  // 3. Pré-RNAm saindo da bolha (5'→3') com Éxon 1 / Íntron / Éxon 2 distintos
  const rnaProgress = Math.max(0.18, Math.min(1, frac * 1.4));
  const rnaCount = Math.max(6, Math.round(Math.min(20, rnaLen) * rnaProgress));
  const rnaPts = [];
  const startPt = hybridRnaPts.length ? hybridRnaPts[0] : new THREE.Vector3(bubbleCenter - 0.6, -0.35, 0.3);
  for (let i = 0; i < rnaCount; i++) {
    const u = i / Math.max(1, rnaCount - 1);
    rnaPts.push(new THREE.Vector3(
      startPt.x - u * 4.2,
      startPt.y + u * 2.55 + Math.sin(u * Math.PI * 3) * 0.22,
      startPt.z + Math.cos(u * Math.PI * 2) * 0.30
    ));
  }
  const spliceStep = phases.spliceAttack || phases.spliceLariat || 5;
  if (isEuk && rnaPts.length >= 6) {
    const c1 = Math.max(2, Math.floor(rnaPts.length * 0.36));
    const c2 = Math.max(c1 + 2, Math.floor(rnaPts.length * 0.68));
    addTube(THREE, group, rnaPts.slice(0, c1 + 1), 0.10, matBank.chains[0], 18);
    addTube(THREE, group, rnaPts.slice(c1, c2 + 1), 0.095, step >= spliceStep ? (altSplice ? matBank.hbVal6 : matBank.chains[2]) : matBank.disulfide, 16);
    addTube(THREE, group, rnaPts.slice(c2), 0.10, matBank.chains[2], 18);
  } else {
    addTube(THREE, group, rnaPts, 0.10, matBank.chains[2], 44);
  }

  if (isEuk && rnaPts.length >= 2 && step >= (phases.cap5 || 1)) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.30, 14, 12), matBank.disulfide);
    cap.position.copy(rnaPts[rnaPts.length - 1]);
    cap.userData = {
      pickable: true,
      pickMeta: { kind: 'cap5', label: "Cap 5' (7-metilguanosina · m⁷G)", title: "Cap 5' (m⁷G)", subtitle: 'Proteção contra exonucleases + exportação', body: 'Adicionado co-transcricionalmente por ligação trifosfato 5\'–5\'.' }
    };
    group.add(cap);
  }

  if (isEuk && step >= spliceStep) {
    const spliceGroup = new THREE.Group();
    const anchorIdx = Math.floor(rnaPts.length * 0.55);
    const spAnchor = rnaPts[anchorIdx] || new THREE.Vector3(bubbleCenter - 2.2, 2.0, 0.45);
    spliceGroup.position.copy(spAnchor).add(new THREE.Vector3(0, 0.55, 0.1));

    // Laço Lariat contínuo em gota
    const lariatPts = [];
    for (let k = 0; k <= 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      lariatPts.push(new THREE.Vector3(Math.sin(a) * 0.52, Math.cos(a) * 0.52 + 0.48, Math.sin(a * 2) * 0.12));
    }
    addTube(THREE, spliceGroup, lariatPts, 0.08, altSplice ? matBank.hbVal6 : matBank.disulfide, 32);

    // 5 snRNPs (U1/U2/U4/U5/U6) abraçando o ponto de ramificação
    if (!isBasic) {
      const snGeo = new THREE.SphereGeometry(0.22, 12, 10);
      for (let u = 0; u < 5; u++) {
        const ang = (u / 5) * Math.PI * 2;
        const sn = new THREE.Mesh(snGeo, matBank.chains[u % matBank.chains.length]);
        sn.position.set(Math.cos(ang) * 0.36, Math.sin(ang) * 0.24, Math.sin(ang) * 0.25);
        sn.userData = {
          pickable: true,
          pickMeta: {
            kind: 'lariat',
            label: altSplice ? 'Spliceossomo · Exon Skipping (Isoforma Alternativa)' : 'Spliceossomo (U2/U6/U5) + Laço Lariat',
            title: 'Spliceossomo & Laço Lariat',
            subtitle: 'Transesterificação GU–A–AG',
            body: 'Remove íntrons com precisão de 1 nucleotídeo formando o laço Lariat na adenosina branchpoint.'
          }
        };
        spliceGroup.add(sn);
      }
    }
    group.add(spliceGroup);
    group.userData.lariatGroup = spliceGroup;
  } else if (!isEuk && frac > 0.65) {
    // Grampo terminador GC contínuo em procariotos
    const hpBase = rnaPts[rnaPts.length - 1];
    addTube(THREE, group, [
      hpBase.clone(),
      hpBase.clone().add(new THREE.Vector3(-0.35, 0.85, 0.1)),
      hpBase.clone().add(new THREE.Vector3(0.05, 1.25, 0.15)),
      hpBase.clone().add(new THREE.Vector3(0.45, 0.85, 0.1)),
      hpBase.clone().add(new THREE.Vector3(0.25, 0.15, 0.05))
    ], 0.085, matBank.hbVal6, 24);
  }

  if (isEuk && step >= (phases.polyA || maxStep - 1)) {
    const tailBase = rnaPts[0];
    addTube(THREE, group, [
      tailBase.clone(),
      tailBase.clone().add(new THREE.Vector3(1.1, -0.55, 0.45)),
      tailBase.clone().add(new THREE.Vector3(2.2, -0.85, 0.25))
    ], 0.095, matBank.basic, 16);
  }

  group.userData.annotations = [
    { id: 'tx-pol', anchor: [bubbleCenter, 1.35, 0.2], label: isEuk ? 'RNA Pol II (Garra)' : 'RNA Pol + σ⁷⁰', basicLabel: 'RNA Polimerase', colorHex: pal.accent, priority: 1, cameraFocus: { target: [bubbleCenter, 0, 0], radius: 6.2 } },
    { id: 'tx-rna', anchor: rnaPts[rnaPts.length - 1].clone(), label: isEuk ? "Pré-RNAm + Cap 5'" : 'RNAm Bacteriano', basicLabel: 'RNAm Nascente', colorHex: pal.strandLag, priority: 1 },
    ...(isEuk && step >= spliceStep ? [{ id: 'tx-sp', anchor: [bubbleCenter - 2.1, 2.5, 0.4], label: 'Spliceossomo + Lariat', colorHex: '#eab308', priority: 2 }] : [])
  ];
  group.userData.legend = [
    { label: 'DNA Molde', colorHex: pal.strandLead },
    { label: 'RNAm', colorHex: pal.strandLag },
    { label: isEuk ? 'RNA Pol II' : 'RNA Pol', colorHex: pal.accent },
    ...(isEuk ? [{ label: "Cap 5' / Lariat", colorHex: '#eab308' }] : [])
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0.4, 0], radius: 13 },
    { label: 'Bolha & Pol', target: [bubbleCenter, 0, 0], radius: 6.2 },
    ...(isEuk ? [{ label: 'Splicing', target: [bubbleCenter - 2.1, 2.0, 0.3], radius: 5.5, advancedOnly: true }] : [])
  ];

  return group;
}

export function updateTranscription3dFrame(group, dt) {
  if (group?.userData?.lariatGroup) group.userData.lariatGroup.rotation.y += dt * 0.95;
}
