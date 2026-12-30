/**
 * assets/js/beta/three/scene_bdna_canon_3d.js
 * Expansão E3: Atlas Cap. 2 — Dupla-Hélice B/A/Z-DNA Canônica & Regra de Chargaff 3D:
 * - 16 pb sincronizados ao slider %A de Chargaff, pares clicáveis e âncoras vivas dentro de helixRoot
 * - Conformações verdadeiras: B-DNA (10,5 pb destro, 22 Å / 12 Å), A-DNA (11 pb destro, tilt ~20° + núcleo oco)
 *   e Z-DNA (12 pb levógiro zig-zag, sulco único profundo)
 * - Animação sincronizada ao botão "Pausar/Animar 3D" via updateBdnaCanon3dState (sem giro incondicional!)
 */

import { addDnaBasePairVisuals } from './mol_primitives_3d.js';

const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function getBdnaCanon3dTopologyKey(opts = {}) {
  return `${Math.round(Number(opts.pctA ?? 28))}|${opts.form || 'B'}|${opts.detailLevel || 'intermediate'}`;
}

export function updateBdnaCanon3dState(group, opts = {}) {
  if (!group?.userData) return;
  if ('animated' in opts) group.userData.animating = Boolean(opts.animated);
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
    animated = false,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const n = 16;
  const seq = buildChargaffSeq(pctA, n);

  const isA = form === 'A';
  const isZ = form === 'Z';
  // B-DNA e A-DNA: destras (right-handed -> ang negativo ao subir em +Y); Z-DNA: levógira (ang positivo!)
  const bpPerTurn = isZ ? 12.0 : (isA ? 11.0 : 10.5);
  const handSign = isZ ? 1 : -1;
  const rise = isA ? 0.33 : (isZ ? 0.48 : 0.44);
  const radius = isA ? 1.24 : (isZ ? 0.86 : 1.04);
  const phaseGap = handSign * (isA ? 2.45 : (isZ ? 2.75 : 2.25));

  const helixRoot = new THREE.Group();
  helixRoot.userData.animRole = 'bdna-spin';

  const ptsA = [];
  const ptsB = [];
  const pairsData = [];
  let atAnchorPt = null;
  let cgAnchorPt = null;

  const hitMat = matBank.hitProxy;
  const hitGeo = new THREE.SphereGeometry(0.28, 8, 6);

  for (let i = 0; i < n; i++) {
    const y = (i - (n - 1) * 0.5) * rise;
    const ang = handSign * (i / bpPerTurn) * Math.PI * 2;
    const zig = isZ ? (i % 2 === 0 ? 0.22 : -0.16) : 0;
    // Em A-DNA, os pares ficam deslocados do eixo central (núcleo oco) e inclinados ~20°
    const aRadOff = isA ? 0.24 : 0;
    const pA = new THREE.Vector3(Math.cos(ang) * (radius + zig) + Math.cos(ang + 0.4) * aRadOff, y, Math.sin(ang) * (radius + zig) + Math.sin(ang + 0.4) * aRadOff);
    const pB = new THREE.Vector3(Math.cos(ang + phaseGap) * (radius - zig) + Math.cos(ang + 0.4) * aRadOff, y + (isA ? 0.34 : 0), Math.sin(ang + phaseGap) * (radius - zig) + Math.sin(ang + 0.4) * aRadOff);
    ptsA.push(pA);
    ptsB.push(pB);
    const b1 = seq[i];
    const b2 = COMP[b1];
    pairsData.push({ pA, pB, b1, b2 });
    const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
    if (!atAnchorPt && (b1 === 'A' || b1 === 'T') && i >= 5 && i <= 11) atAnchorPt = mid.clone();
    if (!cgAnchorPt && (b1 === 'C' || b1 === 'G') && i >= 5 && i <= 11) cgAnchorPt = mid.clone();

    const isGc = b1 === 'C' || b1 === 'G';
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.copy(mid);
    hit.userData = {
      pickable: true,
      pickMeta: {
        kind: 'bdna_bp',
        label: `Par #${i + 1}: ${b1}${isGc ? '≡' : '='}${b2} (${isGc ? '3 pontes H' : '2 pontes H'}) · ${form}-DNA`,
        title: `Par de Bases ${b1}${isGc ? '≡' : '='}${b2} (#${i + 1})`,
        subtitle: `${isGc ? '3 pontes de hidrogênio (maior estabilidade térmica)' : '2 pontes de hidrogênio'} · ${form}-DNA`,
        body: 'Pela Regra de Chargaff, uma purina (A/G, dois anéis) pareia sempre com uma pirimidina (T/C, um anel), mantendo o diâmetro constante.'
      }
    };
    helixRoot.add(hit);
  }

  helixRoot.add(
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 72, 0.115, 9, false), matBank.chains[0]),
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 72, 0.115, 9, false), matBank.chains[1])
  );

  // Cones direcionais antiparalelos orientados pela tangente real da hélice + esferas 5'-PO4
  const coneGeo = new THREE.CylinderGeometry(0.01, 0.18, 0.40, 8);
  const upY = new THREE.Vector3(0, 1, 0);
  const tanA = new THREE.Vector3().subVectors(ptsA[n - 1], ptsA[n - 2]).normalize();
  const arrowA = new THREE.Mesh(coneGeo, matBank.chains[0]);
  arrowA.position.copy(ptsA[n - 1]).addScaledVector(tanA, 0.26);
  arrowA.quaternion.setFromUnitVectors(upY, tanA);
  const tanB = new THREE.Vector3().subVectors(ptsB[0], ptsB[1]).normalize();
  const arrowB = new THREE.Mesh(coneGeo, matBank.chains[1]);
  arrowB.position.copy(ptsB[0]).addScaledVector(tanB, 0.26);
  arrowB.quaternion.setFromUnitVectors(upY, tanB);
  helixRoot.add(arrowA, arrowB);

  const po4Geo = new THREE.SphereGeometry(0.15, 10, 8);
  const po4A = new THREE.Mesh(po4Geo, matBank.atpGlow);
  po4A.position.copy(ptsA[0]);
  const po4B = new THREE.Mesh(po4Geo, matBank.atpGlow);
  po4B.position.copy(ptsB[n - 1]);
  helixRoot.add(po4A, po4B);

  // Guias translúcidas sutis dos sulcos Maior/Menor (intermediate/advanced) + eixo oco do A-DNA
  if (detailLevel !== 'basic') {
    const majPts = [];
    const minPts = [];
    for (let i = 2; i < n - 2; i++) {
      const y = (i - (n - 1) * 0.5) * rise;
      const ang = handSign * (i / bpPerTurn) * Math.PI * 2;
      const majAng = ang + phaseGap * 0.5 + Math.PI;
      const minAng = ang + phaseGap * 0.5;
      majPts.push(new THREE.Vector3(Math.cos(majAng) * (radius + 0.14), y, Math.sin(majAng) * (radius + 0.14)));
      minPts.push(new THREE.Vector3(Math.cos(minAng) * (radius + 0.08), y, Math.sin(minAng) * (radius + 0.08)));
    }
    const majGuide = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(majPts), 40, isZ ? 0.06 : 0.09, 6, false),
      matBank.makeEnzymeShell(pal.strandLead, { opacity: 0.18 })
    );
    const minGuide = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(minPts), 40, 0.055, 6, false),
      matBank.makeEnzymeShell(pal.muted, { opacity: 0.14 })
    );
    helixRoot.add(majGuide, minGuide);
    if (isA) {
      const axisGeo = new THREE.CylinderGeometry(0.055, 0.055, (n - 1) * rise, 10);
      const hollowAxis = new THREE.Mesh(axisGeo, matBank.makeEnzymeShell(pal.accent, { opacity: 0.24 }));
      helixRoot.add(hollowAxis);
    }
  }

  addDnaBasePairVisuals(THREE, helixRoot, pairsData, matBank, { detailLevel });
  helixRoot.rotation.z = 0.22;
  group.add(helixRoot);

  const atPt = atAnchorPt || new THREE.Vector3(0, 0.4, 0);
  const cgPt = cgAnchorPt || new THREE.Vector3(0, -0.4, 0);
  const pctGC = Math.round(100 - Number(pctA) * 2);

  // Âncoras vivas dentro de helixRoot (acompanham a rotação da hélice sem flutuar!)
  const makeAnchor = (v) => {
    const o = new THREE.Object3D();
    o.position.copy(v);
    helixRoot.add(o);
    return o;
  };
  const anchor53 = makeAnchor(ptsA[n - 1]);
  const majIdx = Math.min(n - 1, Math.floor(n * 0.62));
  const minIdx = Math.max(0, Math.floor(n * 0.30));
  const anchorMaj = makeAnchor(ptsA[majIdx].clone().lerp(ptsB[majIdx], 0.5).add(new THREE.Vector3(0.22, 0.25, 0.25)));
  const anchorBp = makeAnchor(cgPt);
  const anchorMin = makeAnchor(ptsA[minIdx].clone().lerp(ptsB[minIdx], 0.5).add(new THREE.Vector3(-0.22, -0.25, 0.25)));

  group.userData.helixRoot = helixRoot;
  group.userData.ptsA = ptsA;
  group.userData.form = form;
  group.userData.animating = Boolean(animated);

  const majLabel = isZ ? 'Z-DNA Levógiro (Zig-Zag · 12 pb/volta)' : (isA ? 'Sulco Maior Estreito/Profundo (A-DNA)' : 'Sulco Maior (22 Å)');
  const minLabel = isZ ? 'Sulco Único Profundo (Z-DNA)' : (isA ? 'Sulco Menor Largo/Raso (A-DNA)' : 'Sulco Menor (12 Å)');

  group.userData.annotations = [
    { id: 'bdna-53', anchor: anchor53, label: "Fita 5'→3' (Antiparalela)", basicLabel: "Fita 5'→3'", colorHex: pal.accent, priority: 1 },
    { id: 'bdna-maj', anchor: anchorMaj, label: majLabel, basicLabel: isZ ? 'Hélice Levógira (Z)' : 'Sulco Maior', colorHex: pal.strandLead, priority: 1 },
    { id: 'bdna-bp', anchor: anchorBp, label: `C≡G (3H) · GC ${pctGC}%`, basicLabel: 'Pares C≡G / A=T', colorHex: pal.success, priority: 1, cameraFocus: { target: cgPt.clone(), radius: 4.2 } },
    { id: 'bdna-min', anchor: anchorMin, label: minLabel, colorHex: pal.muted, priority: 2 }
  ];
  group.userData.legend = [
    { label: 'A=T (2H)', colorHex: pal.basic },
    { label: 'C≡G (3H)', colorHex: pal.success },
    { label: `${form}-DNA (${bpPerTurn} pb · ${isZ ? 'Levógiro' : 'Destro'})`, colorHex: pal.accent },
    { label: 'PO₄⁻', colorHex: pal.warn, minLevel: 'advanced' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 10.2 },
    { label: 'A=T / C≡G', target: atPt.clone(), radius: 4.4 },
    { label: 'B-DNA', target: [0, 0, 0], radius: 10.2, dnaForm: 'B', advancedOnly: true },
    { label: 'A-DNA', target: [0, 0, 0], radius: 10.2, dnaForm: 'A', advancedOnly: true },
    { label: 'Z-DNA', target: [0, 0, 0], radius: 10.2, dnaForm: 'Z', advancedOnly: true }
  ];
  return group;
}

export function updateBdnaCanon3dFrame(group, dt) {
  if (!group?.userData?.animating && !group?.userData?.playing) return;
  if (group.userData.helixRoot) group.userData.helixRoot.rotation.y += Math.min(0.05, Number(dt) || 0.016) * 0.28;
}
