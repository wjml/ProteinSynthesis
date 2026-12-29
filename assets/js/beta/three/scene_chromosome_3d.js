/**
 * assets/js/beta/three/scene_chromosome_3d.js
 * Expansão E6: Cromossomos Metafásicos 3D com Bandas G (CanvasTexture), Translocação Filadélfia t(9;22),
 * Fusão Robertsoniana der(14;21), Meiose / Não-Disjunção e Quiasma / Crossing-Over 3D (Ligação cM):
 * - 100% Node-safe (fallback de cor sólida quando document/canvas não existir em node --test)
 */

export function getChromosome3dTopologyKey(opts = {}) {
  return `${opts.mode || 'philadelphia'}|${opts.phase || 'meiosis1'}|${Math.round(Number(opts.cmDist ?? 25))}|${opts.detailLevel || 'intermediate'}`;
}

function makeGBandTexture(THREE, baseHex = '#38bdf8', darkHex = '#1e293b', bands = [0.18, 0.34, 0.56, 0.74, 0.88]) {
  if (typeof document === 'undefined' || !THREE.CanvasTexture) return null;
  try {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 64, 256);
    ctx.fillStyle = darkHex;
    bands.forEach((b, idx) => {
      const y = Math.round(b * 256);
      const h = idx % 2 === 0 ? 18 : 11;
      ctx.fillRect(0, y, 64, h);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
}

function buildMetaphaseChromosome(THREE, matBank, {
  height = 4.2,
  pRatio = 0.35,
  colorHex = '#0f766e',
  tipColorHex = null,
  isAcrocentric = false,
  label = 'Cromossomo'
} = {}) {
  const grp = new THREE.Group();
  const radius = 0.26;
  const pLen = Math.max(0.45, height * pRatio);
  const qLen = Math.max(0.85, height * (1 - pRatio));
  const tex = makeGBandTexture(THREE, colorHex, matBank.palette.dark ? '#0f172a' : '#334155');
  const PhysMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const armMat = new PhysMat({
    color: tex ? 0xffffff : new THREE.Color(colorHex),
    ...(tex ? { map: tex } : {}),
    roughness: 0.34,
    metalness: 0.04,
    ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.35, sheen: 0.30 } : {})
  });
  const tipMat = tipColorHex
    ? matBank.makeBioDomainMat(tipColorHex, { roughness: 0.32, sheen: 0.45, vertexColors: false, allowClip: false })
    : armMat;

  const CapGeo = THREE.CapsuleGeometry || THREE.CylinderGeometry;
  const makeArm = (len, mat) => (THREE.CapsuleGeometry
    ? new THREE.Mesh(new CapGeo(radius, Math.max(0.15, len - radius * 2), 6, 12), mat)
    : new THREE.Mesh(new CapGeo(radius, radius, len, 12), mat));

  for (const side of [-1, 1]) {
    const xOff = side * 0.28;
    // Braço curto p (superior)
    const pArm = makeArm(pLen, isAcrocentric ? matBank.backbone : armMat);
    pArm.position.set(xOff, pLen * 0.5 + 0.14, 0);
    pArm.rotation.z = side * -0.06;
    // Braço longo q (inferior, com ponta translocada opcional)
    const qMainLen = tipColorHex ? qLen * 0.62 : qLen;
    const qArm = makeArm(qMainLen, armMat);
    qArm.position.set(xOff, -(qMainLen * 0.5 + 0.14), 0);
    qArm.rotation.z = side * 0.06;
    grp.add(pArm, qArm);
    if (tipColorHex) {
      const qTipLen = qLen * 0.38;
      const qTip = makeArm(qTipLen, tipMat);
      qTip.position.set(xOff + side * 0.08, -(qMainLen + qTipLen * 0.5 + 0.12), 0);
      grp.add(qTip);
    }
  }

  // Centrômero + Cinetócoros dourados
  const centro = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), matBank.disulfide);
  centro.scale.set(1.45, 0.72, 0.92);
  centro.userData = {
    pickable: true,
    pickMeta: { kind: 'chromosome', label, title: label, subtitle: `Braço p (${Math.round(pRatio * 100)}%) / Braço q (${Math.round((1 - pRatio) * 100)}%)`, body: 'Cromátides-irmãs unidas no centrômero com bandas G características.' }
  };
  grp.add(centro);
  return grp;
}

export function buildChromosome3dScene(THREE, opts = {}, matBank) {
  const {
    mode = 'philadelphia',
    phase = 'meiosis1',
    cmDist = 25,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';

  if (mode === 'crossover') {
    // ── CROSSING-OVER / QUIASMA 3D (Tétrade de 4 cromátides reagindo ao slider cM!) ──
    const chiasmaY = -1.2 + Math.max(0, Math.min(50, Number(cmDist))) / 50 * 2.4;
    const makeChromatid = (pts, mat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.22, 10, false), mat);

    // 2 cromátides externas parentais (AB e ab) + 2 cromátides internas formando o quiasma 3D (Ab e aB)
    group.add(
      makeChromatid([new THREE.Vector3(-2.1, 2.3, 0), new THREE.Vector3(-2.1, 0, 0), new THREE.Vector3(-2.1, -2.3, 0)], matBank.chains[0]),
      makeChromatid([new THREE.Vector3(2.1, 2.3, 0), new THREE.Vector3(2.1, 0, 0), new THREE.Vector3(2.1, -2.3, 0)], matBank.chains[2]),
      // Cromátide interna esquerda cruza sobre a direita no quiasma!
      makeChromatid([new THREE.Vector3(-0.95, 2.3, 0.15), new THREE.Vector3(-0.75, chiasmaY + 0.55, 0.28), new THREE.Vector3(0, chiasmaY, 0.34), new THREE.Vector3(0.75, chiasmaY - 0.55, 0.22), new THREE.Vector3(0.95, -2.3, 0.15)], matBank.chains[0]),
      makeChromatid([new THREE.Vector3(0.95, 2.3, -0.15), new THREE.Vector3(0.75, chiasmaY + 0.55, -0.28), new THREE.Vector3(0, chiasmaY, -0.34), new THREE.Vector3(-0.75, chiasmaY - 0.55, -0.22), new THREE.Vector3(-0.95, -2.3, -0.15)], matBank.chains[2])
    );

    const chiasmaRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 10, 24), matBank.atpGlow);
    chiasmaRing.position.set(0, chiasmaY, 0);
    chiasmaRing.userData = { pickable: true, pickMeta: { kind: 'chiasma', label: `Quiasma 3D (Recombinação · ${cmDist} cM)`, title: 'Quiasma / Crossing-Over', subtitle: `Distância genética: ${cmDist} cM (${Math.min(50, cmDist)}% recombinantes)`, body: 'Troca recíproca de segmentos entre cromátides não-irmãs na Prófase I (Paquíteno).' } };
    group.add(chiasmaRing);
    group.userData.pulseObj = chiasmaRing;

    group.userData.annotations = [
      { id: 'co-chi', anchor: [0, chiasmaY, 0.35], label: `Quiasma (${cmDist} cM)`, basicLabel: 'Troca de Braços', colorHex: '#f59e0b', priority: 1 },
      { id: 'co-tet', anchor: [-2.1, 1.85, 0.2], label: 'Tétrade (Cromátides Homólogas)', basicLabel: 'Cromossomos Homólogos', colorHex: pal.accent, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Homólogo Paterno', colorHex: pal.accent },
      { label: 'Homólogo Materno', colorHex: pal.strandLag },
      { label: 'Quiasma', colorHex: '#f59e0b' }
    ];
    return group;
  }

  if (mode === 'meiosis') {
    // ── MEIOSE / NÃO-DISJUNÇÃO 3D (Fuso mitótico/meiótico + Polos + Segregação desigual) ──
    const isM1 = phase === 'meiosis1';
    const poleGeo = new THREE.SphereGeometry(0.32, 12, 10);
    const pL = new THREE.Mesh(poleGeo, matBank.disulfide);
    pL.position.set(-4.2, 0, 0);
    const pR = new THREE.Mesh(poleGeo, matBank.disulfide);
    pR.position.set(4.2, 0, 0);
    group.add(pL, pR);

    // Dois cromossomos migrando JUNTOS para o polo direito (não-disjunção n+1 vs n-1!)
    const c1 = buildMetaphaseChromosome(THREE, matBank, { height: 2.8, pRatio: 0.36, colorHex: pal.accent, label: 'Homólogo 1 (Não-Disjunção → Polo +)' });
    c1.position.set(1.65, 0.85, 0.25);
    c1.rotation.z = 0.22;
    const c2 = buildMetaphaseChromosome(THREE, matBank, { height: 2.8, pRatio: 0.36, colorHex: pal.strandLag, label: 'Homólogo 2 (Arrastado junto → n+1)' });
    c2.position.set(1.75, -0.85, -0.25);
    c2.rotation.z = -0.18;
    group.add(c1, c2);

    // Fibras do fuso puxando ambos para o mesmo polo
    if (!isBasic) {
      for (const ch of [c1, c2]) {
        const fiber = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3([ch.position.clone(), pR.position.clone()]), 12, 0.032, 6, false),
          matBank.backbone
        );
        group.add(fiber);
      }
    }

    group.userData.annotations = [
      { id: 'mei-nd', anchor: [1.7, 1.55, 0.2], label: isM1 ? 'Não-Disjunção Meiose I (n+1)' : 'Não-Disjunção Meiose II (n+1)', basicLabel: 'Par Preso (n+1)', colorHex: pal.danger, priority: 1 },
      { id: 'mei-emp', anchor: [-3.4, 0.65, 0], label: 'Polo Vazio (Gameta n−1)', basicLabel: 'Falta 1 Cromossomo', colorHex: pal.muted, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Centrossomos', colorHex: '#eab308' },
      { label: 'Homólogos (n+1)', colorHex: pal.accent }
    ];
    return group;
  }

  if (mode === 'robertsonian') {
    // ── TRANSLOCAÇÃO ROBERTSONIANA der(14;21) ──
    const chr14 = buildMetaphaseChromosome(THREE, matBank, { height: 3.6, pRatio: 0.16, colorHex: pal.strandLead, isAcrocentric: true, label: 'Cromossomo 14 (Acrocêntrico)' });
    chr14.position.set(-2.6, 0, 0);
    const der1421 = buildMetaphaseChromosome(THREE, matBank, { height: 4.3, pRatio: 0.36, colorHex: pal.strandLead, tipColorHex: pal.strandLag, label: 'der(14;21) · Fusão Cêntrica' });
    der1421.position.set(0.5, 0, 0.25);
    const chr21 = buildMetaphaseChromosome(THREE, matBank, { height: 2.1, pRatio: 0.22, colorHex: pal.strandLag, isAcrocentric: true, label: 'Cromossomo 21 Livre' });
    chr21.position.set(3.0, -0.4, 0);
    group.add(chr14, der1421, chr21);

    group.userData.annotations = [
      { id: 'rob-der', anchor: [0.5, 2.15, 0.25], label: 'der(14;21) · 45 Cromossomos', basicLabel: 'Fusão 14+21', colorHex: pal.danger, priority: 1 },
      { id: 'rob-21', anchor: [3.0, 0.85, 0], label: 'Chr 21 Livre', colorHex: pal.strandLag, priority: 1 }
    ];
    group.userData.legend = [
      { label: 'Chr 14q', colorHex: pal.strandLead },
      { label: 'Chr 21q', colorHex: pal.strandLag }
    ];
    return group;
  }

  // ── TRANSLOCAÇÃO FILADÉLFIA t(9;22)(q34;q11) · BCR::ABL1 ──
  const chr9 = buildMetaphaseChromosome(THREE, matBank, { height: 4.2, pRatio: 0.34, colorHex: pal.strandLead, label: 'Cromossomo 9 Normal (ABL1 em 9q34)' });
  chr9.position.set(-3.2, 0, 0);
  const der9 = buildMetaphaseChromosome(THREE, matBank, { height: 4.5, pRatio: 0.32, colorHex: pal.strandLead, tipColorHex: pal.strandLag, label: 'der(9) · Recebe segmento 22q' });
  der9.position.set(-1.1, 0, 0.15);
  const der22 = buildMetaphaseChromosome(THREE, matBank, { height: 2.2, pRatio: 0.30, colorHex: pal.strandLag, tipColorHex: pal.strandLead, label: 'Cromossomo Filadélfia der(22) · BCR::ABL1' });
  der22.position.set(1.3, -0.35, 0.25);
  const chr22 = buildMetaphaseChromosome(THREE, matBank, { height: 2.5, pRatio: 0.26, colorHex: pal.strandLag, isAcrocentric: true, label: 'Cromossomo 22 Normal (BCR em 22q11)' });
  chr22.position.set(3.2, -0.25, 0);

  const fusionHalo = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 10, 24), matBank.atpGlow);
  fusionHalo.position.set(1.3, -1.05, 0.28);
  group.add(chr9, der9, der22, chr22, fusionHalo);
  group.userData.pulseObj = fusionHalo;

  group.userData.annotations = [
    { id: 'ph-der22', anchor: [1.3, -1.05, 0.3], label: 'Filadélfia der(22) · BCR::ABL1', basicLabel: 'Fusão BCR::ABL1', colorHex: pal.danger, priority: 1, cameraFocus: { target: [1.3, -0.5, 0.2], radius: 5.2 } },
    { id: 'ph-der9', anchor: [-1.1, 2.25, 0.15], label: 'der(9) (9q+)', colorHex: pal.strandLead, priority: 1 }
  ];
  group.userData.legend = [
    { label: 'Chr 9 (ABL1)', colorHex: pal.strandLead },
    { label: 'Chr 22 (BCR)', colorHex: pal.strandLag },
    { label: 'Fusão BCR::ABL1', colorHex: '#f59e0b' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 11.2 },
    { label: 'BCR::ABL1', target: [1.3, -0.5, 0.2], radius: 5.2 }
  ];
  return group;
}

export function updateChromosome3dFrame(group, _dt, now) {
  if (!group?.userData?.pulseObj) return;
  const t = (now || 0) * 0.001;
  group.userData.pulseObj.scale.setScalar(1 + Math.sin(t * 4.5) * 0.12);
}
