/**
 * assets/js/beta/three/scene_dogma_3d.js
 * Palco 3D Cinematográfico do Dogma Central Contínuo (v169 — Filme Molecular em 5 Atos):
 * - Palco único centrado em [0,0,0] onde as MESMAS moléculas Hero atravessam todo o filme:
 *   Hero B-DNA (Atos 1–2) -> Hero RNAm nascendo da Pol II, sofrendo Splicing/Cap/Poli-A (Ato 2),
 *   atravessando fisicamente o Poro Nuclear NPC (Ato 3) e deslizando no Ribossomo (Ato 4) ->
 *   Hero Polipeptídeo emergindo do túnel ribossomal (Ato 4) e dobrando-se continuamente 1ª->4ª (Ato 5).
 * - Enzimas (Helicase, DNA Pol, Topo, RNA Pol II, snRNPs, NPC, Ribossomo 60S/40S, tRNAs)
 *   entram em cena somente quando biologicamente pertinentes e saem suavemente ao concluir.
 * - Zero rebuilds em Play/scrubber: toda atualização ocorre in-place em updateDogma3dState/Frame.
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import {
  buildBishopRibbonGeometry,
  updateBishopRibbonInPlace,
  buildOrganicSurfaceGeometry,
  buildPorphyrinHemeGroup,
  buildTrnaLShape
} from './mol_primitives_3d.js';
import {
  clamp,
  smoothstep,
  remap,
  applyActorPresence,
  updateCurveTubeGeometry,
  collectDnaPairInstances,
  flushDnaPairInstances,
  buildHelicaseRingGroup,
  buildTopoisomeraseGroup,
  buildDnaPolHandGroup,
  buildRnaPolClawGroup,
  buildRibosomeSculptedGroup
} from './mol_choreo_3d.js';

const SEQ_DNA = 'ATGGCCCTGTGGATGCGCCTCC';
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function getDogma3dCameraTarget(phaseIdx = 0) {
  const idx = clamp(Number(phaseIdx) || 0, 0, 4);
  return (idx - 2) * 0.25;
}

export function getDogma3dTopologyKey(opts = {}) {
  const dnaSeq = (String(opts.dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || SEQ_DNA).slice(0, 24);
  return `${dnaSeq}|${opts.isEuk ? 1 : 0}|${opts.showRt ? 1 : 0}|${opts.isSickle ? 1 : 0}|${opts.quaternaryKind || 'dimer'}|${opts.mutIdx ?? -1}|${opts.detailLevel || 'intermediate'}`;
}

export function buildDogma3dScene(THREE, opts = {}, matBank) {
  const {
    progress = 0,
    phaseIdx = 0,
    isEuk = true,
    showRt = false,
    isSickle = false,
    dna = '',
    residues = null,
    ss = null,
    mutIdx = -1,
    mutAaIdx = -1,
    quaternaryKind = 'dimer',
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const pool = getMolGeomPool(THREE);
  const activeDna = (String(dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || SEQ_DNA).slice(0, 24);

  // ── 1. HERO B-DNA (Atos 1 e 2, sai suavemente à esquerda no Ato 3) ────────
  const heroDna = new THREE.Group();
  const dnaN = Math.max(12, Math.min(24, activeDna.length));
  const dnaTopTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.backbone);
  const dnaBotTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[1]);
  const leadSynthTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[0]);
  const lagSynthTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[2]);
  heroDna.add(dnaTopTube, dnaBotTube, leadSynthTube, lagSynthTube);

  const plateMat = matBank.basePlate || new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
    color: 0xffffff,
    roughness: 0.26,
    metalness: 0.06
  });
  const purInst = new THREE.InstancedMesh(pool.purinePlate, plateMat, dnaN);
  const pyrInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, dnaN);
  const hbInst = !isBasic ? new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, dnaN * 3) : null;
  const poInst = isAdv ? new THREE.InstancedMesh(pool.sphereLow, matBank.phosphate, dnaN * 2) : null;
  const baseColMap = {
    A: new THREE.Color(pal.baseA || pal.basic),
    T: new THREE.Color(pal.baseT || pal.apolar),
    C: new THREE.Color(pal.baseC || pal.success),
    G: new THREE.Color(pal.baseG || pal.acid)
  };
  const mutCol = new THREE.Color(pal.danger);
  heroDna.add(purInst, pyrInst);
  if (hbInst) heroDna.add(hbInst);
  if (poInst) heroDna.add(poInst);
  group.add(heroDna);

  // ── 2. ENZIMAS DO ATO 1 (Replicação: Helicase + DNA Pol + Topo + dNTPs) ───
  const helicase = buildHelicaseRingGroup(THREE, matBank, { isEuk, detailLevel });
  const dnaPol = buildDnaPolHandGroup(THREE, matBank, { isEuk, detailLevel });
  const topo = buildTopoisomeraseGroup(THREE, matBank, { isEuk, detailLevel });
  const dntpDots = [];
  for (let k = 0; k < 4; k++) {
    const d = new THREE.Mesh(pool.sphereLow, matBank.chains[k % matBank.chains.length]);
    d.scale.setScalar(0.14);
    d.visible = false;
    group.add(d);
    dntpDots.push(d);
  }
  group.add(helicase, dnaPol, topo);

  // ── 3. ENZIMAS DO ATO 2 (RNA Pol II Garra + snRNPs + Lariat + RT opcional) ─
  const rnaPol = buildRnaPolClawGroup(THREE, matBank, { isEuk, detailLevel });
  group.add(rnaPol);

  const spliceGroup = new THREE.Group();
  const lariatTube = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 10, 26), matBank.rnaIntron);
  spliceGroup.add(lariatTube);
  if (!isBasic) {
    for (let u = 0; u < 5; u++) {
      const a = (u / 5) * Math.PI * 2;
      const sn = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), matBank.chains[u % matBank.chains.length]);
      sn.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.30, Math.sin(a * 2) * 0.22);
      sn.userData = { pickable: true, pickMeta: { phase: 1, label: 'Spliceossomo (snRNPs U1–U6) + Laço Lariat' } };
      spliceGroup.add(sn);
    }
  }
  spliceGroup.visible = false;
  group.add(spliceGroup);

  let rtArc = null;
  if (showRt) {
    rtArc = new THREE.Group();
    const rtPts = [
      new THREE.Vector3(1.5, -0.7, 0.4),
      new THREE.Vector3(0, -1.75, 0.65),
      new THREE.Vector3(-1.5, -0.7, 0.4)
    ];
    rtArc.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rtPts), 24, 0.08, 8, false), matBank.hbVal6));
    const rtBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 14, 12),
      matBank.makeBioDomainMat(pal.danger, { roughness: 0.36, sheen: 0.48, vertexColors: false })
    );
    rtBody.scale.set(1.25, 0.85, 0.85);
    rtBody.position.set(0, -1.52, 0.58);
    rtBody.userData = { pickable: true, pickMeta: { phase: 1, label: 'Transcriptase Reversa (RNA → cDNA)' } };
    rtArc.add(rtBody);
    rtArc.visible = false;
    group.add(rtArc);
  }

  // ── 4. HERO RNAm (nasce no Ato 2, cruza NPC no Ato 3, traduz no Ato 4) ────
  const heroMrna = new THREE.Group();
  const mrnaExon1Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon1);
  const mrnaIntronTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaIntron);
  const mrnaExon2Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon2);
  const mrnaCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), matBank.atpGlow);
  mrnaCap.userData = { pickable: true, pickMeta: { phase: 1, label: "Cap 5' (7-metilguanosina · m⁷G)" } };
  const mrnaPolyA = new THREE.Mesh(new THREE.BufferGeometry(), matBank.basic);
  const mrnaCodonInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, 18);
  for (let k = 0; k < 18; k++) {
    const c = [pal.baseA || pal.basic, pal.baseU || pal.strandLag, pal.baseC || pal.success, pal.baseG || pal.acid][k % 4];
    mrnaCodonInst.setColorAt(k, new THREE.Color(c));
  }
  if (mrnaCodonInst.instanceColor) mrnaCodonInst.instanceColor.needsUpdate = true;
  heroMrna.add(mrnaExon1Tube, mrnaIntronTube, mrnaExon2Tube, mrnaCap, mrnaPolyA, mrnaCodonInst);
  heroMrna.visible = false;
  group.add(heroMrna);

  // ── 5. ATO 3: Envelope Nuclear Anular Curvo (dupla membrana perfurada) + NPC ──
  const npcGroup = new THREE.Group();
  let npcRing = null;
  if (isEuk) {
    if (!isBasic) {
      // Dupla membrana nuclear anular envolvendo o NPC (zero quinas quadradas cortando o palco!)
      const outerMem = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.88, 12, 36),
        matBank.makeEnzymeShell(pal.strandLead, { rimHex: pal.iridescentEnd, opacity: 0.14 })
      );
      outerMem.rotation.y = Math.PI / 2;
      outerMem.scale.set(1.0, 1.0, 0.16);
      outerMem.renderOrder = 1;
      npcGroup.add(outerMem);
    }
    npcRing = new THREE.Group();
    const poreSubGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const poreMat = matBank.makeBioDomainMat(pal.success, { roughness: 0.36, sheen: 0.45, vertexColors: false });
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const sub = new THREE.Mesh(poreSubGeo, poreMat);
      sub.position.set(0, Math.cos(a) * 1.15, Math.sin(a) * 1.15);
      sub.userData = { pickable: true, pickMeta: { phase: 2, label: '3. Poro Nuclear (NPC · 8 subunidades + Cesta)' } };
      npcRing.add(sub);
      if (!isBasic) {
        const bsk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
          sub.position.clone(),
          new THREE.Vector3(-0.85, Math.cos(a) * 0.68, Math.sin(a) * 0.68)
        ]), 6, 0.036, 6, false), poreMat);
        const fil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
          sub.position.clone(),
          new THREE.Vector3(0.72, Math.cos(a) * 1.38, Math.sin(a) * 1.38)
        ]), 6, 0.030, 6, false), poreMat);
        npcRing.add(bsk, fil);
      }
    }
    const poreTorus = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 10, 28), poreMat);
    poreTorus.rotation.y = Math.PI / 2;
    npcRing.add(poreTorus);
    npcGroup.add(npcRing);
  }
  const mrnaPulse = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matBank.atpGlow);
  npcGroup.add(mrnaPulse);
  npcGroup.visible = false;
  group.add(npcGroup);

  // ── 6. ATO 4: Ribossomo 80S/70S Esculpido + 3 tRNAs em L Animados ─────────
  const riboGroup = buildRibosomeSculptedGroup(THREE, matBank, { isEuk, detailLevel });
  const trnaPool = [];
  const trnaColors = [matBank.backbone, matBank.chains[0], matBank.chains[1]];
  const trnaAccents = [matBank.coil, matBank.disulfide, matBank.hbVal6];
  for (let i = 0; i < 3; i++) {
    const t = buildTrnaLShape(THREE, trnaColors[i], {
      accentMat: trnaAccents[i],
      baseMats: [matBank.basic, matBank.apolar, matBank.polar],
      detailLevel,
      scale: 0.96
    });
    const aa = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), matBank.chains[(i + 2) % matBank.chains.length]);
    aa.position.set(0.78, 0.78, 0);
    t.add(aa);
    t.userData.aaMesh = aa;
    t.visible = false;
    riboGroup.add(t);
    trnaPool.push(t);
  }
  riboGroup.visible = false;
  group.add(riboGroup);

  // Segundo Ribossomo 70S no modo Procarioto (Polissomo acoplado à transcrição!)
  let prokTwinRibo = null;
  if (!isEuk) {
    prokTwinRibo = buildRibosomeSculptedGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
    prokTwinRibo.scale.setScalar(0.76);
    prokTwinRibo.visible = false;
    group.add(prokTwinRibo);
  }

  // ── 7. HERO POLIPEPTÍDEO (emerge do Ribossomo no Ato 4 -> dobra 1ª-4ª no Ato 5) ──
  const heroPeptide = new THREE.Group();
  const pepRibbon = new THREE.Mesh(new THREE.BufferGeometry(), matBank.vertexRibbon);
  const pepBeads = [];
  const pepN = 20;
  for (let i = 0; i < pepN; i++) {
    const resObj = Array.isArray(residues) && residues.length ? residues[i % residues.length] : null;
    const bMat = resObj ? matBank.chemForType(resObj.type) : matBank.chains[i % 4];
    const b = new THREE.Mesh(pool.sphereLow, bMat);
    b.scale.setScalar(0.16);
    b.visible = false;
    heroPeptide.add(b);
    pepBeads.push(b);
  }
  const partnerSub = new THREE.Mesh(new THREE.BufferGeometry(), matBank.vertexRibbon);
  partnerSub.visible = false;
  const pepHbInst = !isBasic ? new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, 12) : null;
  if (pepHbInst) pepHbInst.visible = false;
  const cryoShell = new THREE.Mesh(
    buildOrganicSurfaceGeometry(THREE, [
      { dir: [-0.8, 0.5, 0.3], r: 1.15, sharp: 1.7 },
      { dir: [0.9, -0.4, 0.2], r: 1.10, sharp: 1.8 },
      { dir: [0, 0.7, -0.7], r: 1.05, sharp: 1.7 }
    ], isBasic ? 2 : 3),
    matBank.makeEnzymeShell(isSickle ? pal.danger : pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.14, vertexColors: true })
  );
  cryoShell.scale.set(1.45, 1.38, 1.12);
  cryoShell.renderOrder = 2;
  cryoShell.visible = false;

  // Tetrâmero α₂β₂ com 4 grupos Heme Fe²⁺ para hemoglobina (hba/hbs/isSickle)
  const isHb = isSickle || quaternaryKind === 'hba' || quaternaryKind === 'hbs' || quaternaryKind === 'hemoglobin';
  let hbExtras = null;
  if (isHb) {
    hbExtras = new THREE.Group();
    const hbPositions = [[-1.15, 0.78, 0.42], [1.15, 0.78, -0.42], [-1.15, -0.78, -0.42], [1.15, -0.78, 0.42]];
    for (let h = 0; h < 4; h++) {
      const heme = buildPorphyrinHemeGroup(THREE, matBank, { boundO2: !isSickle, detailLevel: isBasic ? 'basic' : 'intermediate' });
      heme.position.set(hbPositions[h][0], hbPositions[h][1], hbPositions[h][2]);
      heme.scale.setScalar(0.55);
      hbExtras.add(heme);
    }
    hbExtras.visible = false;
    heroPeptide.add(hbExtras);
  }

  const val6Marker = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), isSickle ? matBank.hbVal6 : matBank.hbIron);
  val6Marker.visible = false;
  val6Marker.userData = {
    pickable: true,
    pickMeta: { phase: 4, label: isSickle ? '5. Dobramento · Variante HbS (Val6)' : '5. Dobramento 1ª–4ª · Proteína Nativa' }
  };
  heroPeptide.add(pepRibbon, partnerSub, cryoShell, val6Marker);
  if (pepHbInst) heroPeptide.add(pepHbInst);
  heroPeptide.visible = false;
  group.add(heroPeptide);

  // Marcador discreto no piso abaixo da cena (preserva contrato focusRing sem atravessar membrana/ribossomo)
  const focusRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.032, 8, 32),
    matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.24 })
  );
  focusRing.position.set(0, -2.85, 0);
  focusRing.rotation.x = Math.PI / 2;
  group.add(focusRing);

  group.userData = {
    _THREE: THREE,
    _matBank: matBank,
    isEuk,
    showRt,
    isSickle,
    quaternaryKind,
    detailLevel,
    activeDna,
    mutIdx,
    mutAaIdx,
    ss,
    baseColMap,
    mutCol,
    progress,
    phaseIdx,
    lastPepKey: '',
    fitObject: heroDna,
    focusRing,
    npcRing,
    mrnaPulse,
    supportsCutaway: true,
    cutawayOffset: 0.28,
    actors: {
      heroDna, dnaN, dnaTopTube, dnaBotTube, leadSynthTube, lagSynthTube, purInst, pyrInst, hbInst, poInst,
      helicase, dnaPol, topo, dntpDots,
      rnaPol, spliceGroup, lariatTube, rtArc,
      heroMrna, mrnaExon1Tube, mrnaIntronTube, mrnaExon2Tube, mrnaCap, mrnaPolyA, mrnaCodonInst,
      npcGroup, riboGroup, prokTwinRibo, trnaPool,
      heroPeptide, pepRibbon, pepBeads, pepN, partnerSub, pepHbInst, cryoShell, hbExtras, val6Marker
    },
    annotations: [
      { id: 'dg-1', anchor: heroDna, offset: [-1.4, 1.45, 0.2], label: "1. Replicação (3'→5' / 5'→3')", basicLabel: '1. Replicação', colorHex: pal.strandLead, priority: 1, visibleWhen: () => group.userData.phaseIdx === 0, cameraFocus: { target: [0, 0, 0], radius: 10.5, theta: 0.35, phi: 1.22, dogmaProgress: 12 } },
      { id: 'dg-2', anchor: rnaPol, offset: [0, 1.65, 0.2], label: "2. Transcrição (RNA 5'→3')", basicLabel: '2. Transcrição', colorHex: pal.accent, priority: 1, visibleWhen: () => group.userData.phaseIdx === 1, cameraFocus: { target: [0, 0, 0], radius: 10.5, theta: 0.12, phi: 1.18, dogmaProgress: 38 } },
      { id: 'dg-3', anchor: isEuk ? npcGroup : riboGroup, offset: [0, 1.65, 0.3], label: isEuk ? "3. Poro Nuclear (Cap 5'→3')" : '3. Acoplamento 70S', basicLabel: isEuk ? '3. Poro Nuclear' : '3. Acoplamento 70S', colorHex: pal.success, priority: 1, visibleWhen: () => group.userData.phaseIdx === 2, cameraFocus: { target: [0, 0, 0], radius: 10.2, theta: 0.92, phi: 1.15, dogmaProgress: 58 } },
      { id: 'dg-4', anchor: riboGroup, offset: [0, 2.35, 0.2], label: "4. Tradução (5'→3' · N→C)", basicLabel: '4. Tradução', colorHex: pal.strandLag, priority: 1, visibleWhen: () => group.userData.phaseIdx === 3, cameraFocus: { target: [0, 0.3, 0], radius: 10.4, theta: 0.08, phi: 1.28, dogmaProgress: 74 } },
      { id: 'dg-5', anchor: heroPeptide, offset: [0, 2.15, 0.2], label: isSickle ? '5. Dobramento (HbS Val6)' : '5. Dobramento (N→C · 1ª–4ª)', basicLabel: '5. Dobramento', colorHex: isSickle ? pal.danger : pal.apolar, priority: 1, visibleWhen: () => group.userData.phaseIdx === 4, cameraFocus: { target: [0, 0.2, 0], radius: 9.0, theta: 0.55, phi: 1.10, dogmaProgress: 95 } }
    ],
    legend: [
      { label: 'B-DNA', colorHex: pal.strandLead },
      { label: 'RNAm', colorHex: pal.strandLag },
      { label: 'Enzimas', colorHex: pal.accent },
      { label: 'Proteína', colorHex: pal.apolar }
    ],
    focusPresets: [
      { label: 'Visão Geral', target: [0, 0.2, 0], radius: 11.8, theta: 0.42, phi: 1.24 },
      { label: '1. DNA', target: [0, 0, 0], radius: 9.8, theta: 0.35, phi: 1.22, dogmaProgress: 12 },
      { label: '2. RNA', target: [0, 0.2, 0], radius: 9.8, theta: 0.12, phi: 1.18, dogmaProgress: 38 },
      { label: isEuk ? '3. Poro' : '3. 70S', target: [0, 0, 0], radius: 9.6, theta: 0.92, phi: 1.15, dogmaProgress: 58 },
      { label: '4. Ribossomo', target: [0, 0.4, 0], radius: 9.8, theta: 0.08, phi: 1.28, dogmaProgress: 74 },
      { label: '5. Proteína', target: [0, 0.2, 0], radius: 8.8, theta: 0.55, phi: 1.10, dogmaProgress: 95 }
    ]
  };

  updateDogma3dState(group, opts, THREE, matBank);
  return group;
}

export function updateDogma3dState(group, opts = {}, THREE = null, matBank = null) {
  if (!group?.userData?.actors) return;
  const ud = group.userData;
  const A = ud.actors;
  const p = clamp(Number(opts.progress ?? ud.progress ?? 0), 0, 100);
  const phaseIdx = clamp(Number(opts.phaseIdx ?? (p < 24 ? 0 : (p < 52 ? 1 : (p < 64 ? 2 : (p < 84 ? 3 : 4))))), 0, 4);
  ud.progress = p;
  ud.phaseIdx = phaseIdx;

  const T = THREE || ud._THREE || null;
  const mb = matBank || ud._matBank || null;
  const pal = mb?.palette || { accent: '#0f766e', strandLead: '#0369a1', danger: '#b91c1c' };
  const Vec3 = T?.Vector3 || A.heroDna.position.constructor;
  const Quat = T?.Quaternion || A.heroDna.quaternion.constructor;
  const Mat4 = T?.Matrix4 || A.heroDna.matrix.constructor;
  const Color = T?.Color || null;

  // ── ATO 1 & 2: HERO B-DNA ────────────────────────────────────────────────
  const dnaExit = remap(p, 50, 62);
  applyActorPresence(A.heroDna, 1, dnaExit, { basePos: [0, 0, 0], enterOffset: [0, 0, 0], exitOffset: [-6.5, 0, 0] });

  const replT = remap(p, 5, 22);
  const replClose = remap(p, 22, 26);
  const txBubbleT = remap(p, 27, 45);
  const txOpen = smoothstep(26, 30, p) * (1 - smoothstep(43, 47, p));
  const n = A.dnaN;
  const dx = 0.44;
  const x0 = -(n - 1) * dx * 0.5;
  const forkFloat = replT * (n - 3) * (1 - replClose);
  const bubbleX = -2.4 + txBubbleT * 4.8;
  const forkX = x0 + forkFloat * dx;
  const polX = Math.max(x0 + 0.5, forkX - 1.35);
  const topoX = Math.min(x0 + (n - 1) * dx, forkX + 2.15);

  if (T && A.heroDna.visible) {
    const topPts = [];
    const botPts = [];
    const leadPts = [];
    const lagPts = [];
    const isBasic = ud.detailLevel === 'basic';
    const isAdv = ud.detailLevel === 'advanced';
    const activeDna = ud.activeDna || SEQ_DNA;
    const axisX = new Vec3(1, 0, 0);

    for (let i = 0; i < n; i++) {
      const x = x0 + i * dx;
      const openRepl = p < 26 ? smoothstep(i - 0.8, i + 2.0, forkFloat) * (1 - replClose) : 0;
      const distBub = Math.abs(x - bubbleX);
      const openBub = txOpen > 0.01 && distBub < 1.85 ? Math.cos((distBub / 1.85) * (Math.PI / 2)) * 1.15 * txOpen : 0;
      const ang = i * 0.60;
      const behindPol = openRepl > 0.35 && x < polX - 0.2 ? smoothstep(polX - 0.1, polX - 1.5, x) : 0;
      const rY = openRepl > 0.01 ? (0.72 + openRepl * 1.12) : 0.68;
      // Reenrolamento semiconservativo das 2 duplas-hélices filhas atrás da DNA Pol
      const dAng = i * 0.65;
      const pTop = openRepl > 0.01
        ? new Vec3(x, rY + Math.cos(dAng) * 0.26 * behindPol, Math.sin(dAng) * (0.14 + 0.26 * behindPol))
        : new Vec3(x, Math.cos(ang) * 0.66 + openBub, Math.sin(ang) * (openBub > 0.2 ? 0.22 : 0.66));
      const pBot = openRepl > 0.01
        ? new Vec3(x, -rY + Math.cos(dAng) * 0.26 * behindPol, -Math.sin(dAng) * (0.14 + 0.26 * behindPol))
        : new Vec3(x, Math.cos(ang + 2.25) * 0.66 - openBub, Math.sin(ang + 2.25) * (openBub > 0.2 ? 0.22 : 0.66));
      topPts.push(pTop);
      botPts.push(pBot);

      if (openRepl > 0.35 && p < 25) {
        leadPts.push(new Vec3(x, -rY - Math.cos(dAng) * 0.26 * behindPol + 0.42 * (1 - behindPol), Math.sin(dAng) * 0.26 * behindPol + 0.10));
        if (i < forkFloat - 1.5) lagPts.push(new Vec3(x, rY - Math.cos(dAng) * 0.26 * behindPol - 0.42 * (1 - behindPol), -Math.sin(dAng) * 0.26 * behindPol - 0.10));
      }
    }

    const pairAcc = { pur: [], pyr: [], hb: [], po: [] };
    for (let i = 0; i < n; i++) {
      const x = x0 + i * dx;
      const openRepl = p < 26 ? smoothstep(i - 0.8, i + 2.0, forkFloat) * (1 - replClose) : 0;
      const distBub = Math.abs(x - bubbleX);
      const openBub = txOpen > 0.01 && distBub < 1.85 ? Math.cos((distBub / 1.85) * (Math.PI / 2)) * 1.15 * txOpen : 0;
      if (openRepl < 0.25 && openBub < 0.25) {
        const b1 = activeDna[i % activeDna.length];
        const b2 = COMP[b1] || 'T';
        const isMutHere = Number.isInteger(ud.mutIdx) && ud.mutIdx >= 0 && i === ud.mutIdx;
        collectDnaPairInstances(T, pairAcc, {
          pA: topPts[i],
          pB: botPts[i],
          b1,
          b2,
          axisDir: axisX,
          col1: isMutHere ? ud.mutCol : ud.baseColMap[b1],
          col2: isMutHere ? ud.mutCol : ud.baseColMap[b2],
          isBasic,
          isAdv,
          nextPA: i + 1 < n ? topPts[i + 1] : null,
          nextPB: i + 1 < n ? botPts[i + 1] : null
        });
      }
    }
    flushDnaPairInstances(T, { purInst: A.purInst, pyrInst: A.pyrInst, hbInst: A.hbInst, poInst: A.poInst }, pairAcc);
    updateCurveTubeGeometry(T, A.dnaTopTube, topPts, 0.105, 48, 8);
    updateCurveTubeGeometry(T, A.dnaBotTube, botPts, 0.105, 48, 8);
    updateCurveTubeGeometry(T, A.leadSynthTube, leadPts, 0.095, 24, 7);
    updateCurveTubeGeometry(T, A.lagSynthTube, lagPts, 0.095, 20, 7);
  }

  // Enzimas dos Atos 1 e 2 SEMPRE atualizadas (mesmo quando heroDna.visible === false nos Atos 4-5!)
  const act1Enter = remap(p, 4, 9);
  const act1Exit = remap(p, 21, 25);
  applyActorPresence(A.helicase, act1Enter, act1Exit, { basePos: [forkX, 0, 0], enterOffset: [0, 3.2, 0.6], exitOffset: [0, 3.4, -0.5], baseScale: 0.92 });
  applyActorPresence(A.dnaPol, remap(p, 7, 12), act1Exit, { basePos: [polX, -1.45, 0.22], enterOffset: [-1.5, -2.8, 0.8], exitOffset: [0, -3.2, 0.5], baseScale: 0.95 });
  applyActorPresence(A.topo, remap(p, 6, 11), act1Exit, { basePos: [topoX, 0, 0], enterOffset: [2.4, 2.4, 0], exitOffset: [3.0, 2.2, 0], baseScale: 0.90 });

  const showDntp = p >= 8 && p <= 22;
  A.dntpDots.forEach((d, k) => {
    d.visible = showDntp;
    if (showDntp) {
      const u = ((p * 0.42 + k * 0.25) % 1);
      d.position.set(polX + 1.8 * (1 - u), -1.45 - 1.4 * (1 - u) + Math.sin(u * Math.PI) * 0.45, 0.65 * (1 - u));
    }
  });

  // Em procariotos (isEuk=false), RNA Pol permanece acoplada até p=62 durante acoplamento co-transcricional 70S!
  const pol2Enter = remap(p, 22, 25);
  const pol2Exit = ud.isEuk ? remap(p, 44, 49) : remap(p, 58, 63);
  const pol2X = ud.isEuk ? bubbleX : (p < 46 ? bubbleX : -2.6);
  applyActorPresence(A.rnaPol, pol2Enter, pol2Exit, { basePos: [pol2X, 0, 0], enterOffset: [0, 2.6, 0.5], exitOffset: [2.2, 3.6, -0.6], baseScale: 0.88 });
  if (A.rnaPol.userData.sigmaGroup) {
    applyActorPresence(A.rnaPol.userData.sigmaGroup, pol2Enter, remap(p, 30, 34), { basePos: [0, 0, 0], enterOffset: [0, 1.2, 0], exitOffset: [1.5, 2.5, 0.5] });
  }

  // ── HERO RNAm (nasce em p>=28, cruza NPC em 52..64, traduz em 64..84, sai em 84..90) ──
  const mrnaBorn = remap(p, 28, 42);
  const mrnaExit = remap(p, 84, 90);
  if (T && mrnaBorn > 0.01 && mrnaExit < 0.99) {
    A.heroMrna.visible = true;
    const isTransiting = p >= 48;
    const toLinear = smoothstep(46, 54, p);
    const npcSlide = remap(p, 52, 64);
    const riboSlide = remap(p, 66, 83);
    const bubbleX = -2.4 + txBubbleT * 4.8;
    const pts = [];
    const mCount = Math.max(4, Math.round(4 + mrnaBorn * 14));
    for (let i = 0; i < mCount; i++) {
      const u = i / Math.max(1, mCount - 1);
      // Posição durante síntese na bolha (emerge do sítio ativo para cima-esquerda)
      const synP = new Vec3(
        bubbleX - u * (3.6 * mrnaBorn),
        -0.12 + u * (2.25 * mrnaBorn) + Math.sin(u * Math.PI * 2.5) * 0.18,
        0.22 + Math.cos(u * Math.PI * 2) * 0.22
      );
      // Posição linear atravessando NPC (Ato 3) e canal do Ribossomo (Ato 4):
      // u=1 (Cap 5') SEMPRE à ESQUERDA entrando primeiro (leitura 5'->3'!), u=0 (Poli-A 3') à DIREITA!
      const xShift = isTransiting
        ? (p < 64 ? (-3.8 + npcSlide * 4.2) : (0.8 - riboSlide * 3.8 - mrnaExit * 5.0))
        : 0;
      const linP = new Vec3(
        xShift + (0.5 - u) * 7.8,
        -0.46 + Math.sin(u * Math.PI * 3 + riboSlide * 8) * 0.10,
        0.16
      );
      pts.push(new Vec3().lerpVectors(synP, linP, toLinear));
    }
    const spliced = ud.isEuk && p >= 47;
    if (ud.isEuk && !spliced && pts.length >= 6) {
      const c1 = Math.floor(pts.length * 0.35);
      const c2 = Math.floor(pts.length * 0.68);
      updateCurveTubeGeometry(T, A.mrnaExon1Tube, pts.slice(0, c1 + 1), 0.10, 18, 8);
      updateCurveTubeGeometry(T, A.mrnaIntronTube, pts.slice(c1, c2 + 1), 0.095, 16, 8);
      updateCurveTubeGeometry(T, A.mrnaExon2Tube, pts.slice(c2), 0.10, 18, 8);
    } else {
      updateCurveTubeGeometry(T, A.mrnaExon1Tube, pts, 0.10, 36, 8);
      A.mrnaIntronTube.visible = false;
      A.mrnaExon2Tube.visible = false;
    }

    // Cap 5' (extremidade u=1, à esquerda!) e Cauda Poli-A 3' (extremidade u=0, à direita!)
    const capVis = ud.isEuk && p >= 38 && mrnaExit < 0.95;
    A.mrnaCap.visible = capVis;
    if (capVis) A.mrnaCap.position.copy(pts[pts.length - 1]);

    const polyVis = ud.isEuk && p >= 48 && mrnaExit < 0.95;
    if (polyVis) {
      const p0 = pts[0];
      updateCurveTubeGeometry(T, A.mrnaPolyA, [p0.clone(), p0.clone().add(new Vec3(0.7, -0.10, 0)), p0.clone().add(new Vec3(1.4, -0.06, 0))], 0.09, 10, 7);
    } else {
      A.mrnaPolyA.visible = false;
    }

    // Bases de códon agrupadas visualmente em trincas (placas planares) durante Atos 3 e 4
    const showCodons = toLinear > 0.35;
    A.mrnaCodonInst.visible = showCodons;
    if (showCodons) {
      const mtx = new Mat4();
      const q = new Quat();
      const sc = new Vec3(0.18, 0.24, 0.07);
      const zeroSc = new Vec3(0, 0, 0);
      for (let k = 0; k < 18; k++) {
        const codonGroup = Math.floor(k / 3);
        const inTriplet = k % 3;
        const u = clamp((codonGroup * 3.45 + inTriplet * 0.92) / 21.5, 0, 1);
        const idx = Math.min(pts.length - 1, Math.floor(u * (pts.length - 1)));
        const pt = pts[idx];
        mtx.compose(new Vec3(pt.x + (inTriplet - 1) * 0.06, pt.y + 0.16, pt.z), q, pt ? sc : zeroSc);
        A.mrnaCodonInst.setMatrixAt(k, mtx);
      }
      A.mrnaCodonInst.instanceMatrix.needsUpdate = true;
    }
  } else {
    A.heroMrna.visible = false;
  }

  // Spliceossomo + Lariat (entra 41..45, sai flutuando 48..53)
  if (ud.isEuk) {
    applyActorPresence(A.spliceGroup, remap(p, 41, 45), remap(p, 48, 53), {
      basePos: [-0.8, 1.85, 0.35],
      enterOffset: [0, 2.5, 0.5],
      exitOffset: [-2.2, 3.2, -0.6]
    });
  }
  if (A.rtArc) {
    applyActorPresence(A.rtArc, remap(p, 32, 36), remap(p, 49, 53), {
      basePos: [0, 0, 0],
      enterOffset: [0, -1.6, 0.4],
      exitOffset: [0, -1.8, -0.4]
    });
  }

  // ── ATO 3: ENVELOPE NUCLEAR + NPC (entra 50..54, sai esquerda 62..66) ────
  if (ud.isEuk) {
    applyActorPresence(A.npcGroup, remap(p, 50, 54), remap(p, 62, 66), {
      basePos: [0, 0, 0],
      enterOffset: [4.8, 0, 0],
      exitOffset: [-5.5, 0, 0]
    });
  }

  // ── ATO 4: RIBOSSOMO 80S/70S + tRNAs EM L (entra 62..67 em Euk, ou 50..56 em Prok acoplado!) ─
  const riboEnter = ud.isEuk ? remap(p, 62, 67) : remap(p, 50, 56);
  const riboExit = remap(p, 82, 87);
  const riboBaseX = (!ud.isEuk && p < 64) ? 2.15 : 0;
  const riboPres = applyActorPresence(A.riboGroup, riboEnter, riboExit, {
    basePos: [riboBaseX, 0.1, 0],
    enterOffset: [0, 0, 0],
    exitOffset: [0, 0, 0]
  });
  if (A.prokTwinRibo) {
    applyActorPresence(A.prokTwinRibo, remap(p, 58, 63), riboExit, {
      basePos: [riboBaseX + 3.25, 0.05, -0.2],
      enterOffset: [2.2, 0.8, 0],
      exitOffset: [2.8, 0.6, 0],
      baseScale: 0.76
    });
  }
  if (riboPres > 0.01) {
    // Subunidades 60S e 40S se juntam na entrada e se separam (dissociam!) na saída
    const sep = (1 - smoothstep(0, 1, riboEnter)) * 2.4 + smoothstep(0, 1, riboExit) * 2.8;
    A.riboGroup.userData.largeSub.position.y = 1.38 + sep;
    A.riboGroup.userData.smallSub.position.y = -1.26 - sep * 0.85;

    // Ciclo contínuo dos 3 tRNAs durante tradução (67..82)
    const transPhase = ((p - 67) * 0.35);
    const subF = ((transPhase % 1) + 1) % 1;
    const activeTrans = p >= 66 && p <= 83;
    A.trnaPool.forEach((trna, idx) => {
      trna.visible = activeTrans;
      if (!activeTrans) return;
      if (idx === 2) {
        // Sítio A: entra de cima-direita e transloca para P
        const arrive = smoothstep(0, 0.38, subF);
        const shift = smoothstep(0.65, 1.0, subF);
        trna.position.set(1.38 + (1 - arrive) * 1.9 - shift * 1.45, 0.36 + (1 - arrive) * 1.5, 0.18);
        trna.rotation.y = Math.PI - 0.18;
        trna.userData.aaMesh.visible = subF < 0.56;
      } else if (idx === 1) {
        // Sítio P: transloca para E
        const shift = smoothstep(0.65, 1.0, subF);
        trna.position.set(-0.08 - shift * 1.30, 0.36, 0.18);
        trna.rotation.y = 0;
        trna.userData.aaMesh.visible = true;
      } else {
        // Sítio E: descarregado e ejetado para esquerda
        const eject = smoothstep(0.55, 1.0, subF);
        trna.position.set(-1.38 - eject * 2.3, 0.36 + eject * 0.85, 0.18);
        trna.rotation.y = 0.18 + eject * 0.5;
        trna.userData.aaMesh.visible = false;
      }
    });
  }

  // ── ATO 4->5: HERO POLIPEPTÍDEO (nasce no túnel em 67..84 -> dobra 1ª-4ª em 84..100) ──
  const pepBorn = remap(p, 67, 83);
  if (T && pepBorn > 0.02) {
    A.heroPeptide.visible = true;
    const fold2 = smoothstep(84, 91, p);
    const fold3 = smoothstep(91, 96, p);
    const fold4 = smoothstep(96, 100, p);
    const count = Math.max(4, Math.round(3 + pepBorn * (A.pepN - 3)));
    const pts = [];
    const styles = [];
    const colA = new (Color || T.Color)(ud.isSickle ? pal.danger : pal.accent);
    const colB = new (Color || T.Color)(pal.baseC || pal.strandLead);
    const colMut = new (Color || T.Color)(pal.danger);
    const ssArr = Array.isArray(ud.ss?.states) ? ud.ss.states : null;
    const mutAa = Number.isInteger(ud.mutAaIdx) ? ud.mutAaIdx : -1;
    const hCut = Math.ceil(count * 0.50);
    const bMid = hCut + Math.ceil((count - hCut) * 0.5);

    for (let i = 0; i < count; i++) {
      // 1) Nascente saindo do túnel do Ribossomo
      const pNascent = new Vec3(0.12 + Math.cos(i * 0.85) * 0.22, 1.15 + i * 0.18, 0.08 + Math.sin(i * 0.85) * 0.22);
      // 2) Secundária (α-hélice + hairpin β antiparalelo de 2 fitas com pontes H)
      const ssTag = ssArr?.[i];
      const isHelix = ssTag ? ssTag === 'H' : (i < hCut);
      let pSec;
      if (i < hCut) {
        pSec = new Vec3(-1.42 + Math.cos(i * 1.75) * 0.58, -1.55 + (i / Math.max(1, hCut)) * 3.1, Math.sin(i * 1.75) * 0.58);
      } else if (i < bMid) {
        const f = (i - hCut) / Math.max(1, bMid - hCut - 1);
        pSec = new Vec3(0.45, 1.38 - f * 2.65, (i % 2) ? 0.14 : -0.14);
      } else {
        const f = (i - bMid) / Math.max(1, count - bMid - 1);
        pSec = new Vec3(1.22, -1.25 + f * 2.65, (i % 2) ? -0.14 : 0.14);
      }
      // 3) Terciária (domínio globular α+β suave e contínuo)
      let gx; let gy; let gz;
      if (i < 7) {
        const f = i / 6;
        const a = i * ((2 * Math.PI) / 3.6);
        gx = -1.15 + Math.cos(a) * 0.48;
        gy = -1.35 + f * 2.7;
        gz = 0.42 + Math.sin(a) * 0.48;
      } else if (i < 11) {
        const f = (i - 7) / 3;
        gx = -0.35 + f * 1.25;
        gy = 1.25 - f * 2.5;
        gz = -0.48 + (i % 2 ? 0.12 : -0.12);
      } else if (i < 14) {
        const f = (i - 11) / 2;
        gx = 1.15 - f * 0.85;
        gy = -1.25 + f * 2.5;
        gz = -0.58 + (i % 2 ? -0.12 : 0.12);
      } else {
        const f = (i - 14) / Math.max(1, count - 15);
        const a = (i - 14) * ((2 * Math.PI) / 3.6);
        gx = 1.05 + Math.cos(a) * 0.46;
        gy = 1.15 - f * 2.3;
        gz = 0.48 + Math.sin(a) * 0.46;
      }
      const pTert = new Vec3(gx - fold4 * 1.15, gy, gz);

      const cur = new Vec3().lerpVectors(pNascent, pSec, fold2);
      cur.lerp(pTert, fold3);
      pts.push(cur);

      const isBetaArrowTip = !isHelix && (i === bMid - 1 || i === count - 1);
      const isBetaArrowBase = !isHelix && (i === bMid - 2 || i === count - 2);
      const w = 0.09 + fold2 * (isHelix ? 0.18 : (isBetaArrowTip ? 0.06 : (isBetaArrowBase ? 0.34 : 0.21)));
      const h = 0.09 - fold2 * 0.015;
      const isMutHere = mutAa >= 0 && i === mutAa;
      styles.push({ w, h, flat: fold2 > 0.4 && !isHelix, color: isMutHere ? colMut : (isHelix ? colA : colB) });

      const bead = A.pepBeads[i];
      if (bead) {
        bead.visible = fold2 < 0.65;
        bead.position.copy(cur);
      }
    }
    for (let i = count; i < A.pepN; i++) {
      if (A.pepBeads[i]) A.pepBeads[i].visible = false;
    }

    // Pontes de H do grampo β fechando em zíper com fold2
    if (A.pepHbInst) {
      const showHb = fold2 > 0.35 && fold3 < 0.72 && pts.length > bMid + 1;
      A.pepHbInst.visible = showHb;
      if (showHb) {
        const mtx = new Mat4();
        const zeroSc = new Vec3(0, 0, 0);
        const qId = new Quat();
        const upV = new Vec3(0, 1, 0);
        let used = 0;
        const pairs = Math.min(4, bMid - hCut, count - bMid);
        for (let k = 0; k < pairs && used < A.pepHbInst.count; k++) {
          const p1 = pts[hCut + k];
          const p2 = pts[count - 1 - k];
          if (p1 && p2) {
            placeCylinderMatrix(T, mtx, p1, p2, 0.024);
            A.pepHbInst.setMatrixAt(used++, mtx);
          }
        }
        for (let k = used; k < A.pepHbInst.count; k++) {
          mtx.compose(upV, qId, zeroSc);
          A.pepHbInst.setMatrixAt(k, mtx);
        }
        A.pepHbInst.instanceMatrix.needsUpdate = true;
      }
    }

    // Envelope Cryo-EM Fresnel surgindo suavemente com fold3
    if (A.cryoShell) {
      A.cryoShell.visible = fold3 > 0.25;
      if (A.cryoShell.visible) {
        A.cryoShell.position.set(-fold4 * 1.15, 0, 0);
        if (A.cryoShell.material) A.cryoShell.material.opacity = 0.04 + fold3 * 0.11;
      }
    }
    if (A.hbExtras) {
      A.hbExtras.visible = fold4 > 0.30;
      if (A.hbExtras.visible) A.hbExtras.scale.setScalar(0.55 + fold4 * 0.45);
    }

    const pepKey = `${Math.round(p * 2)}|${count}`;
    if (pts.length >= 2 && pepKey !== ud.lastPepKey) {
      ud.lastPepKey = pepKey;
      const curve = new T.CatmullRomCurve3(pts);
      const segs = Math.min(72, pts.length * 3);
      const sampled = [];
      const sStyles = [];
      for (let s = 0; s <= segs; s++) {
        const uu = s / segs;
        sampled.push(curve.getPoint(uu));
        sStyles.push(styles[Math.min(styles.length - 1, Math.round(uu * (styles.length - 1)))]);
      }
      if (!updateBishopRibbonInPlace(T, A.pepRibbon.geometry, sampled, sStyles, 8)) {
        const nextGeo = buildBishopRibbonGeometry(T, sampled, sStyles, 8);
        if (A.pepRibbon.geometry && !A.pepRibbon.geometry.userData?.pooled) A.pepRibbon.geometry.dispose?.();
        A.pepRibbon.geometry = nextGeo;
      }
      A.pepRibbon.visible = true;

      // Subunidade parceira voando para acoplar na 4ª ordem (apenas em oligômeros reais!)
      const isOligomer = ud.quaternaryKind !== 'monomer' && ud.quaternaryKind !== 'truncated' && ud.quaternaryKind !== 'cftr';
      if (fold4 > 0.04 && isOligomer) {
        const p2Pts = sampled.map((pt) => new Vec3(-pt.x + 1.9 + (1 - fold4) * 3.5, pt.y, -pt.z));
        const p2Styles = sStyles.map((st) => ({ ...st, color: colB }));
        if (!updateBishopRibbonInPlace(T, A.partnerSub.geometry, p2Pts, p2Styles, 8)) {
          const p2Geo = buildBishopRibbonGeometry(T, p2Pts, p2Styles, 8);
          if (A.partnerSub.geometry && !A.partnerSub.geometry.userData?.pooled) A.partnerSub.geometry.dispose?.();
          A.partnerSub.geometry = p2Geo;
        }
        A.partnerSub.visible = true;
      } else {
        A.partnerSub.visible = false;
      }
    }
    A.val6Marker.visible = Boolean(ud.isSickle && fold3 > 0.35);
    if (A.val6Marker.visible) A.val6Marker.position.set(-fold4 * 1.05 + 0.65, 0.25, 0.85);
  } else {
    A.heroPeptide.visible = false;
  }

  // Indicador discreto de palco (preserva contrato focusRing.position.x proporcional ao Ato)
  if (ud.focusRing) {
    ud.focusRing.position.x = (phaseIdx - 2) * 0.45;
  }
}

export function updateDogma3dFrame(group, dt, now) {
  if (!group?.userData?.actors) return;
  const t = (now || 0) * 0.001;
  const A = group.userData.actors;
  if (A.helicase?.visible) A.helicase.rotation.x += dt * 1.65;
  if (A.topo?.visible && A.topo.userData.jawTop) {
    const chomp = Math.sin(t * 4.2) * 0.14;
    A.topo.userData.jawTop.position.y = 0.96 + chomp;
    A.topo.userData.jawBot.position.y = -0.96 - chomp;
  }
  if (A.dnaPol?.visible && A.dnaPol.userData.fingers) {
    A.dnaPol.userData.fingers.rotation.z = Math.sin(t * 5.0) * 0.12;
  }
  if (A.rnaPol?.visible && A.rnaPol.userData.mg) {
    A.rnaPol.userData.mg.scale.setScalar(1 + Math.sin(t * 6.0) * 0.16);
  }
  if (A.spliceGroup?.visible) A.lariatTube.rotation.y += dt * 0.9;
  if (group.userData.npcRing && A.npcGroup?.visible) group.userData.npcRing.rotation.x += dt * 0.28;
  if (group.userData.mrnaPulse && A.npcGroup?.visible) {
    const u = ((now || 0) * 0.00055) % 1;
    group.userData.mrnaPulse.position.set(-1.5 + u * 3.0, -0.46, 0.16);
  }
  if (A.riboGroup?.visible && A.riboGroup.userData.ptc) {
    A.riboGroup.userData.ptc.rotation.z += dt * 1.1;
  }
  if (group.userData.focusRing) group.userData.focusRing.rotation.z += dt * 0.45;
}
