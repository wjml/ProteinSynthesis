/**
 * assets/js/beta/three/mol_choreo_3d.js
 * Motor de coreografia contínua e construtores esculturais Cryo-EM opacos/acetinados (v169):
 * - Entrada/saída suave de atores moleculares (applyActorPresence) sem saltos ou rebuilds
 * - Atualização in-place de tubos e cilindros sem vazamento de GPU
 * - Enzimas esculpidas compartilhadas entre estúdios e o Dogma Central:
 *   Helicase hexamérica, Topoisomerase articulada, DNA Polimerase (mão direita + clamp),
 *   RNA Polimerase II/Core (garra de caranguejo + Bridge Helix + σ⁷⁰/CTD),
 *   Ribossomo 80S/70S estilo ChimeraX (câmara frontal aberta + Braço L1 + PTC + túnel)
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';
import { smoothstep } from '../dna_glyphs.js';

export { smoothstep };
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function remap(t, a, b) {
  if (b <= a) return t >= b ? 1 : 0;
  return clamp((t - a) / (b - a), 0, 1);
}

export function applyActorPresence(obj, enterT, exitT = 0, {
  basePos = [0, 0, 0],
  enterOffset = [0, 2.2, 0],
  exitOffset = [0, 2.2, 0],
  baseScale = 1
} = {}) {
  if (!obj) return 0;
  const e = smoothstep(0, 1, enterT);
  const x = smoothstep(0, 1, exitT);
  const presence = clamp(e * (1 - x), 0, 1);
  if (presence <= 0.01) {
    obj.visible = false;
    return 0;
  }
  obj.visible = true;
  const bx = Array.isArray(basePos) ? basePos[0] : (basePos.x || 0);
  const by = Array.isArray(basePos) ? basePos[1] : (basePos.y || 0);
  const bz = Array.isArray(basePos) ? basePos[2] : (basePos.z || 0);
  const invE = 1 - e;
  obj.position.set(
    bx + enterOffset[0] * invE + exitOffset[0] * x,
    by + enterOffset[1] * invE + exitOffset[1] * x,
    bz + enterOffset[2] * invE + exitOffset[2] * x
  );
  const sc = baseScale * (0.18 + 0.82 * presence);
  obj.scale.setScalar(sc);
  return presence;
}

const tubeScratchByThree = new WeakMap();
function getTubeScratch(THREE) {
  let s = tubeScratchByThree.get(THREE);
  if (!s) {
    s = {
      P: new THREE.Vector3(),
      pPrev: new THREE.Vector3(),
      pNext: new THREE.Vector3(),
      T: new THREE.Vector3(),
      prevT: new THREE.Vector3(),
      N: new THREE.Vector3(),
      B: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      mtx: new THREE.Matrix4(),
      sc: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      perp: new THREE.Vector3(),
      pNorm: new THREE.Vector3(),
      helixAxis: new THREE.Vector3(),
      mid: new THREE.Vector3(),
      p1: new THREE.Vector3(),
      p2: new THREE.Vector3(),
      basisMtx: new THREE.Matrix4(),
      zeroSc: new THREE.Vector3(0, 0, 0),
      idQ: new THREE.Quaternion(),
      upY: new THREE.Vector3(0, 1, 0)
    };
    tubeScratchByThree.set(THREE, s);
  }
  return s;
}

export function updateCurveTubeGeometry(THREE, mesh, pts, radius = 0.10, segs = 40, radialSegs = 9) {
  if (!mesh) return;
  if (!pts || pts.length < 2) {
    mesh.visible = false;
    return;
  }
  const effSegs = Math.max(8, segs);
  const curve = new THREE.CatmullRomCurve3(pts);
  const expectedVerts = (effSegs + 1) * (radialSegs + 1);
  const existingPos = mesh.geometry?.attributes?.position;
  // Transporte paralelo de Bishop in-place (zero pinches de Frenet e zero GC churn no rAF)
  if (existingPos && existingPos.count === expectedVerts && mesh.geometry?.userData?._tubeSig === `${effSegs}:${radialSegs}`) {
    const s = getTubeScratch(THREE);
    let ptr = 0;
    const arr = existingPos.array;
    const eps = 0.5 / effSegs;
    for (let i = 0; i <= effSegs; i++) {
      const u = i / effSegs;
      curve.getPointAt(u, s.P);
      curve.getPointAt(Math.max(0, u - eps), s.pPrev);
      curve.getPointAt(Math.min(1, u + eps), s.pNext);
      s.T.subVectors(s.pNext, s.pPrev);
      if (s.T.lengthSq() < 1e-8) s.T.set(1, 0, 0);
      else s.T.normalize();
      if (i === 0) {
        s.N.set(0, 1, 0);
        if (Math.abs(s.N.dot(s.T)) > 0.92) s.N.set(1, 0, 0);
        s.N.addScaledVector(s.T, -s.N.dot(s.T)).normalize();
      } else {
        s.q.setFromUnitVectors(s.prevT, s.T);
        s.N.applyQuaternion(s.q).normalize();
      }
      s.prevT.copy(s.T);
      s.B.crossVectors(s.T, s.N).normalize();
      for (let j = 0; j <= radialSegs; j++) {
        const v = (j / radialSegs) * Math.PI * 2;
        const sin = Math.sin(v);
        const cos = -Math.cos(v);
        arr[ptr++] = s.P.x + radius * (cos * s.N.x + sin * s.B.x);
        arr[ptr++] = s.P.y + radius * (cos * s.N.y + sin * s.B.y);
        arr[ptr++] = s.P.z + radius * (cos * s.N.z + sin * s.B.z);
      }
    }
    existingPos.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
    mesh.geometry.computeBoundingSphere?.();
    mesh.visible = true;
    return;
  }
  const nextGeo = new THREE.TubeGeometry(curve, effSegs, radius, radialSegs, false);
  nextGeo.userData._tubeSig = `${effSegs}:${radialSegs}`;
  if (mesh.geometry && !mesh.geometry.userData?.pooled) {
    mesh.geometry.dispose?.();
  }
  mesh.geometry = nextGeo;
  mesh.visible = true;
}

export function collectDnaPairInstances(THREE, acc, { pA, pB, b1 = 'A', b2 = 'T', axisDir = null, col1, col2, isBasic = false, isAdv = false, nextPA = null, nextPB = null } = {}) {
  if (!pA || !pB) return;
  const s = getTubeScratch(THREE);
  s.dir.subVectors(pB, pA);
  const dist = s.dir.length();
  if (!Number.isFinite(dist) || dist < 0.12) return;
  s.dir.multiplyScalar(1 / dist);
  if (axisDir && axisDir.lengthSq?.() > 1e-5) s.helixAxis.copy(axisDir).normalize();
  else s.helixAxis.set(1, 0, 0);
  s.perp.crossVectors(s.dir, s.helixAxis);
  if (s.perp.lengthSq() < 1e-4) s.perp.crossVectors(s.dir, s.upY);
  if (s.perp.lengthSq() < 1e-4) s.perp.set(0, 0, 1);
  s.perp.normalize();
  s.pNorm.crossVectors(s.perp, s.dir).normalize();
  s.basisMtx.makeBasis(s.dir, s.pNorm, s.perp);
  const quat = new THREE.Quaternion().setFromRotationMatrix(s.basisMtx);

  const isPur1 = b1 === 'A' || b1 === 'G';
  const split = isBasic ? 0.50 : (isPur1 ? 0.58 : 0.42);
  const mid = new THREE.Vector3().lerpVectors(pA, pB, split);
  const len1 = Math.max(0.12, pA.distanceTo(mid) - (isBasic ? 0.04 : 0.09));
  const len2 = Math.max(0.12, pB.distanceTo(mid) - (isBasic ? 0.04 : 0.09));
  const it1 = {
    pos: new THREE.Vector3().addVectors(pA, mid).multiplyScalar(0.5),
    quat,
    scale: new THREE.Vector3(len1, isPur1 ? 0.11 : 0.095, isBasic ? 0.20 : (isPur1 ? 0.34 : 0.25)),
    color: col1
  };
  const it2 = {
    pos: new THREE.Vector3().addVectors(pB, mid).multiplyScalar(0.5),
    quat,
    scale: new THREE.Vector3(len2, !isPur1 ? 0.11 : 0.095, isBasic ? 0.20 : (!isPur1 ? 0.34 : 0.25)),
    color: col2
  };
  if (isPur1) { acc.pur.push(it1); acc.pyr.push(it2); }
  else { acc.pyr.push(it1); acc.pur.push(it2); }

  if (!isBasic && acc.hb) {
    const hbCount = (b1 === 'G' || b1 === 'C') ? 3 : 2;
    for (let h = 0; h < hbCount; h++) {
      const off = (h - (hbCount - 1) / 2) * 0.085;
      acc.hb.push([
        mid.clone().addScaledVector(s.dir, -0.085).addScaledVector(s.perp, off),
        mid.clone().addScaledVector(s.dir, 0.085).addScaledVector(s.perp, off)
      ]);
    }
  }
  if (isAdv && acc.po && nextPA && nextPB && pA.distanceTo(nextPA) < 1.35) {
    acc.po.push(new THREE.Vector3().addVectors(pA, nextPA).multiplyScalar(0.5));
    acc.po.push(new THREE.Vector3().addVectors(pB, nextPB).multiplyScalar(0.5));
  }
}

export function flushDnaPairInstances(THREE, { purInst = null, pyrInst = null, hbInst = null, poInst = null }, acc) {
  const s = getTubeScratch(THREE);
  const writePlates = (inst, list) => {
    if (!inst) return;
    const cap = inst.count;
    const n = Math.min(cap, list.length);
    for (let i = 0; i < n; i++) {
      const it = list[i];
      s.mtx.compose(it.pos, it.quat, it.scale);
      inst.setMatrixAt(i, s.mtx);
      if (it.color) inst.setColorAt(i, it.color);
    }
    for (let i = n; i < cap; i++) {
      s.mtx.compose(s.upY, s.idQ, s.zeroSc);
      inst.setMatrixAt(i, s.mtx);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  };
  writePlates(purInst, acc.pur || []);
  writePlates(pyrInst, acc.pyr || []);
  if (hbInst && acc.hb) {
    const cap = hbInst.count;
    const n = Math.min(cap, acc.hb.length);
    for (let i = 0; i < n; i++) {
      placeCylinderMatrix(THREE, s.mtx, acc.hb[i][0], acc.hb[i][1], 0.022);
      hbInst.setMatrixAt(i, s.mtx);
    }
    for (let i = n; i < cap; i++) {
      s.mtx.compose(s.upY, s.idQ, s.zeroSc);
      hbInst.setMatrixAt(i, s.mtx);
    }
    hbInst.instanceMatrix.needsUpdate = true;
  }
  if (poInst && acc.po) {
    const cap = poInst.count;
    const n = Math.min(cap, acc.po.length);
    s.sc.set(0.10, 0.10, 0.10);
    for (let i = 0; i < n; i++) {
      s.mtx.compose(acc.po[i], s.idQ, s.sc);
      poInst.setMatrixAt(i, s.mtx);
    }
    for (let i = n; i < cap; i++) {
      s.mtx.compose(s.upY, s.idQ, s.zeroSc);
      poInst.setMatrixAt(i, s.mtx);
    }
    poInst.instanceMatrix.needsUpdate = true;
  }
}

export function buildHelicaseRingGroup(THREE, matBank, { isEuk = false, detailLevel = 'intermediate' } = {}) {
  const grp = new THREE.Group();
  const isBasic = detailLevel === 'basic';
  const isCb = Boolean(matBank.palette?.cbSafe);
  const matA = matBank.makeBioDomainMat(isCb ? '#d55e00' : '#dc2626', { roughness: 0.34, sheen: 0.50, vertexColors: true });
  const matB = matBank.makeBioDomainMat(isCb ? '#e69f00' : '#fb7185', { roughness: 0.36, sheen: 0.45, vertexColors: true });
  const collarMat = matBank.makeBioDomainMat(isCb ? '#b45309' : '#9f1239', { roughness: 0.42, sheen: 0.38, vertexColors: false });
  const lobeGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [0.3, 0.9, 0.2], r: 0.32, sharp: 1.8 },
    { dir: [-0.3, -0.7, -0.2], r: 0.26, sharp: 1.9 }
  ], isBasic ? 2 : 2);
  const meta = {
    kind: 'helicase',
    label: isEuk ? 'Helicase CMG (desenrola B-DNA · ATP)' : 'Helicase DnaB (hexâmero · ATP)',
    title: isEuk ? 'Helicase CMG' : 'Helicase DnaB',
    subtitle: 'Rompe pontes de H com hidrólise de ATP',
    body: 'Anel hexamérico em escada espiral (lock-washer) com colar N-terminal e domínios AAA+ ATPase separando as duas fitas parentais.'
  };
  const atpDots = [];
  // 6 subunidades em escada espiral (lock-washer)
  for (let s = 0; s < 6; s++) {
    const a = (s * Math.PI) / 3;
    const xStep = (s - 2.5) * 0.09;
    const sub = new THREE.Mesh(lobeGeo, s % 2 === 0 ? matA : matB);
    sub.position.set(xStep, Math.cos(a) * 0.84, Math.sin(a) * 0.84);
    sub.rotation.x = a;
    sub.scale.set(0.76, 0.92, 0.72);
    sub.userData = { pickable: true, pickMeta: meta };
    grp.add(sub);
    if (!isBasic && s % 2 === 0) {
      const atp = new THREE.Mesh(getMolGeomPool(THREE).sphereLow, matBank.atpGlow);
      atp.scale.setScalar(0.11);
      atp.position.set(xStep + 0.05, Math.cos(a + 0.52) * 0.96, Math.sin(a + 0.52) * 0.96);
      grp.add(atp);
      atpDots.push(atp);
    }
  }
  // Colar N-terminal posterior + anel catalítico central
  const nCollar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.095, 10, 28), collarMat);
  nCollar.rotation.y = Math.PI / 2;
  nCollar.position.x = -0.26;
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.065, 10, 28), matBank.disulfide);
  coreRing.rotation.y = Math.PI / 2;
  coreRing.position.x = 0.10;
  grp.add(nCollar, coreRing);
  grp.userData.atpDots = atpDots;
  return grp;
}

export function buildTopoisomeraseGroup(THREE, matBank, { isEuk = false, detailLevel = 'intermediate' } = {}) {
  const grp = new THREE.Group();
  const isBasic = detailLevel === 'basic';
  const bodyMat = matBank.makeBioDomainMat('#d97706', { roughness: 0.36, sheen: 0.45, vertexColors: true });
  const archMat = matBank.makeBioDomainMat('#d97706', { roughness: 0.34, sheen: 0.48, vertexColors: false });
  const meta = {
    kind: 'topo',
    label: isEuk ? 'Topoisomerase I/IIα (alivia +ΔLk)' : 'DNA Girase (Topo II · ATP)',
    title: isEuk ? 'Topoisomerase I / IIα' : 'DNA Girase',
    subtitle: 'Alívio de superenrolamento positivo',
    body: 'Cliva transitoriamente a fita, passa o duplex pelo portão molecular e religa aliviando a torção (+ΔLk).'
  };
  // Corpo posterior em C + 2 mandíbulas articuladas (DNA-gate)
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.18, 12, 28, Math.PI * 1.35), archMat);
  arch.rotation.y = Math.PI / 2;
  arch.rotation.x = 0.4;
  arch.userData = { pickable: true, pickMeta: meta };
  grp.add(arch);

  const jawGeo = buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, 0.8, 0.4], r: 0.48, sharp: 1.8 },
    { dir: [0, -0.6, 0.5], r: 0.42, sharp: 1.9 }
  ], isBasic ? 2 : 3);
  const jawTop = new THREE.Mesh(jawGeo, bodyMat);
  jawTop.position.set(0, 0.96, 0.42);
  jawTop.scale.set(0.85, 0.72, 0.92);
  jawTop.userData = { pickable: true, pickMeta: meta };
  const jawBot = new THREE.Mesh(jawGeo, bodyMat);
  jawBot.position.set(0, -0.96, 0.42);
  jawBot.scale.set(0.85, 0.72, 0.92);
  jawBot.userData = { pickable: true, pickMeta: meta };
  grp.add(jawTop, jawBot);

  const atpGate = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), matBank.atpGlow);
  atpGate.position.set(0, 0, -1.16);
  grp.add(atpGate);

  grp.userData.jawTop = jawTop;
  grp.userData.jawBot = jawBot;
  grp.userData.atpGate = atpGate;
  return grp;
}

export function buildDnaPolHandGroup(THREE, matBank, { colorHex = null, isEuk = false, isLagging = false, detailLevel = 'intermediate' } = {}) {
  const grp = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const isCb = Boolean(pal?.cbSafe);
  const mainHex = colorHex || (isLagging ? (isCb ? '#cc79a7' : '#7c3aed') : (isCb ? '#0072b2' : '#0284c7'));
  const domMat = matBank.makeBioDomainMat(mainHex, { roughness: 0.38, sheen: 0.48, vertexColors: true });
  const accentMat = matBank.makeBioDomainMat(isLagging ? (isCb ? '#a855f7' : '#a78bfa') : (pal.iridescentEnd || '#38bdf8'), { roughness: 0.40, sheen: 0.42, vertexColors: true });

  const meta = {
    kind: isLagging ? 'pol_lag' : 'pol_lead',
    label: isLagging
      ? (isEuk ? "DNA Polimerase δ + PCNA (Tardia · Okazaki 5'→3')" : "DNA Polimerase III + β-clamp (Tardia · Okazaki 5'→3')")
      : (isEuk ? "DNA Polimerase ε + PCNA (Líder 5'→3')" : "DNA Polimerase III + β-clamp (Líder 5'→3')"),
    title: isLagging
      ? (isEuk ? 'DNA Polimerase δ (Fita Tardia)' : 'DNA Polimerase III (Fita Tardia)')
      : (isEuk ? 'DNA Polimerase ε (Fita Líder)' : 'DNA Polimerase III (Fita Líder)'),
    subtitle: "Síntese 5'→3' · Mão Direita (Palma, Dedos, Polegar)",
    body: 'Ancorada ao DNA pelo anel deslizante (β-clamp/PCNA), incorpora dNTPs complementares e revisa erros via exonuclease 3\'→5\'.'
  };

  // Palma (base catalítica posterior)
  const handDet = isBasic ? 2 : 3;
  const palm = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, -0.8, -0.4], r: 0.54, sharp: 1.7 },
    { dir: [0.5, -0.3, -0.6], r: 0.48, sharp: 1.8 }
  ], handDet), domMat);
  palm.position.set(0, -0.18, -0.34);
  palm.scale.set(1.15, 0.78, 0.72);
  palm.userData = { pickable: true, pickMeta: meta };

  // Dedos (fecham sobre o dNTP entrante)
  const fingers = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0.8, 0.6, 0.2], r: 0.48, sharp: 1.9 },
    { dir: [0.3, 0.9, -0.2], r: 0.44, sharp: 1.8 }
  ], handDet), accentMat);
  fingers.position.set(0.36, 0.34, -0.06);
  fingers.scale.set(0.95, 0.85, 0.72);
  fingers.userData = { pickable: true, pickMeta: meta };

  // Polegar (abraça o duplex recém-sintetizado)
  const thumb = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.8, 0.5, 0.3], r: 0.46, sharp: 1.9 },
    { dir: [-0.4, 0.8, -0.1], r: 0.40, sharp: 1.8 }
  ], handDet), domMat);
  thumb.position.set(-0.34, 0.28, 0.08);
  thumb.scale.set(0.88, 0.82, 0.72);
  thumb.userData = { pickable: true, pickMeta: meta };

  grp.add(palm, fingers, thumb);

  // Sítio catalítico Mg²⁺ brilhante na fenda da Palma
  const activeSite = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), matBank.atpGlow);
  activeSite.position.set(0.10, 0.02, 0.14);
  grp.add(activeSite);

  // Anel deslizante β-clamp / PCNA
  if (!isBasic) {
    const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.095, 10, 24), matBank.disulfide);
    clampRing.position.set(isLagging ? 0.62 : -0.62, 0, 0);
    clampRing.rotation.y = Math.PI / 2;
    clampRing.userData = {
      pickable: true,
      pickMeta: {
        kind: 'clamp',
        label: isEuk ? 'Anel PCNA (trímero deslizante)' : 'Anel β-clamp (dímero deslizante)',
        title: isEuk ? 'PCNA' : 'β-clamp',
        subtitle: 'Garante alta processividade',
        body: 'Abraça o DNA impedindo que a DNA Polimerase se solte durante a síntese de milhares de bases.'
      }
    };
    grp.add(clampRing);
  }

  grp.userData.fingers = fingers;
  grp.userData.activeSite = activeSite;
  return grp;
}

export function buildRnaPolClawGroup(THREE, matBank, { isEuk = true, detailLevel = 'intermediate' } = {}) {
  const grp = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const det = isBasic ? 2 : 3;

  const coreMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.40, sheen: 0.48, vertexColors: true });
  const clampMat = matBank.makeBioDomainMat(pal.polar || pal.accent, { roughness: 0.38, sheen: 0.46, vertexColors: true });
  const frontGlassMat = matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.10, vertexColors: true });

  const meta = {
    kind: 'rnapol',
    label: isEuk ? 'RNA Polimerase II (Garra Clamp/Wall + Bridge Helix + CTD)' : 'RNA Polimerase Bacteriana (Core + σ⁷⁰)',
    title: isEuk ? 'RNA Polimerase II' : 'RNA Polimerase Bacteriana',
    subtitle: "Síntese 5'→3' sem necessidade de primer",
    body: isEuk
      ? 'Garra catalítica que abre a bolha de ~12 pb, posiciona o híbrido RNA:DNA na Bridge Helix e recruta capeamento/splicing via cauda CTD.'
      : 'O fator σ⁷⁰ posiciona o núcleo catalítico no promotor e desacopla assim que a elongação inicia.'
  };

  // Corpo posterior opaco (parede traseira da garra — deixa a bolha frontal totalmente visível!)
  const backBody = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.7, 0.6, -0.7], r: 1.15, sharp: 1.7 },
    { dir: [0.8, 0.5, -0.7], r: 1.08, sharp: 1.8 },
    { dir: [0, -0.7, -0.8], r: 1.12, sharp: 1.7 }
  ], det), coreMat);
  backBody.position.set(0.05, 0, -0.92);
  backBody.scale.set(1.38, 1.18, 0.56);
  backBody.userData = { pickable: true, pickMeta: meta };

  // Mandíbula superior (Clamp) e inferior (Wall) formando perfil real de "garra de caranguejo"
  const jawTop = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.8, 0.7, 0.1], r: 0.88, sharp: 1.8 },
    { dir: [0.9, 0.5, 0.2], r: 0.82, sharp: 1.9 }
  ], det), clampMat);
  jawTop.position.set(0.05, 1.08, -0.25);
  jawTop.scale.set(1.42, 0.52, 0.66);
  jawTop.userData = { pickable: true, pickMeta: meta };

  const jawBot = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0.8, -0.7, 0.1], r: 0.86, sharp: 1.8 },
    { dir: [-0.8, -0.6, 0.2], r: 0.78, sharp: 1.9 }
  ], det), coreMat);
  jawBot.position.set(0.05, -1.04, -0.25);
  jawBot.scale.set(1.38, 0.50, 0.66);
  jawBot.userData = { pickable: true, pickMeta: meta };

  // Tampa frontal translúcida Fresnel envolvente (sem cruzar as mandíbulas)
  const frontShell = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, 0.55, 0.85], r: 1.25, sharp: 1.6 },
    { dir: [0, -0.55, 0.85], r: 1.20, sharp: 1.6 }
  ], isBasic ? 2 : 3), frontGlassMat);
  frontShell.position.set(0.05, 0, 0.55);
  frontShell.scale.set(1.36, 1.08, 0.36);
  frontShell.renderOrder = 2;

  grp.add(backBody, jawTop, jawBot, frontShell);

  // Bridge Helix espiralada + funil secundário de entrada de NTPs + sítio ativo Mg²⁺
  if (!isBasic) {
    const bhPts = [];
    for (let k = 0; k < 14; k++) {
      const u = k / 13;
      const a = u * Math.PI * 5;
      bhPts.push(new THREE.Vector3(0.28 + Math.cos(a) * 0.11, -0.76 + u * 1.52, -0.28 + Math.sin(a) * 0.11));
    }
    const bridge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bhPts), 24, 0.075, 8, false), matBank.chains[4]);
    bridge.rotation.z = 0.22;
    grp.add(bridge);

    const ntpFunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.30, 0.72, 12, 1, true),
      matBank.makeEnzymeShell(pal.strandLead, { rimHex: pal.iridescentEnd, opacity: 0.22 })
    );
    ntpFunnel.position.set(0.28, -0.82, 0.22);
    ntpFunnel.rotation.z = -0.18;
    ntpFunnel.renderOrder = 2;
    grp.add(ntpFunnel);
  }
  const mg = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matBank.atpGlow);
  mg.position.set(0.22, -0.14, 0.12);
  grp.add(mg);

  // Cauda CTD + marcadores Ser5-P / Ser2-P (Euk) ou Fator σ⁷⁰ desacoplável (Prok)
  let sigmaGroup = null;
  const ctdPhosphos = [];
  if (!isBasic) {
    if (isEuk) {
      const ctdCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.05, 0.95, -0.15),
        new THREE.Vector3(-1.68, 1.48, 0.15),
        new THREE.Vector3(-2.25, 1.28, 0.05)
      ]);
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(ctdCurve, 18, 0.065, 8, false), matBank.disulfide));
      const pool = getMolGeomPool(THREE);
      for (const u of [0.35, 0.62, 0.88]) {
        const pt = ctdCurve.getPointAt(u);
        const ph = new THREE.Mesh(pool.sphereLow, matBank.atpGlow);
        ph.position.copy(pt).add(new THREE.Vector3(0, 0.14, 0.08));
        ph.scale.setScalar(0.10);
        ph.visible = false;
        grp.add(ph);
        ctdPhosphos.push(ph);
      }
    } else {
      sigmaGroup = new THREE.Group();
      const sigMat = matBank.makeBioDomainMat(pal.warn, { roughness: 0.38, sheen: 0.45, vertexColors: true });
      const sig2 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [1, 0.3, 0], r: 0.48, sharp: 1.7 }], 2), sigMat);
      sig2.position.set(1.15, 0.92, 0.12);
      const sig4 = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [{ dir: [-1, 0.2, 0], r: 0.45, sharp: 1.7 }], 2), sigMat);
      sig4.position.set(2.02, 0.72, 0.08);
      const link = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([sig2.position, sig4.position]), 8, 0.055, 7, false), matBank.disulfide);
      sigmaGroup.add(sig2, sig4, link);
      grp.add(sigmaGroup);
    }
  }

  grp.userData.jawTop = jawTop;
  grp.userData.jawBot = jawBot;
  grp.userData.mg = mg;
  grp.userData.sigmaGroup = sigmaGroup;
  grp.userData.ctdPhosphos = ctdPhosphos;
  return grp;
}

export function buildRibosomeSculptedGroup(THREE, matBank, { isEuk = true, detailLevel = 'intermediate' } = {}) {
  const grp = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const det = isBasic ? 2 : 3;

  const largeMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.42, sheen: 0.46, vertexColors: true, allowClip: true });
  const smallMat = matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.42, sheen: 0.46, vertexColors: true, allowClip: false });
  const stalkMat = matBank.makeBioDomainMat(pal.iridescentEnd || pal.polar, { roughness: 0.38, sheen: 0.48, vertexColors: true, allowClip: true });
  const shellMat = matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.13, vertexColors: true });

  const largeMeta = {
    kind: 'large',
    label: isEuk ? 'Subunidade Maior 60S (28S rRNA · PTC)' : 'Subunidade Maior 50S (23S rRNA · PTC)',
    title: isEuk ? 'Subunidade Maior 60S' : 'Subunidade Maior 50S',
    subtitle: 'Ribozima catalítica · Túnel de saída polipeptídico',
    body: 'Catalisa a ligação peptídica no Centro Peptidil Transferase (PTC) e conduz a cadeia nascente pelo túnel de saída.'
  };
  const smallMeta = {
    kind: 'small',
    label: isEuk ? 'Subunidade Menor 40S (decodificação)' : 'Subunidade Menor 30S (Shine-Dalgarno)',
    title: isEuk ? 'Subunidade Menor 40S' : 'Subunidade Menor 30S',
    subtitle: 'Centro de decodificação códon–anticódon',
    body: 'Lê cada trinca do mRNA verificando a geometria Watson-Crick com o anticódon do tRNA entrante.'
  };

  // Subunidade Maior (60S/50S) em câmara frontal aberta estilo ChimeraX
  const largeSub = new THREE.Group();
  largeSub.position.set(0, 1.38, 0);

  // Dorso/Coroa opaca esculpida (atrás dos tRNAs, dando silhueta icônica com Protuberância Central)
  const crown = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, 1.0, -0.3], r: isEuk ? 1.85 : 1.70, sharp: 1.9 },      // Protuberância Central (CP)
    { dir: [-1.0, 0.25, -0.5], r: 1.95, sharp: 1.8 },                 // Ombro L1
    { dir: [1.0, 0.35, -0.5], r: isEuk ? 1.95 : 1.78, sharp: 1.8 },   // Ombro P
    { dir: [0, -0.55, -0.9], r: 1.72, sharp: 1.6 }                    // Dorso
  ], det), largeMat);
  crown.position.set(0, 0.20, -1.05);
  crown.scale.set(1.24, 0.88, 0.56);
  crown.userData = { pickable: true, pickMeta: largeMeta };
  largeSub.add(crown);

  // Braço L1 articulável (esquerda — silhueta assimétrica alongada, ejeta tRNA do Sítio E)
  const l1Stalk = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.95, 0.45, 0.35], r: 0.72, sharp: 2.1 },
    { dir: [-0.40, -0.65, 0.30], r: 0.54, sharp: 2.0 },
    { dir: [0.35, 0.20, -0.40], r: 0.48, sharp: 1.9 }
  ], det), stalkMat);
  l1Stalk.position.set(-2.02, -0.14, -0.26);
  l1Stalk.scale.set(0.68, 0.96, 0.58);
  l1Stalk.rotation.z = 0.22;
  l1Stalk.userData = { pickable: true, pickMeta: largeMeta };
  largeSub.add(l1Stalk);

  // Haste P / L7-L12 (direita — projeção delgada que recruta EF-Tu + tRNA no Sítio A)
  const pStalk = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0.95, 0.65, 0.25], r: 0.78, sharp: 2.2 },
    { dir: [0.35, -0.55, 0.20], r: 0.46, sharp: 2.1 },
    { dir: [-0.40, 0.15, -0.35], r: 0.44, sharp: 1.9 }
  ], det), stalkMat);
  pStalk.position.set(2.04, -0.02, -0.26);
  pStalk.scale.set(0.74, 0.88, 0.52);
  pStalk.rotation.z = -0.28;
  pStalk.userData = { pickable: true, pickMeta: largeMeta };
  largeSub.add(pStalk);

  // Cobertura frontal translúcida Fresnel (cortável com botão Corte Transversal)
  const frontVeil = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, 0.8, 0.8], r: 1.55, sharp: 1.7 },
    { dir: [-0.8, 0, 0.8], r: 1.45, sharp: 1.8 },
    { dir: [0.8, 0, 0.8], r: 1.45, sharp: 1.8 }
  ], isBasic ? 2 : 3), shellMat);
  frontVeil.position.set(0, 0.05, 0.52);
  frontVeil.scale.set(1.18, 0.78, 0.42);
  frontVeil.renderOrder = 2;
  largeSub.add(frontVeil);

  // Túnel de saída polipeptídico anatômico (boca PTC → constrição uL4/uL22 → vestíbulo superior)
  if (!isBasic) {
    const tunnelMat = matBank.makeEnzymeShell(pal.warn, { rimHex: pal.iridescentEnd, opacity: 0.22 });
    const tunLower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.96, 14, 1, true), tunnelMat);
    tunLower.position.set(0.12, 0.36, -0.06);
    tunLower.renderOrder = 2;
    const tunUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.24, 1.12, 14, 1, true), tunnelMat);
    tunUpper.position.set(0.12, 1.40, -0.06);
    tunUpper.renderOrder = 2;
    largeSub.add(tunLower, tunUpper);
    if (detailLevel === 'advanced') {
      const uL4Ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.055, 8, 20), matBank.chains[2]);
      uL4Ring.rotation.x = Math.PI / 2;
      uL4Ring.position.set(0.12, 0.84, -0.06);
      largeSub.add(uL4Ring);
    }
  }

  // Hélices de rRNA 28S/23S + placas de r-proteínas periféricas (estilo Goodsell/PDB-101 em advanced)
  if (detailLevel === 'advanced') {
    const rrnaPts = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 13) * Math.PI * 1.8 - 0.9;
      rrnaPts.push(new THREE.Vector3(Math.sin(a) * 1.62, 0.12 + Math.cos(a * 2) * 0.42, -0.58 + Math.cos(a) * 0.25));
    }
    largeSub.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rrnaPts), 28, 0.065, 8, false), matBank.chains[5] || matBank.polar));
    const rProtMat = matBank.makeBioDomainMat(pal.strandLag || pal.apolar, { roughness: 0.46, sheen: 0.35, vertexColors: false });
    const rpGeo = getMolGeomPool(THREE).sphereLow;
    for (const [rx, ry, rz] of [[-1.35, 0.65, -0.52], [1.35, 0.70, -0.52], [-0.85, -0.35, -0.62], [0.95, -0.30, -0.62]]) {
      const rp = new THREE.Mesh(rpGeo, rProtMat);
      rp.position.set(rx, ry, rz);
      rp.scale.set(0.28, 0.22, 0.18);
      largeSub.add(rp);
    }
    const ptcMg = new THREE.Mesh(rpGeo, matBank.hbIron);
    ptcMg.scale.setScalar(0.11);
    ptcMg.position.set(0.12, -0.36, 0.24);
    largeSub.add(ptcMg);
  }

  // Centro Peptidil Transferase (PTC) dourado
  const ptc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.085, 10, 24), matBank.atpGlow);
  ptc.position.set(0.12, -0.36, 0.22);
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
  largeSub.add(ptc);

  // Subunidade Menor (40S/30S): Cabeça + Plataforma + Corpo opaco esculpido abaixo do mRNA
  const smallSub = new THREE.Group();
  smallSub.position.set(0, -1.26, 0);
  const smallBody = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.85, 0.45, -0.2], r: isEuk ? 1.68 : 1.52, sharp: 1.9 }, // Cabeça / Bico
    { dir: [0.85, 0.30, -0.2], r: 1.60, sharp: 1.8 },                 // Plataforma
    { dir: [0, -0.85, -0.25], r: 1.75, sharp: 1.6 }                   // Corpo
  ], det), smallMat);
  smallBody.position.set(0, -0.10, -0.45);
  smallBody.scale.set(1.26, 0.56, 0.68);
  smallBody.userData = { pickable: true, pickMeta: smallMeta };
  smallSub.add(smallBody);

  // Canal de decodificação de mRNA esculpido no topo da 40S/30S (abraçando o mRNA em y≈-0.46, z≈0.14)
  const grooveMat = matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.48, sheen: 0.35, vertexColors: false });
  const grooveRear = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 0.22), grooveMat);
  grooveRear.position.set(0, 0.64, -0.10);
  grooveRear.userData = { pickable: true, pickMeta: smallMeta };
  const grooveFloor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.56), grooveMat);
  grooveFloor.position.set(0, 0.52, 0.10);
  grooveFloor.userData = { pickable: true, pickMeta: smallMeta };
  smallSub.add(grooveRear, grooveFloor);

  // Arcos sutis delimitando os 3 bolsos catalíticos E / P / A entre 40S e 60S
  if (!isBasic) {
    const pocketMat = matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: 0.20 });
    for (const sx of [-0.90, 0.0, 0.90]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 16, Math.PI), pocketMat);
      arch.position.set(sx, -0.58, -0.05);
      arch.renderOrder = 1;
      largeSub.add(arch);
    }
  }

  const tunAnchor = new THREE.Object3D();
  tunAnchor.position.set(0.12, 1.45, 0.12);
  largeSub.add(tunAnchor);

  grp.add(largeSub, smallSub);
  grp.userData.largeSub = largeSub;
  grp.userData.smallSub = smallSub;
  grp.userData.l1Stalk = l1Stalk;
  grp.userData.pStalk = pStalk;
  grp.userData.ptc = ptc;
  grp.userData.tunAnchor = tunAnchor;
  return grp;
}
