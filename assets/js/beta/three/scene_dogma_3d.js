/**
 * assets/js/beta/three/scene_dogma_3d.js
 * Palco 3D Cinematográfico do Dogma Central Contínuo (5 estações espaciais):
 * 1. Replicação (B-DNA + Helicase)
 * 2. Transcrição & Splicing (Bolha RNA Pol II + pré-RNAm + Lariat + opcional RT)
 * 3. Poro Nuclear Octogonal 3D (NPC em Eucarioto) ou Acoplamento 70S (Procarioto)
 * 4. Tradução (Ribossomo 80S/70S translúcido + tRNAs em L + peptídeo)
 * 5. Dobramento 1ª–4ª (Hélice/glóbulo proteico 3D ou destaque HbS Val6)
 */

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

export function buildDogma3dScene(THREE, opts = {}, matBank) {
  const {
    progress = 0,
    phaseIdx = 0,
    isEuk = true,
    showRt = false,
    isSickle = false
  } = opts;

  const group = new THREE.Group();
  const activeIdx = Math.max(0, Math.min(4, Number(phaseIdx) || 0));

  // ── Estação 1 (x = -7.6): Replicação B-DNA 3D ────────────────────────────
  const st1 = new THREE.Group();
  st1.position.set(STATION_X[0], 0, 0);
  const s1a = [];
  const s1b = [];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = (t - 0.5) * 2.8;
    const ang = t * Math.PI * 3.2;
    const open = i < 6 ? (6 - i) * 0.12 : 0;
    s1a.push(new THREE.Vector3(x, Math.cos(ang) * (0.52 + open), Math.sin(ang) * (0.52 + open)));
    s1b.push(new THREE.Vector3(x, -Math.cos(ang) * (0.52 + open), -Math.sin(ang) * (0.52 + open)));
  }
  addCurveTube(THREE, st1, s1a, 0.08, matBank.backbone, 40);
  addCurveTube(THREE, st1, s1b, 0.08, matBank.chains[1], 40);
  const hel = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.10, 10, 20), matBank.hbVal6);
  hel.rotation.y = Math.PI / 2;
  hel.position.set(-0.25, 0, 0);
  hel.userData = { pickable: true, pickMeta: { phase: 0, label: '1. Replicação · Helicase + B-DNA' } };
  st1.add(hel);
  group.add(st1);

  // ── Estação 2 (x = -3.8): Transcrição & Splicing (Lariat) ────────────────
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
  const rnaPol = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 14), matBank.chains[0]);
  rnaPol.scale.set(1.25, 0.9, 0.85);
  rnaPol.userData = { pickable: true, pickMeta: { phase: 1, label: '2. Transcrição · RNA Pol II + Splicing' } };
  st2.add(rnaPol);

  // Pré-RNAm saindo + laço lariat do íntron (em eucariotos)
  const mrnaOut = [
    new THREE.Vector3(0, 0.1, 0.4),
    new THREE.Vector3(0.65, 0.55, 0.6),
    new THREE.Vector3(1.35, 0.35, 0.2),
    new THREE.Vector3(2.1, 0.05, 0)
  ];
  addCurveTube(THREE, st2, mrnaOut, 0.08, matBank.chains[2], 24);
  if (isEuk) {
    const lariat = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 18), matBank.disulfide);
    lariat.position.set(0.85, 1.15, 0.35);
    st2.add(lariat);
  }
  if (showRt) {
    const rtArc = [
      new THREE.Vector3(1.1, -0.8, 0.5),
      new THREE.Vector3(0, -1.55, 0.7),
      new THREE.Vector3(-1.1, -0.7, 0.4)
    ];
    addCurveTube(THREE, st2, rtArc, 0.07, matBank.hbVal6, 20);
  }
  group.add(st2);

  // ── Estação 3 (x = 0): Poro Nuclear Octogonal (NPC) ou Acoplamento 70S ───
  const st3 = new THREE.Group();
  st3.position.set(STATION_X[2], 0, 0);
  if (isEuk) {
    const npcRing = new THREE.Group();
    const poreSubGeo = new THREE.SphereGeometry(0.24, 12, 10);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const sub = new THREE.Mesh(poreSubGeo, matBank.chains[4]);
      sub.position.set(0, Math.cos(a) * 1.05, Math.sin(a) * 1.05);
      sub.userData = { pickable: true, pickMeta: { phase: 2, label: '3. Poro Nuclear (NPC · 8 subunidades)' } };
      npcRing.add(sub);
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
  // Fita de RNAm maduro cruzando o poro rumo ao ribossomo
  addCurveTube(THREE, st3, [
    new THREE.Vector3(-1.7, 0.05, 0),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1.8, -0.05, 0)
  ], 0.075, matBank.chains[2], 24);
  group.add(st3);

  // ── Estação 4 (x = +3.8): Ribossomo 80S/70S + tRNAs + Peptídeo ───────────
  const st4 = new THREE.Group();
  st4.position.set(STATION_X[3], 0, 0);
  const riboMat = new THREE.MeshStandardMaterial({
    color: matBank.chains[0].color.clone(),
    roughness: 0.28,
    metalness: 0.15,
    transparent: true,
    opacity: 0.62
  });
  const largeSub = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 16), riboMat);
  largeSub.scale.set(1.2, 0.85, 0.9);
  largeSub.position.set(0, 0.55, 0);
  largeSub.userData = { pickable: true, pickMeta: { phase: 3, label: isEuk ? '4. Tradução · Ribossomo 80S (60S+40S)' : '4. Tradução · Ribossomo 70S (50S+30S)' } };
  const smallSub = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 14), riboMat);
  smallSub.scale.set(1.25, 0.65, 0.85);
  smallSub.position.set(0, -0.58, 0);
  st4.add(largeSub, smallSub);

  // 3 tRNAs nos sítios E, P, A
  const trnaGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.72, 8);
  [-0.45, 0, 0.45].forEach((tx, idx) => {
    const trna = new THREE.Mesh(trnaGeo, matBank.chains[(idx + 1) % matBank.chains.length]);
    trna.position.set(tx, 0.1, 0.18);
    trna.rotation.z = (idx - 1) * 0.18;
    st4.add(trna);
  });
  // Cadeia polipeptídica emergindo do túnel de saída
  const pepPts = [];
  for (let i = 0; i < 8; i++) {
    pepPts.push(new THREE.Vector3(0.15 + i * 0.24, 1.15 + Math.sin(i * 0.9) * 0.26, Math.cos(i * 0.8) * 0.22));
  }
  addCurveTube(THREE, st4, pepPts, 0.08, matBank.apolar, 24);
  group.add(st4);

  // ── Estação 5 (x = +7.6): Dobramento Proteico 1ª–4ª ──────────────────────
  const st5 = new THREE.Group();
  st5.position.set(STATION_X[4], 0, 0);
  const foldPts = [];
  for (let i = 0; i < 26; i++) {
    const u = i / 25;
    const a = i * 2.1;
    foldPts.push(new THREE.Vector3(Math.cos(a) * 0.92, (u - 0.5) * 2.2, Math.sin(a) * 0.92));
  }
  addCurveTube(THREE, st5, foldPts, 0.14, isSickle ? matBank.hbVal6 : matBank.helix, 56);
  const coreHit = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), isSickle ? matBank.hbVal6 : matBank.chains[3]);
  coreHit.userData = { pickable: true, pickMeta: { phase: 4, label: isSickle ? '5. Dobramento · Variante HbS (Val6)' : '5. Dobramento 1ª–4ª · Proteína Nativa' } };
  st5.add(coreHit);
  group.add(st5);

  // Anel de foco na estação ativa (acompanha progress / phaseIdx)
  const focusRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.055, 10, 36), matBank.disulfide);
  focusRing.position.set(STATION_X[activeIdx], -1.65, 0);
  focusRing.rotation.x = Math.PI / 2;
  group.add(focusRing);
  group.userData.focusRing = focusRing;
  group.userData.progress = progress;

  return group;
}

export function updateDogma3dFrame(group, dt) {
  if (!group) return;
  if (group.userData.npcRing) group.userData.npcRing.rotation.x += dt * 0.35;
  if (group.userData.focusRing) group.userData.focusRing.rotation.z += dt * 0.9;
}
