/**
 * assets/js/beta/three/scene_bdna_canon_3d.js
 * Expansão E3: Atlas Cap. 2 — Dupla-Hélice B-DNA Canônica & Regra de Chargaff 3D:
 * - 16 pb com proporção exata de A=T vs. C≡G sincronizada ao slider %A de Chargaff
 * - Sulco Maior (22 Å) vs. Sulco Menor (12 Å), antiparalelismo 5'→3' / 3'←5' e Purina (58%) vs. Pirimidina (42%)
 * - Conformações B-DNA (10,5 pb/volta), A-DNA (11 pb, inclinado) e Z-DNA (12 pb, levógiro) no Nível Avançado
 */

import { addDnaBasePairVisuals } from './mol_primitives_3d.js';

const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function getBdnaCanon3dTopologyKey(opts = {}) {
  return `${Math.round(Number(opts.pctA ?? 28))}|${opts.form || 'B'}|${opts.detailLevel || 'intermediate'}`;
}

function buildChargaffSeq(pctA = 28, n = 16) {
  const atFrac = Math.max(0.1, Math.min(0.9, (Number(pctA) * 2) / 100));
  const atCount = Math.max(2, Math.min(n - 2, Math.round(n * atFrac)));
  const out = [];
  for (let i = 0; i < n; i++) {
    const useAt = ((i * atCount) % n) < atCount;
    out.push(useAt ? (i % 2 === 0 ? 'A' : 'T') : (i % 2 === 0 ? 'G' : 'C'));
  }
  return out;
}

export function buildBdnaCanon3dScene(THREE, opts = {}, matBank) {
  const {
    pctA = 28,
    form = 'B',
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const n = 16;
  const seq = buildChargaffSeq(pctA, n);

  const isA = form === 'A';
  const isZ = form === 'Z';
  const bpPerTurn = isZ ? -12.0 : (isA ? 11.0 : 10.5);
  const rise = isA ? 0.36 : (isZ ? 0.50 : 0.44);
  const radius = isA ? 1.18 : (isZ ? 0.88 : 1.04);
  const phaseGap = isA ? 2.45 : (isZ ? 2.85 : 2.25);

  const helixRoot = new THREE.Group();
  helixRoot.userData.animRole = 'bdna-spin';

  const ptsA = [];
  const ptsB = [];
  const pairsData = [];
  let atAnchor = null;
  let cgAnchor = null;

  for (let i = 0; i < n; i++) {
    const y = (i - (n - 1) * 0.5) * rise;
    const ang = (i / bpPerTurn) * Math.PI * 2;
    const zig = isZ ? ((i % 2) * 0.14) : 0;
    const pA = new THREE.Vector3(Math.cos(ang) * (radius + zig), y, Math.sin(ang) * (radius + zig));
    const pB = new THREE.Vector3(Math.cos(ang + phaseGap) * (radius - zig), y + (isA ? 0.18 : 0), Math.sin(ang + phaseGap) * (radius - zig));
    ptsA.push(pA);
    ptsB.push(pB);
    const b1 = seq[i];
    const b2 = COMP[b1];
    pairsData.push({ pA, pB, b1, b2 });
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    if (!atAnchor && (b1 === 'A' || b1 === 'T') && i >= 5 && i <= 11) atAnchor = mid;
    if (!cgAnchor && (b1 === 'C' || b1 === 'G') && i >= 5 && i <= 11) cgAnchor = mid;
  }

  helixRoot.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 72, 0.115, 9, false), matBank.chains[0]),
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 72, 0.115, 9, false), matBank.chains[1])
  );

  // Cones direcionais antiparalelos (5'->3' na fita A, 3'<-5' na fita B)
  const coneGeo = new THREE.CylinderGeometry(0.01, 0.18, 0.40, 8);
  const arrowA = new THREE.Mesh(coneGeo, matBank.chains[0]);
  arrowA.position.copy(ptsA[n - 1]).add(new THREE.Vector3(0, 0.28, 0));
  const arrowB = new THREE.Mesh(coneGeo, matBank.chains[1]);
  arrowB.position.copy(ptsB[0]).add(new THREE.Vector3(0, -0.28, 0));
  arrowB.rotation.z = Math.PI;
  helixRoot.add(arrowA, arrowB);

  addDnaBasePairVisuals(THREE, helixRoot, pairsData, matBank, { detailLevel });
  // Deitar suavemente ou manter vertical elegante (vertical estilo modelo Watson-Crick de museu!)
  helixRoot.rotation.z = 0.22;
  group.add(helixRoot);

  const atPt = atAnchor || new THREE.Vector3(0, 0.4, 0);
  const cgPt = cgAnchor || new THREE.Vector3(0, -0.4, 0);
  const pctGC = Math.round(100 - Number(pctA) * 2);

  group.userData.annotations = [
    { id: 'bdna-53', anchor: ptsA[n - 1].clone(), label: "Fita 5'→3' (Antiparalela)", basicLabel: "Fita 5'→3'", colorHex: pal.accent, priority: 1 },
    { id: 'bdna-maj', anchor: [1.15, 0.65, 0.35], label: 'Sulco Maior (22 Å)', basicLabel: 'Sulco Maior', colorHex: pal.strandLead, priority: 1 },
    { id: 'bdna-bp', anchor: cgPt.clone(), label: `C≡G (3H) · GC ${pctGC}%`, basicLabel: 'Pares C≡G / A=T', colorHex: pal.success, priority: 1, cameraFocus: { target: cgPt.clone(), radius: 4.2 } },
    { id: 'bdna-min', anchor: [-1.15, -0.95, 0.35], label: 'Sulco Menor (12 Å)', colorHex: pal.muted, priority: 2 }
  ];
  group.userData.legend = [
    { label: 'A=T (2H)', colorHex: pal.basic },
    { label: 'C≡G (3H)', colorHex: pal.success },
    { label: `${form}-DNA (${Math.abs(bpPerTurn)} pb/volta)`, colorHex: pal.accent },
    { label: 'PO₄⁻', colorHex: '#f59e0b', minLevel: 'advanced' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 10.2 },
    { label: 'Par A=T (2H)', target: atPt.clone(), radius: 4.2 },
    { label: 'Par C≡G (3H)', target: cgPt.clone(), radius: 4.2 },
    { label: 'B-DNA', target: [0, 0, 0], radius: 10.2, dnaForm: 'B', advancedOnly: true },
    { label: 'A-DNA', target: [0, 0, 0], radius: 10.2, dnaForm: 'A', advancedOnly: true },
    { label: 'Z-DNA', target: [0, 0, 0], radius: 10.2, dnaForm: 'Z', advancedOnly: true }
  ];
  return group;
}

export function updateBdnaCanon3dFrame(group, dt) {
  if (!group) return;
  group.children.forEach((c) => {
    if (c.userData?.animRole === 'bdna-spin') c.rotation.y += dt * 0.26;
  });
}
