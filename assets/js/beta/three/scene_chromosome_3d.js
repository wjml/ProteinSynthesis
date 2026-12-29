/**
 * assets/js/beta/three/scene_chromosome_3d.js
 * Expansão E6: Cromossomos Metafásicos 3D com Bandas G ISCN reais (CanvasTexture), Translocação Filadélfia t(9;22),
 * Fusão Cêntrica Robertsoniana der(14;21), Mitose/Meiose (5 fases animadas + cromátides-irmãs em M-II +
 * Ovogênese/Espermatogênese) e Quiasma / Crossing-Over 3D (troca distal real de cor, Cis/Trans A/a B/b, 0 cM sem quiasma).
 * - 100% Node-safe (fallback de cor sólida quando document/canvas não existir em node --test)
 */

const ISCN_BANDS = {
  9: [0.14, 0.28, 0.44, 0.62, 0.78, 0.90],
  14: [0.22, 0.40, 0.56, 0.74, 0.86],
  21: [0.26, 0.52, 0.72],
  22: [0.28, 0.54, 0.74],
  default: [0.18, 0.34, 0.56, 0.74, 0.88]
};

export function getChromosome3dTopologyKey(opts = {}) {
  const ndj = opts.nondisjunction === undefined ? 'auto' : String(opts.nondisjunction);
  return `${opts.mode || 'philadelphia'}|${opts.phase || 'meiosis1'}|${ndj}|${opts.origin || 'maternal'}|${Math.round(Number(opts.cmDist ?? 25))}|${opts.detailLevel || 'intermediate'}`;
}

export function updateChromosome3dState(group, opts = {}) {
  if (!group?.userData) return;
  // Animação suave da translocação Filadélfia t(9;22) via progress ∈ [0..1]
  if (group.userData.philaSwap && Number.isFinite(Number(opts.progress))) {
    const p = Math.max(0, Math.min(1, Number(opts.progress)));
    const { der9, der22, fusionHalo } = group.userData.philaSwap;
    if (der9) der9.position.x = -2.2 + p * 1.1;
    if (der22) der22.position.x = 2.4 - p * 1.1;
    if (fusionHalo) fusionHalo.visible = p >= 0.65;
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
    // ── MITOSE & MEIOSE (Normal vs. Não-Disjunção M-I/M-II + 5 Fases + Cromátides-irmãs em M-II!) ──
    const isMitosis = mode === 'mitosis';
    const isNdj = !isMitosis && nondisjunction !== false && nondisjunction !== 'none';
    const isM2 = phase === 'meiosis2' || nondisjunction === 'm2';
    const singleChrom = isM2 || (isMitosis && (phase === 'anaphase' || phase === 'telophase'));

    const poleGeo = new THREE.SphereGeometry(0.32, 12, 10);
    const pL = new THREE.Mesh(poleGeo, matBank.disulfide);
    pL.position.set(-4.2, 0, 0);
    const pR = new THREE.Mesh(poleGeo, matBank.disulfide);
    pR.position.set(4.2, 0, 0);
    group.add(pL, pR);

    // Posições por fase (Prófase -> Metáfase -> Anáfase -> Telófase / Meiose II)
    let leftX = -2.1;
    let rightX = 2.1;
    if (phase === 'prophase') { leftX = -0.55; rightX = 0.55; }
    else if (phase === 'metaphase') { leftX = -0.35; rightX = 0.35; }
    else if (phase === 'telophase') { leftX = -2.85; rightX = 2.85; }

    const c1 = buildMetaphaseChromosome(THREE, matBank, {
      height: 2.7,
      pRatio: 0.36,
      colorHex: pal.accent,
      singleChromatid: singleChrom,
      label: isNdj ? 'Cromossomo 1 (Não-Disjunção → Polo +)' : (singleChrom ? 'Cromátide-irmã 1 (Polo Esquerdo)' : 'Homólogo 1 (Polo Esquerdo)')
    });
    const c2 = buildMetaphaseChromosome(THREE, matBank, {
      height: 2.7,
      pRatio: 0.36,
      colorHex: pal.strandLag,
      singleChromatid: singleChrom,
      label: isNdj ? 'Cromossomo 2 (Arrastado junto → n+1)' : (singleChrom ? 'Cromátide-irmã 2 (Polo Direito)' : 'Homólogo 2 (Polo Direito)')
    });

    if (isNdj && phase !== 'prophase' && phase !== 'metaphase') {
      c1.position.set(1.75, 0.85, 0.22);
      c1.rotation.z = 0.20;
      c2.position.set(1.85, -0.85, -0.22);
      c2.rotation.z = -0.18;
    } else {
      c1.position.set(leftX, phase === 'metaphase' ? 0.65 : 0.12, 0.15);
      c1.rotation.z = phase === 'metaphase' ? 0 : -0.15;
      c2.position.set(rightX, phase === 'metaphase' ? -0.65 : -0.12, -0.15);
      c2.rotation.z = phase === 'metaphase' ? 0 : 0.15;
    }
    group.add(c1, c2);

    // Envelopes nucleares + anel contrátil em formação na Telófase
    if (phase === 'telophase') {
      const envMat = matBank.makeEnzymeShell(pal.iridescentEnd, { opacity: 0.18 });
      const envL = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), envMat);
      envL.position.set(-2.65, 0, 0);
      const envR = envL.clone();
      envR.position.set(2.65, 0, 0);
      const cleaveRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.65, 0.065, 8, 32),
        matBank.makeEnzymeShell(pal.warn, { opacity: 0.36 })
      );
      cleaveRing.rotation.y = Math.PI / 2;
      group.add(envL, envR, cleaveRing);
    }

    // Cinetócoros bilaterais + feixe de microtúbulos cinetocóricos, interpolares e raios astrais
    if (!isBasic && phase !== 'prophase') {
      const kinGeo = new THREE.TorusGeometry(0.18, 0.055, 8, 16);
      const kinMat = matBank.atpGlow;
      [c1, c2].forEach((chr) => {
        const kL = new THREE.Mesh(kinGeo, kinMat);
        kL.rotation.y = Math.PI / 2;
        kL.position.set(chr.position.x - 0.30, chr.position.y, chr.position.z);
        const kR = kL.clone();
        kR.position.x = chr.position.x + 0.30;
        group.add(kL, kR);
      });

      const addFiber = (fromV, toV, bowY = 0, bowZ = 0, radius = 0.028) => {
        const mid = new THREE.Vector3().lerpVectors(fromV, toV, 0.5);
        mid.y += bowY;
        mid.z += bowZ;
        group.add(new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3([fromV.clone(), mid, toV.clone()]), 16, radius, 6, false),
          matBank.backbone
        ));
      };
      if (isNdj && phase !== 'metaphase') {
        addFiber(c1.position, pR.position, 0.25, 0.08, 0.032);
        addFiber(c2.position, pR.position, -0.25, -0.08, 0.032);
      } else {
        addFiber(c1.position, pL.position, 0.16, 0.06, 0.032);
        addFiber(c2.position, pR.position, -0.16, -0.06, 0.032);
      }
      // 6 microtúbulos interpolares curvos + raios astrais nos polos
      const spindleShell = matBank.makeEnzymeShell(pal.muted, { opacity: 0.32 });
      const bowPairs = [[1.55, 0.35], [-1.55, 0.35], [1.15, -0.75], [-1.15, -0.75], [0.45, 1.20], [-0.45, -1.20]];
      bowPairs.forEach(([by, bz]) => {
        const mid = new THREE.Vector3(0, by, bz);
        group.add(new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pL.position.clone(), mid, pR.position.clone()]), 20, 0.018, 5, false),
          spindleShell
        ));
      });
      const astralDirs = [[-1, 0.65, 0.3], [-1, -0.65, 0.3], [-1, 0.2, -0.7], [-1, -0.2, 0.7]];
      astralDirs.forEach(([dxA, dyA, dzA]) => {
        const endL = new THREE.Vector3(pL.position.x + dxA * 0.95, dyA * 0.95, dzA * 0.95);
        const endR = new THREE.Vector3(pR.position.x - dxA * 0.95, dyA * 0.95, dzA * 0.95);
        group.add(
          new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pL.position.clone(), endL]), 6, 0.016, 5, false), spindleShell),
          new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pR.position.clone(), endR]), 6, 0.016, 5, false), spindleShell)
        );
      });
    }

    const originTag = origin === 'paternal' ? 'Espermatogênese (4 esperm.)' : 'Ovogênese (1 ovócito + CP)';
    const phaseLabel = isMitosis
      ? `Mitose (${phase} · Segregação Equacional 2n)`
      : (isNdj
        ? (isM2 ? `Não-Disjunção M-II (Cromátides · n+1) · ${originTag}` : `Não-Disjunção M-I (Homólogos · n+1) · ${originTag}`)
        : `Meiose Normal (${phase} · Segregação Balanceada)`);

    group.userData.c1 = c1;
    group.userData.c2 = c2;
    group.userData.isNdj = isNdj;
    group.userData.annotations = [
      { id: 'mei-nd', anchor: [c2.position.x, 1.55, 0.2], label: phaseLabel, basicLabel: isNdj ? 'Par Preso (n+1)' : 'Segregação Normal', colorHex: isNdj ? pal.danger : pal.success, priority: 1 },
      { id: 'mei-emp', anchor: [-3.4, 0.72, 0], label: isNdj ? 'Polo Vazio (Gameta n−1)' : 'Polo Esquerdo (Balanceado)', basicLabel: isNdj ? 'Falta 1 Cromossomo' : 'Polo Esquerdo', colorHex: isNdj ? pal.muted : pal.accent, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Centrossomos', colorHex: pal.warn },
      { label: singleChrom ? 'Cromátides-irmãs' : 'Cromossomos Homólogos', colorHex: pal.accent },
      { label: origin === 'paternal' ? 'Paterno' : 'Materno', colorHex: pal.strandLag, minLevel: 'intermediate' }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 11.2 },
      { label: 'Cromossomos', target: [c2.position.x * 0.5, 0, 0], radius: 6.2 }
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

    group.userData.annotations = [
      { id: 'rob-der', anchor: [0.4, 2.25, 0.25], label: 'der(14;21) · Fusão Cêntrica (21q+14q · 45 cr.)', basicLabel: 'Fusão 14+21', colorHex: pal.danger, priority: 1 },
      { id: 'rob-21', anchor: [3.0, 0.95, 0], label: 'Chr 21 Livre', colorHex: pal.strandLag, priority: 1 }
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
  fusionHalo.position.set(1.3, -1.05, 0.28);
  group.add(chr9, der9, der22, chr22, fusionHalo);
  group.userData.pulseObj = fusionHalo;
  group.userData.philaSwap = { der9, der22, fusionHalo };

  group.userData.annotations = [
    { id: 'ph-der22', anchor: [1.3, -1.05, 0.3], label: 'Filadélfia der(22) · BCR::ABL1', basicLabel: 'Fusão BCR::ABL1', colorHex: pal.danger, priority: 1, cameraFocus: { target: [1.3, -0.5, 0.2], radius: 5.2 } },
    { id: 'ph-der9', anchor: [-1.1, 2.25, 0.15], label: 'der(9) (9q+)', colorHex: pal.strandLead, priority: 1 }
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

export function updateChromosome3dFrame(group, _dt, now) {
  if (!group?.userData?.pulseObj) return;
  const t = (now || 0) * 0.001;
  group.userData.pulseObj.scale.setScalar(1 + Math.sin(t * 4.5) * 0.12);
}
