/**
 * assets/js/beta/three/scene_dogma_3d.js
 * Palco 3D Cinematográfico do Dogma Central Contínuo (v189 — 5 Atos de Alta Fidelidade):
 * - Ato 1 (0..24): Replissoma completo (Helicase, Topo, Pol Líder, Pol Tardia + Okazaki + Primers RNA +
 *   Primase + Laço Trombone + SSB + Ligase) gerando 2 duplas-hélices filhas com bases e pontes H completas.
 * - Ato 2 (24..52): Saída limpa do replissoma -> RNA Pol II abre bolha sem colisões -> pré-RNAm com bases
 *   nitrogenadas reais + Cap 5' -> Pol II sai -> Spliceossomo bi-lobado + Lariat em gota + EJC + Poli-A.
 * - Ato 3 (50..64): Partição espacial Núcleo (esq.) | Envelope & Poro Nuclear ESTACIONÁRIO | Citoplasma (dir.),
 *   com o DNA recuando no núcleo e o RNAm atravessando o poro 5'-Cap primeiro rumo ao citoplasma.
 * - Ato 4 (64..84): Ribossomo 80S/70S esculpido no citoplasma com canal de mRNA e tRNAs A/P/E + cadeia
 *   polipeptídica emergindo de forma proeminente acima do túnel de saída.
 * - Ato 5 (84..100): Subunidades liberam para baixo enquanto o MESMO polipeptídeo dobra 1ª->2ª->3ª->4ª.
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
import {
  BDNA_CONST,
  sampleContinuousStrandPoint,
  updateSingleStrandBases,
  buildPrimaseMesh,
  buildLigaseGroup,
  buildSsbTetramers,
  buildCap5Group,
  buildSpliceosomeLariatGroup
} from './mol_dogma_actors_3d.js';

const SEQ_DNA = 'ATGGCCCTGTGGATGCGCCTCC';
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

function polylineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
  return len;
}

function resamplePolylineUniform(T, pts, count) {
  if (!pts || pts.length < 2 || count < 2) return pts || [];
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  const total = cum[cum.length - 1];
  if (total < 1e-4) return [];
  const out = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const target = (k / (count - 1)) * total;
    while (seg < cum.length - 2 && cum[seg + 1] < target) seg++;
    const span = Math.max(1e-6, cum[seg + 1] - cum[seg]);
    const t = clamp((target - cum[seg]) / span, 0, 1);
    out.push(new T.Vector3().lerpVectors(pts[seg], pts[seg + 1], t));
  }
  return out;
}

export function getDogma3dCameraTarget(phaseIdx = 0) {
  const idx = clamp(Number(phaseIdx) || 0, 0, 4);
  if (idx <= 1) return -0.6;
  if (idx === 2) return 0.2;
  return 1.8;
}

export function getDogma3dTopologyKey(opts = {}) {
  const dnaSeq = (String(opts.dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || SEQ_DNA).slice(0, 28);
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
  const activeDna = (String(dna || '').replace(/[^ATCG]/gi, '').toUpperCase() || SEQ_DNA).slice(0, 28);

  // ── 1. HERO B-DNA (Atos 1 e 2; recua para o Núcleo à esquerda no Ato 3) ───
  const heroDna = new THREE.Group();
  const dnaN = Math.max(12, Math.min(28, activeDna.length));
  const dnaTopTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.backbone);
  const dnaBotTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[1]);
  const leadSynthTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[0]);
  const lagSynthTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[2]);
  const tromboneTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.chains[2]);
  const primerTubes = [
    new THREE.Mesh(new THREE.BufferGeometry(), matBank.disulfide),
    new THREE.Mesh(new THREE.BufferGeometry(), matBank.disulfide)
  ];
  heroDna.add(dnaTopTube, dnaBotTube, leadSynthTube, lagSynthTube, tromboneTube, ...primerTubes);

  const plateMat = matBank.basePlate || new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
    color: 0xffffff,
    roughness: 0.26,
    metalness: 0.06
  });
  const purInst = new THREE.InstancedMesh(pool.purinePlate, plateMat, dnaN * 4);
  const pyrInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, dnaN * 4);
  const hbInst = !isBasic ? new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, dnaN * 6) : null;
  const poInst = isAdv ? new THREE.InstancedMesh(pool.sphereLow, matBank.phosphate, dnaN * 2) : null;
  const zeroInitM = new THREE.Matrix4().makeScale(0, 0, 0);
  [purInst, pyrInst, hbInst, poInst].forEach((inst) => {
    if (!inst) return;
    inst.frustumCulled = false;
    for (let i = 0; i < inst.count; i++) inst.setMatrixAt(i, zeroInitM);
    inst.instanceMatrix.needsUpdate = true;
  });
  const baseColMap = {
    A: new THREE.Color(pal.baseA || pal.basic),
    T: new THREE.Color(pal.baseT || pal.apolar),
    U: new THREE.Color(pal.baseU || pal.strandLag),
    C: new THREE.Color(pal.baseC || pal.success),
    G: new THREE.Color(pal.baseG || pal.acid)
  };
  const mutCol = new THREE.Color(pal.danger);
  heroDna.add(purInst, pyrInst);
  if (hbInst) heroDna.add(hbInst);
  if (poInst) heroDna.add(poInst);
  group.add(heroDna);

  // ── 2. ENZIMAS DO ATO 1 (Replissoma completo: Helicase, Pol Líder, Pol Tardia, Primase, SSB, Ligase, Topo) ─
  const helicase = buildHelicaseRingGroup(THREE, matBank, { isEuk, detailLevel });
  const dnaPol = buildDnaPolHandGroup(THREE, matBank, { isEuk, isLagging: false, detailLevel });
  const dnaPolLag = buildDnaPolHandGroup(THREE, matBank, { isEuk, isLagging: true, detailLevel });
  const topo = buildTopoisomeraseGroup(THREE, matBank, { isEuk, detailLevel });
  const primase = buildPrimaseMesh(THREE, matBank, { isEuk, isBasic });
  const ligase = buildLigaseGroup(THREE, matBank, pool);
  const ssbMeshes = !isBasic ? buildSsbTetramers(THREE, matBank, { isEuk, count: 3 }) : [];
  const dntpDots = [];
  for (let k = 0; k < 4; k++) {
    const d = new THREE.Mesh(pool.sphereLow, matBank.chains[k % matBank.chains.length]);
    d.scale.setScalar(0.13);
    d.visible = false;
    group.add(d);
    dntpDots.push(d);
  }
  group.add(helicase, dnaPol, dnaPolLag, topo, primase, ligase, ...ssbMeshes);

  // ── 3. ENZIMAS DO ATO 2 (RNA Pol II Garra + Spliceossomo Bi-lobado + Lariat em Gota + RT opcional) ─
  const rnaPol = buildRnaPolClawGroup(THREE, matBank, { isEuk, detailLevel });
  group.add(rnaPol);

  const spliceGroup = buildSpliceosomeLariatGroup(THREE, matBank, pool, { altSplice: false, isBasic });
  const lariatTube = spliceGroup.userData.lariatMesh;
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

  // ── 4. HERO RNAm (bases nitrogenadas reais + Cap 5' + EJC + Poli-A) ───────
  const heroMrna = new THREE.Group();
  const mrnaExon1Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon2);
  const mrnaIntronTube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaIntron);
  const mrnaExon2Tube = new THREE.Mesh(new THREE.BufferGeometry(), matBank.rnaExon2);
  const mrnaCap = buildCap5Group(THREE, matBank);
  const mrnaPolyA = new THREE.Mesh(new THREE.BufferGeometry(), matBank.basic);
  const mrnaPolyABeads = [];
  for (let k = 0; k < 5; k++) {
    const ab = new THREE.Mesh(pool.sphereLow, matBank.bases.A);
    ab.scale.setScalar(0.105);
    ab.visible = false;
    heroMrna.add(ab);
    mrnaPolyABeads.push(ab);
  }
  const ejcRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 18), matBank.atpGlow);
  ejcRing.rotation.y = Math.PI / 2;
  ejcRing.visible = false;
  const mrnaPurInst = new THREE.InstancedMesh(pool.purinePlate, plateMat, 40);
  const mrnaPyrInst = new THREE.InstancedMesh(pool.pyrimidinePlate, plateMat, 40);
  [mrnaPurInst, mrnaPyrInst].forEach((inst) => {
    inst.frustumCulled = false;
    for (let i = 0; i < inst.count; i++) inst.setMatrixAt(i, zeroInitM);
    inst.instanceMatrix.needsUpdate = true;
  });
  heroMrna.add(mrnaExon1Tube, mrnaIntronTube, mrnaExon2Tube, mrnaCap, mrnaPolyA, ejcRing, mrnaPurInst, mrnaPyrInst);
  heroMrna.visible = false;
  group.add(heroMrna);

  // ── 5. ATO 3: Envelope Nuclear + Poro Nuclear (NPC) ESTACIONÁRIO em x = -1.2 ─
  const npcGroup = new THREE.Group();
  let npcRing = null;
  if (isEuk) {
    let wallMat = null;
    if (!isBasic) {
      // Parede translúcida curva da carioteca separando Núcleo (esq.) e Citoplasma (dir.)
      wallMat = matBank.makeEnzymeShell(pal.strandLead, { rimHex: pal.iridescentEnd, opacity: 0.14 });
      const wallMem = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.92, 12, 36),
        wallMat
      );
      wallMem.rotation.y = Math.PI / 2;
      wallMem.scale.set(1.0, 1.0, 0.14);
      wallMem.renderOrder = 1;
      npcGroup.add(wallMem);
    }
    npcRing = new THREE.Group();
    const poreSubGeo = new THREE.SphereGeometry(0.24, 12, 10);
    const poreMat = matBank.makeBioDomainMat(pal.success, { roughness: 0.36, sheen: 0.45, vertexColors: false });
    npcGroup.userData.poreMat = poreMat;
    npcGroup.userData.wallMat = wallMat;
    npcGroup.userData.wallBaseOp = wallMat ? wallMat.opacity : 0.14;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const sub = new THREE.Mesh(poreSubGeo, poreMat);
      sub.position.set(0, Math.cos(a) * 1.15, Math.sin(a) * 1.15);
      sub.userData = { pickable: true, pickMeta: { phase: 2, label: '3. Poro Nuclear (NPC · Núcleo → Citoplasma)' } };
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
  npcGroup.position.set(-1.2, 0.3, 0);
  npcGroup.visible = false;
  group.add(npcGroup);

  // ── 6. ATO 4: Ribossomo 80S/70S Esculpido no Citoplasma (x = +1.8) ────────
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
    const aa = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), matBank.chains[(i + 2) % matBank.chains.length]);
    aa.position.set(0.76, 0.76, 0);
    t.add(aa);
    t.userData.aaMesh = aa;
    t.visible = false;
    riboGroup.add(t);
    trnaPool.push(t);
  }
  riboGroup.visible = false;
  group.add(riboGroup);

  let prokTwinRibo = null;
  if (!isEuk) {
    prokTwinRibo = buildRibosomeSculptedGroup(THREE, matBank, { isEuk: false, detailLevel: 'basic' });
    prokTwinRibo.scale.setScalar(0.74);
    prokTwinRibo.visible = false;
    group.add(prokTwinRibo);
  }

  // ── 7. HERO POLIPEPTÍDEO (emerge acima do túnel 60S -> dobra 1ª->4ª no Ato 5) ──
  const heroPeptide = new THREE.Group();
  const pepRibbon = new THREE.Mesh(new THREE.BufferGeometry(), matBank.vertexRibbon);
  const pepBeads = [];
  const pepN = 20;
  for (let i = 0; i < pepN; i++) {
    const resObj = Array.isArray(residues) && residues.length ? residues[i % residues.length] : null;
    const bMat = resObj ? matBank.chemForType(resObj.type) : matBank.chains[i % 4];
    const b = new THREE.Mesh(pool.sphereLow, bMat);
    b.scale.setScalar(0.18);
    b.visible = false;
    heroPeptide.add(b);
    pepBeads.push(b);
  }
  const partnerSub = new THREE.Mesh(new THREE.BufferGeometry(), matBank.vertexRibbon);
  partnerSub.visible = false;
  const pepHbInst = !isBasic ? new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, 18) : null;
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

  const focusRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.032, 8, 32),
    matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.24 })
  );
  focusRing.position.set(0, -2.85, 0);
  focusRing.rotation.x = Math.PI / 2;
  group.add(focusRing);

  const mrnaAnchor = new THREE.Object3D();
  const pepTopAnchor = new THREE.Object3D();
  group.add(mrnaAnchor, pepTopAnchor);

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
      heroDna, dnaN, dnaTopTube, dnaBotTube, leadSynthTube, lagSynthTube, tromboneTube, primerTubes, purInst, pyrInst, hbInst, poInst,
      helicase, dnaPol, dnaPolLag, topo, primase, ligase, ssbMeshes, dntpDots,
      rnaPol, spliceGroup, lariatTube, rtArc,
      heroMrna, mrnaExon1Tube, mrnaIntronTube, mrnaExon2Tube, mrnaCap, mrnaPolyA, mrnaPolyABeads, ejcRing, mrnaPurInst, mrnaPyrInst,
      npcGroup, riboGroup, prokTwinRibo, trnaPool,
      heroPeptide, pepRibbon, pepBeads, pepN, partnerSub, pepHbInst, cryoShell, hbExtras, val6Marker,
      mrnaAnchor, pepTopAnchor
    },
    annotations: [
      { id: 'dg-dna', anchor: heroDna, offset: [0, 1.05, 0.2], label: 'B-DNA Dupla-Hélice (5\'→3\')', basicLabel: 'DNA (Receita Genética)', subtitle: 'Molde semiconservativo', body: 'Dupla-hélice antiparalela que será aberta pela Helicase para originar duas moléculas-filhas idênticas.', colorHex: pal.strandLead, priority: 1, visibleWhen: () => group.userData.phaseIdx === 0 && !helicase.visible },
      { id: 'dg-hel', anchor: helicase, offset: [0, 0.55, 0], label: 'Helicase + Replissoma', basicLabel: '1. Replicação', subtitle: 'Semiconservativa', body: 'Helicase abre o B-DNA; Pol Líder e Pol Tardia (Okazaki) sintetizam duas duplas-hélices filhas completas.', colorHex: pal.danger, priority: 1, visibleWhen: () => group.userData.phaseIdx === 0 && helicase.visible },
      { id: 'dg-lag', anchor: dnaPolLag, offset: [0, 0.50, 0], label: "Pol Tardia (Okazaki + Primer)", subtitle: 'Síntese descontínua', body: 'Sintetiza fragmentos de Okazaki 5\'→3\' com primers de RNA e selagem posterior pela DNA Ligase.', colorHex: pal.strandLag, priority: 2, visibleWhen: () => group.userData.phaseIdx === 0 && dnaPolLag.visible },
      { id: 'dg-pol2', anchor: rnaPol, offset: [0, 0.65, 0.15], label: isEuk ? 'RNA Pol II (Bolha)' : 'RNA Pol (Bolha)', basicLabel: '2. Transcrição', subtitle: "Síntese de RNA 5'→3'", body: 'Abre a bolha sobre a fita molde e sintetiza pré-RNAm com bases nitrogenadas A/U/C/G.', colorHex: pal.accent, priority: 1, visibleWhen: () => group.userData.phaseIdx === 1 && rnaPol.visible },
      { id: 'dg-sp', anchor: spliceGroup, offset: [0, 0.55, 0.1], label: 'Spliceossomo + Lariat', subtitle: 'Maturação do RNAm', body: 'Excisa íntrons em laço Lariat após liberação da Pol II e liga éxons com Cap 5\' e Cauda Poli-A.', colorHex: pal.warn, priority: 1, visibleWhen: () => group.userData.phaseIdx === 1 && spliceGroup.visible },
      { id: 'dg-npc', anchor: isEuk ? npcGroup : riboGroup, offset: [0, 0.85, 0.2], label: isEuk ? "Poro Nuclear (Núcleo → Citoplasma)" : 'Acoplamento 70S', basicLabel: isEuk ? '3. Exportação Nuclear' : '3. Acoplamento 70S', subtitle: 'Transição espacial', body: "O RNAm maduro atravessa o poro nuclear estacionário (5'-Cap primeiro) saindo do núcleo ao citoplasma.", colorHex: pal.success, priority: 1, visibleWhen: () => group.userData.phaseIdx === 2 },
      { id: 'dg-ribo', anchor: riboGroup, offset: [0, 0.75, 0.2], label: isEuk ? 'Ribossomo 80S (E/P/A)' : 'Ribossomo 70S (E/P/A)', basicLabel: '4. Tradução', subtitle: 'Decodificação de códons', body: 'Lê trincas do RNAm no canal de decodificação e alonga a cadeia polipeptídica pelo túnel de saída.', colorHex: pal.strandLag, priority: 1, visibleWhen: () => group.userData.phaseIdx === 3 && riboGroup.visible },
      { id: 'dg-pep', anchor: pepTopAnchor, offset: [0, 0.38, 0.1], label: isSickle ? 'Dobramento (HbS Val6)' : 'Polipeptídeo (N→C · 1ª–4ª)', basicLabel: '5. Dobramento', subtitle: 'Enovelamento funcional', body: 'A cadeia sintetizada emerge do ribossomo e dobra-se em α-hélices, folhas-β, glóbulo 3D e complexo 4º.', colorHex: isSickle ? pal.danger : pal.apolar, priority: 1, visibleWhen: () => group.userData.phaseIdx >= 3 && heroPeptide.visible }
    ],
    legend: [
      { label: 'B-DNA', colorHex: pal.strandLead },
      { label: 'RNAm', colorHex: pal.strandLag },
      { label: 'Enzimas', colorHex: pal.accent },
      { label: 'Proteína', colorHex: pal.apolar }
    ],
    focusPresets: [
      { label: 'Visão Geral', target: [0.4, 0.25, 0], radius: 14.8, theta: 0.34, phi: 1.24 },
      { label: '1. Replicação', target: [-0.6, 0.1, 0], radius: 12.6, theta: 0.30, phi: 1.22, dogmaProgress: 12 },
      { label: '2. Transcrição', target: [-0.5, 0.45, 0], radius: 12.4, theta: 0.14, phi: 1.18, dogmaProgress: 36 },
      { label: isEuk ? '3. Poro Nuclear' : '3. 70S', target: [0.2, 0.25, 0], radius: 12.6, theta: 0.40, phi: 1.18, dogmaProgress: 57 },
      { label: '4. Tradução', target: [1.8, 0.85, 0], radius: 12.4, theta: 0.12, phi: 1.24, dogmaProgress: 74 },
      { label: '5. Dobramento', target: [1.8, 0.55, 0], radius: 10.6, theta: 0.46, phi: 1.14, dogmaProgress: 95 }
    ]
  };

  updateDogma3dState(group, opts, THREE, matBank);
  return group;
}

export function updateDogma3dState(group, opts = {}, THREE = null, matBank = null) {
  if (!group?.userData?.actors) return;
  const ud = group.userData;
  const T = THREE || ud._THREE;
  const mb = matBank || ud._matBank;
  if (!T || !mb) return;

  const A = ud.actors;
  const pal = mb.palette;
  const p = clamp(Number(opts.progress ?? ud.progress ?? 0), 0, 100);
  const phaseIdx = Number.isInteger(opts.phaseIdx) ? opts.phaseIdx
    : (p < 24 ? 0 : (p < 52 ? 1 : (p < 64 ? 2 : (p < 84 ? 3 : 4))));
  ud.progress = p;
  ud.phaseIdx = phaseIdx;

  const isEuk = ud.isEuk;
  const isBasic = ud.detailLevel === 'basic';
  const n = A.dnaN;
  const dx = 0.46;
  const xStart = -0.6 - (n - 1) * dx * 0.5;
  const helixR = 0.72;
  const daughterR = 0.46;
  const phaseGap = BDNA_CONST.phaseGap;
  const okLen = isEuk ? 3 : 4;

  // ── ATO 1 & 2: HERO B-DNA (Núcleo à esquerda em x ≈ -0.6; em procariotos acopla até p=68) ──
  const dnaVisible = isEuk ? (p < 57) : (p < 68);
  const replT = smoothstep(1.0, 20.0, p); // progride de 0 -> 1 e NUNCA reverte!
  const daughterSplitExit = smoothstep(21.0, 24.5, p); // 2ª dupla-hélice sobe e sai, deixando a 1ª pronta para transcrição!
  const act1Exit = smoothstep(19.5, 23.5, p);
  const txEnter = smoothstep(24.5, 27.5, p);
  const txSweep = smoothstep(27.5, isEuk ? 39.0 : 62.0, p);
  const txExit = isEuk ? smoothstep(39.0, 42.2, p) : smoothstep(63.5, 67.5, p);
  const txOpen = txEnter * (1 - txExit);
  const dnaExit = isEuk ? smoothstep(49.5, 56.5, p) : smoothstep(63.5, 68.0, p);

  applyActorPresence(A.heroDna, 1, dnaExit, {
    basePos: [0, 0, 0],
    exitOffset: [-6.4, -0.4, -0.8]
  });

  if (dnaVisible) {
    const forkFloat = replT * (n + 1.5);
    const forkX = xStart + clamp(forkFloat, 0, n - 0.5) * dx;
    const txBubX = xStart + 1.4 + txSweep * Math.max(1.0, (n - 3) * dx - 2.2);

    const topPts = [];
    const botPts = [];
    const leadPts = [];
    const lagPts = [];
    const hybridRnaPts = [];
    const pairAcc = { pur: [], pyr: [], hb: [], po: [] };
    const axisX = new T.Vector3(1, 0, 0);
    const showUpperDaughter = daughterSplitExit < 0.96;

    for (let i = 0; i < n; i++) {
      const x = xStart + i * dx;
      const ang = i * BDNA_CONST.twistStep;
      const openRepl = replT > 0.01 ? smoothstep(i - 0.7, i + 1.9, forkFloat) : 0;
      const rewind = openRepl > 0.45 ? smoothstep(i + 2.0, i + 4.8, forkFloat) : 0;
      const inBub = txOpen > 0.02 && Math.abs(x - txBubX) < 1.95;
      const openBub = inBub ? Math.cos((Math.abs(x - txBubX) / 1.95) * (Math.PI / 2)) * 0.92 * txOpen : 0;

      // Em Ato 1 (p <= 24.5): abertura suave -> 2 duplas-hélices filhas completas;
      // Ao concluir (daughterSplitExit -> 1), Dupla-Hélice 1 (inferior) centra suavemente em y=0 para Transcrição!
      const closedTop = new T.Vector3(x, Math.cos(ang) * helixR, Math.sin(ang) * helixR);
      const closedBot = new T.Vector3(x, Math.cos(ang + phaseGap) * helixR, Math.sin(ang + phaseGap) * helixR);
      const openTop = new T.Vector3(x, 1.05 + openRepl * 1.15, 0.14);
      const openBot = new T.Vector3(x, -(1.05 + openRepl * 1.15), -0.14);
      const rewTopCenterY = 1.78 + daughterSplitExit * 2.4;
      const rewBotCenterY = -1.78 * (1 - daughterSplitExit);
      const rewR = daughterR + (helixR - daughterR) * daughterSplitExit;

      const rewTop = new T.Vector3(x, rewTopCenterY + Math.cos(ang) * daughterR, Math.sin(ang) * daughterR);
      const rewBot = new T.Vector3(x, rewBotCenterY + Math.cos(ang + phaseGap) * rewR - openBub, Math.sin(ang + phaseGap) * (inBub ? rewR * (1 - 0.6 * txOpen) : rewR));
      const rewLead = new T.Vector3(x, rewBotCenterY + Math.cos(ang) * rewR + openBub, Math.sin(ang) * (inBub ? rewR * (1 - 0.6 * txOpen) : rewR));

      const pTop = closedTop.clone().lerp(openTop, openRepl).lerp(rewTop, rewind);
      const pBot = closedBot.clone().lerp(openBot, openRepl).lerp(rewBot, rewind);
      topPts.push(pTop);
      botPts.push(pBot);

      const b1 = ud.activeDna[i % ud.activeDna.length] || 'A';
      const b2 = COMP[b1] || 'T';
      const isMut = ud.mutIdx === i;
      const col1 = isMut ? ud.mutCol : ud.baseColMap[b1];
      const col2 = isMut ? ud.mutCol : ud.baseColMap[b2];

      if (openRepl < 0.35) {
        collectDnaPairInstances(T, pairAcc, { pA: pTop, pB: pBot, b1, b2, axisDir: axisX, col1, col2, isBasic });
      } else {
        // Filha 1 (Líder + Molde Inferior): SEMPRE tem bases e pontes H completas!
        const synthA = smoothstep(0.32, 0.75, openRepl);
        const flatLead = pBot.clone().add(new T.Vector3(0, 0.52, 0.14));
        const pLead = flatLead.lerp(rewLead, rewind);
        leadPts.push(pLead);
        if (!inBub || openBub < 0.25) {
          if (synthA > 0.3) {
            collectDnaPairInstances(T, pairAcc, { pA: pLead, pB: pBot, b1, b2, axisDir: axisX, col1, col2, isBasic });
          }
        } else if (x <= txBubX + 0.45 && x >= txBubX - 1.35) {
          const rP = pBot.clone().add(new T.Vector3(0, 0.50, 0.24));
          hybridRnaPts.push(rP);
          const rBase = b1 === 'T' ? 'U' : b1;
          collectDnaPairInstances(T, pairAcc, {
            pA: pBot, pB: rP, b1: b2, b2: rBase, axisDir: axisX,
            col1: ud.baseColMap[b2], col2: ud.baseColMap[rBase], isBasic
          });
        }

        // Filha 2 (Tardia Okazaki + Molde Superior): bases e pontes H completas até sair de cena!
        const lagOpen = smoothstep(i + 0.55, i + 2.2, forkFloat);
        if (lagOpen > 0.12 && showUpperDaughter) {
          const flatLag = pTop.clone().add(new T.Vector3(0, -0.52, -0.14));
          const rewLag = new T.Vector3(x, rewTopCenterY + Math.cos(ang + phaseGap) * daughterR, Math.sin(ang + phaseGap) * daughterR);
          const pLag = flatLag.lerp(rewLag, rewind);
          lagPts.push(pLag);
          if (lagOpen > 0.35) {
            collectDnaPairInstances(T, pairAcc, {
              pA: pTop, pB: pLag, b1, b2, axisDir: axisX,
              col1: ud.baseColMap[b1], col2: ud.baseColMap[b2], isBasic
            });
          }
        }
      }
    }

    if (A.poInst) {
      for (let i = 0; i < n - 1; i++) {
        pairAcc.po.push(new T.Vector3().addVectors(botPts[i], botPts[i + 1]).multiplyScalar(0.5));
        if (leadPts[i] && leadPts[i + 1]) pairAcc.po.push(new T.Vector3().addVectors(leadPts[i], leadPts[i + 1]).multiplyScalar(0.5));
      }
    }

    A.dnaTopTube.visible = showUpperDaughter;
    if (showUpperDaughter) updateCurveTubeGeometry(T, A.dnaTopTube, topPts, 0.095, 56, 8);
    updateCurveTubeGeometry(T, A.dnaBotTube, botPts, 0.105, 56, 8);
    updateCurveTubeGeometry(T, A.leadSynthTube, leadPts, 0.10, 56, 8);
    A.lagSynthTube.visible = showUpperDaughter && lagPts.length >= 2;
    if (A.lagSynthTube.visible) updateCurveTubeGeometry(T, A.lagSynthTube, lagPts, 0.095, 56, 8);
    flushDnaPairInstances(T, { purInst: A.purInst, pyrInst: A.pyrInst, hbInst: A.hbInst, poInst: A.poInst }, pairAcc);

    // Replissoma completo no Ato 1 (posições contínuas sem saltos!)
    const replEnter = smoothstep(0.4, 2.2, p);
    const leadTip = leadPts.length ? sampleContinuousStrandPoint(T, leadPts, clamp(forkFloat - 1.1, 0, leadPts.length - 1)) : new T.Vector3(forkX - 1.1, -1.6, 0.15);
    const lagTip = lagPts.length ? sampleContinuousStrandPoint(T, lagPts, clamp(forkFloat - 1.6, 0, lagPts.length - 1)) : new T.Vector3(forkX - 1.3, 1.6, -0.15);

    applyActorPresence(A.helicase, replEnter, act1Exit, { basePos: [forkX, 0, 0], enterOffset: [-1.5, 2.2, 0.4], exitOffset: [2.0, 2.2, 0] });
    applyActorPresence(A.dnaPol, smoothstep(1.5, 3.2, p), act1Exit, { basePos: [leadTip.x - 0.25, leadTip.y - 0.12, leadTip.z], enterOffset: [-1.2, -1.6, 0.3], exitOffset: [0, -2.2, 0.3] });
    applyActorPresence(A.dnaPolLag, smoothstep(2.4, 4.2, p), act1Exit, { basePos: [lagTip.x - 0.28, lagTip.y + 0.12, lagTip.z], enterOffset: [-1.2, 1.6, 0.3], exitOffset: [0, 2.2, 0.3] });
    A.dnaPolLag.rotation.z = Math.PI;
    applyActorPresence(A.topo, replEnter, act1Exit, { basePos: [Math.min(xStart + (n - 1) * dx, forkX + 2.4), 0, 0], enterOffset: [2.0, 1.8, 0], exitOffset: [2.4, 1.8, 0] });

    const okPhase = (forkFloat % okLen) / okLen;
    applyActorPresence(A.primase, forkFloat > 1.0 ? smoothstep(0, 0.25, okPhase) : 0, clamp(smoothstep(0.45, 0.72, okPhase) + act1Exit, 0, 1), {
      basePos: [forkX - 0.65, lagTip.y + 0.35, 0.22], enterOffset: [0.2, 0.6, 0.2], exitOffset: [-0.3, 0.8, 0.2]
    });
    const ligT = smoothstep(16.5, 19.5, p);
    applyActorPresence(A.ligase, ligT, act1Exit, { basePos: [xStart + n * dx * 0.45, 1.78, 0.12], enterOffset: [0, 1.8, 0.3], exitOffset: [0, 2.2, 0.3] });

    // Laço Trombone + SSB + Primers RNA dourados durante Ato 1
    if (!isBasic && lagPts.length >= 3 && act1Exit < 0.7) {
      const back = sampleContinuousStrandPoint(T, lagPts, Math.max(0, forkFloat - 3.6));
      const loopPts = [
        lagTip.clone(),
        lagTip.clone().add(new T.Vector3(0.35, 0.78, 0.72)),
        lagTip.clone().add(new T.Vector3(-0.62, 1.08, 0.88)),
        lagTip.clone().add(new T.Vector3(-1.05, 0.38, 0.35)),
        back.clone()
      ];
      updateCurveTubeGeometry(T, A.tromboneTube, loopPts, 0.075, 20, 7);
      A.ssbMeshes.forEach((ssb, idx) => {
        ssb.visible = idx < 3;
        if (ssb.visible) ssb.position.copy(loopPts[idx + 1]);
      });
      A.primerTubes.forEach((pt, k) => {
        const sIdx = k * okLen;
        if (sIdx + 1 < lagPts.length && ligT < 0.5) {
          updateCurveTubeGeometry(T, pt, [lagPts[sIdx].clone().add(new T.Vector3(0, 0.03, 0.03)), lagPts[sIdx + 1].clone().add(new T.Vector3(0, 0.03, 0.03))], 0.13, 8, 7);
        } else {
          pt.visible = false;
        }
      });
    } else {
      A.tromboneTube.visible = false;
      A.ssbMeshes.forEach((s) => { s.visible = false; });
      A.primerTubes.forEach((pt) => { pt.visible = false; });
    }

    const showDntp = replT > 0.06 && act1Exit < 0.6;
    A.dntpDots.forEach((d, k) => {
      d.visible = showDntp;
      if (!showDntp) return;
      const u = ((p * 0.25 + k * 0.25) % 1);
      const tgt = k < 2 ? leadTip : lagTip;
      d.position.set(tgt.x + 1.2 * (1 - u), tgt.y + (k < 2 ? -1 : 1) * 1.1 * (1 - u), 0.55 * (1 - u));
    });

    // RNA Pol II entra SOMENTE após o replissoma sair (p = 24.5..27.5) e sai ANTES do splicing (p = 39..42.2)
    applyActorPresence(A.rnaPol, txEnter, txExit, {
      basePos: [txBubX, 0, 0],
      enterOffset: [-0.8, 2.4, 0.3],
      exitOffset: [1.4, 2.5, 0.3]
    });
    if (A.rnaPol.userData.sigmaGroup) {
      applyActorPresence(A.rnaPol.userData.sigmaGroup, txEnter, smoothstep(28.5, 31.0, p), {
        basePos: [0, 0, 0], enterOffset: [0, 1.2, 0], exitOffset: [1.8, 2.0, 0.4]
      });
    }
    ud._lastHybridPts = hybridRnaPts;
    ud._lastTxBubX = txBubX;
  } else {
    A.helicase.visible = false;
    A.dnaPol.visible = false;
    A.dnaPolLag.visible = false;
    A.topo.visible = false;
    A.primase.visible = false;
    A.ligase.visible = false;
    A.tromboneTube.visible = false;
    A.ssbMeshes.forEach((s) => { s.visible = false; });
    A.primerTubes.forEach((pt) => { pt.visible = false; });
    A.dntpDots.forEach((d) => { d.visible = false; });
    A.rnaPol.visible = false;
  }

  if (A.rtArc) A.rtArc.visible = p >= 26 && p <= 50;

  // ── ATO 2, 3 & 4: HERO RNAm (com bases nitrogenadas reais; cruza NPC estacionário 5'-Cap primeiro!) ──
  const rnaGrow = smoothstep(27.2, 39.0, p);
  const toLinear = smoothstep(39.2, 42.5, p);
  const spliceT = isEuk ? smoothstep(43.2, 48.2, p) : 0;
  const polyAGrow = isEuk ? smoothstep(47.8, 50.8, p) : 0;
  const npcCrossT = smoothstep(51.0, 63.5, p); // RNAm atravessa o NPC estacionário em x=-1.2 do Núcleo ao Citoplasma!
  const riboSlideT = smoothstep(65.0, 82.0, p);
  const mrnaExit = smoothstep(83.5, 87.5, p);

  if (p >= 27.2 && mrnaExit < 0.99) {
    applyActorPresence(A.heroMrna, 1, mrnaExit, { basePos: [0, 0, 0], exitOffset: [-2.2, -2.0, 0] });
    const txBubX = ud._lastTxBubX ?? -0.6;
    const mPts = [];
    const segCount = 26;
    const hybGrow = smoothstep(0.0, 0.25, rnaGrow);
    // Transição espacial contínua: Ato 2A emerge pelo canal traseiro da Pol II;
    // Ato 2B/3/4 percorre a pista horizontal atravessando o NPC estacionário (x=-1.2) e o Ribossomo (x=+1.8).
    const preSpan = isEuk ? 8.4 : 6.3;
    const linCenter = -0.50 + npcCrossT * 3.85 - riboSlideT * 3.20;
    const cytoY = toLinear * (1 - smoothstep(52, 62, p)) * 2.15 + smoothstep(52, 62, p) * 0.25 - smoothstep(62, 66, p) * 0.72;
    for (let i = 0; i <= segCount; i++) {
      const u = i / segCount; // u=0 ponta 5' (Cap 5' à esquerda), u=1 ponta 3' (Poli-A à direita)
      const s = 1 - u; // s=0 na ponta 3' dentro da Pol II, s=1 na ponta 5'
      let txX;
      let txY;
      let txZ;
      if (s <= 0.16) {
        const f = s / 0.16;
        txX = txBubX + 0.35 - f * 1.45 * hybGrow;
        txY = -0.22;
        txZ = 0.24;
      } else {
        const v = (s - 0.16) / 0.84;
        const clearOut = smoothstep(0.0, 0.22, v) * rnaGrow;
        const liftUp = smoothstep(0.14, 1.0, v) * rnaGrow;
        txX = (txBubX + 0.35 - 1.45 * hybGrow) - clearOut * 0.65 - v * (4.6 * rnaGrow);
        txY = -0.22 * (1 - liftUp * 0.85) + liftUp * (2.20 + Math.sin(v * Math.PI * 2.0) * 0.12);
        txZ = 0.24 + 0.42 * clearOut + Math.sin(v * Math.PI) * 0.14 * rnaGrow;
      }
      const linX = linCenter + (u - 0.5) * preSpan;
      const linY = cytoY + Math.sin(u * Math.PI * 2.5) * 0.04;
      const linZ = 0.16;
      mPts.push(new T.Vector3(
        txX + (linX - txX) * toLinear,
        txY + (linY - txY) * toLinear,
        txZ + (linZ - txZ) * toLinear
      ));
    }

    const c1 = Math.floor(segCount * 0.35);
    const c2 = Math.floor(segCount * 0.60);
    const pull = mPts[c2].clone().sub(mPts[c1]);
    const ex1Slid = mPts.slice(0, c1 + 1).map((pt) => pt.clone().addScaledVector(pull, 0.5 * spliceT));
    const ex2Slid = mPts.slice(c2).map((pt) => pt.clone().addScaledVector(pull, -0.5 * spliceT));

    // Bases nitrogenadas reais ao longo da fita de RNAm (gira suavemente de -Y no Ato 2 para +Y no Ato 4!)
    const rnaSeq = ud.activeDna.replace(/T/g, 'U');
    const flipAngle = Math.PI * smoothstep(52.0, 64.0, p);
    const mrnaBaseNormal = new T.Vector3(0, -Math.cos(flipAngle), Math.sin(flipAngle) * 0.85 + 0.22).normalize();
    const baseOpts = {
      toothLenPur: 0.30,
      toothLenPyr: 0.22,
      thickness: 0.08,
      widthPur: 0.21,
      widthPyr: 0.16,
      normalDir: mrnaBaseNormal
    };

    const placeUniformBases = (pts, seq, opts = {}) => {
      const len = polylineLength(pts);
      if (len < 0.28) {
        if (opts.clearFirst !== false) {
          return updateSingleStrandBases(T, A.mrnaPurInst, A.mrnaPyrInst, [], '', ud.baseColMap, opts);
        }
        return { purIdx: opts.purOffset || 0, pyrIdx: opts.pyrOffset || 0 };
      }
      const maxBases = opts.maxBases ?? Math.min(28, Math.max(2, Math.round(len / 0.32)));
      const uniformPts = resamplePolylineUniform(T, pts, Math.max(2, maxBases * 2));
      return updateSingleStrandBases(T, A.mrnaPurInst, A.mrnaPyrInst, uniformPts, seq, ud.baseColMap, {
        ...baseOpts,
        ...opts,
        maxBases
      });
    };

    if (!isEuk) {
      updateCurveTubeGeometry(T, A.mrnaExon1Tube, mPts, 0.10, 44, 8);
      A.mrnaExon2Tube.visible = false;
      A.mrnaIntronTube.visible = false;
      placeUniformBases(mPts, rnaSeq, { maxBases: Math.min(28, Math.max(2, Math.round(polylineLength(mPts) / 0.32))) });
    } else if (spliceT >= 0.95) {
      const maturePts = [...ex1Slid, ...ex2Slid.slice(1)];
      updateCurveTubeGeometry(T, A.mrnaExon1Tube, maturePts, 0.10, 44, 8);
      A.mrnaExon2Tube.visible = false;
      A.mrnaIntronTube.visible = false;
      placeUniformBases(maturePts, rnaSeq, { maxBases: Math.min(26, Math.max(6, Math.round(polylineLength(maturePts) / 0.32))) });
    } else if (spliceT < 0.02) {
      updateCurveTubeGeometry(T, A.mrnaExon1Tube, ex1Slid, 0.10, 22, 8);
      updateCurveTubeGeometry(T, A.mrnaIntronTube, mPts.slice(c1, c2 + 1), 0.092, 16, 8);
      updateCurveTubeGeometry(T, A.mrnaExon2Tube, ex2Slid, 0.10, 22, 8);
      placeUniformBases(mPts, rnaSeq, { maxBases: Math.min(28, Math.max(2, Math.round(polylineLength(mPts) / 0.32))) });
    } else {
      updateCurveTubeGeometry(T, A.mrnaExon1Tube, ex1Slid, 0.10, 22, 8);
      updateCurveTubeGeometry(T, A.mrnaExon2Tube, ex2Slid, 0.10, 22, 8);
      if (spliceT < 0.85) {
        const intrPts = mPts.slice(c1, c2 + 1).map((pt, idx, arr) => {
          const fu = arr.length > 1 ? idx / (arr.length - 1) : 0.5;
          const pCur = pt.clone();
          if (idx === 0) pCur.copy(ex1Slid[ex1Slid.length - 1]);
          else if (idx === arr.length - 1) pCur.copy(ex2Slid[0]);
          else {
            pCur.addScaledVector(pull, (0.5 - fu) * spliceT);
            pCur.y += Math.sin(fu * Math.PI) * (0.28 + spliceT * 1.15);
            pCur.z += Math.sin(fu * Math.PI) * 0.25 * spliceT;
          }
          return pCur;
        });
        updateCurveTubeGeometry(T, A.mrnaIntronTube, intrPts, 0.092 * (1 - spliceT * 0.3), 16, 8);
      } else {
        A.mrnaIntronTube.visible = false;
      }
      const n1 = Math.min(12, Math.max(2, Math.round(polylineLength(ex1Slid) / 0.33)));
      const n2 = Math.min(14, Math.max(2, Math.round(polylineLength(ex2Slid) / 0.33)));
      const r1 = placeUniformBases(ex1Slid, rnaSeq, {
        clearFirst: false, purOffset: 0, pyrOffset: 0, maxBases: n1
      });
      const rnaSeq2 = rnaSeq.slice(n1 % rnaSeq.length) + rnaSeq;
      placeUniformBases(ex2Slid, rnaSeq2, {
        clearFirst: true, purOffset: r1.purIdx, pyrOffset: r1.pyrIdx, maxBases: n2
      });
    }

    const capPt = ex1Slid[0];
    const tail3Pt = ex2Slid[ex2Slid.length - 1];
    A.mrnaAnchor.position.copy(ex2Slid[Math.floor(ex2Slid.length * 0.5)]);
    const capShow = isEuk ? smoothstep(30.5, 33.0, p) : 0;
    applyActorPresence(A.mrnaCap, capShow, 0, { basePos: [capPt.x, capPt.y, capPt.z] });
    if (A.ejcRing) {
      A.ejcRing.visible = isEuk && spliceT > 0.78 && p < 72 && mrnaExit < 0.5;
      if (A.ejcRing.visible) A.ejcRing.position.copy(ex2Slid[0]);
    }
    if (polyAGrow > 0.05) {
      const pMid = tail3Pt.clone().add(new T.Vector3(0.75 * polyAGrow, 0, 0));
      const pEnd = tail3Pt.clone().add(new T.Vector3(1.50 * polyAGrow, 0, 0));
      updateCurveTubeGeometry(T, A.mrnaPolyA, [tail3Pt.clone(), pMid, pEnd], 0.095, 14, 8);
      const polyCurve = new T.CatmullRomCurve3([tail3Pt.clone(), pMid, pEnd]);
      const beadOff = mrnaBaseNormal.clone().multiplyScalar(0.18);
      A.mrnaPolyABeads?.forEach((ab, idx) => {
        const u = (idx + 1) / (A.mrnaPolyABeads.length + 1);
        ab.visible = polyAGrow > 0.20;
        if (ab.visible) ab.position.copy(polyCurve.getPoint(u)).add(beadOff);
      });
    } else {
      A.mrnaPolyA.visible = false;
      A.mrnaPolyABeads?.forEach((ab) => { ab.visible = false; });
    }

    // Spliceossomo bi-lobado + Lariat em gota ancorado dinamicamente na junção deslizante Éxon 1–Éxon 2
    if (isEuk) {
      const spEnter = smoothstep(42.2, 44.0, p);
      const spExit = smoothstep(48.5, 51.2, p);
      const spAnchor = new T.Vector3().lerpVectors(ex1Slid[ex1Slid.length - 1], ex2Slid[0], 0.5);
      applyActorPresence(A.spliceGroup, spEnter, spExit, {
        basePos: [spAnchor.x, spAnchor.y + 0.55 + spliceT * 0.45, spAnchor.z + 0.16],
        enterOffset: [0, 1.1, 0.25],
        exitOffset: [-0.4, 2.0, 0.25]
      });
      if (A.lariatTube) A.lariatTube.scale.setScalar(0.35 + spliceT * 0.65);
    } else {
      A.spliceGroup.visible = false;
    }
  } else {
    A.heroMrna.visible = false;
    A.mrnaPolyABeads?.forEach((ab) => { ab.visible = false; });
    A.spliceGroup.visible = false;
    updateSingleStrandBases(T, A.mrnaPurInst, A.mrnaPyrInst, [], '', ud.baseColMap);
  }

  // ── ATO 3: Poro Nuclear ESTACIONÁRIO em x = -1.2 com fade progressivo de opacidade/escala ─
  if (isEuk) {
    const npcAlpha = smoothstep(49.0, 52.8, p) * (1 - smoothstep(62.2, 66.2, p));
    A.npcGroup.visible = npcAlpha > 0.01;
    if (A.npcGroup.visible) {
      const ease = smoothstep(0, 1, npcAlpha);
      A.npcGroup.position.set(-1.2, 0.25, -(1 - ease) * 1.4);
      A.npcGroup.scale.setScalar(0.25 + 0.75 * ease);
      const pm = A.npcGroup.userData.poreMat;
      if (pm) {
        const wantTrans = ease < 0.98;
        if (pm.transparent !== wantTrans) { pm.transparent = wantTrans; pm.needsUpdate = true; }
        pm.opacity = ease;
        pm.depthWrite = !wantTrans;
      }
      const wm = A.npcGroup.userData.wallMat;
      if (wm) wm.opacity = (A.npcGroup.userData.wallBaseOp ?? 0.14) * ease;
    }
    if (A.mrnaPulse) {
      A.mrnaPulse.visible = p >= 52 && p <= 63;
      A.mrnaPulse.position.set(-1.2 + npcCrossT * 2.4, 0, 0.18);
    }
  } else {
    A.npcGroup.visible = false;
  }

  // ── ATO 4: Ribossomo 80S/70S no Citoplasma (x = +1.8) + tRNAs A/P/E ───────
  const cytoX = 1.8;
  const riboEnter = smoothstep(isEuk ? 62.5 : 44.0, isEuk ? 66.0 : 48.0, p);
  const riboExit = smoothstep(83.8, 88.0, p);
  applyActorPresence(A.riboGroup, riboEnter, riboExit, {
    basePos: [cytoX, 0.05, 0],
    enterOffset: [0, -2.2, 0.4],
    exitOffset: [0, -2.6, 0.4]
  });
  if (A.prokTwinRibo) {
    applyActorPresence(A.prokTwinRibo, smoothstep(50, 56, p), riboExit, {
      basePos: [cytoX - 3.0, 0.05, -0.15], enterOffset: [-1.4, -2.0, 0], exitOffset: [-1.4, -2.4, 0]
    });
  }
  const showTrna = p >= (isEuk ? 66.0 : 49.0) && riboExit < 0.5;
  const cycle = ((p - 66) * 0.45) % 1;
  A.trnaPool.forEach((tr, idx) => {
    tr.visible = showTrna;
    if (!showTrna) return;
    const dockX = idx === 0 ? -0.90 : (idx === 1 ? 0.0 : 0.90);
    const shift = smoothstep(0.65, 1.0, cycle);
    const arrive = idx === 2 ? smoothstep(0.0, 0.35, cycle) : 1;
    tr.position.set(dockX - shift * 0.90 + (1 - arrive) * 1.6, 0.56 + (1 - arrive) * 1.4, 0.16);
    tr.rotation.set(0, idx === 2 ? -0.16 * (1 - shift) : 0, idx === 2 ? 0.12 : -0.05);
    if (tr.userData.aaMesh) tr.userData.aaMesh.visible = idx >= 1;
  });

  // ── ATO 4 -> ATO 5: HERO POLIPEPTÍDEO (emerge BEM VISÍVEL acima do 60S e dobra no espaço aberto!) ──
  const pepGrow = smoothstep(66.5, 83.5, p);
  const fold12 = smoothstep(84.5, 90.0, p);
  const fold23 = smoothstep(90.0, 95.5, p);
  const fold34 = smoothstep(95.5, 99.5, p);

  if (pepGrow > 0.03) {
    A.heroPeptide.visible = true;
    const count = Math.max(3, Math.round(3 + pepGrow * (A.pepN - 3)));
    const pts = [];
    const ssTag = [];
    const foldCenterY = 0.55;
    for (let i = 0; i < count; i++) {
      const f = count > 1 ? i / (count - 1) : 0.5;
      // Nascente emerge CLARAMENTE ACIMA da coroa da 60S (y = 2.05..4.85) — nunca oculto dentro do ribossomo!
      const pNascent = new T.Vector3(
        cytoX + 0.12 + Math.sin(i * 0.72 + p * 0.15) * (0.20 + f * 0.38),
        2.05 + i * 0.155,
        0.22 + Math.cos(i * 0.65) * 0.18
      );
      // Secundária (α-hélice esquerda + hairpin β direita) centrada em cytoX, foldCenterY
      let pSec;
      let tag = 'C';
      if (i < 10) {
        const a = i * ((2 * Math.PI) / 3.6);
        pSec = new T.Vector3(cytoX - 1.25 + Math.cos(a) * 0.52, foldCenterY - 1.15 + (i / 9) * 2.35, Math.sin(a) * 0.52);
        tag = 'H';
      } else {
        const bi = i - 10;
        const strand2 = bi >= 5;
        const lu = strand2 ? (bi - 5) / 4 : bi / 4;
        pSec = new T.Vector3(cytoX + (strand2 ? 1.45 : 0.55), foldCenterY + (strand2 ? (lu - 0.5) : (0.5 - lu)) * 2.15, (bi % 2 === 0 ? 0.14 : -0.14));
        tag = 'E';
      }
      // Terciária (glóbulo compacto)
      const ga = i * 1.18;
      const gr = 0.65 + Math.sin(f * Math.PI) * 0.85;
      const pTert = new T.Vector3(
        cytoX + Math.cos(ga) * gr * 1.15,
        foldCenterY + Math.sin(ga * 0.7) * gr * 0.92,
        Math.sin(ga * 1.3) * gr * 0.72
      );
      // Transição suave após liberação do ribossomo (pNascent -> pSec -> pTert) sem atravessar o ribossomo!
      pts.push(pNascent.clone().lerp(pSec, fold12).lerp(pTert, fold23));
      ssTag.push(tag);
    }

    A.pepTopAnchor.position.copy(pts[pts.length - 1]);

    const pepKey = `${count}|${Math.round(p * 3)}`;
    if (pepKey !== ud.lastPepKey) {
      ud.lastPepKey = pepKey;
      const curve = new T.CatmullRomCurve3(pts);
      const segs = Math.min(72, count * 4);
      const sampled = [];
      const styles = [];
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const idx = Math.min(count - 1, Math.round(u * (count - 1)));
        const tag = ssTag[idx];
        const colHex = fold23 > 0.5 ? pal.apolar : (tag === 'E' ? pal.strandLead : (tag === 'H' ? pal.accent : pal.polar));
        const ribW = 0.11 + (tag === 'E' ? 0.24 : 0.16) * fold12;
        sampled.push(curve.getPoint(u));
        styles.push({ w: ribW, h: 0.065, flat: tag === 'E' && fold12 > 0.5, color: new T.Color(colHex) });
      }
      if (!updateBishopRibbonInPlace(T, A.pepRibbon.geometry, sampled, styles, 8)) {
        const nextGeo = buildBishopRibbonGeometry(T, sampled, styles, 8);
        if (A.pepRibbon.geometry && !A.pepRibbon.geometry.userData?.pooled) A.pepRibbon.geometry.dispose?.();
        A.pepRibbon.geometry = nextGeo;
      }
    }

    const showBeads = fold12 < 0.72;
    A.pepBeads.forEach((b, i) => {
      b.visible = showBeads && i < count;
      if (b.visible) b.position.copy(pts[i]);
    });

    // Pontes H na α-hélice e na folha-β durante 2ª ordem
    if (A.pepHbInst) {
      const showHb = fold12 > 0.35 && fold23 < 0.65 && pts.length >= 16;
      A.pepHbInst.visible = showHb;
      if (showHb) {
        const mtx = new T.Matrix4();
        const zeroM = new T.Matrix4().makeScale(0, 0, 0);
        let hIdx = 0;
        for (let k = 0; k < 5 && k + 4 < 10 && hIdx < A.pepHbInst.count; k++) {
          placeCylinderMatrix(T, mtx, pts[k], pts[k + 4], 0.025);
          A.pepHbInst.setMatrixAt(hIdx++, mtx);
        }
        for (let k = 0; k < 4 && 19 - k < pts.length && hIdx < A.pepHbInst.count; k++) {
          placeCylinderMatrix(T, mtx, pts[10 + k], pts[19 - k], 0.028);
          A.pepHbInst.setMatrixAt(hIdx++, mtx);
        }
        for (let i = hIdx; i < A.pepHbInst.count; i++) A.pepHbInst.setMatrixAt(i, zeroM);
        A.pepHbInst.instanceMatrix.needsUpdate = true;
      }
    }

    if (A.cryoShell) {
      A.cryoShell.visible = fold23 > 0.35;
      A.cryoShell.position.set(cytoX, foldCenterY, 0);
      if (A.cryoShell.material) A.cryoShell.material.opacity = 0.14 * fold23;
    }

    if (fold34 > 0.05) {
      A.partnerSub.visible = true;
      const pOff = (1 - fold34) * 2.4;
      A.partnerSub.position.set(cytoX + 1.15 + pOff, foldCenterY, -0.35);
      A.partnerSub.rotation.y = Math.PI * 0.85;
      if (!A.partnerSub.geometry?.attributes?.position) {
        const pCurve = new T.CatmullRomCurve3(pts.map((pt) => new T.Vector3(pt.x - cytoX, pt.y - foldCenterY, pt.z)));
        const ps = [];
        const pst = [];
        const pCol = new T.Color(pal.strandLag);
        for (let s = 0; s <= 32; s++) {
          ps.push(pCurve.getPoint(s / 32));
          pst.push({ w: 0.22, h: 0.08, flat: false, color: pCol });
        }
        A.partnerSub.geometry = buildBishopRibbonGeometry(T, ps, pst, 8);
      }
    } else {
      A.partnerSub.visible = false;
    }

    if (A.hbExtras) {
      A.hbExtras.visible = fold34 > 0.35;
      A.hbExtras.position.set(cytoX, foldCenterY, 0);
      A.hbExtras.scale.setScalar(0.5 + 0.5 * fold34);
    }
    if (A.val6Marker) {
      A.val6Marker.visible = fold23 > 0.5 && (ud.isSickle || ud.mutAaIdx >= 0);
      if (A.val6Marker.visible) A.val6Marker.position.set(cytoX + 0.95, foldCenterY + 0.65, 0.55);
    }
  } else {
    A.heroPeptide.visible = false;
  }

  // focusRing acompanha transição espacial Núcleo -> Citoplasma (preserva x > 0 em fases >= 2!)
  if (ud.focusRing) {
    ud.focusRing.position.x = phaseIdx <= 1 ? (-0.6 + smoothstep(30, 50, p) * 0.9) : (0.5 + smoothstep(52, 70, p) * 1.3);
  }
}

export function updateDogma3dFrame(group, dt, now) {
  if (!group?.userData?.actors) return;
  const t = (now || 0) * 0.001;
  const A = group.userData.actors;
  if (A.helicase?.visible) A.helicase.rotation.x += dt * 1.45;
  if (A.dnaPol?.visible && A.dnaPol.userData.fingers) A.dnaPol.userData.fingers.rotation.z = Math.sin(t * 4.8) * 0.12;
  if (A.dnaPolLag?.visible && A.dnaPolLag.userData.fingers) A.dnaPolLag.userData.fingers.rotation.z = Math.sin(t * 4.8 + 1.4) * 0.12;
  if (A.topo?.visible && A.topo.userData.jawTop) {
    const ch = Math.sin(t * 4.0) * 0.14;
    A.topo.userData.jawTop.position.y = 0.96 + ch;
    A.topo.userData.jawBot.position.y = -0.96 - ch;
  }
  // Lariat flutua organicamente (sem girar como moeda!)
  if (A.spliceGroup?.visible) {
    A.spliceGroup.rotation.z = Math.sin(t * 1.35) * 0.06;
    A.spliceGroup.rotation.x = Math.cos(t * 1.05) * 0.04;
  }
  if (A.riboGroup?.visible && A.riboGroup.userData.ptc) A.riboGroup.userData.ptc.rotation.z += dt * 0.9;
}
