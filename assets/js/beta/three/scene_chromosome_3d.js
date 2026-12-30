/**
 * assets/js/beta/three/scene_chromosome_3d.js
 * Expansão E6: Cromossomos Metafásicos 3D com Bandas G ISCN reais (CanvasTexture), Translocação Filadélfia t(9;22),
 * Fusão Cêntrica Robertsoniana der(14;21), Mitose/Meiose (5 fases animadas + cromátides-irmãs em M-II +
 * Ovogênese/Espermatogênese) e Quiasma / Crossing-Over 3D (troca distal real de cor, Cis/Trans A/a B/b, 0 cM sem quiasma).
 * - 100% Node-safe (fallback de cor sólida quando document/canvas não existir em node --test)
 */

import { clamp, smoothstep, updateCurveTubeGeometry } from './mol_choreo_3d.js';

const ISCN_BANDS = {
  9: [0.14, 0.28, 0.44, 0.62, 0.78, 0.90],
  14: [0.22, 0.40, 0.56, 0.74, 0.86],
  21: [0.26, 0.52, 0.72],
  22: [0.28, 0.54, 0.74],
  default: [0.18, 0.34, 0.56, 0.74, 0.88]
};

const PHASE_TO_PROG = { prophase: 0.25, metaphase: 1.35, anaphase: 2.55, telophase: 3.65, meiosis1: 2.55, meiosis2: 3.45 };

export function getChromosome3dTopologyKey(opts = {}) {
  const mode = opts.mode || 'philadelphia';
  const ndj = opts.nondisjunction === undefined ? 'auto' : String(opts.nondisjunction);
  const phasePart = (mode === 'meiosis' || mode === 'mitosis')
    ? (opts.phase === 'meiosis2' ? 'm2' : 'cycle')
    : (opts.phase || 'meiosis1');
  return `${mode}|${phasePart}|${ndj}|${opts.origin || 'maternal'}|${Math.round(Number(opts.cmDist ?? 25))}|${opts.detailLevel || 'intermediate'}`;
}

function applyCellCyclePose(group, phaseProg) {
  const rig = group?.userData?.cellRig;
  const T = group?.userData?._THREE;
  if (!rig || !T) return;
  const p = ((Number(phaseProg) % 4) + 4) % 4;
  group.userData.phaseProgress = p;
  const { c1, c2, pL, pR, kin1L, kin1R, kin2L, kin2R, fiber1, fiber2, cellL, cellR, cleaveRing, envCenter, envL, envR, metaPlate, isNdj } = rig;

  // Fases contínuas: 0..1 Prófase -> 1..2 Metáfase -> 2..3 Anáfase -> 3..4 Telófase
  const tMeta = smoothstep(0.15, 1.25, p);
  const tAna = smoothstep(1.65, 2.85, p);
  const tTelo = smoothstep(2.90, 3.70, p);

  // Polos do centrossomo afastam-se suavemente na anáfase/telófase
  const poleX = 3.6 + tAna * 0.75 + tTelo * 0.25;
  pL.position.set(-poleX, 0, 0);
  pR.position.set(poleX, 0, 0);

  // Posição contínua dos cromossomos (Prófase disperso -> Metáfase placa -> Anáfase polos -> Telófase núcleos)
  const sepX = 0.55 * (1 - tMeta) + 0.28 * tMeta + tAna * 2.15 + tTelo * 0.55;
  const alignY = 0.55 * tMeta * (1 - tAna * 0.75);
  if (isNdj) {
    // Não-disjunção: ambos os cromossomos migram juntos para o polo direito (+X) na anáfase/telófase!
    const c1X = (-0.55 * (1 - tMeta) - 0.22 * tMeta) * (1 - tAna) + (1.75 + tTelo * 0.75) * tAna;
    const c2X = (0.55 * (1 - tMeta) + 0.22 * tMeta) * (1 - tAna) + (1.85 + tTelo * 0.75) * tAna;
    c1.position.set(c1X, 0.52 + tAna * 0.35, 0.18);
    c2.position.set(c2X, -0.52 - tAna * 0.35, -0.18);
    c1.rotation.z = 0.22 * (1 - tMeta) + 0.18 * tAna;
    c2.rotation.z = -0.22 * (1 - tMeta) - 0.16 * tAna;
  } else {
    c1.position.set(-sepX, alignY + 0.12 * (1 - tAna), 0.14);
    c2.position.set(sepX, -alignY - 0.12 * (1 - tAna), -0.14);
    c1.rotation.z = -0.18 * (1 - tMeta) - 0.16 * tAna;
    c2.rotation.z = 0.18 * (1 - tMeta) + 0.16 * tAna;
  }
  group.userData._c1BaseY = c1.position.y;
  group.userData._c2BaseY = c2.position.y;

  // Cinetócoros acompanham centrômeros
  if (kin1L) kin1L.position.set(c1.position.x - 0.28, c1.position.y, c1.position.z);
  if (kin1R) kin1R.position.set(c1.position.x + 0.28, c1.position.y, c1.position.z);
  if (kin2L) kin2L.position.set(c2.position.x - 0.28, c2.position.y, c2.position.z);
  if (kin2R) kin2R.position.set(c2.position.x + 0.28, c2.position.y, c2.position.z);

  // Microtúbulos cinetocóricos atualizados in-place!
  const f1Target = isNdj && tAna > 0.15 ? pR.position : pL.position;
  const f1Mid = new T.Vector3().lerpVectors(c1.position, f1Target, 0.5).add(new T.Vector3(0, 0.18, 0.06));
  const f2Mid = new T.Vector3().lerpVectors(c2.position, pR.position, 0.5).add(new T.Vector3(0, -0.18, -0.06));
  updateCurveTubeGeometry(T, fiber1, [c1.position.clone(), f1Mid, f1Target.clone()], 0.030, 14, 6);
  updateCurveTubeGeometry(T, fiber2, [c2.position.clone(), f2Mid, pR.position.clone()], 0.030, 14, 6);

  // Córtex celular (membrana plasmática 3D): esfera única -> elipsoide -> constrição em duas células-filhas!
  const lobeShift = tAna * 0.72 + tTelo * 1.45;
  const lobeScaleX = 1.0 + tAna * 0.12 - tTelo * 0.28;
  const lobeScaleYZ = 1.0 - tAna * 0.06 - tTelo * 0.20;
  cellL.position.set(-lobeShift, 0, 0);
  cellR.position.set(lobeShift, 0, 0);
  cellL.scale.set(lobeScaleX, lobeScaleYZ, lobeScaleYZ * 0.76);
  cellR.scale.set(lobeScaleX, lobeScaleYZ, lobeScaleYZ * 0.76);

  // Placa metafásica (visível na metáfase)
  if (metaPlate) {
    const mpAlpha = tMeta * (1 - smoothstep(1.75, 2.25, p));
    metaPlate.visible = mpAlpha > 0.03;
    if (metaPlate.material) metaPlate.material.opacity = 0.24 * mpAlpha;
  }

  // Envelope nuclear central (Prófase -> fragmenta na Prometáfase) e envelopes filhos (Telófase)
  if (envCenter) {
    const nucAlpha = 1 - smoothstep(0.35, 1.05, p);
    envCenter.visible = nucAlpha > 0.03;
    envCenter.scale.setScalar(0.95 + (1 - nucAlpha) * 0.25);
    if (envCenter.material) envCenter.material.opacity = 0.18 * nucAlpha;
  }
  if (envL && envR) {
    envL.visible = tTelo > 0.05;
    envR.visible = tTelo > 0.05;
    const sc = 0.55 + 0.45 * tTelo;
    envL.position.set(-2.45 * (0.7 + 0.3 * tTelo), 0, 0);
    envR.position.set(2.45 * (0.7 + 0.3 * tTelo), 0, 0);
    envL.scale.setScalar(sc);
    envR.scale.setScalar(sc);
    if (envL.material) envL.material.opacity = 0.18 * tTelo;
  }

  // Anel contrátil de actina-miosina (sulco de clivagem na anáfase tardia -> telófase)
  if (cleaveRing) {
    const crAlpha = smoothstep(2.45, 3.20, p);
    cleaveRing.visible = crAlpha > 0.03;
    const ringScale = 1.65 - 1.15 * tTelo;
    cleaveRing.scale.setScalar(Math.max(0.35, ringScale));
    if (cleaveRing.material) cleaveRing.material.opacity = 0.42 * crAlpha;
  }
}

export function updateChromosome3dState(group, opts = {}) {
  if (!group?.userData) return;
  if (group.userData.cellRig) {
    const targetP = Number.isFinite(Number(opts.phaseProgress))
      ? Number(opts.phaseProgress)
      : (PHASE_TO_PROG[opts.phase] ?? group.userData.phaseProgress ?? 1.35);
    applyCellCyclePose(group, targetP);
    return;
  }
  // Animação suave da translocação Filadélfia t(9;22) via progress ∈ [0..1]
  if (group.userData.philaSwap && Number.isFinite(Number(opts.progress))) {
    const p = clamp(Number(opts.progress), 0, 1);
    const { der9, der22, fusionHalo } = group.userData.philaSwap;
    if (der9) der9.position.x = -2.2 + p * 1.1;
    if (der22) der22.position.x = 2.4 - p * 1.1;
    if (fusionHalo) fusionHalo.visible = p >= 0.65;
  }
  // Animação suave da fusão cêntrica Robertsoniana der(14;21) via progress ∈ [0..1]
  if (group.userData.robSwap && Number.isFinite(Number(opts.progress))) {
    const p = clamp(Number(opts.progress), 0, 1);
    const { chr14, der1421, chr21, centHalo } = group.userData.robSwap;
    if (chr14) chr14.position.x = -2.7 - p * 0.25;
    if (chr21) chr21.position.x = 3.0 + p * 0.25;
    if (der1421) {
      der1421.position.y = (1 - p) * 0.35;
      der1421.scale.setScalar(0.86 + p * 0.14);
    }
    if (centHalo) centHalo.visible = p >= 0.55;
  }
}

const GBAND_TEX_CACHE = new Map();

function makeGBandTexture(THREE, baseHex = '#38bdf8', darkHex = '#1e293b', chromId = 'default') {
  if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
  const key = `${chromId}|${baseHex}|${darkHex}`;
  if (GBAND_TEX_CACHE.has(key)) return GBAND_TEX_CACHE.get(key);
  try {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 512;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 512);
    // Sub-bandas ISCN de 3 tons (G-positivas escuras, intermediárias e G-negativas)
    const bands = ISCN_BANDS[chromId] || ISCN_BANDS.default;
    bands.forEach((b, idx) => {
      const y = Math.round(b * 512);
      const h = idx % 2 === 0 ? 34 : 20;
      ctx.fillStyle = darkHex;
      ctx.globalAlpha = idx % 3 === 0 ? 0.88 : 0.56;
      ctx.fillRect(0, y, 128, h);
      if (idx % 2 === 0) {
        ctx.globalAlpha = 0.24;
        ctx.fillRect(0, Math.max(0, y - 10), 128, 8);
      }
    });
    // Textura fibrosa longitudinal sutil de cromatina condensada
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = '#ffffff';
    for (let x = 6; x < 128; x += 14) {
      ctx.fillRect(x, 0, 3, 512);
    }
    // Tampas teloméricas luminosas sutis nas pontas
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 18);
    ctx.fillRect(0, 494, 128, 18);
    ctx.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    GBAND_TEX_CACHE.set(key, tex);
    return tex;
  } catch {
    return null;
  }
}

function buildMetaphaseChromosome(THREE, matBank, {
  height = 4.2,
  pRatio = 0.35,
  colorHex = '#0f766e',
  pColorHex = null,
  tipColorHex = null,
  chromId = 'default',
  isAcrocentric = false,
  singleChromatid = false,
  label = 'Cromossomo'
} = {}) {
  const grp = new THREE.Group();
  const radius = 0.24;
  const pLen = Math.max(0.45, height * pRatio);
  const qLen = Math.max(0.85, height * (1 - pRatio));
  const darkBand = matBank.palette.dark ? '#0f172a' : '#334155';
  const texQ = makeGBandTexture(THREE, colorHex, darkBand, chromId);
  const PhysMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const armMat = new PhysMat({
    color: texQ ? 0xffffff : new THREE.Color(colorHex),
    ...(texQ ? { map: texQ } : {}),
    roughness: 0.34,
    metalness: 0.04,
    ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.35, sheen: 0.30 } : {})
  });
  let pArmMat = isAcrocentric ? matBank.backbone : armMat;
  if (pColorHex) {
    const texP = makeGBandTexture(THREE, pColorHex, darkBand, 21);
    pArmMat = new PhysMat({
      color: texP ? 0xffffff : new THREE.Color(pColorHex),
      ...(texP ? { map: texP } : {}),
      roughness: 0.34,
      metalness: 0.04,
      ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.35, sheen: 0.30 } : {})
    });
  }
  const tipMat = tipColorHex
    ? matBank.makeBioDomainMat(tipColorHex, { roughness: 0.32, sheen: 0.45, vertexColors: false, allowClip: false })
    : armMat;

  const CapGeo = THREE.CapsuleGeometry || THREE.CylinderGeometry;
  const makeArm = (len, mat) => (THREE.CapsuleGeometry
    ? new THREE.Mesh(new CapGeo(radius, Math.max(0.15, len - radius * 2), 6, 12), mat)
    : new THREE.Mesh(new CapGeo(radius, radius, len, 12), mat));

  const pickMeta = {
    kind: 'chromosome',
    label,
    title: label,
    subtitle: singleChromatid ? 'Cromátide-irmã individual (Meiose II / Mitose)' : `Braço p (${Math.round(pRatio * 100)}%) / Braço q (${Math.round((1 - pRatio) * 100)}%)`,
    body: pColorHex
      ? 'Fusão cêntrica entre dois braços longos (14q + 21q) com perda dos braços curtos acrocêntricos p.'
      : 'Estrutura cromossômica condensada com padrão de bandamento G (ISCN) e centrômero.'
  };

  const sides = singleChromatid ? [0] : [-1, 1];
  for (const side of sides) {
    const xOff = side * 0.26;
    const pArm = makeArm(pLen, pArmMat);
    pArm.position.set(xOff, pLen * 0.5 + 0.14, 0);
    pArm.rotation.z = side * -0.06;
    pArm.userData = { pickable: true, pickMeta };
    const qMainLen = tipColorHex ? qLen * 0.62 : qLen;
    const qArm = makeArm(qMainLen, armMat);
    qArm.position.set(xOff, -(qMainLen * 0.5 + 0.14), 0);
    qArm.rotation.z = side * 0.06;
    qArm.userData = { pickable: true, pickMeta };
    grp.add(pArm, qArm);
    if (tipColorHex) {
      const qTipLen = qLen * 0.38;
      const qTip = makeArm(qTipLen, tipMat);
      qTip.position.set(xOff + side * 0.08, -(qMainLen + qTipLen * 0.5 + 0.12), 0);
      qTip.userData = { pickable: true, pickMeta };
      grp.add(qTip);
    }
  }

  const centro = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), matBank.disulfide);
  centro.scale.set(singleChromatid ? 1.0 : 1.45, 0.72, 0.92);
  centro.userData = { pickable: true, pickMeta };
  grp.add(centro);
  return grp;
}

export function buildChromosome3dScene(THREE, opts = {}, matBank) {
  const {
    mode = 'philadelphia',
    phase = 'meiosis1',
    nondisjunction = undefined,
    origin = 'maternal',
    cmDist = 25,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';

  if (mode === 'crossover') {
    // ── CROSSING-OVER / QUIASMA 3D (Troca distal real de cor, centrômeros, Cis/Trans, 0 cM = sem quiasma!) ──
    const cm = Math.max(0, Math.min(50, Number(cmDist)));
    const hasChiasma = cm > 0.5;
    const isTrans = phase === 'repulsion';
    const chiasmaY = -1.15 + (cm / 50) * 2.25;
    const makeChromatid = (pts, mat, meta) => {
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.21, 10, false), mat);
      if (meta) m.userData = { pickable: true, pickMeta: meta };
      return m;
    };

    const patMat = matBank.chains[0];
    const matMat = matBank.chains[2];
    const parMetaP = { kind: 'chromatid', label: `Cromátide Parental Paterna (${isTrans ? 'Ab' : 'AB'})`, title: 'Cromátide Parental', subtitle: 'Sem troca de segmento', body: 'Mantém a combinação alélica original do homólogo paterno.' };
    const parMetaM = { kind: 'chromatid', label: `Cromátide Parental Materna (${isTrans ? 'aB' : 'ab'})`, title: 'Cromátide Parental', subtitle: 'Sem troca de segmento', body: 'Mantém a combinação alélica original do homólogo materno.' };
    const recMeta = { kind: 'chromatid', label: `Cromátide Recombinante (${cm} cM · troca distal real)`, title: 'Cromátide Recombinante', subtitle: isTrans ? 'Gera gametas AB / ab' : 'Gera gametas Ab / aB', body: 'Segmento distal abaixo do quiasma trocado reciprocamente entre cromátides não-irmãs.' };

    // Centrômeros unindo cada par de cromátides-irmãs no topo
    const centGeo = new THREE.SphereGeometry(0.32, 12, 10);
    const centL = new THREE.Mesh(centGeo, matBank.disulfide);
    centL.position.set(-1.52, 2.32, 0);
    centL.scale.set(1.85, 0.72, 0.85);
    const centR = new THREE.Mesh(centGeo, matBank.disulfide);
    centR.position.set(1.52, 2.32, 0);
    centR.scale.set(1.85, 0.72, 0.85);
    group.add(centL, centR);

    // 2 cromátides externas parentais
    group.add(
      makeChromatid([new THREE.Vector3(-2.1, 2.3, 0), new THREE.Vector3(-2.1, 0, 0), new THREE.Vector3(-2.1, -2.3, 0)], patMat, parMetaP),
      makeChromatid([new THREE.Vector3(2.1, 2.3, 0), new THREE.Vector3(2.1, 0, 0), new THREE.Vector3(2.1, -2.3, 0)], matMat, parMetaM)
    );

    let chiasmaRing = null;
    if (hasChiasma) {
      // Cromátides internas DIVIDIDAS no quiasma com TROCA REAL DE COR abaixo do cruzamento!
      group.add(
        // Superior esquerda (Paterna) -> cruza até quiasma; inferior direita recebe cor Paterna!
        makeChromatid([new THREE.Vector3(-0.95, 2.3, 0.14), new THREE.Vector3(-0.72, chiasmaY + 0.55, 0.24), new THREE.Vector3(0, chiasmaY, 0.28)], patMat, recMeta),
        makeChromatid([new THREE.Vector3(0, chiasmaY, 0.28), new THREE.Vector3(0.72, chiasmaY - 0.55, 0.22), new THREE.Vector3(0.95, -2.3, 0.14)], matMat, recMeta),
        // Superior direita (Materna) -> cruza até quiasma; inferior esquerda recebe cor Paterna trocada!
        makeChromatid([new THREE.Vector3(0.95, 2.3, -0.14), new THREE.Vector3(0.72, chiasmaY + 0.55, -0.24), new THREE.Vector3(0, chiasmaY, -0.28)], matMat, recMeta),
        makeChromatid([new THREE.Vector3(0, chiasmaY, -0.28), new THREE.Vector3(-0.72, chiasmaY - 0.55, -0.22), new THREE.Vector3(-0.95, -2.3, -0.14)], patMat, recMeta)
      );
      chiasmaRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 10, 24), matBank.atpGlow);
      chiasmaRing.position.set(0, chiasmaY, 0);
      chiasmaRing.userData = { pickable: true, pickMeta: { kind: 'chiasma', label: `Quiasma 3D (Recombinação · ${cm} cM · ${isTrans ? 'Trans Ab/aB' : 'Cis AB/ab'})`, title: 'Quiasma / Crossing-Over', subtitle: `Distância genética: ${cm} cM (${cm}% recombinantes)`, body: 'Troca recíproca de segmentos entre cromátides não-irmãs na Prófase I (Paquíteno).' } };
      group.add(chiasmaRing);
      group.userData.pulseObj = chiasmaRing;
    } else {
      // 0 cM (Ligação Completa): cromátides paralelas SEM quiasma!
      group.add(
        makeChromatid([new THREE.Vector3(-0.95, 2.3, 0), new THREE.Vector3(-0.95, 0, 0), new THREE.Vector3(-0.95, -2.3, 0)], patMat, parMetaP),
        makeChromatid([new THREE.Vector3(0.95, 2.3, 0), new THREE.Vector3(0.95, 0, 0), new THREE.Vector3(0.95, -2.3, 0)], matMat, parMetaM)
      );
    }

    // Marcadores de loci A/a (proximal) e B/b (distal)
    const locGeo = new THREE.SphereGeometry(0.26, 12, 10);
    const addLocus = (x, y, mat, lbl) => {
      const m = new THREE.Mesh(locGeo, mat);
      m.position.set(x, y, 0.24);
      m.userData = { pickable: true, pickMeta: { kind: 'locus', label: lbl, title: lbl, subtitle: isTrans ? 'Fase Repulsão (Trans)' : 'Fase Acoplamento (Cis)', body: 'A probabilidade de crossing-over entre os loci A e B cresce com a distância em centimorgans (cM).' } };
      group.add(m);
    };
    addLocus(-2.1, 1.45, matBank.atpGlow, 'Locus A (proximal)');
    addLocus(2.1, 1.45, matBank.disulfide, 'Locus a (proximal)');
    addLocus(-2.1, -1.55, isTrans ? matBank.disulfide : matBank.atpGlow, isTrans ? 'Locus b (distal · Trans)' : 'Locus B (distal · Cis)');
    addLocus(2.1, -1.55, isTrans ? matBank.atpGlow : matBank.disulfide, isTrans ? 'Locus B (distal · Trans)' : 'Locus b (distal · Cis)');

    group.userData.chiasmaRing = chiasmaRing;
    group.userData.annotations = [
      hasChiasma
        ? { id: 'co-chi', anchor: [0, chiasmaY, 0.35], label: `Quiasma (${cm} cM · ${isTrans ? 'Trans' : 'Cis'})`, basicLabel: 'Troca de Braços', colorHex: pal.warn, priority: 1 }
        : { id: 'co-chi', anchor: [0, 0.2, 0.35], label: 'Ligação Completa (0 cM · sem recombinação)', basicLabel: 'Sem Crossing-Over', colorHex: pal.muted, priority: 1 },
      { id: 'co-tet', anchor: [-2.1, 1.85, 0.2], label: isTrans ? 'Tétrade (Ab / aB · Trans)' : 'Tétrade (AB / ab · Cis)', basicLabel: 'Cromossomos Homólogos', colorHex: pal.accent, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Homólogo Paterno', colorHex: pal.accent },
      { label: 'Homólogo Materno', colorHex: pal.strandLag },
      { label: hasChiasma ? `Quiasma (${cm} cM)` : '0 cM (Ligação)', colorHex: pal.warn }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 10.5 },
      ...(hasChiasma ? [{ label: 'Quiasma', target: [0, chiasmaY, 0.2], radius: 4.8 }] : [])
    ];
    return group;
  }

  if (mode === 'meiosis' || mode === 'mitosis') {
    // ── MITOSE & MEIOSE 3D COM CÉLULA COMPLETA (Córtex Plasmático, Envelopes Nucleares, Centríolos, Fuso Dinâmico e Sulco de Clivagem) ──
    const isMitosis = mode === 'mitosis';
    const isNdj = !isMitosis && nondisjunction !== false && nondisjunction !== 'none';
    const isM2 = phase === 'meiosis2' || nondisjunction === 'm2';
    const singleChrom = isM2 || (isMitosis && (phase === 'anaphase' || phase === 'telophase'));

    // Membrana Plasmática / Córtex Celular translúcido Fresnel (elipsoide que se alonga e divide em 2 células-filhas!)
    const cellMat = matBank.makeEnzymeShell(pal.strandLead, { rimHex: pal.iridescentEnd, opacity: 0.13 });
    const cellGeo = new THREE.SphereGeometry(3.45, 24, 18);
    const cellL = new THREE.Mesh(cellGeo, cellMat);
    const cellR = new THREE.Mesh(cellGeo, cellMat);
    cellL.renderOrder = 1;
    cellR.renderOrder = 1;
    group.add(cellL, cellR);

    // Centrossomos com par de centríolos ortogonais + halo pericentriolar
    const makeCentrosome = (xPos) => {
      const gPole = new THREE.Group();
      const barrelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.34, 9);
      const b1 = new THREE.Mesh(barrelGeo, matBank.disulfide);
      const b2 = new THREE.Mesh(barrelGeo, matBank.disulfide);
      b2.rotation.z = Math.PI / 2;
      b2.position.set(0, -0.14, 0.12);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 10), matBank.makeEnzymeShell(pal.warn, { opacity: 0.24 }));
      gPole.add(b1, b2, halo);
      gPole.position.set(xPos, 0, 0);
      return gPole;
    };
    const pL = makeCentrosome(-4.0);
    const pR = makeCentrosome(4.0);
    group.add(pL, pR);

    const c1 = buildMetaphaseChromosome(THREE, matBank, {
      height: 2.55,
      pRatio: 0.36,
      colorHex: pal.accent,
      singleChromatid: singleChrom,
      label: isNdj ? 'Cromossomo 1 (Não-Disjunção → Polo +)' : (singleChrom ? 'Cromátide-irmã 1 (Polo Esquerdo)' : 'Homólogo 1 (Polo Esquerdo)')
    });
    const c2 = buildMetaphaseChromosome(THREE, matBank, {
      height: 2.55,
      pRatio: 0.36,
      colorHex: pal.strandLag,
      singleChromatid: singleChrom,
      label: isNdj ? 'Cromossomo 2 (Arrastado junto → n+1)' : (singleChrom ? 'Cromátide-irmã 2 (Polo Direito)' : 'Homólogo 2 (Polo Direito)')
    });
    group.add(c1, c2);

    // Envelopes nucleares (Prófase central + Telófase filhos) + Placa Metafásica + Anel Contrátil (Citocinese)
    const envCenterMat = matBank.makeEnzymeShell(pal.iridescentEnd, { opacity: 0.18 });
    const envCenter = new THREE.Mesh(new THREE.SphereGeometry(2.15, 18, 14), envCenterMat);
    const envChildMat = matBank.makeEnzymeShell(pal.iridescentEnd, { opacity: 0.18 });
    const envL = new THREE.Mesh(new THREE.SphereGeometry(1.68, 16, 12), envChildMat);
    const envR = new THREE.Mesh(new THREE.SphereGeometry(1.68, 16, 12), envChildMat);
    const metaPlate = new THREE.Mesh(
      new THREE.TorusGeometry(1.42, 0.045, 8, 32),
      matBank.makeEnzymeShell(pal.accent, { opacity: 0.24 })
    );
    metaPlate.rotation.y = Math.PI / 2;
    const cleaveRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.068, 8, 32),
      matBank.makeEnzymeShell(pal.warn, { opacity: 0.38 })
    );
    cleaveRing.rotation.y = Math.PI / 2;
    group.add(envCenter, envL, envR, metaPlate, cleaveRing);

    // Cinetócoros bilaterais + microtúbulos cinetocóricos dinâmicos + interpolares + raios astrais
    const kinGeo = new THREE.TorusGeometry(0.16, 0.05, 8, 16);
    const kin1L = !isBasic ? new THREE.Mesh(kinGeo, matBank.atpGlow) : null;
    const kin1R = !isBasic ? new THREE.Mesh(kinGeo, matBank.atpGlow) : null;
    const kin2L = !isBasic ? new THREE.Mesh(kinGeo, matBank.atpGlow) : null;
    const kin2R = !isBasic ? new THREE.Mesh(kinGeo, matBank.atpGlow) : null;
    [kin1L, kin1R, kin2L, kin2R].forEach((k) => { if (k) { k.rotation.y = Math.PI / 2; group.add(k); } });

    const fiber1 = new THREE.Mesh(new THREE.BufferGeometry(), matBank.backbone);
    const fiber2 = new THREE.Mesh(new THREE.BufferGeometry(), matBank.backbone);
    group.add(fiber1, fiber2);

    const spindleShell = matBank.makeEnzymeShell(pal.muted, { opacity: 0.28 });
    const bowPairs = [[1.48, 0.32], [-1.48, 0.32], [1.05, -0.70], [-1.05, -0.70]];
    bowPairs.forEach(([by, bz]) => {
      const mid = new THREE.Vector3(0, by, bz);
      group.add(new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-3.9, 0, 0), mid, new THREE.Vector3(3.9, 0, 0)]), 18, 0.018, 5, false),
        spindleShell
      ));
    });
    if (!isBasic) {
      const astralDirs = [[-1, 0.65, 0.3], [-1, -0.65, 0.3], [-1, 0.2, -0.7], [-1, -0.2, 0.7]];
      astralDirs.forEach(([dxA, dyA, dzA]) => {
        pL.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(dxA * 0.9, dyA * 0.9, dzA * 0.9)]), 6, 0.016, 5, false), spindleShell));
        pR.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-dxA * 0.9, dyA * 0.9, dzA * 0.9)]), 6, 0.016, 5, false), spindleShell));
      });
    }

    const originTag = origin === 'paternal' ? 'Espermatogênese (4 esperm.)' : 'Ovogênese (1 ovócito + CP)';
    const phaseLabel = isMitosis
      ? `Mitose (${phase})`
      : (isNdj
        ? (isM2 ? 'Não-Disjunção M-II (n+1)' : 'Não-Disjunção M-I (n+1)')
        : `Meiose Normal (${phase})`);

    group.userData._THREE = THREE;
    group.userData.c1 = c1;
    group.userData.c2 = c2;
    group.userData.isNdj = isNdj;
    group.userData.cellCortex = cellL;
    group.userData.cellRig = {
      c1, c2, pL, pR, kin1L, kin1R, kin2L, kin2R, fiber1, fiber2,
      cellL, cellR, cleaveRing, envCenter, envL, envR, metaPlate, isNdj
    };
    const initProg = Number.isFinite(Number(opts.phaseProgress)) ? Number(opts.phaseProgress) : (PHASE_TO_PROG[phase] ?? 2.55);
    applyCellCyclePose(group, initProg);

    group.userData.annotations = [
      { id: 'mei-nd', anchor: c2, offset: [0, 0.55, 0.15], label: phaseLabel, basicLabel: isNdj ? 'Par Preso (n+1)' : 'Segregação Normal', subtitle: originTag, body: isNdj ? 'Falha na separação cromossômica gera gametas aneuploides (n+1 e n−1).' : 'Segregação balanceada distribuindo igualmente os cromossomos aos polos.', colorHex: isNdj ? pal.danger : pal.success, priority: 1 },
      { id: 'mei-emp', anchor: pL, offset: [0, 0.55, 0], label: isNdj ? 'Polo Vazio (Gameta n−1)' : 'Centrossomo / Fuso', basicLabel: isNdj ? 'Falta 1 Cromossomo' : 'Polo Celular', subtitle: 'Córtex celular + Fuso', body: isNdj ? 'Polo celular sem cópia deste cromossomo devido à migração conjunta ao polo oposto.' : 'Centrossomo com par de centríolos tracionando fibras do fuso dentro da célula.', colorHex: isNdj ? pal.muted : pal.accent, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Célula / Córtex', colorHex: pal.strandLead },
      { label: 'Centrossomos', colorHex: pal.warn },
      { label: singleChrom ? 'Cromátides-irmãs' : 'Cromossomos Homólogos', colorHex: pal.accent }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 12.6 },
      { label: 'Cromossomos', target: [c2.position.x * 0.5, 0, 0], radius: 6.8 }
    ];
    return group;
  }

  if (mode === 'robertsonian') {
    // ── TRANSLOCAÇÃO ROBERTSONIANA der(14;21): FUSÃO CÊNTRICA REAL (21q em cima + 14q embaixo no centrômero!) ──
    const chr14 = buildMetaphaseChromosome(THREE, matBank, { height: 3.6, pRatio: 0.16, colorHex: pal.strandLead, chromId: 14, isAcrocentric: true, label: 'Cromossomo 14 Normal (Acrocêntrico)' });
    chr14.position.set(-2.7, 0, 0);
    const der1421 = buildMetaphaseChromosome(THREE, matBank, { height: 4.5, pRatio: 0.34, colorHex: pal.strandLead, pColorHex: pal.strandLag, chromId: 14, label: 'der(14;21) · Fusão Cêntrica 21q + 14q (sem braços p)' });
    der1421.position.set(0.4, 0, 0.25);
    const chr21 = buildMetaphaseChromosome(THREE, matBank, { height: 2.1, pRatio: 0.22, colorHex: pal.strandLag, chromId: 21, isAcrocentric: true, label: 'Cromossomo 21 Livre' });
    chr21.position.set(3.0, -0.4, 0);
    const centHalo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.075, 10, 24), matBank.atpGlow);
    centHalo.position.set(0.4, 0, 0.30);
    group.add(chr14, der1421, chr21, centHalo);
    group.userData.pulseObj = centHalo;
    group.userData.robSwap = { chr14, der1421, chr21, centHalo };

    group.userData.annotations = [
      { id: 'rob-der', anchor: der1421, offset: [0, 0.55, 0.15], label: 'der(14;21) · Fusão Cêntrica (21q+14q)', basicLabel: 'Fusão 14+21', subtitle: 'Translocação Robertsoniana (45 cr.)', body: 'Fusão dos braços longos de dois cromossomos acrocêntricos (14q e 21q) com perda dos braços curtos.', colorHex: pal.danger, priority: 1 },
      { id: 'rob-21', anchor: chr21, offset: [0, 0.45, 0.1], label: 'Chr 21 Livre', subtitle: 'Acrocêntrico livre', body: 'Cópia livre do cromossomo 21; portadores balanceados podem gerar prole com trissomia 21.', colorHex: pal.strandLag, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Chr 14q', colorHex: pal.strandLead },
      { label: 'Chr 21q (Fusão Cêntrica)', colorHex: pal.strandLag }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 11.0 },
      { label: 'Fusão Cêntrica', target: [0.4, 0, 0.25], radius: 5.2 }
    ];
    return group;
  }

  // ── TRANSLOCAÇÃO FILADÉLFIA t(9;22)(q34;q11) · BCR::ABL1 (com suporte a progress 0..1!) ──
  const chr9 = buildMetaphaseChromosome(THREE, matBank, { height: 4.2, pRatio: 0.34, colorHex: pal.strandLead, chromId: 9, label: 'Cromossomo 9 Normal (ABL1 em 9q34)' });
  chr9.position.set(-3.2, 0, 0);
  const der9 = buildMetaphaseChromosome(THREE, matBank, { height: 4.5, pRatio: 0.32, colorHex: pal.strandLead, tipColorHex: pal.strandLag, chromId: 9, label: 'der(9) · Recebe segmento 22q' });
  der9.position.set(-1.1, 0, 0.15);
  const der22 = buildMetaphaseChromosome(THREE, matBank, { height: 2.2, pRatio: 0.30, colorHex: pal.strandLag, tipColorHex: pal.strandLead, chromId: 22, label: 'Cromossomo Filadélfia der(22) · BCR::ABL1' });
  der22.position.set(1.3, -0.35, 0.25);
  const chr22 = buildMetaphaseChromosome(THREE, matBank, { height: 2.5, pRatio: 0.26, colorHex: pal.strandLag, chromId: 22, isAcrocentric: true, label: 'Cromossomo 22 Normal (BCR em 22q11)' });
  chr22.position.set(3.2, -0.25, 0);

  const fusionHalo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 10, 24), matBank.atpGlow);
  fusionHalo.position.set(0, -0.70, 0.05);
  der22.add(fusionHalo);
  group.add(chr9, der9, der22, chr22);
  group.userData.pulseObj = fusionHalo;
  group.userData.philaSwap = { der9, der22, fusionHalo };

  group.userData.annotations = [
    { id: 'ph-der22', anchor: der22, offset: [0, -0.55, 0.15], label: 'Filadélfia der(22) · BCR::ABL1', basicLabel: 'Fusão BCR::ABL1', subtitle: 't(9;22)(q34;q11)', body: 'Translocação recíproca que cria o oncogene quimérico BCR::ABL1 (tirosina quinase constitutiva na LMC).', colorHex: pal.danger, priority: 1, cameraFocus: { target: [1.3, -0.5, 0.2], radius: 5.2 } },
    { id: 'ph-der9', anchor: der9, offset: [0, 0.55, 0.1], label: 'der(9) (9q+)', subtitle: 'Cromossomo derivativo 9', body: 'Recebe o segmento distal de 22q na troca recíproca com o cromossomo 22.', colorHex: pal.strandLead, priority: 1 }
  ];
  group.userData.legend = [
    { label: 'Chr 9 (ABL1)', colorHex: pal.strandLead },
    { label: 'Chr 22 (BCR)', colorHex: pal.strandLag },
    { label: 'Fusão BCR::ABL1', colorHex: pal.warn }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 11.2 },
    { label: 'BCR::ABL1', target: [1.3, -0.5, 0.2], radius: 5.2 }
  ];
  if (Number.isFinite(Number(opts.progress))) updateChromosome3dState(group, opts);
  return group;
}

export function updateChromosome3dFrame(group, dt, now) {
  if (!group?.userData) return;
  const t = (now || 0) * 0.001;
  const safeDt = Math.min(0.05, Number(dt) || 0.016);
  if (group.userData.pulseObj) {
    group.userData.pulseObj.scale.setScalar(1 + Math.sin(t * 4.5) * 0.12);
  }
  if (group.userData.cellRig) {
    if (group.userData.playing) {
      applyCellCyclePose(group, (group.userData.phaseProgress ?? 0) + safeDt * 0.55);
    }
    if (group.userData.c1 && group.userData.c2) {
      const b1 = group.userData._c1BaseY ?? group.userData.c1.position.y;
      const b2 = group.userData._c2BaseY ?? group.userData.c2.position.y;
      group.userData.c1.position.y = b1 + Math.sin(t * 2.2) * 0.05;
      group.userData.c2.position.y = b2 + Math.cos(t * 2.2) * 0.05;
    }
  }
}
