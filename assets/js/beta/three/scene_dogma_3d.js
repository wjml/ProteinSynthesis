/**
 * assets/js/beta/three/scene_dogma_3d.js
 * Palco 3D Cinematográfico do Dogma Central Contínuo (5 estações espaciais) com LOD:
 * 1. Replicação (B-DNA com bases + Helicase)
 * 2. Transcrição & Splicing (Bolha RNA Pol II Cryo-EM + pré-RNAm + Lariat + opcional RT)
 * 3. Envelope Nuclear Fresnel + Poro Nuclear Octogonal Arquitetônico (NPC + cesta) ou Acoplamento 70S
 * 4. Tradução (Ribossomo 80S/70S Cryo-EM Fresnel + tRNAs em L + peptídeo)
 * 5. Dobramento 1ª–4ª (Bishop Ribbon α-hélice/glóbulo ou destaque HbS Val6)
 */

import {
  addDnaBasePairVisuals,
  buildOrganicSurfaceGeometry,
  buildTrnaLShape,
  buildBishopRibbonGeometry
} from './mol_primitives_3d.js';

const STATION_X = [-7.6, -3.8, 0, 3.8, 7.6];

function addCurveTube(THREE, parent, pts, radius, mat, segs = 36) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 8, false), mat));
}

export function getDogma3dCameraTarget(phaseIdx = 0) {
  const idx = Math.max(0, Math.min(4, Number(phaseIdx) || 0));
  return STATION_X[idx];
}

export function getDogma3dTopologyKey(opts = {}) {
  return `${opts.isEuk ? 1 : 0}|${opts.showRt ? 1 : 0}|${opts.isSickle ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function buildDogma3dScene(THREE, opts = {}, matBank) {
  const {
    progress = 0,
    phaseIdx = 0,
    isEuk = true,
    showRt = false,
    isSickle = false,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const activeIdx = Math.max(0, Math.min(4, Number(phaseIdx) || 0));

  // ── Estação 1 (x = -7.6): Replicação B-DNA 3D com bases ──────────────────
  const st1 = new THREE.Group();
  st1.position.set(STATION_X[0], 0, 0);
  const s1a = [];
  const s1b = [];
  const s1Pairs = [];
  const seq1 = 'ATGGCCCTGTGGATGC';
  const comp = { A: 'T', T: 'A', C: 'G', G: 'C' };
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = (t - 0.5) * 2.8;
    const ang = t * Math.PI * 3.2;
    const open = i < 6 ? (6 - i) * 0.12 : 0;
    const pA = new THREE.Vector3(x, Math.cos(ang) * (0.56 + open), Math.sin(ang) * (0.56 + open));
    const pB = new THREE.Vector3(x, Math.cos(ang + 2.25) * (0.56 + open), Math.sin(ang + 2.25) * (0.56 + open));
    s1a.push(pA);
    s1b.push(pB);
    if (i >= 6) s1Pairs.push({ pA, pB, b1: seq1[i], b2: comp[seq1[i]] });
  }
  addDnaBasePairVisuals(THREE, st1, s1Pairs, matBank, { detailLevel: isBasic ? 'basic' : 'intermediate' });
  addCurveTube(THREE, st1, s1a, 0.08, matBank.backbone, 40);
  addCurveTube(THREE, st1, s1b, 0.08, matBank.chains[1], 40);
  const hel = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.10, 10, 20), matBank.hbVal6);
  hel.rotation.y = Math.PI / 2;
  hel.position.set(-0.25, 0, 0);
  hel.userData = { pickable: true, pickMeta: { phase: 0, label: '1. Replicação · Helicase + B-DNA' } };
  st1.add(hel);
  group.add(st1);

  // ── Estação 2 (x = -3.8): Transcrição & Splicing (Pol II Cryo-EM) ────────
  const st2 = new THREE.Group();
  st2.position.set(STATION_X[1], 0, 0);
  const dnaBubbleTop = [];
  const dnaBubbleBot = [];
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    const x = (t - 0.5) * 2.6;
    const bulge = Math.sin(t * Math.PI) * 0.65;
    dnaBubbleTop.push(new THREE.Vector3(x, 0.35 + bulge, 0));
    dnaBubbleBot.push(new THREE.Vector3(x, -0.35 - bulge, 0));
  }
  addCurveTube(THREE, st2, dnaBubbleTop, 0.07, matBank.backbone, 28);
  addCurveTube(THREE, st2, dnaBubbleBot, 0.07, matBank.backbone, 28);
  const polGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.8, 0.6, 0.2], r: 0.72, sharp: 1.8 },
    { dir: [0.8, -0.5, 0.2], r: 0.68, sharp: 1.8 }
  ], 2);
  const rnaPol = new THREE.Mesh(polGeo, matBank.makeEnzymeShell(pal.accent, { opacity: 0.22, vertexColors: true }));
  rnaPol.renderOrder = 2;
  rnaPol.userData = { pickable: true, pickMeta: { phase: 1, label: '2. Transcrição · RNA Pol II + Splicing' } };
  st2.add(rnaPol);

  addCurveTube(THREE, st2, [
    new THREE.Vector3(0, 0.1, 0.35),
    new THREE.Vector3(0.65, 0.55, 0.55),
    new THREE.Vector3(1.35, 0.35, 0.2),
    new THREE.Vector3(2.1, 0.05, 0)
  ], 0.08, matBank.chains[2], 24);
  if (isEuk) {
    const lariat = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 18), matBank.disulfide);
    lariat.position.set(0.85, 1.15, 0.35);
    st2.add(lariat);
  }
  if (showRt) {
    addCurveTube(THREE, st2, [
      new THREE.Vector3(1.1, -0.8, 0.5),
      new THREE.Vector3(0, -1.55, 0.7),
      new THREE.Vector3(-1.1, -0.7, 0.4)
    ], 0.07, matBank.hbVal6, 20);
  }
  group.add(st2);

  // ── Estação 3 (x = 0): Envelope Nuclear Fresnel + NPC Arquitetônico ──────
  const st3 = new THREE.Group();
  st3.position.set(STATION_X[2], 0, 0);
  if (isEuk) {
    // Membrana Nuclear translúcida separando Núcleo (esq) e Citoplasma (dir)
    if (!isBasic && THREE.PlaneGeometry) {
      const mem = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 5.2),
        matBank.makeEnzymeShell(pal.strandLead, { rimHex: pal.iridescentEnd, opacity: 0.14 })
      );
      mem.rotation.y = Math.PI / 2;
      mem.scale.set(24, 1, 1);
      mem.renderOrder = 1;
      st3.add(mem);
    }
    const npcRing = new THREE.Group();
    const poreSubGeo = new THREE.SphereGeometry(0.22, 10, 8);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const sub = new THREE.Mesh(poreSubGeo, matBank.chains[4]);
      sub.position.set(0, Math.cos(a) * 1.05, Math.sin(a) * 1.05);
      sub.userData = { pickable: true, pickMeta: { phase: 2, label: '3. Poro Nuclear (NPC · 8 subunidades + Cesta)' } };
      npcRing.add(sub);
      // Filamentos citoplasmáticos (dir) + cesta nuclear (esq)
      if (!isBasic) {
        addCurveTube(THREE, npcRing, [
          sub.position.clone(),
          new THREE.Vector3(-0.75, Math.cos(a) * 0.65, Math.sin(a) * 0.65)
        ], 0.032, matBank.chains[4], 6);
        addCurveTube(THREE, npcRing, [
          sub.position.clone(),
          new THREE.Vector3(0.62, Math.cos(a) * 1.25, Math.sin(a) * 1.25)
        ], 0.028, matBank.chains[4], 6);
      }
    }
    const poreTorus = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 10, 28), matBank.chains[4]);
    poreTorus.rotation.y = Math.PI / 2;
    npcRing.add(poreTorus);
    st3.add(npcRing);
    group.userData.npcRing = npcRing;
  } else {
    const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.11, 10, 22), matBank.chains[1]);
    bridge.rotation.y = Math.PI / 2;
    bridge.userData = { pickable: true, pickMeta: { phase: 2, label: '3. Acoplamento Transcrição–Tradução 70S' } };
    st3.add(bridge);
  }
  addCurveTube(THREE, st3, [
    new THREE.Vector3(-1.7, 0.05, 0),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1.8, -0.05, 0)
  ], 0.075, matBank.chains[2], 24);
  // Pacote luminoso de RNAm atravessando o poro
  const mrnaPulse = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), matBank.disulfide);
  st3.add(mrnaPulse);
  group.userData.mrnaPulse = mrnaPulse;
  group.add(st3);

  // ── Estação 4 (x = +3.8): Ribossomo Cryo-EM Fresnel + tRNAs em L ─────────
  const st4 = new THREE.Group();
  st4.position.set(STATION_X[3], 0, 0);
  const riboMat = matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.16, vertexColors: true });
  const largeSub = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, 1, 0], r: 1.05, sharp: 1.8 },
    { dir: [-1, 0.2, 0], r: 1.15, sharp: 1.8 },
    { dir: [1, 0.3, 0], r: 1.15, sharp: 1.8 }
  ], 2), riboMat);
  largeSub.position.set(0, 0.56, 0);
  largeSub.scale.set(1.05, 0.78, 0.85);
  largeSub.renderOrder = 2;
  largeSub.userData = { pickable: true, pickMeta: { phase: 3, label: isEuk ? '4. Tradução · Ribossomo 80S (60S+40S)' : '4. Tradução · Ribossomo 70S (50S+30S)' } };
  const smallSub = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.8, 0, 0], r: 0.82, sharp: 1.8 },
    { dir: [0.8, 0, 0], r: 0.82, sharp: 1.8 }
  ], 2), matBank.makeEnzymeShell(pal.strandLead, { opacity: 0.16, vertexColors: true }));
  smallSub.position.set(0, -0.58, 0);
  smallSub.scale.set(1.05, 0.56, 0.82);
  smallSub.renderOrder = 2;
  st4.add(largeSub, smallSub);

  [-0.45, 0, 0.45].forEach((tx, idx) => {
    const trna = buildTrnaLShape(THREE, matBank.chains[(idx + 1) % matBank.chains.length], { detailLevel: 'basic', scale: 0.55 });
    trna.position.set(tx, 0.12, 0.16);
    st4.add(trna);
  });
  const pepPts = [];
  for (let i = 0; i < 8; i++) {
    pepPts.push(new THREE.Vector3(0.15 + i * 0.24, 1.15 + Math.sin(i * 0.9) * 0.26, Math.cos(i * 0.8) * 0.22));
  }
  addCurveTube(THREE, st4, pepPts, 0.08, matBank.apolar, 24);
  group.add(st4);

  // ── Estação 5 (x = +7.6): Dobramento Proteico em α-hélice Bishop suave ───
  const st5 = new THREE.Group();
  st5.position.set(STATION_X[4], 0, 0);
  const foldCtrl = [];
  for (let i = 0; i < 18; i++) {
    const u = i / 17;
    const a = i * ((2 * Math.PI) / 3.6);
    foldCtrl.push(new THREE.Vector3(Math.cos(a) * 0.72, (u - 0.5) * 2.4, Math.sin(a) * 0.72));
  }
  const foldCurve = new THREE.CatmullRomCurve3(foldCtrl);
  const foldPts = [];
  const foldStyles = [];
  const foldCol = new THREE.Color(isSickle ? pal.danger : pal.accent);
  for (let i = 0; i <= 72; i++) {
    foldPts.push(foldCurve.getPoint(i / 72));
    foldStyles.push({ w: 0.22, h: 0.075, flat: false, color: foldCol });
  }
  st5.add(new THREE.Mesh(buildBishopRibbonGeometry(THREE, foldPts, foldStyles, 10), matBank.vertexRibbon));
  const coreHit = new THREE.Mesh(new THREE.SphereGeometry(0.40, 14, 12), isSickle ? matBank.hbVal6 : matBank.hbIron);
  coreHit.userData = { pickable: true, pickMeta: { phase: 4, label: isSickle ? '5. Dobramento · Variante HbS (Val6)' : '5. Dobramento 1ª–4ª · Proteína Nativa' } };
  st5.add(coreHit);
  group.add(st5);

  const focusRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.055, 10, 36), matBank.disulfide);
  focusRing.position.set(STATION_X[activeIdx], -1.65, 0);
  focusRing.rotation.x = Math.PI / 2;
  group.add(focusRing);
  group.userData.focusRing = focusRing;
  group.userData.progress = progress;

  group.userData.annotations = [
    { id: 'dg-1', anchor: [STATION_X[0], 1.45, 0], label: '1. Replicação', colorHex: pal.strandLead, priority: 1, cameraFocus: { target: [STATION_X[0], 0, 0], radius: 7.2 } },
    { id: 'dg-2', anchor: [STATION_X[1], 1.45, 0], label: '2. Transcrição', colorHex: pal.accent, priority: 1, cameraFocus: { target: [STATION_X[1], 0, 0], radius: 7.2 } },
    { id: 'dg-3', anchor: [STATION_X[2], 1.55, 0], label: isEuk ? '3. Poro Nuclear' : '3. Acoplamento 70S', colorHex: pal.success, priority: 2, cameraFocus: { target: [STATION_X[2], 0, 0], radius: 7.2 } },
    { id: 'dg-4', anchor: [STATION_X[3], 1.55, 0], label: '4. Tradução', colorHex: pal.strandLag, priority: 1, cameraFocus: { target: [STATION_X[3], 0, 0], radius: 7.2 } },
    { id: 'dg-5', anchor: [STATION_X[4], 1.55, 0], label: '5. Dobramento', colorHex: pal.apolar, priority: 2, cameraFocus: { target: [STATION_X[4], 0, 0], radius: 7.2 } }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 16.5 },
    { label: '1. DNA', target: [STATION_X[0], 0, 0], radius: 7.2 },
    { label: '2. RNA', target: [STATION_X[1], 0, 0], radius: 7.2 },
    { label: isEuk ? '3. Poro' : '3. 70S', target: [STATION_X[2], 0, 0], radius: 7.2 },
    { label: '4. Ribossomo', target: [STATION_X[3], 0, 0], radius: 7.2 },
    { label: '5. Proteína', target: [STATION_X[4], 0, 0], radius: 7.2 }
  ];

  return group;
}

export function updateDogma3dState(group, opts = {}) {
  if (!group) return;
  const activeIdx = Math.max(0, Math.min(4, Number(opts.phaseIdx) || 0));
  if (group.userData.focusRing) {
    group.userData.focusRing.position.x = STATION_X[activeIdx];
  }
  group.userData.progress = opts.progress ?? group.userData.progress;
}

export function updateDogma3dFrame(group, dt, now) {
  if (!group) return;
  if (group.userData.npcRing) group.userData.npcRing.rotation.x += dt * 0.35;
  if (group.userData.focusRing) group.userData.focusRing.rotation.z += dt * 0.9;
  if (group.userData.mrnaPulse) {
    const u = ((now || 0) * 0.00045) % 1;
    group.userData.mrnaPulse.position.x = -1.6 + u * 3.2;
  }
}
