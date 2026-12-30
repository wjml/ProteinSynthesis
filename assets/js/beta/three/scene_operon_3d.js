/**
 * assets/js/beta/three/scene_operon_3d.js
 * Expansão E4: Operons lac & trp em 3D (Bancada Regulação + Atlas Cap. 10):
 * - Modo lac: respeita modo POE (sem spoiler!), suporta todos os 6 genótipos (wt, lacI-, lacIs, oc,
 *   merodiploides F' cis/trans com epissomo F'), tetrâmero LacI em V pinçando laço O1–O3, dímero CAP-cAMP,
 *   exclusão de indutor (EIIA^Glc) e mRNA nascente sem colisão com LacI.
 * - Modo trp: suporta todos os 4 estados (low, medium, high, no_translation) com DNA molde + TrpR +
 *   cauda 3'-UUUUU + grampos 1–2 / 2–3 (antiterminador) / 3–4 (terminador).
 */

import { buildOrganicSurfaceGeometry, addDnaBasePairVisuals } from './mol_primitives_3d.js';
import { buildRnaPolClawGroup, buildRibosomeSculptedGroup } from './mol_choreo_3d.js';

export function getOperon3dTopologyKey(opts = {}) {
  const mode = opts.mode || 'lac';
  const trpMode = opts.trpMode || (opts.trpHigh ? 'high' : 'low');
  return `${mode}|${opts.genotype || 'wt'}|${opts.repressorBound ? 1 : 0}|${opts.capActive ? 1 : 0}|${opts.inducerExclusion ? 1 : 0}|${trpMode}|${opts.poeHidden ? 1 : 0}|${opts.levelPct ?? 0}|${opts.detailLevel || 'intermediate'}`;
}

export function updateOperon3dState(_group, _opts = {}) {
  // Mudanças estruturais usam topologyKey; reservado para futuras atualizações leves
}

export function buildOperon3dScene(THREE, opts = {}, matBank) {
  const {
    mode = 'lac',
    genotype = 'wt',
    repressorBound = true,
    capActive = true,
    inducerExclusion = false,
    trpHigh = false,
    trpMode: rawTrpMode = '',
    poeHidden = false,
    levelPct = 0,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const trpMode = ['low', 'medium', 'high', 'no_translation'].includes(rawTrpMode) ? rawTrpMode : (trpHigh ? 'high' : 'low');

  if (mode === 'trp') {
    // ── OPERON trp: DNA Molde + TrpR + Atenuação em trpL (4 estados reais!) ──
    const isNoTrans = trpMode === 'no_translation';
    const isTerm = trpMode === 'high' || trpMode === 'medium' || isNoTrans;
    const isHigh = trpMode === 'high';

    // Fita dupla helicoidal de DNA molde trpO/trpL abaixo do RNAm
    const dnaY = -1.68;
    const trpDnaN = 24;
    const dnaA = [];
    const dnaB = [];
    const trpPairs = [];
    const trpSeq = 'CGAACTAGTTAACTAGTACGCAAG';
    const trpComp = { A: 'T', T: 'A', C: 'G', G: 'C' };
    for (let i = 0; i < trpDnaN; i++) {
      const u = i / (trpDnaN - 1);
      const x = (u - 0.5) * 9.8;
      const ang = i * 0.62;
      const rDna = 0.24;
      const pA = new THREE.Vector3(x, dnaY + Math.cos(ang) * rDna, -0.2 + Math.sin(ang) * rDna);
      const pB = new THREE.Vector3(x, dnaY + Math.cos(ang + 2.25) * rDna, -0.2 + Math.sin(ang + 2.25) * rDna);
      dnaA.push(pA);
      dnaB.push(pB);
      const b1 = trpSeq[i % trpSeq.length];
      trpPairs.push({ pA, pB, b1, b2: trpComp[b1], isPam: i >= 3 && i <= 7 });
    }
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dnaA), 56, 0.075, 8, false), matBank.backbone),
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(dnaB), 56, 0.075, 8, false), matBank.chains[1])
    );
    addDnaBasePairVisuals(THREE, group, trpPairs, matBank, { detailLevel });

    // Repressor TrpR-Trp acoplado ao operador trpO quando Trp está alto
    if (isHigh) {
      const trpR = new THREE.Mesh(
        buildOrganicSurfaceGeometry(THREE, [{ dir: [-0.6, 0.5, 0], r: 0.55, sharp: 1.8 }, { dir: [0.6, 0.5, 0], r: 0.55, sharp: 1.8 }], 1),
        matBank.makeBioDomainMat(pal.danger, { roughness: 0.36, sheen: 0.44, vertexColors: true, allowClip: false })
      );
      trpR.position.set(-3.4, dnaY + 0.35, -0.1);
      trpR.userData = { pickable: true, pickMeta: { kind: 'trpr', label: 'Repressor TrpR + Triptofano (bloqueia trpO ~70×)', title: 'Complexo TrpR–Trp', subtitle: 'Correpressão transcricional', body: 'O excesso de triptofano ativa o aporrepressor TrpR, que bloqueia o operador trpO (~70×).' } };
      group.add(trpR);
    }

    // Ribossomo 70S (AUSENTE no modo no_translation!)
    let ribo = null;
    if (!isNoTrans) {
      ribo = buildRibosomeSculptedGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
      ribo.scale.setScalar(0.56);
      ribo.position.set(isTerm ? -1.45 : -3.15, -0.30, 0.15);
      ribo.userData.pickable = true;
      ribo.userData.pickMeta = { kind: 'trp_ribo', label: isTerm ? 'Ribossomo 70S avança sobre UGG–UGG' : 'Ribossomo 70S pausado em UGG–UGG (Trp ↓)', title: 'Ribossomo 70S (trpL)', subtitle: 'Sensor de Trp-tRNA^Trp', body: 'A velocidade de tradução dos códons UGG-UGG em trpL define qual grampo de RNA se forma.' };
      group.add(ribo);
    }

    // Fita de mRNA líder trpL dobrando fisicamente
    const mrnaPts = [new THREE.Vector3(-4.6, -0.52, 0.15)];
    if (isNoTrans) {
      // Sem ribossomo: forma grampo 1-2 E grampo terminador 3-4!
      mrnaPts.push(
        new THREE.Vector3(-3.3, -0.50, 0.15),
        new THREE.Vector3(-3.05, 0.95, 0.22),
        new THREE.Vector3(-2.65, 1.32, 0.24),
        new THREE.Vector3(-2.25, 0.95, 0.22),
        new THREE.Vector3(-2.0, -0.50, 0.15),
        new THREE.Vector3(1.1, -0.50, 0.15),
        new THREE.Vector3(1.42, 1.25, 0.22),
        new THREE.Vector3(1.88, 1.72, 0.25),
        new THREE.Vector3(2.34, 1.25, 0.22),
        new THREE.Vector3(2.62, -0.50, 0.15),
        new THREE.Vector3(4.1, -0.72, 0.15)
      );
    } else if (!isTerm) {
      // Grampo 2–3 (antiterminador): arco verde alto em x ≈ 0.55
      mrnaPts.push(
        new THREE.Vector3(-3.0, -0.52, 0.15),
        new THREE.Vector3(-1.5, -0.52, 0.15),
        new THREE.Vector3(-0.2, -0.50, 0.15),
        new THREE.Vector3(0.05, 1.15, 0.25),
        new THREE.Vector3(0.55, 1.58, 0.28),
        new THREE.Vector3(1.05, 1.15, 0.25),
        new THREE.Vector3(1.3, -0.50, 0.15),
        new THREE.Vector3(3.4, -0.52, 0.15),
        new THREE.Vector3(4.7, -0.52, 0.15)
      );
    } else {
      // Grampo 3–4 (terminador GC + poli-U)
      mrnaPts.push(
        new THREE.Vector3(-3.0, -0.52, 0.15),
        new THREE.Vector3(-1.5, -0.52, 0.15),
        new THREE.Vector3(0.2, -0.52, 0.15),
        new THREE.Vector3(1.3, -0.50, 0.15),
        new THREE.Vector3(1.56, 1.25, 0.22),
        new THREE.Vector3(2.00, 1.72, 0.25),
        new THREE.Vector3(2.44, 1.25, 0.22),
        new THREE.Vector3(2.70, -0.50, 0.15),
        new THREE.Vector3(4.2, -0.74, 0.15)
      );
    }
    const stemMat = isTerm ? matBank.hbVal6 : matBank.acMark;
    const mrnaMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mrnaPts), 72, 0.105, 9, false), stemMat);
    mrnaMesh.userData = { pickable: true, pickMeta: { kind: 'trp_stem', label: isTerm ? 'Grampo Terminador 3–4 + 3\'-UUUUU' : 'Grampo Antiterminador 2–3 (trpEDCBA ON)', title: isTerm ? 'Terminador 3–4 (Rho-independente)' : 'Antiterminador 2–3', subtitle: isNoTrans ? 'Sem tradução: 1–2 e 3–4 formados' : `Estado: ${trpMode}`, body: isTerm ? 'O grampo rico em GC seguido de poli-U desestabiliza o híbrido RNA:DNA e derruba a RNA Pol.' : 'Impede a formação do terminador 3–4 permitindo transcrição completa de trpEDCBA.' } };
    group.add(mrnaMesh);

    // Pontes de H nos grampos (incluindo grampo 1–2 em no_translation) + placas GC vs cauda 3'-UUUUU
    const hbGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6);
    hbGeo.rotateZ(Math.PI / 2);
    const stemX = isTerm ? (isNoTrans ? 1.88 : 2.00) : 0.55;
    const gcRingGeo = new THREE.TorusGeometry(0.14, 0.035, 6, 14);
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(hbGeo, matBank.hbondSolid);
      b.position.set(stemX, 0.05 + k * 0.34, 0.24);
      group.add(b);
      if (isTerm && !isBasic) {
        const gcRing = new THREE.Mesh(gcRingGeo, k % 2 === 0 ? (matBank.bases?.G || matBank.chains[0]) : (matBank.bases?.C || matBank.chains[1]));
        gcRing.position.set(stemX - 0.36 + (k % 2) * 0.72, 0.05 + k * 0.34, 0.24);
        gcRing.rotation.y = Math.PI / 2;
        group.add(gcRing);
      }
    }
    if (isNoTrans) {
      const hb12Geo = new THREE.CylinderGeometry(0.028, 0.028, 0.62, 6);
      hb12Geo.rotateZ(Math.PI / 2);
      for (let k = 0; k < 3; k++) {
        const b12 = new THREE.Mesh(hb12Geo, matBank.hbondSolid);
        b12.position.set(-2.65, 0.04 + k * 0.32, 0.22);
        group.add(b12);
      }
    }
    if (isTerm) {
      const uGeo = new THREE.SphereGeometry(0.115, 10, 8);
      for (let u = 0; u < 5; u++) {
        const uDot = new THREE.Mesh(uGeo, matBank.bases?.U || matBank.rnaExon2);
        uDot.position.set(2.88 + u * 0.28, -0.56 - u * 0.04, 0.16);
        group.add(uDot);
      }
    }

    const rnaPol = buildRnaPolClawGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
    rnaPol.scale.setScalar(0.60);
    rnaPol.position.set(isTerm ? 4.35 : 3.95, isTerm ? 0.95 : -0.30, -0.1);
    group.add(rnaPol);
    group.userData.rnaPol = rnaPol;
    group.userData.trpRibo = ribo || null;
    group.userData.hasRibosome = Boolean(ribo);
    group.userData.isTrpMode = true;

  group.userData.annotations = [
      ...(ribo ? [{ id: 'trp-ribo', anchor: ribo, offset: [0, 0.55, 0.15], label: isTerm ? 'Ribossomo Avança (Trp ↑)' : 'Pausa em UGG–UGG (Trp ↓)', basicLabel: 'Ribossomo 70S', subtitle: 'Atenuação traducional', body: isTerm ? 'Com Trp abundante, o ribossomo lê UGG–UGG rapidamente e permite o grampo terminador 3–4.' : 'Com Trp escasso, o ribossomo pausa nos códons UGG favorecendo o antiterminador 2–3.', colorHex: pal.strandLead, priority: 1 }]
        : [{ id: 'trp-notr', anchor: [-2.65, 1.05, 0.2], label: 'Grampo 1–2 (Sem Ribossomo)', basicLabel: 'Sem Tradução', subtitle: 'Ausência de ribossomo', body: 'Sem acoplamento ribossomal, os segmentos 1–2 e 3–4 pareiam encerrando a transcrição.', colorHex: pal.warn, priority: 1 }]),
      { id: 'trp-stem', anchor: [stemX, 1.25, 0.2], label: isTerm ? "Grampo 3–4 + 3'-UUUUU (Terminador)" : 'Grampo 2–3 (Antiterminador)', basicLabel: isTerm ? 'Grampo de Parada' : 'Grampo Aberto', subtitle: 'Estrutura secundária trpL', body: isTerm ? 'O grampo rico em GC seguido de poli-U desacopla a RNA Polimerase.' : 'O pareamento 2–3 impede a formação do terminador 3–4 permitindo transcrever trpEDCBA.', colorHex: isTerm ? pal.danger : pal.success, priority: 1 },
      ...(isHigh ? [{ id: 'trp-reP', anchor: [-3.4, dnaY + 0.45, 0.1], label: 'TrpR–Trp (trpO OFF)', subtitle: 'Correpressor ativo', body: 'O triptofano ativa o aporrepressor TrpR, que bloqueia o operador trpO.', colorHex: pal.danger, priority: 2 }] : [])
    ];
    group.userData.legend = [
      { label: isNoTrans ? 'Sem Ribossomo' : 'Ribossomo 70S', colorHex: pal.strandLead },
      { label: isTerm ? "Terminador 3–4 + UUUUU" : 'Antiterminador 2–3', colorHex: isTerm ? pal.danger : pal.success },
      { label: 'RNA Pol', colorHex: pal.accent }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 12.2 },
      { label: 'Operon lac', target: [0, 0, 0], radius: 12.2, operonMode: 'lac' },
      { label: 'Operon trp', target: [0, 0, 0], radius: 12.2, operonMode: 'trp' }
    ];
    return group;
  }

  // ── OPERON lac: Modo POE sem spoiler + 6 genótipos + LacI em V + CAP dímero + Epissomo F' ──
  const effRepBound = poeHidden ? false : Boolean(repressorBound);
  const effCapActive = poeHidden ? false : Boolean(capActive);
  const isLacIMinus = genotype === 'lacI-';
  const isOc = genotype === 'oc';
  const isSuperRep = genotype === 'lacIs' || genotype === 'mero_is_trans';
  const isMerodiploid = genotype === 'mero_oc_cis' || genotype === 'mero_is_trans';

  const n = 26;
  const topPts = [];
  const botPts = [];
  const pairsData = [];
  const seq = 'ATGGCCCTGTGGATGCGCCTCCTGCC';
  const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    let cx = (u - 0.5) * 10.6;
    let cy = 0;
    let cz = 0;
    if (effCapActive && i < 8) {
      const f = (8 - i) / 8;
      cy += f * f * 2.05;
      cx += f * 0.85;
    }
    if (effRepBound && i >= 7 && i <= 17) {
      const f = (i - 7) / 10;
      const arch = Math.sin(f * Math.PI);
      cy += arch * 1.95;
      cz += Math.sin(f * Math.PI * 2) * 0.45;
    }
    const ang = i * 0.62;
    const r = 0.48;
    const pA = new THREE.Vector3(cx, cy + Math.cos(ang) * r, cz + Math.sin(ang) * r);
    const pB = new THREE.Vector3(cx, cy + Math.cos(ang + 2.25) * r, cz + Math.sin(ang + 2.25) * r);
    topPts.push(pA);
    botPts.push(pB);
    const b1 = seq[i % seq.length];
    pairsData.push({ pA, pB, b1, b2: COMP[b1], isPam: i >= 10 && i <= 14, isMut: isOc && i >= 11 && i <= 13 });
  }

  group.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topPts), 64, 0.095, 8, false), matBank.backbone),
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botPts), 64, 0.095, 8, false), matBank.chains[1])
  );
  addDnaBasePairVisuals(THREE, group, pairsData, matBank, { detailLevel });

  // Blocos cromáticos sutis diferenciando Promotor (P), Operador (O1/O3) e lacZYA sobre o DNA
  if (!isBasic) {
    const blocks = [
      { i0: 4, i1: 8, hex: pal.basic, op: 0.16 },
      { i0: 10, i1: 14, hex: isOc ? pal.danger : pal.warn, op: 0.20 },
      { i0: 16, i1: 24, hex: pal.success, op: 0.15 }
    ];
    blocks.forEach(({ i0, i1, hex, op }) => {
      const midPts = [];
      for (let k = i0; k <= i1; k++) {
        midPts.push(new THREE.Vector3().addVectors(topPts[k], botPts[k]).multiplyScalar(0.5));
      }
      const collar = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(midPts), 16, 0.56, 10, false),
        matBank.makeEnzymeShell(hex, { opacity: op })
      );
      collar.renderOrder = 2;
      group.add(collar);
    });
  }

  if (poeHidden) {
    // Modo POE aguardando predição do aluno — ZERO spoiler de LacI ou nível %!
    const qPol = buildRnaPolClawGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
    qPol.scale.setScalar(0.65);
    qPol.position.set(-1.5, 0.15, 0);
    group.add(qPol);
    group.userData.poeHidden = true;

  group.userData.annotations = [
      { id: 'op-poe', anchor: qPol, offset: [0, 0.65, 0.15], label: 'Modo POE · Faça sua predição para revelar o estado 3D', basicLabel: 'Preveja o Operon lac', colorHex: pal.warn, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Operon lac (POE)', colorHex: pal.warn },
      { label: 'RNA Pol', colorHex: pal.accent }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 12.2 },
      { label: 'Operon lac', target: [0, 0, 0], radius: 12.2, operonMode: 'lac' },
      { label: 'Operon trp', target: [0, 0, 0], radius: 12.2, operonMode: 'trp' }
    ];
    return group;
  }

  // Dímero CAP-cAMP (2 lóbulos simétricos + 2 esferas cAMP)
  if (effCapActive) {
    const capGrp = new THREE.Group();
    const capMat = matBank.makeBioDomainMat(pal.basic, { roughness: 0.36, sheen: 0.48, vertexColors: true, allowClip: false });
    const lobeGeo = buildOrganicSurfaceGeometry(THREE, [{ dir: [-0.6, 0.5, 0], r: 0.58, sharp: 1.8 }, { dir: [0.6, -0.4, 0], r: 0.55, sharp: 1.8 }], isBasic ? 1 : 2);
    const l1 = new THREE.Mesh(lobeGeo, capMat);
    l1.position.set(-0.36, 0.14, 0);
    const l2 = new THREE.Mesh(lobeGeo, capMat);
    l2.position.set(0.36, -0.14, 0);
    const camp1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), matBank.atpGlow);
    camp1.position.set(-0.32, 0.42, 0.36);
    const camp2 = camp1.clone();
    camp2.position.set(0.32, -0.38, 0.36);
    const capMeta = { kind: 'cap', label: 'Dímero CAP-cAMP (curva DNA ~90° e recruta RNA Pol)', title: 'Ativador CAP-cAMP', subtitle: 'Glicose baixa → cAMP alto', body: 'O dímero CAP ligado a cAMP dobra o DNA em ~90°, facilitando o recrutamento da RNA Polimerase ao promotor.' };
    [l1, l2, camp1, camp2].forEach((m) => { m.userData = { pickable: true, pickMeta: capMeta }; });
    capGrp.add(l1, l2, camp1, camp2);
    capGrp.position.set(-3.45, 0.58, 0.25);
    group.add(capGrp);
  }

  // Tetrâmero Repressor LacI em forma de V (OMITIDO em lacI-!)
  let lacIGroup = null;
  if (!isLacIMinus) {
    lacIGroup = new THREE.Group();
    const lacIMat = matBank.makeBioDomainMat(effRepBound ? pal.danger : pal.muted, { roughness: 0.36, sheen: 0.46, vertexColors: true, allowClip: false });
    const armGeo = buildOrganicSurfaceGeometry(THREE, [{ dir: [0, 0.8, 0], r: 0.55, sharp: 1.8 }, { dir: [0, -0.8, 0], r: 0.52, sharp: 1.8 }], isBasic ? 1 : 2);
    const leftDimer = new THREE.Mesh(armGeo, lacIMat);
    leftDimer.position.set(-0.55, 0.18, 0);
    leftDimer.rotation.z = -0.38;
    const rightDimer = new THREE.Mesh(armGeo, lacIMat);
    rightDimer.position.set(0.55, 0.18, 0);
    rightDimer.rotation.z = 0.38;
    const hinge = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), lacIMat);
    hinge.position.set(0, 0.68, 0);
    const lacMeta = {
      kind: 'laci',
      label: isSuperRep
        ? 'Super-Repressor LacIˢ (insensível à alolactose · trans-dominante)'
        : (isOc ? 'LacI incapaz de ligar ao Operador mutado Oᶜ' : (effRepBound ? 'Tetrâmero LacI em V (pinça laço O1–O3)' : 'LacI + Alolactose (alosteria · liberado do DNA)')),
      title: isSuperRep ? 'Tetrâmero LacIˢ (Super-Repressor)' : 'Tetrâmero LacI (em V)',
      subtitle: effRepBound ? 'Looping O1–O3 bloqueia o promotor' : 'Operador livre para transcrição',
      body: isSuperRep
        ? 'Mutação no sítio da alolactose mantém LacIˢ travado no operador mesmo na presença de lactose.'
        : (effRepBound
          ? 'Os dois dímeros em V de LacI pinçam simultaneamente O1 e O3 formando um laço de DNA.'
          : 'A ligação da alolactose (ou mutação Oᶜ) libera o operador para a RNA Polimerase.')
    };
    [leftDimer, rightDimer, hinge].forEach((m) => { m.userData = { pickable: true, pickMeta: lacMeta }; });
    lacIGroup.add(leftDimer, rightDimer, hinge);
    if (!effRepBound && !isOc) {
      const allo = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), matBank.atpGlow);
      allo.position.set(0.75, 0.25, 0.45);
      lacIGroup.add(allo);
    }
    lacIGroup.position.set(-0.15, effRepBound ? 0.18 : 2.38, effRepBound ? 0.18 : -0.35);
    group.add(lacIGroup);
  }
  group.userData.lacIGroup = lacIGroup;

  // Epissomo F' em merodiploides (mero_oc_cis / mero_is_trans)
  let episomeMesh = null;
  if (isMerodiploid) {
    episomeMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.085, 10, 28),
      matBank.makeBioDomainMat(genotype === 'mero_oc_cis' ? pal.success : pal.danger, { roughness: 0.34, vertexColors: false, allowClip: false })
    );
    episomeMesh.position.set(3.45, 2.15, -0.35);
    episomeMesh.rotation.x = 0.45;
    episomeMesh.userData = {
      pickable: true,
      pickMeta: {
        kind: 'episome_f',
        label: genotype === 'mero_oc_cis' ? "Epissomo F' (Oᶜ atua apenas em cis)" : "Epissomo F' (lacIˢ difunde em trans)",
        title: "Plasmídeo Merodiploide F'",
        subtitle: genotype === 'mero_oc_cis' ? "I⁺OᶜZ⁻ / I⁻O⁺Z⁺ (efeito cis)" : "IˢO⁺Z⁺ / I⁺O⁺Z⁺ (trans-dominante)",
        body: 'Permite testar se elementos regulatórios atuam apenas no mesmo DNA (cis, como Oᶜ) ou por proteínas difusíveis (trans, como LacI).'
      }
    };
    group.add(episomeMesh);
  }
  group.userData.episomeMesh = episomeMesh;

  // RNA Polimerase
  const rnaPol = buildRnaPolClawGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
  rnaPol.scale.setScalar(0.68);
  rnaPol.position.set(effRepBound ? -1.85 : (levelPct >= 50 ? 2.45 : 1.15), 0.15, 0);
  group.add(rnaPol);
  group.userData.rnaPol = rnaPol;
  group.userData.isTranscribing = !effRepBound;

  // Fita nascente de mRNA lacZYA roteada para CIMA-DIREITA (sem colidir com LacI!)
  if (!effRepBound) {
    const mrna = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(rnaPol.position.x + 0.15, 0.35, 0.25),
        new THREE.Vector3(rnaPol.position.x + 1.15, 1.25, 0.55),
        new THREE.Vector3(rnaPol.position.x + 2.25, 1.82, 0.45)
      ]), 24, 0.09, 8, false),
      matBank.rnaExon2
    );
    group.add(mrna);
  }

  // Exclusão de indutor: Permease LacY em arco na membrana + EIIA^Glc bloqueando o canal
  if (inducerExclusion) {
    const eiiaGrp = new THREE.Group();
    const lacYMat = matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.40, sheen: 0.42, vertexColors: false, allowClip: false });
    const lacYArch = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.14, 10, 20, Math.PI), lacYMat);
    lacYArch.position.set(0, -0.18, 0);
    const eiiaMesh = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [
        { dir: [-0.5, 0.4, 0.2], r: 0.36, sharp: 1.8 },
        { dir: [0.5, -0.3, -0.2], r: 0.34, sharp: 1.8 }
      ], isBasic ? 1 : 2),
      matBank.makeBioDomainMat(pal.warn, { roughness: 0.34, sheen: 0.48, vertexColors: true, allowClip: false })
    );
    eiiaMesh.position.set(0, 0.24, 0.08);
    const eiiaMeta = {
      kind: 'eiia_lacy',
      label: 'Exclusão de Indutor: EIIA^Glc bloqueia a permease LacY',
      title: 'EIIA^Glc ⊣ Permease LacY',
      subtitle: 'Glicose alta impede entrada de lactose',
      body: 'Quando há glicose disponível, EIIA^Glc desfosforilada liga-se diretamente à permease LacY na membrana, impedindo a importação de lactose.'
    };
    lacYArch.userData = { pickable: true, pickMeta: eiiaMeta };
    eiiaMesh.userData = { pickable: true, pickMeta: eiiaMeta };
    eiiaGrp.add(lacYArch, eiiaMesh);
    eiiaGrp.position.set(-3.2, -1.35, 0.2);
    group.add(eiiaGrp);
  }

  group.userData.annotations = [
    ...(lacIGroup
      ? [{ id: 'op-laci', anchor: lacIGroup, offset: [0, 0.55, 0], label: isSuperRep ? 'LacIˢ (Bloqueio Trans-Dom.)' : (effRepBound ? 'LacI em V (Laço O1–O3)' : (isOc ? 'Oᶜ Mutado (LacI Livre)' : 'LacI + Alolactose (Livre)')), basicLabel: effRepBound ? 'Bloqueio LacI' : 'LacI Solto', subtitle: 'Repressor lac', body: effRepBound ? 'Tetrâmero LacI bloqueia o operador impedindo o avanço da RNA Polimerase.' : 'Operador livre para transcrição dos genes estruturais lacZYA.', colorHex: effRepBound ? pal.danger : pal.muted, priority: 1 }]
      : [{ id: 'op-laci-miss', anchor: [-0.15, 0.85, 0.2], label: 'lacI⁻ (Repressor Ausente · Constitutivo)', basicLabel: 'Sem Repressor', subtitle: 'Expressão constitutiva', body: 'Sem proteína LacI funcional, o operador permanece desbloqueado.', colorHex: pal.warn, priority: 1 }]),
    { id: 'op-pol', anchor: rnaPol, offset: [0, 0.60, 0], label: effRepBound ? 'RNA Pol (Bloqueada)' : `RNA Pol (${levelPct}% lacZYA)`, basicLabel: 'RNA Polimerase', subtitle: 'Transcrição bacteriana', body: effRepBound ? 'Retida no promotor enquanto o operador estiver ocupado por LacI.' : 'Transcreve o RNAm policistrônico lacZYA (β-galactosidase, permease e transacetilase).', colorHex: pal.accent, priority: 1 },
    ...(effCapActive ? [{ id: 'op-cap', anchor: [-3.45, 1.05, 0.25], label: 'Dímero CAP-cAMP (~90°)', subtitle: 'Ativação catabólica', body: 'Recruta a RNA Polimerase quando a glicose está baixa e cAMP elevado.', colorHex: pal.basic, priority: 2 }] : []),
    ...(inducerExclusion ? [{ id: 'op-eiia', anchor: [-3.2, -0.95, 0.2], label: 'Exclusão de Indutor (EIIA^Glc ⊣ LacY)', subtitle: 'Controle por glicose', body: 'EIIA^Glc bloqueia a permease LacY impedindo a entrada de lactose.', colorHex: pal.warn, priority: 2, minLevel: 'intermediate' }] : []),
    ...(episomeMesh ? [{ id: 'op-f', anchor: episomeMesh, offset: [0, 0.55, 0], label: "Epissomo F' (Merodiploide)", subtitle: 'Teste cis vs trans', body: 'Permite distinguir mutações cis-atuantes (Oᶜ) de fatores trans-difusíveis (LacI).', colorHex: pal.strandLag, priority: 2 }] : [])
  ];
  group.userData.legend = [
    { label: 'CAP-cAMP', colorHex: pal.basic },
    { label: isLacIMinus ? 'lacI⁻ (Ausente)' : 'LacI', colorHex: effRepBound ? pal.danger : pal.muted },
    { label: 'RNA Pol', colorHex: pal.accent },
    { label: isOc ? 'Operador Oᶜ' : 'Operador O', colorHex: pal.warn }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0.3, 0], radius: 12.2 },
    { label: 'Operon lac', target: [0, 0.3, 0], radius: 12.2, operonMode: 'lac' },
    { label: 'Operon trp', target: [0, 0, 0], radius: 12.2, operonMode: 'trp' }
  ];
  return group;
}

export function updateOperon3dFrame(group, dt, now) {
  if (!group?.userData) return;
  const t = (now || 0) * 0.001;
  const safeDt = Math.min(0.05, Number(dt) || 0.016);
  const playing = Boolean(group.userData.playing);
  if (playing) group.userData._animT = (group.userData._animT || 0) + safeDt;
  const pt = group.userData._animT || 0;

  if (group.userData.rnaPol) {
    if (group.userData._basePolX === undefined) group.userData._basePolX = group.userData.rnaPol.position.x;
    if (group.userData.isTranscribing) {
      if (playing) {
        const u = (pt * 0.28) % 1;
        group.userData.rnaPol.position.x = -1.8 + u * 5.2;
        group.userData.rnaPol.position.y = 0.18 + Math.sin(u * Math.PI * 4) * 0.14;
      } else {
        group.userData.rnaPol.position.x = group.userData._basePolX + Math.sin(t * 1.4) * 0.35;
        group.userData.rnaPol.position.y = 0.15 + Math.sin(t * 2.6) * 0.08;
      }
    } else if (playing) {
      // Bloqueada por LacI: aproxima-se do operador e recua suavemente
      const bump = Math.sin(pt * 2.4);
      group.userData.rnaPol.position.x = group.userData._basePolX + Math.max(0, bump) * 0.72;
      group.userData.rnaPol.position.y = 0.15 + Math.abs(bump) * 0.08;
    }
  }
  if (group.userData.isTrpMode && group.userData.trpRibo) {
    if (group.userData._baseRiboX === undefined) group.userData._baseRiboX = group.userData.trpRibo.position.x;
    const amp = playing ? 0.85 : 0.16;
    const freq = playing ? 1.35 : 1.8;
    group.userData.trpRibo.position.x = group.userData._baseRiboX + Math.sin((playing ? pt : t) * freq) * amp;
  }
  if (group.userData.lacIGroup) {
    group.userData.lacIGroup.rotation.y = Math.sin(t * (playing ? 2.4 : 1.4)) * (playing ? 0.18 : 0.10);
  }
}
