/**
 * assets/js/beta/three/scene_crispr_3d.js
 * Cena Three.js 3D editorial do Complexo CRISPR-Cas9 / LbCas12a com LOD (basic/intermediate/advanced):
 * - Silhuetas Cryo-EM distintas: SpCas9 (bilobada REC/NUC + PI/HNH/RuvC) vs LbCas12a (gancho compacto WED/RuvC)
 * - B-DNA com Purina/Pirimidina + PAM dourado + R-Loop 3D com sgRNA (scaffold hairpin real)
 * - Mismatches em destaque + íons Mg²⁺ (advanced) + corte DSB cego (Cas9) ou escalonado 5'-overhang (Cas12a)
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { addDnaBasePairVisuals, buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';

function addTube(THREE, parent, pts, radius, mat, segs = 48) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat));
}

const SAMPLE_SEQ = 'ATGGCCCTGTGGATGCGCCTCCTGCCCC';
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function buildCrispr3dScene(THREE, opts = {}, matBank) {
  const {
    target = null,
    nuclease = 'cas9',
    mismatches = [],
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isCas12a = nuclease === 'cas12a' || target?.nuclease === 'cas12a';
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const mismatchSet = new Set(Array.isArray(mismatches) ? mismatches : [...(mismatches || [])]);
  const pal = matBank.palette;

  // 1. Silhueta Cryo-EM distinta para SpCas9 vs LbCas12a em vidro fosco Fresnel
  const casMat = matBank.makeEnzymeShell(isCas12a ? pal.strandLead : pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.15, vertexColors: true });
  if (!isCas12a) {
    const recGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [-0.9, 0.7, 0.2], r: 2.0, sharp: 1.6 },
      { dir: [0.8, 0.8, -0.2], r: 1.85, sharp: 1.7 },
      { dir: [0, -0.9, 0], r: 0.8, sharp: 2.2 }
    ], isBasic ? 2 : 3);
    const nucGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [0.9, -0.5, 0.2], r: 1.9, sharp: 1.6 },
      { dir: [-0.7, -0.7, -0.2], r: 1.7, sharp: 1.7 },
      { dir: [0, 0.8, 0], r: 0.8, sharp: 2.2 }
    ], isBasic ? 2 : 3);
    const lobeRec = new THREE.Mesh(recGeo, casMat);
    lobeRec.scale.set(1.42, 0.82, 0.90);
    lobeRec.position.set(-0.2, 1.02, 0);
    lobeRec.renderOrder = 2;
    lobeRec.userData = {
      pickable: true,
      pickMeta: { kind: 'cas9', label: 'SpCas9 · Lóbulo REC + Domínios HNH / RuvC / PI', title: 'SpCas9 (Streptococcus pyogenes)', subtitle: "PAM 5'-NGG-3' · Corte DSB cego (-3 pb)", body: 'O domínio HNH cliva a fita-alvo pareada ao sgRNA e o RuvC cliva a fita não-alvo na mesma posição.' }
    };
    const lobeNuc = new THREE.Mesh(nucGeo, casMat);
    lobeNuc.scale.set(1.36, 0.76, 0.88);
    lobeNuc.position.set(0.3, -1.0, 0);
    lobeNuc.renderOrder = 2;
    // Ponte posterior REC–NUC unindo os 2 lóbulos em clamshell contínuo
    const bridgeGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [0, 0.7, -0.7], r: 1.45, sharp: 1.6 },
      { dir: [0, -0.7, -0.7], r: 1.45, sharp: 1.6 }
    ], isBasic ? 2 : 3);
    const bridgeMesh = new THREE.Mesh(bridgeGeo, casMat);
    bridgeMesh.position.set(0.05, 0.0, -0.82);
    bridgeMesh.scale.set(1.32, 1.15, 0.62);
    bridgeMesh.renderOrder = 2;
    group.add(lobeRec, lobeNuc, bridgeMesh);
    if (isAdv) {
      // Subdomínios catalíticos HNH (fita-alvo) e RuvC (fita não-alvo)
      const domGeo = new THREE.SphereGeometry(0.42, 12, 10);
      const hnh = new THREE.Mesh(domGeo, matBank.makeEnzymeShell(pal.danger, { opacity: 0.24 }));
      hnh.position.set(1.9, -0.52, -0.25);
      hnh.renderOrder = 2;
      const ruvc = new THREE.Mesh(domGeo, matBank.makeEnzymeShell(pal.warn, { opacity: 0.24 }));
      ruvc.position.set(1.9, 1.45, -0.42);
      ruvc.renderOrder = 2;
      group.add(hnh, ruvc);
    }
  } else {
    // LbCas12a: formato compacto em gancho / cavalo-marinho (WED/PI na ponta 5' + RuvC distal)
    const hookGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [-1.0, 0.4, 0.1], r: 2.1, sharp: 1.6 },
      { dir: [0.6, 0.9, 0.2], r: 1.85, sharp: 1.7 },
      { dir: [1.0, -0.6, -0.1], r: 2.0, sharp: 1.6 },
      { dir: [-0.4, -0.8, 0.2], r: 1.25, sharp: 2.0 }
    ], isBasic ? 2 : 3);
    const hook = new THREE.Mesh(hookGeo, casMat);
    hook.scale.set(1.48, 1.05, 0.88);
    hook.position.set(0.1, 0.1, 0);
    hook.renderOrder = 2;
    hook.userData = {
      pickable: true,
      pickMeta: { kind: 'cas12a', label: "LbCas12a (Cpf1) · PAM 5'-TTTV-3' · Corte escalonado 5'-overhang", title: 'LbCas12a (Cpf1)', subtitle: "PAM 5'-TTTV-3' · Corte escalonado (+18/+23 nt)", body: 'Utiliza um único domínio RuvC distal ao PAM para produzir extremidades coesivas 5\'-overhang.' }
    };
    group.add(hook);
  }

  // 2. Dupla-hélice de DNA abrindo em R-Loop no protospacer (20 nt)
  const n = 28;
  const dx = 0.42;
  const x0 = -(n - 1) * dx * 0.5;
  const targetPts = [];
  const nonTargetPts = [];
  const sgrnaPts = [];
  const dsPairs = [];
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
      ? new THREE.Vector3(x, -0.58, Math.sin(i * 0.35) * 0.20)
      : new THREE.Vector3(x, Math.cos(ang) * 0.68, Math.sin(ang) * 0.68);
    const ntP = inRloop
      ? new THREE.Vector3(x, 1.35 + Math.sin(((i - protoStart) / 19) * Math.PI) * 0.42, -0.32)
      : new THREE.Vector3(x, Math.cos(ang + 2.25) * 0.68, Math.sin(ang + 2.25) * 0.68);

    targetPts.push(tP);
    nonTargetPts.push(ntP);

    const b1 = SAMPLE_SEQ[i % SAMPLE_SEQ.length];
    const b2 = COMP[b1];
    const isPam = i >= pamStart && i <= pamEnd;

    if (inRloop) {
      const rnaP = new THREE.Vector3(x, 0.22, Math.sin(i * 0.35) * 0.20 + 0.16);
      sgrnaPts.push(rnaP);
      const protoIdx = i - protoStart;
      const isMm = mismatchSet.has(protoIdx);
      const rung = new THREE.Mesh(cylGeo, isMm ? matBank.hbVal6 : matBank.chains[2]);
      placeCylinderMatrix(THREE, mtx, tP, rnaP, isMm ? 0.092 : 0.060);
      rung.applyMatrix4(mtx);
      rung.userData = {
        pickable: true,
        pickMeta: {
          kind: 'crispr_mm',
          protoIdx,
          label: `Protospacer pos #${protoIdx + 1} (${b1}:${b2}) · ${isMm ? 'Mismatch ativo (clique para remover)' : 'Pareado (clique para simular mismatch)'}`,
          title: `Posição #${protoIdx + 1} do R-Loop`,
          subtitle: isMm ? 'Mismatch sgRNA:DNA' : 'Pareamento Watson-Crick',
          body: 'Mismatches na região seed (próxima ao PAM) reduzem drasticamente a eficiência de clivagem.'
        }
      };
      group.add(rung);
    } else {
      dsPairs.push({ pA: tP, pB: ntP, b1, b2, isPam });
    }
  }
  addDnaBasePairVisuals(THREE, group, dsPairs, matBank, { detailLevel });
  addTube(THREE, group, targetPts, 0.10, matBank.chains[1], 64);
  addTube(THREE, group, nonTargetPts, 0.10, matBank.backbone, 64);

  // Scaffold hairpin real do sgRNA
  if (sgrnaPts.length >= 2) {
    const sEnd = sgrnaPts[isCas12a ? 0 : sgrnaPts.length - 1];
    const dir = isCas12a ? -1 : 1;
    const hairpinLoop = [
      sEnd.clone().add(new THREE.Vector3(dir * 0.45, 0.85, 0.35)),
      sEnd.clone().add(new THREE.Vector3(dir * 0.85, 1.65, 0.45)),
      sEnd.clone().add(new THREE.Vector3(dir * 1.25, 1.35, 0.25)),
      sEnd.clone().add(new THREE.Vector3(dir * 0.95, 0.65, 0.25))
    ];
    const rnaFull = isCas12a ? [...hairpinLoop.reverse(), ...sgrnaPts] : [...sgrnaPts, ...hairpinLoop];
    addTube(THREE, group, rnaFull, 0.105, matBank.chains[2], 64);
  }

  // 3. Marcadores de clivagem DSB + íons Mg²⁺ catalíticos (advanced)
  const cutGroup = new THREE.Group();
  const cutGeo = new THREE.TorusGeometry(0.32, 0.065, 8, 20);
  const cutX1 = x0 + (isCas12a ? protoStart + 14 : protoEnd - 3) * dx;
  const cutX2 = isCas12a ? cutX1 + 4 * dx : cutX1;
  const c1 = new THREE.Mesh(cutGeo, matBank.hbVal6);
  c1.position.set(cutX1, -0.58, 0);
  c1.rotation.y = Math.PI / 2;
  c1.userData = {
    pickable: true,
    pickMeta: {
      kind: 'cut',
      label: isCas12a ? "Corte escalonado Cas12a (+18/+23 nt · 5'-overhang)" : 'Corte DSB cego SpCas9 (−3 pb do PAM · HNH + RuvC)',
      title: isCas12a ? "Corte Escalonado (5'-overhang)" : 'Corte DSB Cego (SpCas9)',
      subtitle: 'Quebra de fita dupla catalisada por Mg²⁺',
      body: 'Aciona reparo celular via NHEJ (indels/knockout) ou HDR (edição precisa com molde doador).'
    }
  };
  const c2 = new THREE.Mesh(cutGeo, matBank.hbVal6);
  c2.position.set(cutX2, 1.55, -0.32);
  c2.rotation.y = Math.PI / 2;
  cutGroup.add(c1, c2);
  if (isAdv) {
    const mgGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const mg1 = new THREE.Mesh(mgGeo, matBank.hbIron);
    mg1.position.set(cutX1, -0.58, 0.36);
    const mg2 = new THREE.Mesh(mgGeo, matBank.hbIron);
    mg2.position.set(cutX2, 1.55, 0.04);
    cutGroup.add(mg1, mg2);
  }
  group.add(cutGroup);
  group.userData.cutGroup = cutGroup;
  group.userData.supportsCutaway = true;
  group.userData.cutawayOffset = 0.25;

  const pamX = x0 + ((pamStart + pamEnd) * 0.5) * dx;
  group.userData.annotations = [
    { id: 'cr-pam', anchor: [pamX, 0.55, 0.45], label: `PAM (${target?.pam || (isCas12a ? 'TTTV' : 'NGG')})`, basicLabel: 'Sítio PAM', colorHex: '#fbbf24', priority: 1, cameraFocus: { target: [pamX, 0, 0], radius: 5.5 } },
    { id: 'cr-cut', anchor: [cutX1, -0.58, 0.2], label: isCas12a ? 'Corte 5\'-overhang' : 'Corte DSB (-3 pb)', basicLabel: 'Local do Corte', colorHex: pal.danger, priority: 1, cameraFocus: { target: [cutX1, 0.3, 0], radius: 5.5 } },
    { id: 'cr-rloop', anchor: [0, 0.25, 0.3], label: 'R-Loop (sgRNA:DNA)', colorHex: pal.strandLag, priority: 2 }
  ];
  group.userData.legend = [
    { label: isCas12a ? 'LbCas12a' : 'SpCas9', colorHex: isCas12a ? pal.strandLead : pal.accent },
    { label: 'sgRNA', colorHex: pal.strandLag },
    { label: 'PAM', colorHex: '#fbbf24' },
    { label: 'Corte DSB', colorHex: pal.danger }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0.2, 0], radius: 13 },
    { label: 'Sítio PAM', target: [pamX, 0, 0], radius: 5.5 },
    { label: 'Corte DSB', target: [cutX1, 0.3, 0], radius: 5.5 }
  ];

  return group;
}

export function updateCrispr3dFrame(group, dt, now) {
  if (group?.userData?.cutGroup) {
    const s = 1 + Math.sin((now || 0) * 0.005) * 0.08;
    group.userData.cutGroup.children.forEach((m) => m.scale.setScalar(s));
  }
  void dt;
}
