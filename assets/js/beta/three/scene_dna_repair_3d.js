/**
 * assets/js/beta/three/scene_dna_repair_3d.js
 * Expansão E5: Reparo de DNA (NER, MMR, BER, HR, NHEJ) & Letalidade Sintética (BRCA1/2 × PARPi) em 3D:
 * - Todas as 5 vias renderizam sua lesão e maquinaria específicas MESMO quando PARPi está ativo!
 * - Diferenciação clínica completa: BRCA⁺/⁺ (wt), Portador BRCA⁺/⁻ (het · janela terapêutica),
 *   BRCA⁻/⁻ sem PARPi (compensado por BER/PARP1) e BRCA⁻/⁻ + PARPi (Letalidade Sintética).
 * - Enzimas avançadas por LOD (XPG/ERCC1, APE1/Pol β, MutLα/EXO1, DNA-PKcs/Ligase IV, dsDNA D-loop HR).
 */

import { buildOrganicSurfaceGeometry, addDnaBasePairVisuals } from './mol_primitives_3d.js';

export function getDnaRepair3dTopologyKey(opts = {}) {
  return `${opts.pathway || 'MMR'}|${opts.brcaStatus || 'wt'}|${opts.parpi ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function updateDnaRepair3dState(_group, _opts = {}) {
  // Mudanças estruturais usam topologyKey
}

export function buildDnaRepair3dScene(THREE, opts = {}, matBank) {
  const {
    pathway = 'MMR',
    brcaStatus = 'wt',
    parpi = false,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const pw = String(pathway || 'MMR').toUpperCase();
  const isHom = brcaStatus === 'hom';
  const isHet = brcaStatus === 'het';
  const isLethal = Boolean(parpi && isHom);

  // 1. Dupla-hélice B-DNA com distorção física específica da lesão!
  const n = 24;
  const dx = 0.46;
  const x0 = -(n - 1) * dx * 0.5;
  const seq = 'ATGGCCCTTTGGATGCGCCTCCTG';
  const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

  const isDsb = pw === 'HR' || pw === 'NHEJ' || isLethal;
  const leftA = []; const leftB = [];
  const rightA = []; const rightB = [];
  const pairsData = [];

  for (let i = 0; i < n; i++) {
    const xBase = x0 + i * dx;
    const isBreakGap = isDsb && (i === 11 || i === 12);
    if (isBreakGap) continue;
    const shiftX = isDsb ? (i < 11 ? -0.55 : 0.55) : 0;
    const x = xBase + shiftX;
    const kinkY = pw === 'NER' ? (1.25 - Math.abs(i - 11.5) * 0.14) : 0;
    const nerBubble = pw === 'NER' && i >= 9 && i <= 14 ? Math.sin(((i - 8.5) / 6) * Math.PI) * 0.52 : 0;
    const bulge = pw === 'MMR' && Math.abs(i - 11.5) < 2.2 ? 0.36 : 0;
    const ang = i * 0.60;
    const r = 0.64 + bulge;
    const pA = new THREE.Vector3(x, Math.cos(ang) * r + kinkY + nerBubble, Math.sin(ang) * r);
    const pB = new THREE.Vector3(x, Math.cos(ang + 2.25) * r + kinkY - nerBubble, Math.sin(ang + 2.25) * r);

    if (i < 11 || !isDsb) { leftA.push(pA); leftB.push(pB); }
    else { rightA.push(pA); rightB.push(pB); }

    const b1 = seq[i % seq.length];
    const isLesion = (i === 11 || i === 12) && !isDsb;
    if (!(pw === 'NER' && i >= 9 && i <= 14)) {
      pairsData.push({ pA, pB, b1, b2: pw === 'MMR' && i === 11 ? 'T' : COMP[b1], isMut: isLesion });
    }
  }

  const addTube = (pts, mat) => {
    if (pts.length >= 2) group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.10, 8, false), mat));
  };
  addTube(leftA, matBank.backbone);
  addTube(leftB, matBank.chains[1]);
  if (isDsb) {
    addTube(rightA, matBank.backbone);
    addTube(rightB, matBank.chains[1]);
  }
  addDnaBasePairVisuals(THREE, group, pairsData, matBank, { detailLevel });

  // 2. Maquinaria Enzimática específica da via (SEMPRE renderizada, sem curto-circuito por parpi!)
  const enzGroup = new THREE.Group();
  enzGroup.userData.animRole = 'repair-enz';
  let mainLabel = 'Complexo de Reparo';
  const subLabel = pw;

  if (pw === 'NER') {
    // Dímero covalente T=T (ciclobutano UV) + XPC/TFIIH + endonucleases XPG & XPF-ERCC1 (advanced)
    const tGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const t1 = new THREE.Mesh(tGeo, matBank.atpGlow);
    t1.position.set(-0.22, 1.38, 0.24);
    const t2 = new THREE.Mesh(tGeo, matBank.atpGlow);
    t2.position.set(0.22, 1.38, 0.24);
    const linkTT = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.20), matBank.hbVal6);
    linkTT.position.set(0, 1.38, 0.24);
    const dimerMeta = { kind: 'uv_dimer', label: 'Dímero Covalente de Timina T=T (UV · dobra 30°)', title: 'Dímero de Pirimidina (CPD)', subtitle: 'Lesão volumosa induzida por UV', body: 'Liga covalentemente duas timinas adjacentes dobrando o B-DNA em ~30° e bloqueando replicação/transcrição.' };
    [t1, t2, linkTT].forEach((m) => { m.userData = { pickable: true, pickMeta: dimerMeta }; });
    const xpc = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [{ dir: [0.9, 0.5, -0.2], r: 1.02, sharp: 1.7 }, { dir: [-0.9, -0.5, -0.2], r: 0.92, sharp: 1.7 }], 2),
      matBank.makeBioDomainMat(pal.accent, { roughness: 0.38, sheen: 0.45, vertexColors: true, allowClip: false })
    );
    xpc.position.set(0, 1.05, -0.55);
    xpc.userData = { pickable: true, pickMeta: { kind: 'xpc', label: 'Complexo XPC–TFIIH (reconhece distorção UV)', title: 'XPC–RAD23B / TFIIH', subtitle: 'Abertura da bolha NER (~24–32 nt)', body: 'XPC detecta a dobra do DNA e recruta a helicase TFIIH (XPB/XPD) para abrir a dupla-hélice.' } };
    enzGroup.add(t1, t2, linkTT, xpc);
    if (isAdv) {
      const pincerGeo = buildOrganicSurfaceGeometry(THREE, [
        { dir: [-0.4, 0.7, 0.2], r: 0.38, sharp: 1.9 },
        { dir: [0.4, -0.6, 0.2], r: 0.36, sharp: 1.9 }
      ], 2);
      const xpf = new THREE.Mesh(pincerGeo, matBank.makeBioDomainMat(pal.warn, { roughness: 0.35, sheen: 0.44, vertexColors: true, allowClip: false }));
      xpf.position.set(-1.68, 1.05, 0.28);
      xpf.userData = { pickable: true, pickMeta: { kind: 'xpf', label: 'Endonuclease XPF–ERCC1 (incisão 5\')', title: 'XPF–ERCC1', subtitle: 'Corte 5\' da bolha NER', body: 'Realiza a incisão a 5\' do dímero UV para excisão do oligonucleotídeo de ~28 nt.' } };
      const xpg = new THREE.Mesh(pincerGeo, matBank.makeBioDomainMat(pal.strandLag, { roughness: 0.35, sheen: 0.44, vertexColors: true, allowClip: false }));
      xpg.position.set(1.68, 1.05, 0.28);
      xpg.rotation.z = Math.PI;
      xpg.userData = { pickable: true, pickMeta: { kind: 'xpg', label: 'Endonuclease XPG (incisão 3\')', title: 'XPG', subtitle: 'Corte 3\' da bolha NER', body: 'Realiza a incisão a 3\' do dímero UV completando a excisão do trecho lesionado.' } };
      enzGroup.add(xpf, xpg);
    }
    mainLabel = 'NER (XPC/TFIIH · Dímero UV T=T)';
  } else if (pw === 'BER') {
    const flipped = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), matBank.hbVal6);
    flipped.position.set(0, 1.25, 0.38);
    flipped.userData = { pickable: true, pickMeta: { kind: '8oxog', label: 'Base Oxidada 8-oxoG (Base Flipping extra-helicoidal)', title: 'Lesão 8-oxoG', subtitle: 'Dano oxidativo (ROS)', body: 'Ejetada para fora da hélice no sítio ativo da DNA glicosilase (OGG1).' } };
    const glyc = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [{ dir: [0, 0.8, 0.2], r: 0.88, sharp: 1.8 }], 2),
      matBank.makeBioDomainMat(pal.success, { roughness: 0.36, sheen: 0.45, vertexColors: true, allowClip: false })
    );
    glyc.position.set(0, 1.45, -0.25);
    glyc.userData = { pickable: true, pickMeta: { kind: 'ogg1', label: 'DNA Glicosilase OGG1 (remove base oxidada)', title: 'DNA Glicosilase (OGG1)', subtitle: 'Primeira etapa do BER', body: 'Cliva a ligação N-glicosídica gerando um sítio abásico (AP) processado por APE1 e Pol β.' } };
    enzGroup.add(flipped, glyc);
    if (isAdv) {
      const polB = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.36, vertexColors: false, allowClip: false }));
      polB.position.set(1.45, 0.72, 0.25);
      polB.userData = { pickable: true, pickMeta: { kind: 'polb', label: 'APE1 + DNA Polimerase β (preenche 1 nt + Ligase III)', title: 'APE1 / Pol β', subtitle: 'Reparo de patch curto (BER)', body: 'APE1 cliva o sítio AP e Pol β reinsere o nucleotídeo correto antes da selagem por XRCC1–LIG3.' } };
      enzGroup.add(polB);
    }
    mainLabel = 'BER (OGG1 Glicosilase · Base Flipping)';
  } else if (pw === 'NHEJ') {
    const kuGeo = new THREE.TorusGeometry(0.82, 0.16, 10, 24);
    const kuMat = matBank.makeBioDomainMat(pal.warn, { roughness: 0.35, sheen: 0.45, vertexColors: false, allowClip: false });
    const kuMeta = { kind: 'ku', label: 'Heterodímero Ku70/Ku80 (protege extremidades DSB)', title: 'Anéis Ku70/Ku80', subtitle: 'Reconhecimento imediato de DSB', body: 'Enlaçam ambas as pontas da quebra dupla e recrutam DNA-PKcs e XRCC4–Ligase IV.' };
    const kuL = new THREE.Mesh(kuGeo, kuMat);
    kuL.rotation.y = Math.PI / 2;
    kuL.position.set(-0.92, 0, 0);
    kuL.userData = { pickable: true, pickMeta: kuMeta };
    const kuR = kuL.clone();
    kuR.position.set(0.92, 0, 0);
    kuR.userData = { pickable: true, pickMeta: kuMeta };
    enzGroup.add(kuL, kuR);
    if (isAdv) {
      const lig4 = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.14, 10, 22, Math.PI * 1.25),
        matBank.makeBioDomainMat(pal.accent, { roughness: 0.36, sheen: 0.44, vertexColors: false, allowClip: false })
      );
      lig4.position.set(0, 0.42, 0.10);
      lig4.rotation.z = -0.38;
      lig4.userData = { pickable: true, pickMeta: { kind: 'lig4', label: 'Complexo XRCC4–XLF–Ligase IV (abraçadeira em C sela DSB)', title: 'DNA Ligase IV', subtitle: 'União direta (propensa a indels)', body: 'Une as extremidades DSB diretamente em G0/G1 sem cromátide-irmã molde.' } };
      enzGroup.add(lig4);
    }
    mainLabel = 'NHEJ (Anéis Ku70/Ku80 · Ligase IV)';
  } else if (pw === 'HR') {
    // Cromátide-irmã molde de FITA DUPLA (dsDNA!) abrindo D-loop + fita invasora 3'-overhang + filamento RAD51/BRCA2
    const sA = [];
    const sB = [];
    for (let k = 0; k < 16; k++) {
      const xS = -4.2 + k * 0.56;
      const dLoopOpen = (!isHom && k >= 6 && k <= 10) ? Math.sin(((k - 5.5) / 5) * Math.PI) * 0.48 : 0;
      sA.push(new THREE.Vector3(xS, -2.05 + Math.cos(k * 0.7) * 0.22 + dLoopOpen, Math.sin(k * 0.7) * 0.22));
      sB.push(new THREE.Vector3(xS, -2.05 + Math.cos(k * 0.7 + 2.2) * 0.22 - dLoopOpen, Math.sin(k * 0.7 + 2.2) * 0.22));
    }
    addTube(sA, matBank.chains[4]);
    addTube(sB, matBank.chains[0]);
    if (!isHom) {
      const invadePts = [
        new THREE.Vector3(-1.15, -0.15, 0.18),
        new THREE.Vector3(-0.72, -0.95, 0.30),
        new THREE.Vector3(-0.18, -1.88, 0.26),
        new THREE.Vector3(0.42, -1.96, 0.22),
        new THREE.Vector3(0.95, -1.82, 0.20)
      ];
      const invadeCurve = new THREE.CatmullRomCurve3(invadePts);
      const invadeStrand = new THREE.Mesh(new THREE.TubeGeometry(invadeCurve, 28, 0.082, 8, false), matBank.chains[1]);
      enzGroup.add(invadeStrand);

      const radGeo = buildOrganicSurfaceGeometry(THREE, [{ dir: [0, 0.7, 0.2], r: 0.26, sharp: 1.8 }, { dir: [0, -0.7, -0.2], r: 0.24, sharp: 1.8 }], 1);
      const radMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.36, sheen: 0.44, vertexColors: true, allowClip: false });
      const radMeta = { kind: 'rad51', label: 'Filamento BRCA2 / RAD51 (invasão 3\'-overhang no D-loop)', title: 'BRCA2 / RAD51 (HR)', subtitle: isHet ? 'Portador BRCA⁺/⁻ · alelo selvagem preserva HR' : 'Recombinação Homóloga ativa', body: 'Envolve a fita simples 3\'-overhang promovendo invasão na cromátide-irmã (D-loop) para reparo sem erro.' };
      for (let k = 0; k < 6; k++) {
        const pt = invadeCurve.getPoint(k / 5);
        const m = new THREE.Mesh(radGeo, radMat);
        m.position.copy(pt).add(new THREE.Vector3(Math.cos(k * 1.4) * 0.12, 0.08, Math.sin(k * 1.4) * 0.12));
        m.userData = { pickable: true, pickMeta: radMeta };
        enzGroup.add(m);
      }
    }
    mainLabel = isHom
      ? (parpi ? 'Letalidade Sintética (PARPi + BRCA⁻/⁻)' : 'BRCA⁻/⁻ sem PARPi (HR Inativa · BER Compensa)')
      : (isHet ? 'HR Ativa · Portador BRCA⁺/⁻ (Janela Terapêutica)' : 'HR (BRCA2/RAD51 · Invasão D-Loop)');
  } else {
    // MMR: Anel MutSα + MutLα/EXO1 (advanced)
    const mutS = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.24, 12, 28), matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.36, sheen: 0.48, vertexColors: false, allowClip: false }));
    mutS.rotation.y = Math.PI / 2;
    mutS.userData = { pickable: true, pickMeta: { kind: 'muts', label: 'Complexo MutSα (MSH2–MSH6 · reconhece mismatch G·T)', title: 'MutSα (MSH2–MSH6)', subtitle: 'Reparo de Pareamento Incorreto', body: 'Abraça o DNA detectando distorções de mismatches e pequenas alças de inserção/deleção.' } };
    enzGroup.add(mutS);
    if (isAdv) {
      const exo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), matBank.makeBioDomainMat(pal.accent, { roughness: 0.35, vertexColors: false, allowClip: false }));
      exo.position.set(1.55, 0.68, 0.25);
      exo.userData = { pickable: true, pickMeta: { kind: 'mutl_exo1', label: 'MutLα (MLH1–PMS2) + Exonuclease EXO1', title: 'MutLα / EXO1', subtitle: 'Excisão da fita recém-sintetizada', body: 'Remove o segmento contendo o erro na fita-filha para ressintese fiel pela Pol δ.' } };
      enzGroup.add(exo);
    }
    mainLabel = 'MMR (MutSα/MutLα · Mismatch G·T)';
  }

  // 3. Módulo PARP1-Trapping + Olaparibe (sobreposto sem apagar a via selecionada!)
  let parpMesh = null;
  if (parpi) {
    const parpGrp = new THREE.Group();
    const parp = new THREE.Mesh(
      buildOrganicSurfaceGeometry(THREE, [
        { dir: [0.8, 0.6, 0], r: 0.78, sharp: 1.8 },
        { dir: [-0.8, -0.5, 0.2], r: 0.72, sharp: 1.8 }
      ], isBasic ? 1 : 2),
      matBank.makeBioDomainMat(isLethal ? pal.danger : pal.warn, { roughness: 0.34, sheen: 0.48, vertexColors: true, allowClip: false })
    );
    const parpSub = isLethal
      ? 'Letalidade Sintética (BRCA⁻/⁻ · Morte Tumoral)'
      : (isHet ? 'Janela Terapêutica (BRCA⁺/⁻ Preservada por HR)' : 'Célula Normal BRCA⁺/⁺ Resgatada por HR');
    parp.userData = {
      pickable: true,
      pickMeta: {
        kind: 'parp',
        label: `PARP1-Trapping (Olaparibe) · ${parpSub}`,
        title: 'PARP1-Trapping (PARPi)',
        subtitle: parpSub,
        body: 'O inibidor aprisiona PARP1 em SSBs gerando DSBs na replicação; células com HR íntegra (BRCA⁺/⁺ ou BRCA⁺/⁻) sobrevivem, enquanto tumores BRCA⁻/⁻ sofrem morte celular.'
      }
    };
    // Ligante Olaparibe (2 anéis aromáticos fundidos) encaixado no bolso catalítico de PARP1
    const drugGrp = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(0.16, 0.045, 8, 12);
    const r1 = new THREE.Mesh(ringGeo, matBank.atpGlow);
    const r2 = new THREE.Mesh(ringGeo, matBank.atpGlow);
    r2.position.set(0.24, 0.08, 0.04);
    r1.userData = parp.userData;
    r2.userData = parp.userData;
    drugGrp.add(r1, r2);
    drugGrp.position.set(0.38, 0.54, 0.62);
    parpGrp.add(parp, drugGrp);
    // Posiciona PARP1 à esquerda da lesão quando outra via (NER/BER/MMR/NHEJ) ocupa o centro, ou no centro em HR/Lethal
    parpGrp.position.set(pw === 'HR' || isLethal ? 0 : -2.45, 0.42, 0.38);
    if (isLethal) {
      const lethalRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.085, 10, 28), matBank.hbVal6);
      parpGrp.add(lethalRing);
    }
    enzGroup.add(parpGrp);
    parpMesh = parpGrp;
    if (pw !== 'HR') {
      mainLabel = isLethal
        ? `${pw} + Letalidade Sintética (PARPi + BRCA⁻/⁻)`
        : (isHet ? `${pw} + PARPi (BRCA⁺/⁻ Preservada)` : `${pw} + PARP1-Trapping (HR Resgata)`);
    }
  }

  group.add(enzGroup);
  group.userData.pathway = pw;
  group.userData.parpMesh = parpMesh;
  group.userData.annotations = [
    { id: 'rep-main', anchor: enzGroup, offset: [0, pw === 'HR' ? -0.35 : 0.75, 0.2], label: mainLabel, basicLabel: subLabel, subtitle: `Via ${pw}`, body: isLethal ? 'Inibição de PARP1 em células BRCA⁻/⁻ bloqueia o reparo de SSBs causando colapso letal na forquilha.' : `Complexo enzimático da via ${pw} atuando diretamente sobre o sítio da lesão no DNA.`, colorHex: isLethal ? pal.danger : pal.accent, priority: 1 },
    { id: 'rep-dna', anchor: [-2.8, -0.55, 0.2], label: isDsb ? 'Quebra Dupla (DSB)' : 'B-DNA com Lesão', basicLabel: 'DNA Lesionado', subtitle: 'Dupla-hélice alvo', body: isDsb ? 'Ruptura simultânea das duas fitas exigindo NHEJ ou Recombinação Homóloga (HR).' : 'Dano em fita simples ou malpareamento reconhecido pelas enzimas de reparo.', colorHex: pal.strandLead, priority: 1 },
    ...(parpMesh && pw !== 'HR' ? [{ id: 'rep-parp', anchor: parpMesh, offset: [0, 0.55, 0], label: isLethal ? 'PARP1 Presa (Letal!)' : 'PARP1-Trapping', subtitle: 'Inibidor de PARP1', body: 'O inibidor aprisiona PARP1 sobre a quebra de fita simples impedindo a conclusão do reparo BER.', colorHex: isLethal ? pal.danger : pal.warn, priority: 2 }] : [])
  ];
  group.userData.legend = [
    { label: 'B-DNA', colorHex: pal.strandLead },
    { label: isLethal ? 'PARPi + BRCA⁻/⁻' : pw, colorHex: isLethal ? pal.danger : pal.accent },
    { label: isHet ? 'BRCA⁺/⁻ (Janela)' : 'Lesão', colorHex: isHet ? pal.success : pal.danger }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 11.8 },
    { label: 'Lesão / Sítio Ativo', target: [0, 0.4, 0.2], radius: 5.8 }
  ];
  return group;
}

export function updateDnaRepair3dFrame(group, dt, now) {
  if (!group?.userData) return;
  const t = (now || 0) * 0.001;
  const safeDt = Math.min(0.05, Number(dt) || 0.016);
  const playing = Boolean(group.userData.playing);
  if (playing) group.userData._animT = (group.userData._animT || 0) + safeDt;
  const pt = group.userData._animT || 0;
  const pw = group.userData.pathway || 'MMR';

  group.children.forEach((c) => {
    if (c.userData?.animRole === 'repair-enz') {
      if (playing) {
        // Coreografia contínua 60fps específica da via ativa (varredura, excisão, ponte DSB ou invasão HR)
        const scanAmp = (pw === 'MMR' || pw === 'NER') ? 1.15 : (pw === 'HR' ? 0.65 : 0.42);
        c.position.x = Math.sin(pt * 1.35) * scanAmp;
        c.position.y = Math.sin(pt * 2.7) * 0.22;
        c.rotation.z = Math.sin(pt * 1.8) * 0.11;
      } else {
        c.position.y = Math.sin(t * 2.2) * 0.09;
        c.rotation.z = Math.sin(t * 1.4) * 0.04;
      }
    }
  });
  if (group.userData.parpMesh) {
    group.userData.parpMesh.rotation.y = Math.sin((playing ? pt : t) * (playing ? 3.2 : 2.0)) * (playing ? 0.28 : 0.14);
    group.userData.parpMesh.scale.setScalar(1 + Math.sin((playing ? pt : t) * 4.0) * (playing ? 0.08 : 0.03));
  }
}
