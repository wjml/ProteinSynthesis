/**
 * assets/js/beta/three/mol_dogma_actors_3d.js
 * Constantes unificadas de B-DNA e construtores/atualizadores compartilhados
 * entre Replicação, Transcrição, Tradução e Dogma Central (100% Node-safe).
 */

import { buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';

export const BDNA_CONST = {
  dx: 0.58,
  helixR: 0.90,
  daughterR: 0.56,
  twistStep: (Math.PI * 2) / 10.5,
  phaseGap: 2.25,
  backboneR: 0.115
};

export function computeDnaHalfSpan(n, dx = BDNA_CONST.dx) {
  return Math.max(1, n - 1) * dx * 0.5;
}

export function computeDnaOverviewRadius(n, dx = BDNA_CONST.dx) {
  const halfSpan = computeDnaHalfSpan(n, dx);
  return Math.min(108, Math.max(9.5, halfSpan * 1.95 + 5.2));
}

/**
 * Amostra continuamente uma curva discreta de pontos Vector3 em índice fracionário.
 * Evita saltos discretos de polimerases ao avançar base a base.
 */
export function sampleContinuousStrandPoint(T, pts, floatIdx, out = null) {
  const target = out || new T.Vector3();
  if (!pts || !pts.length) return target.set(0, 0, 0);
  if (pts.length === 1) return target.copy(pts[0]);
  const clamped = Math.max(0, Math.min(pts.length - 1, floatIdx));
  const i0 = Math.floor(clamped);
  const i1 = Math.min(pts.length - 1, i0 + 1);
  const frac = clamped - i0;
  return target.lerpVectors(pts[i0], pts[i1], frac);
}

/**
 * Popula placas nitrogenadas (Purinas bicíclicas A/G vs Pirimidinas hexagonais U/C/T)
 * ao longo de qualquer curva de RNA/DNA fita simples, alinhadas pela tangente local.
 */
export function updateSingleStrandBases(T, purInst, pyrInst, pts, seq, baseColMap, opts = {}) {
  if (!purInst || !pyrInst) return;
  const {
    maxBases = 64,
    toothLenPur = 0.34,
    toothLenPyr = 0.25,
    thickness = 0.085,
    widthPur = 0.24,
    widthPyr = 0.18,
    normalDir = null,
    clearFirst = true
  } = opts;

  const mtx = new T.Matrix4();
  const basisMtx = new T.Matrix4();
  const qId = new T.Quaternion();
  const zeroPos = new T.Vector3(0, 0, 0);
  const zeroSc = new T.Vector3(0, 0, 0);
  const upRef = normalDir || new T.Vector3(0, -1, 0.25).normalize();
  const tangent = new T.Vector3();
  const perp = new T.Vector3();
  const side = new T.Vector3();
  const pos = new T.Vector3();
  const sc = new T.Vector3();
  const q = new T.Quaternion();

  let purIdx = opts.purOffset || 0;
  let pyrIdx = opts.pyrOffset || 0;

  if (pts && pts.length >= 2) {
    const cleanSeq = String(seq || 'AUGCCUGACUAG').toUpperCase().replace(/T/g, 'U');
    const count = Math.min(maxBases, Math.max(2, Math.min(cleanSeq.length, Math.round(pts.length * 1.15))));
    for (let k = 0; k < count; k++) {
      const f = count > 1 ? k / (count - 1) : 0.5;
      const fIdx = f * (pts.length - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(pts.length - 1, i0 + 1);
      pos.lerpVectors(pts[i0], pts[i1], fIdx - i0);
      const prevIdx = Math.max(0, i0 - 1);
      const nextIdx = Math.min(pts.length - 1, i1 + 1);
      tangent.subVectors(pts[nextIdx], pts[prevIdx]);
      if (tangent.lengthSq() < 1e-6) tangent.set(1, 0, 0);
      tangent.normalize();
      side.crossVectors(tangent, upRef);
      if (side.lengthSq() < 1e-4) side.crossVectors(tangent, new T.Vector3(0, 0, 1));
      side.normalize();
      perp.crossVectors(side, tangent).normalize();
      basisMtx.makeBasis(perp, side, tangent);
      q.setFromRotationMatrix(basisMtx);

      const base = cleanSeq[k % cleanSeq.length] || 'A';
      const isPur = base === 'A' || base === 'G';
      const len = isPur ? toothLenPur : toothLenPyr;
      const w = isPur ? widthPur : widthPyr;
      const col = baseColMap[base] || baseColMap.U || baseColMap.A;
      pos.addScaledVector(perp, len * 0.52 + 0.05);
      sc.set(len, thickness, w);
      mtx.compose(pos, q, sc);
      if (isPur && purIdx < purInst.count) {
        purInst.setMatrixAt(purIdx, mtx);
        purInst.setColorAt(purIdx, col);
        purIdx++;
      } else if (!isPur && pyrIdx < pyrInst.count) {
        pyrInst.setMatrixAt(pyrIdx, mtx);
        pyrInst.setColorAt(pyrIdx, col);
        pyrIdx++;
      }
    }
  }

  if (clearFirst) {
    for (let i = purIdx; i < purInst.count; i++) {
      mtx.compose(zeroPos, qId, zeroSc);
      purInst.setMatrixAt(i, mtx);
    }
    for (let i = pyrIdx; i < pyrInst.count; i++) {
      mtx.compose(zeroPos, qId, zeroSc);
      pyrInst.setMatrixAt(i, mtx);
    }
  }
  purInst.instanceMatrix.needsUpdate = true;
  if (purInst.instanceColor) purInst.instanceColor.needsUpdate = true;
  pyrInst.instanceMatrix.needsUpdate = true;
  if (pyrInst.instanceColor) pyrInst.instanceColor.needsUpdate = true;
  return { purIdx, pyrIdx };
}

export function buildPrimaseMesh(T, matBank, { isEuk = false, isBasic = false } = {}) {
  const pal = matBank.palette;
  const mesh = new T.Mesh(
    buildOrganicSurfaceGeometry(T, [
      { dir: [0.8, 0.4, 0.2], r: 0.44, sharp: 1.8 },
      { dir: [-0.7, -0.3, 0.1], r: 0.38, sharp: 1.9 }
    ], isBasic ? 1 : 2),
    matBank.makeBioDomainMat(pal.success, { roughness: 0.36, sheen: 0.48, vertexColors: true })
  );
  mesh.userData = {
    pickable: true,
    pickMeta: {
      kind: 'primase',
      label: isEuk ? "Pol α-Primase (sintetiza primer RNA 5'→3')" : 'Primase DnaG (deposita primer RNA)',
      title: isEuk ? 'Pol α-Primase' : 'Primase DnaG',
      subtitle: "Fornece extremidade 3'-OH livre",
      body: 'Sintetiza um curto primer de RNA complementar ao molde para iniciar cada fragmento de Okazaki.'
    }
  };
  return mesh;
}

export function buildLigaseGroup(T, matBank, pool) {
  const pal = matBank.palette;
  const grp = new T.Group();
  const ligMeta = {
    kind: 'ligase',
    label: 'DNA Ligase (sela ligação fosfodiéster entre Okazakis)',
    title: 'DNA Ligase',
    subtitle: 'Sela quebras (nicks) no esqueleto açúcar-fosfato',
    body: 'Após remoção do primer RNA por Pol I/FEN1, catalisa a ligação covalente final tornando a fita tardia contínua.'
  };
  const ligMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.32, emissive: pal.accent, emissiveIntensity: 0.16, vertexColors: true });
  const ligArc = new T.Mesh(new T.TorusGeometry(0.46, 0.10, 10, 24, Math.PI * 1.65), matBank.makeBioDomainMat(pal.accent, { roughness: 0.32, vertexColors: false }));
  ligArc.rotation.y = Math.PI / 2;
  ligArc.userData = { pickable: true, pickMeta: ligMeta };
  const ligLobGeo = buildOrganicSurfaceGeometry(T, [{ dir: [0.5, 0.7, 0.2], r: 0.32, sharp: 1.8 }], 2);
  const ligDom1 = new T.Mesh(ligLobGeo, ligMat);
  ligDom1.position.set(0.14, 0.36, 0.26);
  ligDom1.userData = { pickable: true, pickMeta: ligMeta };
  const ligDom2 = new T.Mesh(ligLobGeo, ligMat);
  ligDom2.position.set(-0.14, -0.36, -0.26);
  ligDom2.userData = { pickable: true, pickMeta: ligMeta };
  const ligAtp = new T.Mesh(pool.sphereLow, matBank.atpGlow);
  ligAtp.scale.setScalar(0.13);
  ligAtp.position.set(0.22, 0, 0.42);
  grp.add(ligArc, ligDom1, ligDom2, ligAtp);
  grp.visible = false;
  return grp;
}

export function buildSsbTetramers(T, matBank, { isEuk = false, count = 4 } = {}) {
  const pal = matBank.palette;
  const ssbGeo = buildOrganicSurfaceGeometry(T, [
    { dir: [0.7, 0.7, 0.7], r: 0.24, sharp: 2.0 },
    { dir: [-0.7, -0.7, 0.7], r: 0.24, sharp: 2.0 },
    { dir: [-0.7, 0.7, -0.7], r: 0.24, sharp: 2.0 },
    { dir: [0.7, -0.7, -0.7], r: 0.24, sharp: 2.0 }
  ], 2);
  const ssbMat = matBank.makeBioDomainMat(pal.polar, { roughness: 0.38, sheen: 0.42, vertexColors: true });
  const ssbMeta = {
    kind: 'ssb',
    label: isEuk ? 'Proteína RPA (estabiliza ssDNA)' : 'Tetrâmero SSB (impede reanelamento)',
    title: isEuk ? 'RPA (Replication Protein A)' : 'SSB (Single-Strand Binding)',
    subtitle: 'Proteção de fita simples',
    body: 'Reveste o molde exposto da fita tardia impedindo reanelamento prematuro e grampos secundários.'
  };
  const list = [];
  for (let k = 0; k < count; k++) {
    const ssb = new T.Mesh(ssbGeo, ssbMat);
    ssb.userData = { pickable: true, pickMeta: ssbMeta };
    ssb.visible = false;
    list.push(ssb);
  }
  return list;
}

export function buildCap5Group(T, matBank) {
  const capMesh = new T.Group();
  const capSphere = new T.Mesh(new T.SphereGeometry(0.24, 14, 12), matBank.atpGlow);
  const capCollar = new T.Mesh(new T.TorusGeometry(0.16, 0.045, 8, 18), matBank.disulfide);
  capCollar.position.set(0.16, -0.06, 0);
  capCollar.rotation.y = Math.PI / 2;
  const capMeta = {
    kind: 'cap5',
    label: "Cap 5' (7-metilguanosina · m⁷G)",
    title: "Cap 5' (m⁷G)",
    subtitle: 'Proteção contra exonucleases + exportação',
    body: "Adicionado co-transcricionalmente por ligação trifosfato 5'–5' assim que a ponta 5' emerge da Pol II."
  };
  capSphere.userData = { pickable: true, pickMeta: capMeta };
  capMesh.add(capSphere, capCollar);
  capMesh.visible = false;
  return capMesh;
}

export function buildSpliceosomeLariatGroup(T, matBank, pool, { altSplice = false, isBasic = false } = {}) {
  const pal = matBank.palette;
  const spliceGroup = new T.Group();
  const lariatMat = altSplice ? matBank.hbVal6 : matBank.rnaIntron;
  const spMeta = {
    kind: 'lariat',
    label: altSplice ? 'Spliceossomo · Exon Skipping (Isoforma Alternativa)' : 'Spliceossomo (U1–U6) + Laço Lariat',
    title: 'Spliceossomo & Laço Lariat',
    subtitle: 'Transesterificação GU–A–AG',
    body: "Remove íntrons com precisão de 1 nucleotídeo formando o laço Lariat (alça + cauda 3') na adenosina branchpoint."
  };
  const lariatPivot = new T.Group();
  lariatPivot.position.set(0.0, 0.12, 0.0);
  const lariatLoopPts = [
    new T.Vector3(0.0, 0.0, 0.0),
    new T.Vector3(-0.36, 0.30, 0.08),
    new T.Vector3(-0.42, 0.76, 0.04),
    new T.Vector3(0.0, 1.00, -0.04),
    new T.Vector3(0.42, 0.76, 0.04),
    new T.Vector3(0.36, 0.30, 0.08),
    new T.Vector3(0.0, 0.0, 0.0)
  ];
  const lariatMesh = new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(lariatLoopPts, false), 36, 0.085, 8, false),
    lariatMat
  );
  lariatMesh.userData = { pickable: true, pickMeta: spMeta };
  const lariatTailPts = [
    new T.Vector3(0.0, 0.0, 0.0),
    new T.Vector3(0.28, -0.26, 0.08),
    new T.Vector3(0.58, -0.40, 0.02)
  ];
  const lariatTailMesh = new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(lariatTailPts), 16, 0.075, 8, false),
    lariatMat
  );
  lariatTailMesh.userData = { pickable: true, pickMeta: spMeta };
  lariatPivot.add(lariatMesh, lariatTailMesh);
  const branchDot = new T.Mesh(new T.SphereGeometry(0.135, 12, 10), matBank.atpGlow);
  branchDot.position.set(0.0, 0.12, 0.0);
  branchDot.userData = { pickable: true, pickMeta: spMeta };
  spliceGroup.add(lariatPivot, branchDot);

  if (!isBasic) {
    const cradleMat = matBank.makeBioDomainMat(pal.accent, { roughness: 0.40, sheen: 0.45, vertexColors: true });
    const cradle = new T.Mesh(buildOrganicSurfaceGeometry(T, [
      { dir: [-0.8, -0.2, -0.3], r: 0.44, sharp: 1.8 },
      { dir: [0.8, -0.2, -0.3], r: 0.44, sharp: 1.8 }
    ], 2), cradleMat);
    cradle.position.set(0, -0.10, -0.22);
    cradle.scale.set(1.15, 0.62, 0.58);
    cradle.userData = { pickable: true, pickMeta: spMeta };
    spliceGroup.add(cradle);

    const snOffsets = [
      [-0.32, -0.02, -0.10, 0.17],
      [-0.14, -0.16, -0.12, 0.15],
      [0.06, -0.18, -0.10, 0.19],
      [0.26, -0.10, -0.10, 0.16],
      [0.18, 0.08, -0.12, 0.14]
    ];
    for (let u = 0; u < 5; u++) {
      const sn = new T.Mesh(pool.sphereLow, matBank.makeBioDomainMat(
        [pal.accent, pal.strandLead, pal.strandLag, pal.success, pal.warn][u],
        { roughness: 0.36, sheen: 0.44, vertexColors: false }
      ));
      sn.position.set(snOffsets[u][0], snOffsets[u][1], snOffsets[u][2]);
      sn.scale.setScalar(snOffsets[u][3]);
      sn.userData = { pickable: true, pickMeta: spMeta };
      spliceGroup.add(sn);
    }
  }
  spliceGroup.visible = false;
  spliceGroup.userData = { lariatMesh, branchDot, lariatTailMesh };
  return spliceGroup;
}
