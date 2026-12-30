/**
 * assets/js/beta/three/scene_chromatin_3d.js
 * Cena Three.js 3D editorial de Cromatina & Nucleossomos (Epigenética) com LOD:
 * - Octâmeros de 8 subunidades (H3-H4)₂ + 2×(H2A-H2B) (intermediate/advanced)
 * - Super-hélice de ~1,65 volta de DNA gerada no FRAME LOCAL de cada nucleossomo (0 interseções!)
 * - Histona Linker H1 dinâmica na díade (proporcional à compactação)
 * - Caudas N-terminais flexíveis carregando Acetilação HAT (Ac) e metilação 5mC (Me) no linker
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { updateCurveTubeGeometry } from './mol_choreo_3d.js';

function addTube(THREE, parent, pts, radius, mat, segs = 120) {
  if (pts.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(pts);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 8, false), mat);
  parent.add(m);
  return m;
}

export function getChromatin3dTopologyKey(opts = {}) {
  return `${opts.detailLevel || 'intermediate'}|${opts.impKey || 'normal_15q'}`;
}

export function buildChromatin3dScene(THREE, opts = {}, matBank) {
  const {
    meth = 15,
    acet = 85,
    opennessPct = 80,
    impKey = 'normal_15q',
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const open = Math.max(0, Math.min(1, Number(opennessPct) / 100));
  const methFrac = Math.max(0, Math.min(1, Number(meth) / 100));
  const acetFrac = Math.max(0, Math.min(1, Number(acet) / 100));

  const nucCount = 6;
  const spacing = 1.45 + open * 1.15;
  const zigRadius = (1 - open) * 1.18 + 0.16;

  const acMat = matBank.acMark || matBank.chains[4];
  const meMat = matBank.meMark || matBank.hbVal6;
  const h1Mat = matBank.h1Linker || matBank.disulfide;
  const octMats = [
    matBank.makeBioDomainMat(pal.accent, { roughness: 0.36, sheen: 0.44, vertexColors: false, allowClip: false }),
    matBank.makeBioDomainMat(pal.strandLead, { roughness: 0.36, sheen: 0.44, vertexColors: false, allowClip: false }),
    matBank.makeBioDomainMat(pal.polar, { roughness: 0.38, sheen: 0.42, vertexColors: false, allowClip: false }),
    matBank.makeBioDomainMat(pal.iridescentEnd, { roughness: 0.38, sheen: 0.42, vertexColors: false, allowClip: false })
  ];

  const discGeo = new THREE.CylinderGeometry(0.66, 0.66, 0.52, 20);
  const subGeo = new THREE.SphereGeometry(0.30, 12, 10);
  const h1Geo = new THREE.SphereGeometry(0.24, 12, 10);
  const markGeo = new THREE.SphereGeometry(0.15, 12, 10);

  const strandA = [];
  const strandB = [];
  const acCount = Math.round(acetFrac * nucCount * 2);
  const meCount = Math.round(methFrac * nucCount * 2);
  const acMeshes = [];
  const meMeshes = [];
  const h1Meshes = [];
  const nucGroups = [];
  let centerNucObj = null;

  const fiber = new THREE.Group();
  fiber.userData.animRole = 'chromatin-fiber';

  for (let i = 0; i < nucCount; i++) {
    const t = i - (nucCount - 1) / 2;
    const angle = i * (1.02 + (1 - open) * 1.10);
    const cx = t * spacing;
    const cy = Math.sin(angle) * zigRadius;
    const cz = Math.cos(angle) * zigRadius * 0.72;

    const nuc = new THREE.Group();
    nuc.position.set(cx, cy, cz);
    nuc.rotation.set(0.28 * (1 - open), angle * 0.30, 0.18 * (i % 2 ? 1 : -1));
    nuc.updateMatrix();
    nucGroups.push(nuc);
    if (i === 2) centerNucObj = nuc;

    if (isBasic) {
      const core = new THREE.Mesh(discGeo, matBank.chains[0]);
      core.userData = {
        pickable: true,
        pickMeta: { label: `Nucleossomo #${i + 1} · Octâmero de Histonas (~147 pb)`, title: `Nucleossomo #${i + 1}`, subtitle: 'DNA enrolado em proteínas histonas', body: 'Enrolar ou desenrolar o DNA nas histonas controla se o gene pode ser lido.' }
      };
      nuc.add(core);
    } else {
      // 8 subunidades diferenciadas: tetrâmero central (H3-H4)₂ (s < 4) vs 2 dímeros laterais H2A-H2B (s >= 4)
      for (let s = 0; s < 8; s++) {
        const sa = (s / 4) * Math.PI * 2 + (s >= 4 ? 0.35 : 0);
        const sy = s < 4 ? 0.14 : -0.14;
        const matIdx = s < 4 ? (s % 2) : (2 + (s % 2));
        const sub = new THREE.Mesh(subGeo, octMats[matIdx]);
        sub.position.set(Math.cos(sa) * 0.36, sy, Math.sin(sa) * 0.36);
        sub.scale.set(1.15, 0.82, 1.15);
        sub.userData = {
          pickable: true,
          pickMeta: {
            label: `Nucleossomo #${i + 1} · Octâmero (H3-H4)₂ + 2×(H2A-H2B)`,
            title: `Octâmero de Histonas #${i + 1}`,
            subtitle: '147 pb em ~1,65 volta canhota',
            body: 'Composto pelo tetrâmero central (H3–H4)₂ flanqueado por dois dímeros H2A–H2B.'
          }
        };
        nuc.add(sub);
      }
      // Histona Linker H1 na díade (sempre criada para anti-rebuild in-place)
      const h1 = new THREE.Mesh(h1Geo, h1Mat);
      h1.position.set(0.76, 0, 0.32);
      h1.scale.setScalar(0.65 + (1 - open) * 0.5);
      h1.visible = open < 0.72;
      h1.userData = {
        pickable: true,
        pickMeta: { label: 'Histona Linker H1 · trava a díade na fibra 30 nm', title: 'Histona Linker H1', subtitle: 'Compactação em Heterocromatina', body: 'Fixa o DNA na entrada e saída do nucleossomo, promovendo a fibra de 30 nm.' }
      };
      nuc.add(h1);
      h1Meshes.push(h1);
    }

    // Caudas N-terminais flexíveis + marcas de Acetilação HAT (Ac)
    for (let k = 0; k < 2; k++) {
      const sign = k === 0 ? 1 : -1;
      const tailEnd = new THREE.Vector3(sign * 0.68, sign * (0.42 + open * 0.24), 0.34);
      const acGrp = new THREE.Group();
      if (!isBasic) {
        addTube(THREE, acGrp, [new THREE.Vector3(sign * 0.32, sign * 0.16, 0.14), tailEnd], 0.032, matBank.backbone, 8);
      }
      const ac = new THREE.Mesh(markGeo, acMat);
      ac.position.copy(tailEnd);
      ac.userData = {
        pickable: true,
        pickMeta: { label: `Acetilação HAT (${Math.round(acet)}%) · neutraliza Lys⁺ e abre a cromatina`, title: 'Acetilação de Histonas (HAT)', subtitle: `Nível atual: ${Math.round(acet)}%`, body: 'Neutraliza a carga positiva das lisinas nas caudas histônicas, afrouxando o DNA (Eucromatina).' }
      };
      acGrp.add(ac);
      acGrp.visible = acMeshes.length < acCount;
      nuc.add(acGrp);
      acMeshes.push({ grp: acGrp, dot: ac });
    }
    fiber.add(nuc);

    // 1,65 volta de DNA gerada no FRAME LOCAL do nucleossomo -> transformada por nuc.matrix (28 passos = circular sedoso!)
    const wrapSteps = 28;
    const wrapR = 0.84;
    for (let s = 0; s <= wrapSteps; s++) {
      const f = s / wrapSteps;
      const theta = f * Math.PI * 3.3 + i * 0.4;
      const localY = (f - 0.5) * 0.48;
      const pA = new THREE.Vector3(Math.cos(theta) * wrapR, localY + 0.055, Math.sin(theta) * wrapR).applyMatrix4(nuc.matrix);
      const pB = new THREE.Vector3(Math.cos(theta) * wrapR, localY - 0.055, Math.sin(theta) * wrapR).applyMatrix4(nuc.matrix);
      strandA.push(pA);
      strandB.push(pB);
    }

    // DNA linker suave + marcas 5mC / CpG metiladas (Me) ancoradas no linker
    if (i < nucCount - 1) {
      const nextAngle = (i + 1) * (1.02 + (1 - open) * 1.10);
      const nx = (t + 1) * spacing;
      const ny = Math.sin(nextAngle) * zigRadius;
      const nz = Math.cos(nextAngle) * zigRadius * 0.72;
      const mid = new THREE.Vector3((cx + nx) * 0.5, (cy + ny) * 0.5, (cz + nz) * 0.5);
      strandA.push(mid.clone().add(new THREE.Vector3(0, 0.06, 0)));
      strandB.push(mid.clone().add(new THREE.Vector3(0, -0.06, 0)));

      for (let m = 0; m < 2; m++) {
        const me = new THREE.Mesh(markGeo, meMat);
        me.position.copy(mid).add(new THREE.Vector3(m === 0 ? -0.14 : 0.14, m === 0 ? 0.16 : -0.16, 0.14));
        me.visible = meMeshes.length < meCount;
        me.userData = {
          pickable: true,
          pickMeta: { label: `Metilação CpG / H3K27me3 (${Math.round(meth)}%) · compacta cromatina (${impKey})`, title: 'Metilação CpG (5mC)', subtitle: `Nível atual: ${Math.round(meth)}%`, body: 'Recruta proteínas leitoras (MeCP2 / HDACs) compactando a fibra em Heterocromatina transcricionalmente silenciada.' }
        };
        fiber.add(me);
        meMeshes.push(me);
      }
    }
  }

  const strandAMesh = addTube(THREE, fiber, strandA, 0.072, matBank.backbone, 220);
  const strandBMesh = addTube(THREE, fiber, strandB, 0.072, matBank.chains[1], 220);

  // Diferenciação visual dos 7 cenários clínicos de Imprinting 15q / XIST (ancorados in-place)
  let xistVeil = null;
  const impMarkers = [];
  let impAnnoLabel = '';
  let impAnnoColor = pal.danger;
  let impAnnoAnchor = null;

  const addImpRing = (nucIdx, mat, radius, pickMeta) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.072, 10, 24), mat);
    ring.position.copy(nucGroups[nucIdx].position);
    ring.userData = { pickable: true, pickMeta };
    fiber.add(ring);
    impMarkers.push({ mesh: ring, nucIdx });
    return ring;
  };

  if (impKey === 'xist' || impKey === 'x_inactivation') {
    const xistPts = [];
    for (let k = 0; k <= 24; k++) {
      const u = k / 24;
      const a = u * Math.PI * 4;
      xistPts.push(new THREE.Vector3((u - 0.5) * spacing * (nucCount - 0.5), Math.sin(a) * 1.15, Math.cos(a) * 1.15));
    }
    xistVeil = addTube(THREE, fiber, xistPts, 0.09, matBank.rnaExon2, 64);
    if (xistVeil) {
      xistVeil.userData = { pickable: true, pickMeta: { kind: 'xist', label: 'lncRNA XIST · reveste e silencia o cromossomo X (Corpúsculo de Barr)', title: 'lncRNA XIST', subtitle: 'Inativação do Cromossomo X', body: 'RNA longo não-codificante que reveste em cis o cromossomo Xi recrutando PRC2 (H3K27me3).' } };
    }
    impAnnoLabel = 'lncRNA XIST (Barr)';
    impAnnoColor = pal.strandLag;
    impAnnoAnchor = nucGroups[2];
  } else if (impKey === 'pws_del_pat' || impKey === 'prader_willi') {
    const r = addImpRing(2, matBank.hbVal6, 0.95, {
      kind: 'imprinting',
      label: 'Deleção 15q11-q13 Paterna (Prader-Willi · perda SNRPN)',
      title: 'Locus 15q11-q13 (PWS · Del Paterna)',
      subtitle: 'Imprinting Genômico · ~70% dos casos',
      body: 'A deleção do alelo paterno deixa apenas o cromossomo 15 materno metilado (SNRPN silenciado).'
    });
    impAnnoLabel = 'Del 15q Paterna (PWS)';
    impAnnoColor = pal.danger;
    impAnnoAnchor = r;
  } else if (impKey === 'pws_upd_mat') {
    const meta = {
      kind: 'imprinting',
      label: 'Dissomia Uniparental Materna 15q (UPDmat · 2× SNRPN metilado)',
      title: 'Prader-Willi (UPD Materna)',
      subtitle: 'Imprinting Genômico · ~25% dos casos',
      body: 'Duas cópias maternas de 15q11-q13 (ambas com SNRPN silenciado) e zero cópia paterna ativa.'
    };
    const r1 = addImpRing(2, matBank.meMark || matBank.hbVal6, 0.96, meta);
    addImpRing(3, matBank.meMark || matBank.hbVal6, 0.96, meta);
    impAnnoLabel = 'UPD Materna (2× Me · PWS)';
    impAnnoColor = pal.warn;
    impAnnoAnchor = r1;
  } else if (impKey === 'as_del_mat' || impKey === 'angelman') {
    const r = addImpRing(2, matBank.rnaExon2, 0.95, {
      kind: 'imprinting',
      label: 'Deleção 15q11-q13 Materna (Angelman · perda UBE3A)',
      title: 'Locus 15q11-q13 (AS · Del Materna)',
      subtitle: 'Imprinting Genômico · ~70% dos casos',
      body: 'A perda do alelo materno deixa apenas o cromossomo 15 paterno, onde UBE3A é silenciado em neurônios.'
    });
    impAnnoLabel = 'Del 15q Materna (AS)';
    impAnnoColor = pal.strandLag;
    impAnnoAnchor = r;
  } else if (impKey === 'as_upd_pat') {
    const meta = {
      kind: 'imprinting',
      label: 'Dissomia Uniparental Paterna 15q (UPDpat · 0 cópia ativa UBE3A)',
      title: 'Angelman (UPD Paterna)',
      subtitle: 'Imprinting Genômico · ~5% dos casos',
      body: 'Duas cópias paternas de 15q11-q13 com UBE3A silenciado por UBE3A-ATS em neurônios.'
    };
    const r1 = addImpRing(2, matBank.chains[0], 0.96, meta);
    addImpRing(3, matBank.chains[0], 0.96, meta);
    impAnnoLabel = 'UPD Paterna (0 UBE3A · AS)';
    impAnnoColor = pal.accent;
    impAnnoAnchor = r1;
  } else if (impKey === 'as_ube3a_mut') {
    const beaconGrp = new THREE.Group();
    const meta = {
      kind: 'imprinting',
      label: 'Mutação Pontual UBE3A Materno (MS-MLPA 50/50 normal · AS)',
      title: 'Variante UBE3A Materna (AS)',
      subtitle: 'MS-MLPA normal · exige sequenciamento',
      body: 'Dosagem e metilação 15q normais, mas a cópia materna de UBE3A carrega mutação LOF.'
    };
    const bRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.058, 10, 24), matBank.atpGlow);
    const bDot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), matBank.atpGlow);
    bDot.position.set(0.92, 0, 0);
    bRing.userData = { pickable: true, pickMeta: meta };
    bDot.userData = { pickable: true, pickMeta: meta };
    beaconGrp.add(bRing, bDot);
    beaconGrp.position.copy(nucGroups[2].position);
    fiber.add(beaconGrp);
    impMarkers.push({ mesh: beaconGrp, nucIdx: 2 });
    impAnnoLabel = 'Mutação UBE3A (MS-MLPA Normal)';
    impAnnoColor = pal.warn;
    impAnnoAnchor = beaconGrp;
  }

  // Degraus de pares de base instanciados (1 draw call) conectando strandA[k] <-> strandB[k] ao longo da super-hélice e linker!
  let dnaRungInst = null;
  const rungStep = 2;
  if (!isBasic && strandA.length >= 2) {
    const pool = getMolGeomPool(THREE);
    const rungCount = Math.ceil(strandA.length / rungStep);
    dnaRungInst = new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, rungCount);
    const mtx = new THREE.Matrix4();
    for (let k = 0; k < rungCount; k++) {
      const idx = Math.min(strandA.length - 1, k * rungStep);
      placeCylinderMatrix(THREE, mtx, strandA[idx], strandB[idx], 0.022);
      dnaRungInst.setMatrixAt(k, mtx);
    }
    dnaRungInst.instanceMatrix.needsUpdate = true;
    fiber.add(dnaRungInst);
  }

  group.add(fiber);
  group.userData._THREE = THREE;
  group.userData.impKey = impKey;
  group.userData.nucGroups = nucGroups;
  group.userData.strandAMesh = strandAMesh;
  group.userData.strandBMesh = strandBMesh;
  group.userData.acMeshes = acMeshes;
  group.userData.meMeshes = meMeshes;
  group.userData.h1Meshes = h1Meshes;
  group.userData.dnaRungInst = dnaRungInst;
  group.userData.rungStep = rungStep;
  group.userData.xistVeil = xistVeil;
  group.userData.impMarkers = impMarkers;
  group.userData.open = open;

  const acAnchor = acMeshes[0]?.dot;
  const meAnchor = meMeshes[0];
  const h1Anchor = h1Meshes[0];
  group.userData.annotations = [
    { id: 'chr-nuc', anchor: centerNucObj || [0, 0.65, 0.2], offset: [0, 0.45, 0], label: 'Octâmero (147 pb)', basicLabel: 'Nucleossomo', subtitle: 'Histonas H2A/H2B/H3/H4', body: 'Enrola 147 pb de DNA ao redor do octâmero de histonas regulando a acessibilidade gênica.', colorHex: pal.accent, priority: 1 },
    ...(acAnchor ? [{ id: 'chr-ac', anchor: acAnchor, visibleWhen: () => acMeshes.some((a) => a.grp.visible), label: 'Acetilação HAT (Ac)', basicLabel: 'Marca Ac (Abre)', subtitle: 'Eucromatina ativa', body: 'Neutraliza cargas positivas das lisinas das histonas, afrouxando a fibra para transcrição.', colorHex: pal.success, priority: 1 }] : []),
    ...(meAnchor ? [{ id: 'chr-me', anchor: meAnchor, visibleWhen: () => meMeshes.some((m) => m.visible), label: 'Metilação CpG (5mC)', basicLabel: 'Marca Me (Fecha)', subtitle: 'Silenciamento epigenético', body: 'Recruta proteínas leitoras (MeCP2/HDAC) compactando a cromatina em heterocromatina.', colorHex: pal.danger, priority: 1 }] : []),
    ...(h1Anchor ? [{ id: 'chr-h1', anchor: h1Anchor, visibleWhen: () => h1Meshes.some((h) => h.visible), label: 'Histona H1 (30 nm)', subtitle: 'Compactação de fibra', body: 'Sela o DNA na entrada/saída do nucleossomo promovendo empacotamento em fibra de 30 nm.', colorHex: pal.warn, priority: 2 }] : []),
    ...(impAnnoAnchor ? [{ id: 'chr-imp', anchor: impAnnoAnchor, offset: [0, -0.55, 0.2], label: impAnnoLabel, colorHex: impAnnoColor, priority: 1 }] : []),
    { id: 'chr-dir', anchor: nucGroups[0], offset: [-0.35, -0.45, 0], label: "DNA 5'→3'", colorHex: pal.strandLead, priority: 2, minLevel: 'intermediate' }
  ];
  group.userData.legend = [
    { label: 'Histonas', colorHex: pal.accent },
    { label: 'Ac (Abre)', colorHex: pal.success },
    { label: 'Me (Fecha)', colorHex: pal.danger },
    { label: 'H1', colorHex: pal.warn, minLevel: 'advanced' }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 13.5 },
    { label: 'Nucleossomo', target: [0, 0, 0], radius: 4.8 }
  ];

  return group;
}

export function updateChromatin3dState(group, opts = {}, THREE = null) {
  if (!group) return;
  const T = THREE || group.userData._THREE;
  const open = Math.max(0, Math.min(1, Number(opts.opennessPct ?? 80) / 100));
  const acMeshes = group.userData.acMeshes || [];
  const meMeshes = group.userData.meMeshes || [];
  const h1Meshes = group.userData.h1Meshes || [];
  const nucGroups = group.userData.nucGroups || [];
  const acetPct = Math.round(Math.max(0, Math.min(100, Number(opts.acet ?? 85))));
  const methPct = Math.round(Math.max(0, Math.min(100, Number(opts.meth ?? 15))));
  const impKey = opts.impKey || group.userData.impKey || 'normal_15q';
  const acTarget = Math.round((acetPct / 100) * acMeshes.length);
  const meTarget = Math.round((methPct / 100) * meMeshes.length);
  acMeshes.forEach((a, i) => {
    a.grp.visible = i < acTarget;
    a.grp.scale.setScalar(i < acTarget ? 1 : 0.01);
    if (a.dot?.userData?.pickMeta) {
      a.dot.userData.pickMeta.label = `Acetilação HAT (${acetPct}%) · neutraliza Lys⁺ e abre a cromatina`;
      a.dot.userData.pickMeta.subtitle = `Nível atual: ${acetPct}%`;
    }
  });
  h1Meshes.forEach((h) => {
    const showH1 = open < 0.72;
    h.visible = showH1;
    h.scale.setScalar(showH1 ? (0.65 + (1 - open) * 0.5) : 0.01);
  });
  if (T && nucGroups.length >= 2 && group.userData.strandAMesh && group.userData.strandBMesh) {
    const nucCount = nucGroups.length;
    const spacing = 1.45 + open * 1.15;
    const zigRadius = (1 - open) * 1.18 + 0.16;
    const strandA = [];
    const strandB = [];
    let meCursor = 0;
    for (let i = 0; i < nucCount; i++) {
      const t = i - (nucCount - 1) / 2;
      const angle = i * (1.02 + (1 - open) * 1.10);
      const cx = t * spacing;
      const cy = Math.sin(angle) * zigRadius;
      const cz = Math.cos(angle) * zigRadius * 0.72;
      const nuc = nucGroups[i];
      nuc.position.set(cx, cy, cz);
      nuc.rotation.set(0.28 * (1 - open), angle * 0.30, 0.18 * (i % 2 ? 1 : -1));
      nuc.updateMatrix();
      for (let s = 0; s <= 28; s++) {
        const f = s / 28;
        const theta = f * Math.PI * 3.3 + i * 0.4;
        const localY = (f - 0.5) * 0.48;
        strandA.push(new T.Vector3(Math.cos(theta) * 0.84, localY + 0.055, Math.sin(theta) * 0.84).applyMatrix4(nuc.matrix));
        strandB.push(new T.Vector3(Math.cos(theta) * 0.84, localY - 0.055, Math.sin(theta) * 0.84).applyMatrix4(nuc.matrix));
      }
      if (i < nucCount - 1) {
        const nextAngle = (i + 1) * (1.02 + (1 - open) * 1.10);
        const nx = (t + 1) * spacing;
        const ny = Math.sin(nextAngle) * zigRadius;
        const nz = Math.cos(nextAngle) * zigRadius * 0.72;
        const mid = new T.Vector3((cx + nx) * 0.5, (cy + ny) * 0.5, (cz + nz) * 0.5);
        strandA.push(mid.clone().add(new T.Vector3(0, 0.06, 0)));
        strandB.push(mid.clone().add(new T.Vector3(0, -0.06, 0)));
        for (let m = 0; m < 2; m++) {
          const me = meMeshes[meCursor];
          if (me) {
            me.position.copy(mid).add(new T.Vector3(m === 0 ? -0.14 : 0.14, m === 0 ? 0.16 : -0.16, 0.14));
            me.visible = meCursor < meTarget;
            if (me.userData?.pickMeta) {
              me.userData.pickMeta.label = `Metilação CpG / H3K27me3 (${methPct}%) · compacta cromatina (${impKey})`;
              me.userData.pickMeta.subtitle = `Nível atual: ${methPct}%`;
            }
          }
          meCursor++;
        }
      }
    }
    updateCurveTubeGeometry(T, group.userData.strandAMesh, strandA, 0.072, 220, 8);
    updateCurveTubeGeometry(T, group.userData.strandBMesh, strandB, 0.072, 220, 8);

    // Atualiza in-place os degraus de pares de base, o véu XIST e os marcadores 15q (zero geometria flutuante!)
    const dnaRungInst = group.userData.dnaRungInst;
    const rStep = group.userData.rungStep || 2;
    if (dnaRungInst && strandA.length) {
      const mtx = new T.Matrix4();
      for (let k = 0; k < dnaRungInst.count; k++) {
        const idx = Math.min(strandA.length - 1, k * rStep);
        placeCylinderMatrix(T, mtx, strandA[idx], strandB[idx], 0.022);
        dnaRungInst.setMatrixAt(k, mtx);
      }
      dnaRungInst.instanceMatrix.needsUpdate = true;
    }
    if (group.userData.xistVeil) {
      const xistPts = [];
      for (let k = 0; k <= 24; k++) {
        const u = k / 24;
        const a = u * Math.PI * 4;
        xistPts.push(new T.Vector3((u - 0.5) * spacing * (nucCount - 0.5), Math.sin(a) * 1.15, Math.cos(a) * 1.15));
      }
      updateCurveTubeGeometry(T, group.userData.xistVeil, xistPts, 0.09, 64, 8);
    }
    const impMarkers = group.userData.impMarkers || [];
    for (let k = 0; k < impMarkers.length; k++) {
      const im = impMarkers[k];
      if (nucGroups[im.nucIdx]) im.mesh.position.copy(nucGroups[im.nucIdx].position);
    }
  } else {
    meMeshes.forEach((m, i) => {
      m.visible = i < meTarget;
      if (m.userData?.pickMeta) {
        m.userData.pickMeta.label = `Metilação CpG / H3K27me3 (${methPct}%) · compacta cromatina (${impKey})`;
        m.userData.pickMeta.subtitle = `Nível atual: ${methPct}%`;
      }
    });
  }
}

export function updateChromatin3dFrame(group, dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  const safeDt = Math.min(0.05, Number(dt) || 0.016);
  if (group.userData?.playing && group.userData._THREE) {
    group.userData._playPhase = (group.userData._playPhase || 0) + safeDt * 0.85;
    const pct = 50 + Math.sin(group.userData._playPhase) * 44;
    updateChromatin3dState(group, {
      opennessPct: pct,
      acet: Math.round(pct),
      meth: Math.round(100 - pct),
      impKey: group.userData.impKey
    }, group.userData._THREE);
  }
  group.children.forEach((child) => {
    if (child.userData?.animRole === 'chromatin-fiber') {
      child.position.y = Math.sin(t * 1.1) * 0.06;
    }
  });
  const acMeshes = group.userData?.acMeshes;
  if (acMeshes?.length) {
    for (let i = 0; i < acMeshes.length; i++) {
      if (acMeshes[i].grp.visible) {
        acMeshes[i].dot.scale.setScalar(1 + Math.sin(t * 2.6 + i * 0.7) * 0.10);
      }
    }
  }
  const meMeshes = group.userData?.meMeshes;
  if (meMeshes?.length) {
    for (let i = 0; i < meMeshes.length; i++) {
      if (meMeshes[i].visible) {
        meMeshes[i].scale.setScalar(1 + Math.sin(t * 2.1 + i * 0.9) * 0.09);
      }
    }
  }
}
