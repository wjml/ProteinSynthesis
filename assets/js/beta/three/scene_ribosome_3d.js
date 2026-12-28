/**
 * assets/js/beta/three/scene_ribosome_3d.js
 * Cena Three.js 3D editorial do Ribossomo 70S/80S com LOD (basic/intermediate/advanced):
 * - Subunidades Cryo-EM multi-lóbulo em vidro fosco Fresnel (60S+40S vs 50S+30S distintas)
 * - Túnel de saída polipeptídico translúcido, PTC dourado, RNAm com trincas de bases
 * - 3 tRNAs em L esculpidos (buildTrnaLShape) nos sítios E/P/A + cadeia polipeptídica emergente
 */

import { buildOrganicSurfaceGeometry, buildTrnaLShape, buildBishopRibbonGeometry } from './mol_primitives_3d.js';

function addTube(THREE, parent, pts, radius, mat, segs = 40) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat));
}

export function buildRibosome3dScene(THREE, opts = {}, matBank) {
  const {
    org = 'euk',
    stepIdx = 0,
    protein = [],
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isEuk = org !== 'prok';
  const isBasic = detailLevel === 'basic';
  const pal = matBank.palette;

  // 1. Subunidade Maior (60S/50S) Cryo-EM com Protuberância Central (CP), Braço L1 e Haste P
  const largeGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, 1.0, 0], r: isEuk ? 2.45 : 2.25, sharp: 2.0 },          // Protuberância Central (CP)
    { dir: [-1.0, 0.35, 0.2], r: 2.55, sharp: 1.9 },                   // Braço L1 (Sítio E)
    { dir: [1.0, 0.45, -0.15], r: isEuk ? 2.65 : 2.35, sharp: 1.8 },   // Haste P / L7-L12 (Sítio A)
    { dir: [0, -0.5, -0.9], r: 2.15, sharp: 1.6 }                      // Dorso
  ], isBasic ? 2 : 3);
  const largeSub = new THREE.Mesh(largeGeo, matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.15, vertexColors: true }));
  largeSub.position.set(0, 1.45, -0.15);
  largeSub.scale.set(1.18, 0.88, 0.84);
  largeSub.renderOrder = 2;
  largeSub.userData = {
    pickable: true,
    pickMeta: {
      kind: 'large',
      label: isEuk ? 'Subunidade Maior 60S (28S rRNA · PTC)' : 'Subunidade Maior 50S (23S rRNA · PTC)',
      title: isEuk ? 'Subunidade Maior 60S' : 'Subunidade Maior 50S',
      subtitle: 'Ribozima catalítica · Túnel de saída polipeptídico',
      body: 'Catalisa a ligação peptídica no Centro Peptidil Transferase (PTC) usando o rRNA como ribozima.'
    }
  };

  // 2. Subunidade Menor (40S/30S) Cryo-EM com Cabeça, Pescoço e Corpo
  const smallGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.7, 0.5, 0.3], r: isEuk ? 1.85 : 1.65, sharp: 1.9 }, // Cabeça / Bico
    { dir: [0.85, 0.2, 0.2], r: 1.75, sharp: 1.8 },                 // Plataforma
    { dir: [0, -0.85, 0], r: 1.95, sharp: 1.6 }                    // Corpo
  ], isBasic ? 2 : 3);
  const smallSub = new THREE.Mesh(smallGeo, matBank.makeEnzymeShell(pal.strandLead, { rimHex: pal.accent, opacity: 0.16, vertexColors: true }));
  smallSub.position.set(0, -1.28, -0.1);
  smallSub.scale.set(1.22, 0.62, 0.82);
  smallSub.renderOrder = 2;
  smallSub.userData = {
    pickable: true,
    pickMeta: {
      kind: 'small',
      label: isEuk ? 'Subunidade Menor 40S (decodificação)' : 'Subunidade Menor 30S (Shine-Dalgarno)',
      title: isEuk ? 'Subunidade Menor 40S' : 'Subunidade Menor 30S',
      subtitle: 'Centro de decodificação códon–anticódon',
      body: 'Verifica a geometria Watson-Crick entre cada códon do mRNA e o anticódon do tRNA entrante.'
    }
  };
  group.add(largeSub, smallSub);

  // Túnel de saída polipeptídico (cilindro translúcido interno)
  if (!isBasic) {
    const tunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.42, 2.3, 14, 1, true),
      matBank.makeEnzymeShell(pal.iridescentEnd, { opacity: 0.12 })
    );
    tunnel.position.set(0.15, 2.15, 0.08);
    tunnel.renderOrder = 2;
    group.add(tunnel);
  }

  // Centro Peptidil Transferase (PTC) em destaque dourado
  const ptc = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.08, 10, 24), matBank.disulfide);
  ptc.position.set(0.15, 0.96, 0.30);
  ptc.userData = {
    pickable: true,
    pickMeta: {
      kind: 'ptc',
      label: 'Centro Peptidil Transferase (PTC · Ribozima)',
      title: 'Centro Peptidil Transferase (PTC)',
      subtitle: 'Formação da ligação peptídica',
      body: 'Transfere a cadeia polipeptídica do tRNA no Sítio P para o aminoácido do tRNA no Sítio A.'
    }
  };
  group.add(ptc);

  // Fita de RNAm 5'→3' atravessando o canal + trincas de bases dos códons
  const mrnaPts = [];
  for (let i = 0; i < 19; i++) {
    const t = i / 18;
    const x = (t - 0.5) * 9.2;
    const y = -0.45 + Math.sin(t * Math.PI * 2) * 0.14;
    const z = Math.cos(t * Math.PI * 2) * 0.16;
    mrnaPts.push(new THREE.Vector3(x, y, z));
  }
  addTube(THREE, group, mrnaPts, 0.095, matBank.chains[2], 56);

  if (!isBasic) {
    const baseGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.24, 6);
    const codonMats = [matBank.basic, matBank.apolar, matBank.polar];
    [-1.45, 0, 1.45].forEach((cx) => {
      for (let b = -1; b <= 1; b++) {
        const bm = new THREE.Mesh(baseGeo, codonMats[b + 1]);
        bm.position.set(cx + b * 0.13, -0.32, 0.12);
        group.add(bm);
      }
    });
  }

  // 3 tRNAs em L esculpidos nos sítios E / P / A convergindo ao PTC central
  const sites = [
    { id: 'E', x: -1.35, rotY: 0.18, mat: matBank.backbone, accent: matBank.muted || matBank.coil, label: 'Sítio E (Saída · tRNA descarregado)', kind: 'trna_e' },
    { id: 'P', x: -0.10, rotY: 0.0, mat: matBank.chains[0], accent: matBank.disulfide, label: 'Sítio P (Peptidil-tRNA)', kind: 'trna_p' },
    { id: 'A', x: 1.35, rotY: Math.PI - 0.18, mat: matBank.chains[1], accent: matBank.hbVal6, label: 'Sítio A (Aminoacil-tRNA entrante)', kind: 'trna_a' }
  ];
  const aaGeo = new THREE.SphereGeometry(0.24, 14, 12);
  let trnaA = null;
  let pSiteTip = new THREE.Vector3(0.15, 1.05, 0.22);
  sites.forEach((s, idx) => {
    const activeSite = stepIdx > 0 || idx === 1;
    if (!activeSite && idx === 0) return;
    const trna = buildTrnaLShape(THREE, s.mat, { accentMat: s.accent, detailLevel, scale: 1.02 });
    trna.position.set(s.x, 0.36, 0.14);
    trna.rotation.y = s.rotY;
    if (idx > 0) {
      const aaMesh = new THREE.Mesh(aaGeo, idx === 2 ? matBank.basic : matBank.polar);
      aaMesh.position.set(0.74, 0.78, 0);
      aaMesh.userData = {
        pickable: true,
        pickMeta: { kind: s.kind, label: s.label, title: `Sítio ${s.id}`, subtitle: s.label, body: 'tRNA em formato de L invertido conectando o anticódon (base) ao aminoácido 3\'-CCA (topo).' }
      };
      trna.add(aaMesh);
      if (idx === 1) pSiteTip = new THREE.Vector3(s.x + 0.72, 0.36 + 0.78, 0.14);
    }
    group.add(trna);
    if (idx === 2) trnaA = trna;
  });

  // Filamentos sutis de rRNA (28S/23S) no interior da subunidade maior (advanced)
  if (detailLevel === 'advanced') {
    const rrnaPts = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 13) * Math.PI * 1.8 - 0.9;
      rrnaPts.push(new THREE.Vector3(Math.sin(a) * 1.65, 1.45 + Math.cos(a * 2) * 0.45, -0.55 + Math.cos(a) * 0.4));
    }
    addTube(THREE, group, rrnaPts, 0.055, matBank.chains[5] || matBank.polar, 28);
  }

  // Cadeia polipeptídica acoplada ao Sítio P emergindo pelo túnel em mini α-hélice
  const pepLen = Math.max(3, Math.min(18, Number(stepIdx) || protein.length || 5));
  const pepPts = [pSiteTip.clone()];
  for (let i = 0; i < pepLen; i++) {
    const ang = i * 0.92;
    pepPts.push(new THREE.Vector3(
      0.15 + Math.cos(ang) * (0.24 + i * 0.03),
      1.32 + i * 0.26,
      0.08 + Math.sin(ang) * (0.24 + i * 0.03)
    ));
  }
  if (!isBasic && pepPts.length >= 3) {
    const curve = new THREE.CatmullRomCurve3(pepPts);
    const segs = pepPts.length * 4;
    const sampled = [];
    const styles = [];
    const col = new THREE.Color(pal.apolar);
    for (let s = 0; s <= segs; s++) {
      sampled.push(curve.getPoint(s / segs));
      styles.push({ w: 0.14, h: 0.06, flat: false, color: col });
    }
    group.add(new THREE.Mesh(buildBishopRibbonGeometry(THREE, sampled, styles, 8), matBank.vertexRibbon));
  } else {
    addTube(THREE, group, pepPts, 0.09, matBank.apolar, pepLen * 4);
  }
  const beadGeo = new THREE.SphereGeometry(0.16, 10, 8);
  pepPts.forEach((p, idx) => {
    const res = protein[idx];
    const bead = new THREE.Mesh(beadGeo, matBank.chemForType(res?.type || 'Apolar'));
    bead.position.copy(p);
    group.add(bead);
  });

  group.userData.ptc = ptc;
  group.userData.largeSub = largeSub;
  group.userData.trnaA = trnaA;
  group.userData.supportsCutaway = true;
  group.userData.cutawayOffset = 0.28;
  group.userData.annotations = [
    { id: 'ribo-a', anchor: [1.45, 0.9, 0.2], label: 'Sítio A (Entrada)', basicLabel: 'Sítio A', colorHex: pal.strandLead, priority: 1, cameraFocus: { target: [1.45, 0.4, 0], radius: 5.2 } },
    { id: 'ribo-p', anchor: [0.15, 0.96, 0.3], label: 'Sítio P + PTC', basicLabel: 'Sítio P (Ligação)', colorHex: '#eab308', priority: 1, cameraFocus: { target: [0.15, 0.9, 0], radius: 5.2 } },
    ...(stepIdx > 0 ? [{ id: 'ribo-e', anchor: [-1.45, 0.6, 0.2], label: 'Sítio E (Saída)', colorHex: pal.muted, priority: 2 }] : []),
    { id: 'ribo-tun', anchor: [0.15, 2.7, 0.1], label: 'Túnel Polipeptídico', basicLabel: 'Proteína Nascendo', colorHex: pal.apolar, priority: 1 }
  ];
  group.userData.legend = [
    { label: isEuk ? '60S' : '50S', colorHex: pal.accent },
    { label: isEuk ? '40S' : '30S', colorHex: pal.strandLead },
    { label: 'mRNA', colorHex: pal.strandLag },
    { label: 'PTC', colorHex: '#eab308' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0.4, 0], radius: 11.5 },
    { label: 'Sítio A', target: [1.45, 0.4, 0], radius: 5.2 },
    { label: 'Sítio P + PTC', target: [0.15, 0.9, 0], radius: 5.2 },
    { label: 'Túnel', target: [0.15, 2.4, 0], radius: 5.6, advancedOnly: true }
  ];

  return group;
}

export function updateRibosome3dFrame(group, dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  if (group.userData.ptc) group.userData.ptc.rotation.z += dt * 1.1;
  if (group.userData.largeSub) group.userData.largeSub.rotation.y = Math.sin(t * 1.3) * 0.055;
  if (group.userData.trnaA) group.userData.trnaA.position.y = 0.36 + Math.sin(t * 2.2) * 0.08;
}
