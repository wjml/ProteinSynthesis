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
  // Atualização in-place do Float32Array quando a topologia do tubo coincide (zero GC churn no rAF!)
  if (existingPos && existingPos.count === expectedVerts && mesh.geometry?.userData?._tubeSig === `${effSegs}:${radialSegs}`) {
    const frames = curve.computeFrenetFrames(effSegs, false);
    const P = new THREE.Vector3();
    const N = new THREE.Vector3();
    const B = new THREE.Vector3();
    let ptr = 0;
    const arr = existingPos.array;
    for (let i = 0; i <= effSegs; i++) {
      curve.getPointAt(i / effSegs, P);
      N.copy(frames.normals[i]);
      B.copy(frames.binormals[i]);
      for (let j = 0; j <= radialSegs; j++) {
        const v = (j / radialSegs) * Math.PI * 2;
        const sin = Math.sin(v);
        const cos = -Math.cos(v);
        arr[ptr++] = P.x + radius * (cos * N.x + sin * B.x);
        arr[ptr++] = P.y + radius * (cos * N.y + sin * B.y);
        arr[ptr++] = P.z + radius * (cos * N.z + sin * B.z);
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

export function buildHelicaseRingGroup(THREE, matBank, { isEuk = false, detailLevel = 'intermediate' } = {}) {
  const grp = new THREE.Group();
  const isBasic = detailLevel === 'basic';
  const isCb = Boolean(matBank.palette?.cbSafe);
  const matA = matBank.makeBioDomainMat(isCb ? '#d55e00' : '#dc2626', { roughness: 0.34, sheen: 0.50, vertexColors: false });
  const matB = matBank.makeBioDomainMat(isCb ? '#e69f00' : '#fb7185', { roughness: 0.36, sheen: 0.45, vertexColors: false });
  const subGeo = THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.16, 0.24, 6, 12) : new THREE.SphereGeometry(0.22, 14, 10);
  const meta = {
    kind: 'helicase',
    label: isEuk ? 'Helicase CMG (desenrola B-DNA · ATP)' : 'Helicase DnaB (hexâmero · ATP)',
    title: isEuk ? 'Helicase CMG' : 'Helicase DnaB',
    subtitle: 'Rompe pontes de H com hidrólise de ATP',
    body: 'Anel hexamérico em espiral que desliza pela forquilha separando as duas fitas parentais.'
  };
  for (let s = 0; s < 6; s++) {
    const a = (s * Math.PI) / 3;
    const sub = new THREE.Mesh(subGeo, s % 2 === 0 ? matA : matB);
    sub.position.set((s - 2.5) * 0.065, Math.cos(a) * 0.86, Math.sin(a) * 0.86);
    sub.rotation.x = a;
    sub.userData = { pickable: true, pickMeta: meta };
    grp.add(sub);
    if (!isBasic && s % 2 === 0) {
      const atp = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), matBank.atpGlow);
      atp.position.set((s - 2.5) * 0.065, Math.cos(a + 0.52) * 0.96, Math.sin(a + 0.52) * 0.96);
      grp.add(atp);
    }
  }
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.08, 10, 28), matBank.disulfide);
  coreRing.rotation.y = Math.PI / 2;
  grp.add(coreRing);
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
  ], isBasic ? 1 : 2);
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
  const palm = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0, -0.8, -0.4], r: 0.54, sharp: 1.7 },
    { dir: [0.5, -0.3, -0.6], r: 0.48, sharp: 1.8 }
  ], isBasic ? 1 : 2), domMat);
  palm.position.set(0, -0.18, -0.34);
  palm.scale.set(1.15, 0.78, 0.72);
  palm.userData = { pickable: true, pickMeta: meta };

  // Dedos (fecham sobre o dNTP entrante)
  const fingers = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [0.8, 0.6, 0.2], r: 0.48, sharp: 1.9 },
    { dir: [0.3, 0.9, -0.2], r: 0.44, sharp: 1.8 }
  ], isBasic ? 1 : 2), accentMat);
  fingers.position.set(0.36, 0.34, -0.06);
  fingers.scale.set(0.95, 0.85, 0.72);
  fingers.userData = { pickable: true, pickMeta: meta };

  // Polegar (abraça o duplex recém-sintetizado)
  const thumb = new THREE.Mesh(buildOrganicSurfaceGeometry(THREE, [
    { dir: [-0.8, 0.5, 0.3], r: 0.46, sharp: 1.9 },
    { dir: [-0.4, 0.8, -0.1], r: 0.40, sharp: 1.8 }
  ], isBasic ? 1 : 2), domMat);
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
  ], isBasic ? 1 : 2), frontGlassMat);
  frontShell.position.set(0.05, 0, 0.55);
  frontShell.scale.set(1.36, 1.08, 0.36);
  frontShell.renderOrder = 2;

  grp.add(backBody, jawTop, jawBot, frontShell);

  // Bridge Helix atravessando o canal + sítio ativo Mg²⁺
  if (!isBasic) {
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.55, 10), matBank.chains[4]);
    bridge.position.set(0.28, 0, -0.28);
    bridge.rotation.z = 0.22;
    grp.add(bridge);
  }
  const mg = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), matBank.atpGlow);
  mg.position.set(0.22, -0.14, 0.12);
  grp.add(mg);

  // Cauda CTD (Euk) ou Fator σ⁷⁰ desacoplável (Prok)
  let sigmaGroup = null;
  if (!isBasic) {
    if (isEuk) {
      const ctdCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.05, 0.95, -0.15),
        new THREE.Vector3(-1.68, 1.48, 0.15),
        new THREE.Vector3(-2.25, 1.28, 0.05)
      ]);
      grp.add(new THREE.Mesh(new THREE.TubeGeometry(ctdCurve, 18, 0.065, 8, false), matBank.disulfide));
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
  ], isBasic ? 1 : 2), stalkMat);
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
  ], isBasic ? 1 : 2), stalkMat);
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
  ], isBasic ? 1 : 2), shellMat);
  frontVeil.position.set(0, 0.05, 0.52);
  frontVeil.scale.set(1.18, 0.78, 0.42);
  frontVeil.renderOrder = 2;
  largeSub.add(frontVeil);

  // Túnel de saída polipeptídico translúcido contrastado
  if (!isBasic) {
    const tunnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.40, 2.08, 14, 1, true),
      matBank.makeEnzymeShell(pal.warn, { rimHex: pal.iridescentEnd, opacity: 0.22 })
    );
    tunnel.position.set(0.12, 0.88, -0.06);
    tunnel.renderOrder = 2;
    largeSub.add(tunnel);
  }

  // Hélices de rRNA 28S/23S visíveis na parede interna (advanced)
  if (detailLevel === 'advanced') {
    const rrnaPts = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 13) * Math.PI * 1.8 - 0.9;
      rrnaPts.push(new THREE.Vector3(Math.sin(a) * 1.62, 0.12 + Math.cos(a * 2) * 0.42, -0.58 + Math.cos(a) * 0.25));
    }
    largeSub.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rrnaPts), 28, 0.06, 8, false), matBank.chains[5] || matBank.polar));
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

  grp.add(largeSub, smallSub);
  grp.userData.largeSub = largeSub;
  grp.userData.smallSub = smallSub;
  grp.userData.l1Stalk = l1Stalk;
  grp.userData.pStalk = pStalk;
  grp.userData.ptc = ptc;
  return grp;
}
