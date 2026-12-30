/**
 * assets/js/beta/three/scene_crispr_3d.js
 * Cena Three.js 3D editorial do Complexo CRISPR-Cas9 / LbCas12a com LOD (basic/intermediate/advanced):
 * - Silhuetas Cryo-EM distintas: SpCas9 (bilobada REC/NUC + PI/HNH/RuvC) vs LbCas12a (gancho compacto WED/RuvC)
 * - B-DNA com Purina/Pirimidina + PAM dourado + R-Loop 3D com sgRNA (scaffold hairpin real)
 * - Mismatches em destaque + íons Mg²⁺ (advanced) + corte DSB cego (Cas9) ou escalonado 5'-overhang (Cas12a)
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { addDnaBasePairVisuals, buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';

function addTube(THREE, parent, pts, radius, mat, segs = 48) {
  if (pts.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(pts);
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 9, false), mat));
}

const SAMPLE_SEQ = 'ATGGCCCTGTGGATGCGCCTCCTGCCCC';
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

export function getCrispr3dTopologyKey(opts = {}) {
  const t = opts.target || {};
  return `${opts.nuclease || t.nuclease || 'cas9'}|${t.protospacer || ''}|${t.pam || ''}|${opts.repairMode || 'nhej'}|${opts.baseEditor || ''}|${opts.detailLevel || 'intermediate'}`;
}

export function updateCrispr3dState(group, opts = {}, _THREE = null, matBank = null) {
  if (!group?.userData?.rloopRungs) return;
  const mmSet = new Set(Array.isArray(opts.mismatches) ? opts.mismatches : [...(opts.mismatches || [])]);
  const mb = matBank || group.userData._matBank;
  if (!mb) return;
  group.userData.rloopRungs.forEach(({ mesh, protoIdx, baseMat, isSeed, mmHalo, hbGroup }) => {
    const isMm = mmSet.has(protoIdx);
    mesh.material = isMm ? mb.hbVal6 : (isSeed ? mb.disulfide : baseMat);
    if (mmHalo) mmHalo.visible = isMm;
    if (hbGroup) hbGroup.visible = !isMm;
    if (mesh.userData?.pickMeta) {
      mesh.userData.pickMeta.subtitle = isMm ? 'Mismatch sgRNA:DNA' : 'Pareamento híbrido A-form';
    }
  });
  const stage = Number(opts.stage ?? 4);
  if (group.userData.cutGroup) group.userData.cutGroup.visible = stage >= 3;
  if (group.userData.donorGroup) group.userData.donorGroup.visible = stage >= 4 && !group.userData.isBaseEd;
  if (group.userData.deamGroup) group.userData.deamGroup.visible = stage >= 3;
  if (group.userData.scanRange) {
    group.userData.scanRange.hasMm = mmSet.size > 0;
    group.userData.scanRange.xB = stage <= 1
      ? group.userData.scanRange.xA + 0.8
      : (group.userData.cutX1 ?? group.userData.scanRange.xB);
  }
  if (group.userData.scanPulse) group.userData.scanPulse.material = mmSet.size ? mb.hbVal6 : mb.atpGlow;
}

export function buildCrispr3dScene(THREE, opts = {}, matBank) {
  const {
    target = null,
    nuclease = 'cas9',
    mismatches = [],
    repairMode = 'nhej',
    baseEditor = null,
    stage = 4,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const isCas12a = nuclease === 'cas12a' || target?.nuclease === 'cas12a';
  const isBaseEd = Boolean(baseEditor);
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const mismatchSet = new Set(Array.isArray(mismatches) ? mismatches : [...(mismatches || [])]);
  const pal = matBank.palette;

  // 1. Silhueta Cryo-EM esculpida (opaca acetinada atrás + janela Fresnel frontal cortável)
  const casBodyMat = matBank.makeBioDomainMat(isCas12a ? pal.strandLead : pal.accent, { roughness: 0.42, sheen: 0.46, vertexColors: true });
  const casMat = matBank.makeEnzymeShell(isCas12a ? pal.strandLead : pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.14, vertexColors: true });
  if (!isCas12a) {
    const recGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [-0.9, 0.7, -0.3], r: 1.95, sharp: 1.6 },
      { dir: [0.8, 0.8, -0.3], r: 1.80, sharp: 1.7 },
      { dir: [0, -0.9, -0.2], r: 0.75, sharp: 2.2 }
    ], isBasic ? 2 : 3);
    const nucGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [0.9, -0.5, -0.3], r: 1.85, sharp: 1.6 },
      { dir: [-0.7, -0.7, -0.3], r: 1.65, sharp: 1.7 },
      { dir: [0, 0.8, -0.2], r: 0.75, sharp: 2.2 }
    ], isBasic ? 2 : 3);
    const lobeRec = new THREE.Mesh(recGeo, casBodyMat);
    lobeRec.scale.set(1.42, 0.78, 0.62);
    lobeRec.position.set(-0.2, 1.18, -0.68);
    lobeRec.userData = {
      pickable: true,
      pickMeta: { kind: 'cas9', label: 'SpCas9 · Lóbulo REC + Domínios HNH / RuvC / PI', title: 'SpCas9 (Streptococcus pyogenes)', subtitle: "PAM 5'-NGG-3' · Corte DSB cego (-3 pb)", body: 'O domínio HNH cliva a fita-alvo pareada ao sgRNA e o RuvC cliva a fita não-alvo na mesma posição.' }
    };
    const lobeNuc = new THREE.Mesh(nucGeo, casBodyMat);
    lobeNuc.scale.set(1.36, 0.72, 0.62);
    lobeNuc.position.set(0.3, -1.12, -0.68);
    // Ponte posterior REC–NUC opaca + janela frontal Fresnel cortável
    const bridgeGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [0, 0.7, -0.7], r: 1.45, sharp: 1.6 },
      { dir: [0, -0.7, -0.7], r: 1.45, sharp: 1.6 }
    ], isBasic ? 2 : 3);
    const bridgeMesh = new THREE.Mesh(bridgeGeo, casBodyMat);
    bridgeMesh.position.set(0.05, 0.0, -1.08);
    bridgeMesh.scale.set(1.32, 1.15, 0.48);
    const frontGlass = new THREE.Mesh(bridgeGeo, casMat);
    frontGlass.position.set(0.05, 0.0, 0.46);
    frontGlass.scale.set(1.38, 1.02, 0.42);
    frontGlass.renderOrder = 2;
    group.add(lobeRec, lobeNuc, bridgeMesh, frontGlass);
  } else {
    const hookGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [-1.0, 0.4, -0.2], r: 2.05, sharp: 1.6 },
      { dir: [0.6, 0.9, -0.2], r: 1.80, sharp: 1.7 },
      { dir: [1.0, -0.6, -0.2], r: 1.95, sharp: 1.6 },
      { dir: [-0.4, -0.8, -0.2], r: 1.25, sharp: 2.0 }
    ], isBasic ? 2 : 3);
    const hook = new THREE.Mesh(hookGeo, casBodyMat);
    hook.scale.set(1.48, 1.05, 0.42);
    hook.position.set(0.1, 0.1, -1.18);
    hook.userData = {
      pickable: true,
      pickMeta: { kind: 'cas12a', label: "LbCas12a (Cpf1) · PAM 5'-TTTV-3' · Corte escalonado 5'-overhang", title: 'LbCas12a (Cpf1)', subtitle: "PAM 5'-TTTV-3' · Corte escalonado (+18/+23 nt)", body: 'Utiliza um único domínio RuvC distal ao PAM para produzir extremidades coesivas 5\'-overhang.' }
    };
    const frontHook = new THREE.Mesh(hookGeo, casMat);
    frontHook.scale.set(1.42, 0.96, 0.34);
    frontHook.position.set(0.1, 0.1, 0.58);
    frontHook.renderOrder = 2;
    group.add(hook, frontHook);
  }

  // 2. Dupla-hélice de DNA abrindo em R-Loop helicoidal A-form no protospacer real (20 nt)
  const n = isCas12a ? 30 : 28;
  const dx = 0.42;
  const x0 = -(n - 1) * dx * 0.5;
  const targetPts = [];
  const nonTargetPts = [];
  const sgrnaPts = [];
  const dsPairs = [];
  const rloopRungs = [];
  const pool = getMolGeomPool(THREE);
  const cylGeo = pool.cylUnit;
  const mtx = new THREE.Matrix4();
  const bMtx = new THREE.Matrix4();
  const upY = new THREE.Vector3(0, 1, 0);
  const mmHaloGeo = new THREE.TorusGeometry(0.24, 0.042, 8, 16);
  const rloopPurMats = [];
  const rloopPyrMats = [];
  const rloopPlateCols = {
    A: new THREE.Color(pal.basic),
    T: new THREE.Color(pal.strandLag),
    U: new THREE.Color(pal.strandLag),
    C: new THREE.Color(pal.success),
    G: new THREE.Color(pal.acid)
  };

  const pamStart = isCas12a ? 1 : 22;
  const pamEnd = isCas12a ? 4 : 24;
  const protoStart = isCas12a ? 5 : 2;
  const protoEnd = isCas12a ? 24 : 21;

  // Usa sequência real de target.protospacer + target.pam quando disponível!
  const realProto = String(target?.protospacer || '').toUpperCase().replace(/[^ATCG]/g, '');
  const realPam = String(target?.pam || '').toUpperCase().replace(/[^ATCG]/g, '');
  const seqChars = SAMPLE_SEQ.split('');
  if (realProto.length >= 20) {
    for (let k = 0; k < 20; k++) seqChars[protoStart + k] = realProto[k];
  }
  if (realPam.length >= 3) {
    for (let k = 0; k < Math.min(realPam.length, pamEnd - pamStart + 1); k++) seqChars[pamStart + k] = realPam[k];
  }

  for (let i = 0; i < n; i++) {
    const x = x0 + i * dx;
    const inRloop = i >= protoStart && i <= protoEnd;
    const ang = i * 0.6;
    const protoIdx = i - protoStart;
    const aFormAng = protoIdx * 0.52;
    const tP = inRloop
      ? new THREE.Vector3(x, -0.52 + Math.cos(aFormAng) * 0.16, Math.sin(aFormAng) * 0.28)
      : new THREE.Vector3(x, Math.cos(ang) * 0.68, Math.sin(ang) * 0.68);
    const ntP = inRloop
      ? new THREE.Vector3(x, 1.38 + Math.sin((protoIdx / 19) * Math.PI) * 0.42, -0.34)
      : new THREE.Vector3(x, Math.cos(ang + 2.25) * 0.68, Math.sin(ang + 2.25) * 0.68);

    targetPts.push(tP);
    nonTargetPts.push(ntP);

    const b1 = seqChars[i % seqChars.length];
    const b2 = COMP[b1] || 'T';
    const isPam = i >= pamStart && i <= pamEnd;

    if (inRloop) {
      const rnaP = new THREE.Vector3(x, 0.28 + Math.cos(aFormAng + 2.15) * 0.16, Math.sin(aFormAng + 2.15) * 0.28 + 0.16);
      sgrnaPts.push(rnaP);
      const isMm = mismatchSet.has(protoIdx);
      const isSeed = isCas12a ? protoIdx < 8 : protoIdx >= 12;
      const baseMat = matBank.bases?.[b1] || matBank.chains[2];
      const rungMat = isMm ? matBank.hbVal6 : (isSeed ? matBank.disulfide : baseMat);
      const rung = new THREE.Mesh(cylGeo, rungMat);
      placeCylinderMatrix(THREE, mtx, tP, rnaP, isMm ? 0.085 : (isSeed ? 0.048 : 0.036));
      rung.applyMatrix4(mtx);

      // Placas planares Purina/Pirimidina + 2/3 pontes H no híbrido A-form sgRNA:DNA + halo de mismatch
      const midPt = new THREE.Vector3().lerpVectors(tP, rnaP, 0.5);
      const mmHalo = new THREE.Mesh(mmHaloGeo, matBank.hbVal6);
      mmHalo.position.copy(midPt);
      mmHalo.visible = isMm;
      group.add(mmHalo);

      let hbGroup = null;
      if (!isBasic) {
        const dir = new THREE.Vector3().subVectors(rnaP, tP);
        const dist = dir.length();
        if (dist > 0.12) {
          dir.normalize();
          const perp = new THREE.Vector3().crossVectors(dir, upY);
          if (perp.lengthSq() < 0.01) perp.set(0, 0, 1);
          perp.normalize();
          const pNorm = new THREE.Vector3().crossVectors(perp, dir).normalize();
          bMtx.makeBasis(dir, pNorm, perp);
          const q = new THREE.Quaternion().setFromRotationMatrix(bMtx);
          const rnaBase = b2 === 'T' ? 'U' : b2;
          const isPur1 = b1 === 'A' || b1 === 'G';
          const isPur2 = rnaBase === 'A' || rnaBase === 'G';
          const split = isPur1 ? 0.56 : 0.44;
          const splitPt = new THREE.Vector3().lerpVectors(tP, rnaP, split);
          const len1 = Math.max(0.14, tP.distanceTo(splitPt) - 0.10);
          const len2 = Math.max(0.14, rnaP.distanceTo(splitPt) - 0.10);
          const p1 = new THREE.Vector3().addVectors(tP, splitPt).multiplyScalar(0.5);
          const p2 = new THREE.Vector3().addVectors(rnaP, splitPt).multiplyScalar(0.5);
          const m1 = new THREE.Matrix4().compose(p1, q, new THREE.Vector3(len1, 0.085, isPur1 ? 0.28 : 0.20));
          const m2 = new THREE.Matrix4().compose(p2, q, new THREE.Vector3(len2, 0.085, isPur2 ? 0.28 : 0.20));
          (isPur1 ? rloopPurMats : rloopPyrMats).push({ m: m1, col: rloopPlateCols[b1] || rloopPlateCols.A });
          (isPur2 ? rloopPurMats : rloopPyrMats).push({ m: m2, col: rloopPlateCols[rnaBase] || rloopPlateCols.U });

          hbGroup = new THREE.Group();
          const isGc = b1 === 'G' || b1 === 'C';
          const hbN = isGc ? 3 : 2;
          for (let h = 0; h < hbN; h++) {
            const off = (h - (hbN - 1) * 0.5) * 0.075;
            const hb = new THREE.Mesh(pool.cylUnit, matBank.hbondSolid);
            placeCylinderMatrix(THREE, mtx, tP.clone().addScaledVector(perp, off), rnaP.clone().addScaledVector(perp, off), 0.022);
            hb.applyMatrix4(mtx);
            hbGroup.add(hb);
          }
          hbGroup.visible = !isMm;
          group.add(hbGroup);
        }
      }

      rloopRungs.push({ mesh: rung, protoIdx, baseMat, isSeed, mmHalo, hbGroup });
      rung.userData = {
        pickable: true,
        pickMeta: {
          kind: 'crispr_mm',
          protoIdx,
          label: `Protospacer pos #${protoIdx + 1} (${b1}:${b2}${isSeed ? ' · Seed' : ''}) · ${isMm ? 'Mismatch ativo (clique para remover)' : 'Pareado (clique para simular mismatch)'}`,
          title: `Posição #${protoIdx + 1} do R-Loop${isSeed ? ' (Região Seed)' : ''}`,
          subtitle: isMm ? 'Mismatch sgRNA:DNA' : 'Pareamento híbrido A-form',
          body: 'Mismatches na região seed (8 nt proximais ao PAM) reduzem drasticamente a eficiência de clivagem.'
        }
      };
      group.add(rung);
    } else {
      dsPairs.push({ pA: tP, pB: ntP, b1, b2, isPam });
    }
  }
  addDnaBasePairVisuals(THREE, group, dsPairs, matBank, { detailLevel });
  const rloopPlateMat = matBank.basePlate || matBank.vertexRibbon;
  if (rloopPurMats.length) {
    const inst = new THREE.InstancedMesh(pool.purinePlate, rloopPlateMat, rloopPurMats.length);
    rloopPurMats.forEach((it, idx) => { inst.setMatrixAt(idx, it.m); inst.setColorAt(idx, it.col); });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }
  if (rloopPyrMats.length) {
    const inst = new THREE.InstancedMesh(pool.pyrimidinePlate, rloopPlateMat, rloopPyrMats.length);
    rloopPyrMats.forEach((it, idx) => { inst.setMatrixAt(idx, it.m); inst.setColorAt(idx, it.col); });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }
  addTube(THREE, group, targetPts, 0.10, matBank.chains[1], 64);
  addTube(THREE, group, nonTargetPts, 0.10, matBank.backbone, 64);

  // Scaffold hairpin duplo real do sgRNA + 4 degraus pareados na haste do tetraloop
  if (sgrnaPts.length >= 2) {
    const sEnd = sgrnaPts[isCas12a ? 0 : sgrnaPts.length - 1];
    const dir = isCas12a ? -1 : 1;
    const hairpinLoop = [
      sEnd.clone().add(new THREE.Vector3(dir * 0.35, 0.72, 0.30)),
      sEnd.clone().add(new THREE.Vector3(dir * 0.65, 1.55, 0.42)),
      sEnd.clone().add(new THREE.Vector3(dir * 1.05, 1.38, 0.25)),
      sEnd.clone().add(new THREE.Vector3(dir * 0.90, 0.62, 0.22)),
      sEnd.clone().add(new THREE.Vector3(dir * 1.32, 1.12, 0.18)),
      sEnd.clone().add(new THREE.Vector3(dir * 1.58, 0.72, 0.15))
    ];
    if (!isBasic) {
      for (let k = 0; k < 4; k++) {
        const f = (k + 0.5) / 4;
        const pL = new THREE.Vector3().lerpVectors(hairpinLoop[0], hairpinLoop[1], f);
        const pR = new THREE.Vector3().lerpVectors(hairpinLoop[3], hairpinLoop[2], f);
        const rung = new THREE.Mesh(pool.cylUnit, matBank.hbondSolid);
        placeCylinderMatrix(THREE, mtx, pL, pR, 0.030);
        rung.applyMatrix4(mtx);
        group.add(rung);
      }
    }
    const rnaFull = isCas12a ? [...hairpinLoop.reverse(), ...sgrnaPts] : [...sgrnaPts, ...hairpinLoop];
    addTube(THREE, group, rnaFull, 0.105, matBank.chains[2], 72);
  }

  // Molde Doador HDR chegando abaixo do corte ou Desaminase (Base Editing CBE/ABE) acoplada
  let donorGroup = null;
  if (repairMode === 'hdr' && !isBasic && !isBaseEd) {
    donorGroup = new THREE.Group();
    const donorPts = [
      new THREE.Vector3(-2.4, -1.85, 0.55),
      new THREE.Vector3(0, -1.65, 0.62),
      new THREE.Vector3(2.4, -1.85, 0.55)
    ];
    addTube(THREE, donorGroup, donorPts, 0.085, matBank.chains[4], 24);
    group.add(donorGroup);
  }
  let deamGroup = null;
  const editWinX = x0 + (protoStart + 5) * dx;
  if (isBaseEd) {
    deamGroup = new THREE.Group();
    const deam = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 14, 12),
      matBank.makeBioDomainMat(pal.warn, { roughness: 0.34, sheen: 0.48, vertexColors: false })
    );
    deam.position.set(editWinX, 1.98, 0.22);
    deam.userData = {
      pickable: true,
      pickMeta: {
        kind: 'base_editor',
        label: `Desaminase (${String(baseEditor).toUpperCase()} · janela nt 4–8 · sem DSB)`,
        title: `Editor de Base (${String(baseEditor).toUpperCase()})`,
        subtitle: 'nCas9 nickase · Edição química sem quebra DSB',
        body: 'Converte C→T (CBE) ou A→G (ABE) na janela nt 4–8 da fita não-alvo deslocada no R-Loop, sem gerar quebra de fita dupla.'
      }
    };
    const winBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 4.4 * dx, 12),
      matBank.atpGlow
    );
    winBar.rotation.z = Math.PI / 2;
    winBar.position.set(editWinX, 1.68, -0.34);
    deamGroup.add(deam, winBar);
    group.add(deamGroup);
  }

  // 3. Marcadores de clivagem DSB (Cas9 -3 pb cego / Cas12a +18 não-alvo & +23 alvo) ou Nickase (Base Editing)
  const cutGroup = new THREE.Group();
  const cutGeo = new THREE.TorusGeometry(0.32, 0.065, 8, 20);
  const cutX1 = x0 + (isCas12a ? protoStart + 22 : protoEnd - 3) * dx;
  const cutX2 = isCas12a ? x0 + (protoStart + 17) * dx : cutX1;
  const c1 = new THREE.Mesh(cutGeo, isBaseEd ? matBank.disulfide : matBank.hbVal6);
  c1.position.set(cutX1, -0.58, 0);
  c1.rotation.y = Math.PI / 2;
  if (isBaseEd) c1.scale.setScalar(0.72);
  c1.userData = {
    pickable: true,
    pickMeta: isBaseEd ? {
      kind: 'cut',
      label: 'Nick simples nCas9 (fita-alvo · sem DSB)',
      title: 'Nick Simples (nCas9)',
      subtitle: 'Sem quebra de fita dupla (DSB)',
      body: 'A nickase cliva apenas a fita-alvo para direcionar o reparo de mismatch em favor da base editada pela desaminase.'
    } : {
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
  c2.visible = !isBaseEd;
  cutGroup.add(c1, c2);
  const cutRings = [c1, c2];
  const mgIons = [];
  if (isAdv) {
    // Domínios catalíticos esculpidos posicionados dinamicamente em cutX1/cutX2 + bolso PAM dourado no domínio PI
    const catGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [-0.6, 0.5, 0.2], r: 0.46, sharp: 1.8 },
      { dir: [0.6, -0.4, -0.2], r: 0.44, sharp: 1.8 }
    ], 2);
    if (!isCas12a) {
      const hnh = new THREE.Mesh(catGeo, matBank.makeBioDomainMat(pal.danger, { roughness: 0.34, sheen: 0.44, vertexColors: true }));
      hnh.position.set(cutX1, -0.58, -0.48);
      const ruvc = new THREE.Mesh(catGeo, matBank.makeBioDomainMat(pal.warn, { roughness: 0.34, sheen: 0.44, vertexColors: true }));
      ruvc.position.set(cutX2, 1.48, -0.52);
      group.add(hnh, ruvc);
    } else {
      const ruvc12 = new THREE.Mesh(catGeo, matBank.makeBioDomainMat(pal.warn, { roughness: 0.34, sheen: 0.44, vertexColors: true }));
      ruvc12.position.set((cutX1 + cutX2) * 0.5, 0.48, -0.55);
      ruvc12.scale.set(1.25, 1.15, 0.9);
      group.add(ruvc12);
    }
    const pamPocket = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.08, 8, 22),
      matBank.makeEnzymeShell(pal.warn, { opacity: 0.32 })
    );
    pamPocket.position.set(x0 + ((pamStart + pamEnd) * 0.5) * dx, 0, -0.35);
    group.add(pamPocket);
  }
  if (isAdv && !isBaseEd) {
    const mgGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const mg1 = new THREE.Mesh(mgGeo, matBank.hbIron);
    mg1.position.set(cutX1, -0.58, 0.36);
    const mg2 = new THREE.Mesh(mgGeo, matBank.hbIron);
    mg2.position.set(cutX2, 1.55, 0.04);
    cutGroup.add(mg1, mg2);
    mgIons.push(mg1, mg2);
  }
  group.add(cutGroup);
  // Pulso de varredura PAM -> R-Loop -> Sítio de Corte
  const scanPulse = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mismatchSet.size ? matBank.hbVal6 : matBank.atpGlow);
  group.add(scanPulse);
  group.userData._matBank = matBank;
  group.userData.rloopRungs = rloopRungs;
  group.userData.scanPulse = scanPulse;
  group.userData.cutX1 = cutX1;
  group.userData.cutX2 = cutX2;
  group.userData.c1 = c1;
  group.userData.c2 = c2;
  group.userData.cutRings = cutRings;
  group.userData.mgIons = mgIons;
  group.userData.donorGroup = donorGroup;
  group.userData.deamGroup = deamGroup;
  group.userData.isBaseEd = isBaseEd;
  group.userData.repairMode = repairMode;
  group.userData.scanRange = { xA: x0 + pamStart * dx, xB: cutX1, hasMm: mismatchSet.size > 0 };
  group.userData.cutGroup = cutGroup;
  group.userData.supportsCutaway = true;
  group.userData.cutawayOffset = 0.25;

  const pamX = x0 + ((pamStart + pamEnd) * 0.5) * dx;
  group.userData.annotations = [
    { id: 'cr-pam', anchor: [pamX, 0.45, 0.35], label: `PAM (${target?.pam || (isCas12a ? 'TTTV' : 'NGG')})`, basicLabel: 'Sítio PAM', subtitle: 'Motivo adjacente ao protoespaçador', body: 'Sequência obrigatória reconhecida pela nuclease antes de abrir a dupla-hélice.', colorHex: pal.warn, priority: 1, cameraFocus: { target: [pamX, 0, 0], radius: 5.5 } },
    {
      id: 'cr-cut',
      anchor: isBaseEd ? [editWinX, 1.45, 0.25] : [cutX1, -0.45, 0.2],
      label: isBaseEd ? `Base Editing (${String(baseEditor).toUpperCase()} · nt 4–8 · sem DSB)` : (isCas12a ? "Corte 5'-overhang (+18/+23)" : 'Corte DSB (-3 pb)'),
      basicLabel: isBaseEd ? 'Editor de Base' : 'Local do Corte',
      subtitle: isBaseEd ? 'Edição sem quebra dupla' : 'Clivagem HNH / RuvC',
      body: isBaseEd ? 'Converte quimicamente uma base dentro da janela de edição sem gerar quebra dupla fita.' : 'Os domínios catalíticos HNH e RuvC clivam as duas fitas do DNA-alvo.',
      colorHex: isBaseEd ? pal.warn : pal.danger,
      priority: 1,
      visibleWhen: () => Boolean(group.userData.cutGroup?.visible ?? true),
      cameraFocus: { target: [isBaseEd ? editWinX : cutX1, isBaseEd ? 1.2 : 0.3, 0], radius: 5.5 }
    },
    { id: 'cr-rloop', anchor: [0, 0.25, 0.3], label: 'R-Loop (sgRNA:DNA)', subtitle: 'Pareamento 20 nt', body: 'O RNA guia hibridiza com a fita-alvo formando um híbrido RNA:DNA de 20 nucleotídeos.', colorHex: pal.strandLag, priority: 2 },
    { id: 'cr-dir', anchor: [x0 + 1.2, -0.68, 0.2], label: target?.strand === '-' ? "Fita (−) · 3'←5'" : "DNA 5'→3'", colorHex: pal.strandLead, priority: 2, minLevel: 'intermediate' }
  ];
  group.userData.legend = [
    { label: isCas12a ? 'LbCas12a' : 'SpCas9', colorHex: isCas12a ? pal.strandLead : pal.accent },
    { label: 'sgRNA', colorHex: pal.strandLag },
    { label: 'PAM', colorHex: pal.warn },
    { label: isBaseEd ? 'Editor de Base (sem DSB)' : 'Corte DSB', colorHex: isBaseEd ? pal.warn : pal.danger }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0.2, 0], radius: 13 },
    { label: 'Sítio PAM', target: [pamX, 0, 0], radius: 5.5 },
    { label: isBaseEd ? 'Janela Base Edit' : 'Corte DSB', target: [isBaseEd ? editWinX : cutX1, isBaseEd ? 1.1 : 0.3, 0], radius: 5.5 }
  ];

  updateCrispr3dState(group, { mismatches, stage }, THREE, matBank);
  return group;
}

export function updateCrispr3dFrame(group, dt, now) {
  if (!group?.userData) return;
  const t = (now || 0) * 0.001;
  const safeDt = Math.min(0.05, Number(dt) || 0.016);
  const playing = Boolean(group.userData.playing);
  if (playing) {
    group.userData._animPhase = ((group.userData._animPhase || 0) + safeDt * 0.65) % 4;
    const nextStage = Math.floor(group.userData._animPhase) + 1;
    if (nextStage !== group.userData._lastStage) {
      group.userData._lastStage = nextStage;
      updateCrispr3dState(group, { stage: nextStage });
    }
  }
  if (group.userData.cutRings) {
    const s = 1 + Math.sin(t * 5.2) * (playing ? 0.18 : 0.12);
    group.userData.cutRings.forEach((m) => {
      m.scale.setScalar(s);
      m.rotation.x = Math.sin(t * 4.0) * 0.16;
    });
  }
  if (group.userData.mgIons?.length) {
    group.userData.mgIons.forEach((mg, idx) => {
      mg.position.z = (idx === 0 ? 0.36 : 0.04) + Math.sin(t * 3.2 + idx * 1.6) * 0.05;
    });
  }
  if (group.userData.scanPulse && group.userData.scanRange) {
    const { xA, xB, hasMm } = group.userData.scanRange;
    const u = (t * (playing ? 0.85 : 0.55)) % 1;
    const effU = hasMm ? Math.min(0.45, u) : u;
    group.userData.scanPulse.position.set(xA + (xB - xA) * effU, 0.22 + Math.sin(effU * Math.PI) * 0.18, 0.36);
    group.userData.scanPulse.scale.setScalar(hasMm && u > 0.45 ? (1.2 + Math.sin(t * 16) * 0.35) : 1.0);
  }
}
