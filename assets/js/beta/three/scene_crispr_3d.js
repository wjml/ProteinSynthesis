/**
 * assets/js/beta/three/scene_crispr_3d.js
 * Cena Three.js 3D do Complexo CRISPR-Cas9 / LbCas12a (R-Loop + PAM + Corte DSB):
 * - Nuclease Cas9 (bilobada REC/NUC) ou Cas12a translúcida abraçando a dupla-hélice
 * - Sítio PAM em dourado brilhante, abertura em R-Loop 3D com sgRNA pareado à fita-alvo
 * - Marcadores de corte DSB cego (Cas9) ou escalonado 5'-overhang (Cas12a) e mismatches em alerta
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';

function addTube(THREE, parent, pts, radius, mat, segs = 48) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat));
}

export function buildCrispr3dScene(THREE, opts = {}, matBank) {
  const {
    target = null,
    nuclease = 'cas9',
    mismatches = []
  } = opts;

  const group = new THREE.Group();
  const isCas12a = nuclease === 'cas12a' || target?.nuclease === 'cas12a';
  const mismatchSet = new Set(Array.isArray(mismatches) ? mismatches : [...(mismatches || [])]);
  const pal = matBank.palette;

  // 1. Complexo Nuclease Cas9 (bilobado) / Cas12a translúcido
  const casMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isCas12a ? pal.strandLead : pal.accent),
    roughness: 0.26,
    metalness: 0.16,
    transparent: true,
    opacity: 0.36
  });
  const lobeRec = new THREE.Mesh(new THREE.SphereGeometry(2.15, 22, 18), casMat);
  lobeRec.scale.set(1.45, 0.85, 0.95);
  lobeRec.position.set(-0.3, 1.05, 0);
  lobeRec.userData = {
    pickable: true,
    pickMeta: { label: isCas12a ? 'LbCas12a (Cpf1 · corte escalonado 5\'-overhang)' : 'SpCas9 (Lóbulo REC + Domínios HNH/RuvC)' }
  };
  const lobeNuc = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 16), casMat);
  lobeNuc.scale.set(1.38, 0.78, 0.92);
  lobeNuc.position.set(0.25, -1.05, 0);
  group.add(lobeRec, lobeNuc);

  // 2. Dupla-hélice de DNA abrindo em R-Loop no protospacer (20 nt)
  const n = 28;
  const dx = 0.42;
  const x0 = -(n - 1) * dx * 0.5;
  const targetPts = [];
  const nonTargetPts = [];
  const sgrnaPts = [];
  const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
  const mtx = new THREE.Matrix4();

  const pamStart = isCas12a ? 2 : 22;
  const pamEnd = isCas12a ? 5 : 24;
  const protoStart = isCas12a ? 6 : 2;
  const protoEnd = isCas12a ? 25 : 21;

  for (let i = 0; i < n; i++) {
    const x = x0 + i * dx;
    const inRloop = i >= protoStart && i <= protoEnd;
    const ang = i * 0.6;
    const tP = inRloop
      ? new THREE.Vector3(x, -0.58, Math.sin(i * 0.35) * 0.22)
      : new THREE.Vector3(x, Math.cos(ang) * 0.62, Math.sin(ang) * 0.62);
    const ntP = inRloop
      ? new THREE.Vector3(x, 1.35 + Math.sin(((i - protoStart) / 19) * Math.PI) * 0.45, -0.35)
      : new THREE.Vector3(x, -Math.cos(ang) * 0.62, -Math.sin(ang) * 0.62);

    targetPts.push(tP);
    nonTargetPts.push(ntP);

    if (inRloop) {
      const rnaP = new THREE.Vector3(x, 0.22, Math.sin(i * 0.35) * 0.22 + 0.18);
      sgrnaPts.push(rnaP);
      const protoIdx = i - protoStart;
      const isMm = mismatchSet.has(protoIdx);
      const rung = new THREE.Mesh(cylGeo, isMm ? matBank.hbVal6 : matBank.chains[2]);
      placeCylinderMatrix(THREE, mtx, tP, rnaP, isMm ? 0.085 : 0.055);
      rung.applyMatrix4(mtx);
      group.add(rung);
    } else if (i >= pamStart && i <= pamEnd) {
      // Sítio PAM em dourado brilhante
      const pamRung = new THREE.Mesh(cylGeo, matBank.disulfide);
      placeCylinderMatrix(THREE, mtx, tP, ntP, 0.11);
      pamRung.applyMatrix4(mtx);
      pamRung.userData = {
        pickable: true,
        pickMeta: { label: `Sítio PAM ${target?.pam || (isCas12a ? "5'-TTTV-3'" : "5'-NGG-3'")}` }
      };
      group.add(pamRung);
    }
  }

  addTube(THREE, group, targetPts, 0.10, matBank.chains[1], 64);
  addTube(THREE, group, nonTargetPts, 0.10, matBank.backbone, 64);
  if (sgrnaPts.length >= 2) {
    // Cauda scaffold hairpin do sgRNA saindo do complexo
    const scaffoldEnd = sgrnaPts[isCas12a ? 0 : sgrnaPts.length - 1];
    const rnaFull = isCas12a
      ? [scaffoldEnd.clone().add(new THREE.Vector3(-0.9, 1.35, 0.5)), ...sgrnaPts]
      : [...sgrnaPts, scaffoldEnd.clone().add(new THREE.Vector3(0.9, 1.35, 0.5))];
    addTube(THREE, group, rnaFull, 0.105, matBank.chains[2], 56);
  }

  // 3. Marcadores de clivagem DSB (cego Cas9 vs escalonado 5'-overhang Cas12a)
  const cutGroup = new THREE.Group();
  const cutGeo = new THREE.TorusGeometry(0.32, 0.065, 8, 18);
  const cutX1 = x0 + (isCas12a ? protoStart + 14 : protoEnd - 3) * dx;
  const cutX2 = isCas12a ? cutX1 + 4 * dx : cutX1;
  const c1 = new THREE.Mesh(cutGeo, matBank.hbVal6);
  c1.position.set(cutX1, -0.58, 0);
  c1.rotation.y = Math.PI / 2;
  c1.userData = {
    pickable: true,
    pickMeta: { label: isCas12a ? 'Corte escalonado Cas12a (+18/+23 nt · 5\'-overhang)' : 'Corte DSB cego SpCas9 (−3 pb do PAM · HNH + RuvC)' }
  };
  const c2 = new THREE.Mesh(cutGeo, matBank.hbVal6);
  c2.position.set(cutX2, 1.55, -0.35);
  c2.rotation.y = Math.PI / 2;
  cutGroup.add(c1, c2);
  group.add(cutGroup);
  group.userData.cutGroup = cutGroup;

  return group;
}

export function updateCrispr3dFrame(group, dt) {
  if (group?.userData?.cutGroup) {
    const s = 1 + Math.sin(performance.now() * 0.005) * 0.08;
    group.userData.cutGroup.children.forEach((m) => m.scale.setScalar(s));
  }
  void dt;
}
