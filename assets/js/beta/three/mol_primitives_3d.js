/**
 * assets/js/beta/three/mol_primitives_3d.js
 * Biblioteca procedural de geometria molecular editorial (nível Mol* / ChimeraX / BioRender):
 * - buildBishopRibbonGeometry: transporte paralelo de Bishop (α-hélice chanfrada, folha-β com ponta de seta 3D, coil) + vertex colors
 * - buildOrganicSurfaceGeometry: Icosahedron deformado por campo gaussiano multi-lóbulo (Cryo-EM)
 * - buildDashedBondsInstanced: pontes de H 3D tracejadas via InstancedMesh
 * - buildPorphyrinHemeGroup: anel tetrapirrólico planar + Fe²⁺ metálico + O₂ diatômico
 * - addDnaBasePairVisuals: placas planares Purina (58%) vs Pirimidina (42%) + 2/3 pontes H + fosfatos PO₄⁻
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import { getMolGeomPool } from './mol_geom_pool_3d.js';

export function buildBishopRibbonGeometry(THREE, pts, styles, radialSegs = 12, { guideNormals = null } = {}) {
  const n = pts.length;
  if (n < 2) return new THREE.BufferGeometry();

  const tangents = new Array(n);
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(next, prev);
    if (t.lengthSq() < 1e-8) t.set(1, 0, 0);
    else t.normalize();
    tangents[i] = t;
  }

  const normals = new Array(n);
  const g0 = guideNormals?.[0];
  const n0 = (g0 && g0.lengthSq?.() > 1e-4) ? g0.clone().normalize() : new THREE.Vector3(0, 1, 0);
  if (Math.abs(n0.dot(tangents[0])) > 0.92) n0.set(1, 0, 0);
  n0.sub(tangents[0].clone().multiplyScalar(n0.dot(tangents[0]))).normalize();
  normals[0] = n0;

  const q = new THREE.Quaternion();
  const proj = new THREE.Vector3();
  for (let i = 1; i < n; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    const bishopN = normals[i - 1].clone().applyQuaternion(q).normalize();
    const gi = guideNormals?.[i];
    if (gi && gi.lengthSq?.() > 1e-4) {
      proj.copy(gi).addScaledVector(tangents[i], -gi.dot(tangents[i]));
      if (proj.lengthSq() > 1e-4) {
        proj.normalize();
        if (proj.dot(bishopN) < 0) proj.negate();
        bishopN.lerp(proj, 0.35).normalize();
      }
    }
    normals[i] = bishopN;
  }

  const positions = [];
  const colors = [];
  const indices = [];
  const ring = radialSegs;
  const B = new THREE.Vector3();
  const fallbackCol = new THREE.Color('#0f766e');

  // Suavização leve de largura/altura fora de transições bruscas de ponta de seta β
  const effW = new Float32Array(n);
  const effH = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const st = styles[i] || styles[styles.length - 1] || {};
    effW[i] = Number.isFinite(st.w) ? st.w : 0.16;
    effH[i] = Number.isFinite(st.h) ? st.h : 0.16;
  }
  const smW = Float32Array.from(effW);
  const smH = Float32Array.from(effH);
  for (let i = 1; i < n - 1; i++) {
    const jump = Math.abs(effW[i] - effW[i - 1]) + Math.abs(effW[i + 1] - effW[i]);
    if (jump < 0.24) {
      smW[i] = effW[i - 1] * 0.2 + effW[i] * 0.6 + effW[i + 1] * 0.2;
      smH[i] = effH[i - 1] * 0.2 + effH[i] * 0.6 + effH[i + 1] * 0.2;
    }
  }

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const T = tangents[i];
    const N = normals[i];
    B.crossVectors(T, N).normalize();
    const st = styles[i] || styles[styles.length - 1] || {};
    const w = smW[i];
    const h = smH[i];
    const flatAmt = typeof st.flatness === 'number' ? Math.max(0, Math.min(1, st.flatness)) : (st.flat ? 1 : 0);
    const col = st.color || fallbackCol;

    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const flatX = Math.sign(ca) * Math.pow(Math.abs(ca), 0.48) * w;
      const flatY = Math.sign(sa) * Math.pow(Math.abs(sa), 0.48) * h;
      const sx = ca * w + (flatX - ca * w) * flatAmt;
      const sy = sa * h + (flatY - sa * h) * flatAmt;
      positions.push(
        p.x + N.x * sx + B.x * sy,
        p.y + N.y * sx + B.y * sy,
        p.z + N.z * sx + B.z * sy
      );
      const edgeShade = (0.94 - 0.04 * flatAmt) + (0.06 + 0.04 * flatAmt) * Math.abs(sa);
      colors.push(col.r * edgeShade, col.g * edgeShade, col.b * edgeShade);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + jNext;
      const d = i * ring + jNext;
      indices.push(a, b, d, b, c, d);
    }
  }

  // Tampas finais fechadas (N-terminal e C-terminal) com vértices dedicados para normal limpa
  const addEndCap = (ringIdx, reverse) => {
    const p = pts[ringIdx];
    const st = styles[ringIdx] || styles[styles.length - 1] || {};
    const col = st.color || fallbackCol;
    const centerIdx = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    colors.push(col.r * 0.94, col.g * 0.94, col.b * 0.94);
    const ringStart = positions.length / 3;
    for (let j = 0; j < radialSegs; j++) {
      const src = (ringIdx * ring + j) * 3;
      positions.push(positions[src], positions[src + 1], positions[src + 2]);
      colors.push(col.r * 0.94, col.g * 0.94, col.b * 0.94);
    }
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      if (reverse) indices.push(centerIdx, ringStart + j, ringStart + jNext);
      else indices.push(centerIdx, ringStart + jNext, ringStart + j);
    }
  };
  addEndCap(0, true);
  addEndCap(n - 1, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.bishopMeta = { n, radialSegs };
  return geo;
}

export function updateBishopRibbonInPlace(THREE, geo, pts, styles, radialSegs = 12) {
  const posAttr = geo?.attributes?.position;
  const colAttr = geo?.attributes?.color;
  const n = pts.length;
  if (!posAttr || n < 2) return false;
  const expectedVerts = n * radialSegs + 2 * (radialSegs + 1);
  if (posAttr.count !== expectedVerts) return false;

  const T = new THREE.Vector3();
  const prevT = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const fallbackCol = new THREE.Color('#0f766e');
  const posArr = posAttr.array;
  const colArr = colAttr ? colAttr.array : null;

  const effW = new Float32Array(n);
  const effH = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const st = styles?.[i] || styles?.[styles.length - 1] || {};
    effW[i] = Number.isFinite(st.w) ? st.w : 0.16;
    effH[i] = Number.isFinite(st.h) ? st.h : 0.16;
  }
  const smW = Float32Array.from(effW);
  const smH = Float32Array.from(effH);
  for (let i = 1; i < n - 1; i++) {
    const jump = Math.abs(effW[i] - effW[i - 1]) + Math.abs(effW[i + 1] - effW[i]);
    if (jump < 0.24) {
      smW[i] = effW[i - 1] * 0.2 + effW[i] * 0.6 + effW[i + 1] * 0.2;
      smH[i] = effH[i - 1] * 0.2 + effH[i] * 0.6 + effH[i + 1] * 0.2;
    }
  }

  for (let i = 0; i < n; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    T.subVectors(pNext, pPrev);
    if (T.lengthSq() < 1e-8) T.set(1, 0, 0);
    else T.normalize();

    if (i === 0) {
      N.set(0, 1, 0);
      if (Math.abs(N.dot(T)) > 0.92) N.set(1, 0, 0);
      N.addScaledVector(T, -N.dot(T)).normalize();
    } else {
      q.setFromUnitVectors(prevT, T);
      N.applyQuaternion(q).normalize();
    }
    prevT.copy(T);
    B.crossVectors(T, N).normalize();

    const p = pts[i];
    const st = styles?.[i] || styles?.[styles.length - 1] || {};
    const w = smW[i];
    const h = smH[i];
    const flatAmt = typeof st.flatness === 'number' ? Math.max(0, Math.min(1, st.flatness)) : (st.flat ? 1 : 0);
    const col = st.color || fallbackCol;

    for (let j = 0; j < radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const flatX = Math.sign(ca) * Math.pow(Math.abs(ca), 0.48) * w;
      const flatY = Math.sign(sa) * Math.pow(Math.abs(sa), 0.48) * h;
      const sx = ca * w + (flatX - ca * w) * flatAmt;
      const sy = sa * h + (flatY - sa * h) * flatAmt;
      const o = (i * radialSegs + j) * 3;
      posArr[o] = p.x + N.x * sx + B.x * sy;
      posArr[o + 1] = p.y + N.y * sx + B.y * sy;
      posArr[o + 2] = p.z + N.z * sx + B.z * sy;
      if (colArr) {
        const edgeShade = (0.94 - 0.04 * flatAmt) + (0.06 + 0.04 * flatAmt) * Math.abs(sa);
        colArr[o] = col.r * edgeShade;
        colArr[o + 1] = col.g * edgeShade;
        colArr[o + 2] = col.b * edgeShade;
      }
    }
  }

  // Atualizar tampas finais in-place
  const syncCap = (capOffset, ringIdx) => {
    const p = pts[ringIdx];
    const oC = capOffset * 3;
    posArr[oC] = p.x;
    posArr[oC + 1] = p.y;
    posArr[oC + 2] = p.z;
    for (let j = 0; j < radialSegs; j++) {
      const src = (ringIdx * radialSegs + j) * 3;
      const dst = (capOffset + 1 + j) * 3;
      posArr[dst] = posArr[src];
      posArr[dst + 1] = posArr[src + 1];
      posArr[dst + 2] = posArr[src + 2];
    }
  };
  syncCap(n * radialSegs, 0);
  syncCap(n * radialSegs + radialSegs + 1, n - 1);

  posAttr.needsUpdate = true;
  if (colAttr) colAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return true;
}

export function weldAndComputeSmoothNormals(THREE, rawGeo) {
  const pos = rawGeo?.attributes?.position;
  if (!pos || pos.count < 3) return rawGeo;
  const map = new Map();
  const uniquePos = [];
  const indices = [];
  const srcIndex = rawGeo.index;
  const total = srcIndex ? srcIndex.count : pos.count;

  for (let i = 0; i < total; i++) {
    const vi = srcIndex ? srcIndex.getX(i) : i;
    const x = pos.getX(vi);
    const y = pos.getY(vi);
    const z = pos.getZ(vi);
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let idx = map.get(key);
    if (idx === undefined) {
      idx = uniquePos.length / 3;
      map.set(key, idx);
      uniquePos.push(x, y, z);
    }
    indices.push(idx);
  }

  const welded = new THREE.BufferGeometry();
  welded.setAttribute('position', new THREE.Float32BufferAttribute(uniquePos, 3));
  welded.setIndex(indices);
  welded.computeVertexNormals();
  rawGeo.dispose?.();
  return welded;
}

export function buildOrganicSurfaceGeometry(THREE, lobes = [], detail = 3) {
  const GeoCtor = THREE.IcosahedronGeometry || THREE.SphereGeometry;
  const rawGeo = THREE.IcosahedronGeometry
    ? new GeoCtor(1, detail)
    : new GeoCtor(1, 20, 16);
  const pos = rawGeo.attributes.position;
  const v = new THREE.Vector3();
  const normLobes = (lobes.length ? lobes : [{ dir: [1, 0, 0], r: 1.0, sharp: 1.5 }]).map((lb) => ({
    dir: new THREE.Vector3(...(lb.dir || [1, 0, 0])).normalize(),
    r: Number.isFinite(lb.r) ? lb.r : 1.0,
    sharp: Number.isFinite(lb.sharp) ? lb.sharp : 1.8
  }));

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 0;
    let wSum = 0;
    for (const lb of normLobes) {
      const dot = Math.max(-1, Math.min(1, v.dot(lb.dir)));
      const g = Math.exp(-lb.sharp * (1 - dot));
      r += lb.r * g;
      wSum += g;
    }
    const baseR = (r / Math.max(0.25, wSum)) * 0.90 + 0.30;
    // FBM 2 oitavas suave estilo mapa Cryo-EM 12 Å (ChimeraX)
    const oct1 = 0.048 * Math.sin(v.x * 6.7 + v.y * 5.1) * Math.cos(v.z * 6.2);
    const oct2 = 0.022 * Math.cos(v.x * 13.4 - v.z * 11.8) * Math.sin(v.y * 12.6);
    v.multiplyScalar(baseR + oct1 + oct2);
    pos.setXYZ(i, v.x, v.y, v.z);
  }

  const geo = weldAndComputeSmoothNormals(THREE, rawGeo);
  const wPos = geo.attributes.position;
  const wNorm = geo.attributes.normal;
  let rMin = Infinity;
  let rMax = -Infinity;
  const radii = new Float32Array(wPos.count);
  for (let i = 0; i < wPos.count; i++) {
    const rad = Math.hypot(wPos.getX(i), wPos.getY(i), wPos.getZ(i));
    radii[i] = rad;
    if (rad < rMin) rMin = rad;
    if (rad > rMax) rMax = rad;
  }
  const span = Math.max(1e-4, rMax - rMin);
  const rawCav = new Float32Array(wPos.count);
  let cavMin = Infinity;
  let cavMax = -Infinity;
  for (let i = 0; i < wPos.count; i++) {
    const px = wPos.getX(i);
    const py = wPos.getY(i);
    const pz = wPos.getZ(i);
    const invR = 1 / Math.max(1e-5, radii[i]);
    const ux = px * invR;
    const uy = py * invR;
    const uz = pz * invR;
    const nDotR = wNorm
      ? Math.max(0, Math.min(1, wNorm.getX(i) * ux + wNorm.getY(i) * uy + wNorm.getZ(i) * uz))
      : 0.8;
    const fbm = 0.048 * Math.sin(ux * 6.7 + uy * 5.1) * Math.cos(uz * 6.2)
      + 0.022 * Math.cos(ux * 13.4 - uz * 11.8) * Math.sin(uy * 12.6);
    const relief = Math.max(0, Math.min(1, (fbm + 0.07) / 0.14));
    const tRad = Math.max(0, Math.min(1, (radii[i] - rMin) / span));
    const c = nDotR * 0.45 + relief * 0.20 + tRad * 0.35;
    rawCav[i] = c;
    if (c < cavMin) cavMin = c;
    if (c > cavMax) cavMax = c;
  }
  const cavSpan = Math.max(1e-4, cavMax - cavMin);
  const colors = new Float32Array(wPos.count * 3);
  for (let i = 0; i < wPos.count; i++) {
    const t = Math.max(0, Math.min(1, (rawCav[i] - cavMin) / cavSpan));
    // AO de cavidade por curvatura real + relevo local + parcela radial normalizada [0.58..1.0]
    const shade = 0.58 + 0.42 * t;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

export function buildDashedBondsInstanced(THREE, pairs = [], mat, { radius = 0.032, dashes = 4 } = {}) {
  if (!pairs.length) return null;
  const segs = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (const [pA, pB] of pairs) {
    if (!pA || !pB) continue;
    const step = 1 / dashes;
    for (let s = 0; s < dashes; s++) {
      a.lerpVectors(pA, pB, s * step + step * 0.14);
      b.lerpVectors(pA, pB, s * step + step * 0.68);
      segs.push([a.clone(), b.clone()]);
    }
  }
  if (!segs.length) return null;
  const geo = getMolGeomPool(THREE).cylUnit;
  const inst = new THREE.InstancedMesh(geo, mat, segs.length);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < segs.length; i++) {
    placeCylinderMatrix(THREE, mtx, segs[i][0], segs[i][1], radius);
    inst.setMatrixAt(i, mtx);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}

export function buildPorphyrinHemeGroup(THREE, matBank, { boundO2 = true, detailLevel = 'intermediate' } = {}) {
  const grp = new THREE.Group();
  const isBasic = detailLevel === 'basic';

  if (isBasic) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.11, 10, 24), matBank.hbHeme);
    ring.rotation.x = Math.PI / 2;
    grp.add(ring);
  } else {
    const pyrGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.065, 5);
    const nGeo = new THREE.SphereGeometry(0.095, 12, 10);
    const brGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.36, 7);
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4;
      const pyr = new THREE.Mesh(pyrGeo, matBank.hbHeme);
      pyr.position.set(Math.cos(ang) * 0.50, 0, Math.sin(ang) * 0.50);
      pyr.rotation.y = -ang;
      grp.add(pyr);

      const nAtom = new THREE.Mesh(nGeo, matBank.basic);
      nAtom.position.set(Math.cos(ang) * 0.30, 0, Math.sin(ang) * 0.30);
      grp.add(nAtom);

      const midAng = ang + Math.PI / 4;
      const br = new THREE.Mesh(brGeo, matBank.hbHeme);
      br.position.set(Math.cos(midAng) * 0.60, 0, Math.sin(midAng) * 0.60);
      br.rotation.z = Math.PI / 2;
      br.rotation.y = -midAng + Math.PI / 2;
      grp.add(br);
    }
  }

  const fe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), matBank.hbIron);
  fe.userData = {
    pickable: true,
    pickMeta: {
      kind: 'heme',
      label: boundO2 ? 'Grupo Heme · Fe²⁺ ligado a O₂ (Estado R)' : 'Grupo Heme · Fe²⁺ desoxigenado (Estado T)',
      title: 'Grupo Heme (Protoporfirina IX + Fe²⁺)',
      subtitle: boundO2 ? 'Oxi-hemoglobina (Estado R · alta afinidade)' : 'Desoxi-hemoglobina (Estado T · baixa afinidade)',
      body: 'O átomo central de ferro (Fe²⁺) coordena 4 nitrogênios pirrólicos e liga reversivelmente o O₂ molecular.'
    }
  };
  grp.add(fe);

  if (boundO2) {
    const oGeo = new THREE.SphereGeometry(0.11, 14, 12);
    const o1 = new THREE.Mesh(oGeo, matBank.hbVal6);
    o1.position.set(0.05, 0.31, 0.04);
    const o2 = new THREE.Mesh(oGeo, matBank.hbVal6);
    o2.position.set(0.19, 0.44, 0.08);
    grp.add(o1, o2);
  }
  return grp;
}

export function addDnaBasePairVisuals(THREE, group, pairsData = [], matBank, { detailLevel = 'intermediate' } = {}) {
  if (!pairsData.length) return;
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const pool = getMolGeomPool(THREE);

  const baseColor = {
    A: new THREE.Color(pal.baseA || pal.basic),
    T: new THREE.Color(pal.baseT || pal.apolar),
    U: new THREE.Color(pal.baseU || pal.strandLag),
    C: new THREE.Color(pal.baseC || pal.success),
    G: new THREE.Color(pal.baseG || pal.acid)
  };
  const pamColor = new THREE.Color('#fbbf24');
  const mutColor = new THREE.Color(pal.danger);

  const plateMat = matBank.basePlate || new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.06,
    ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.62, clearcoatRoughness: 0.18 } : {})
  });

  const mids = pairsData.map((pd) => (pd?.pA && pd?.pB
    ? new THREE.Vector3().addVectors(pd.pA, pd.pB).multiplyScalar(0.5)
    : null));

  const purPlates = [];
  const pyrPlates = [];
  const hbSegs = [];
  const phosphates = [];
  const basisMtx = new THREE.Matrix4();

  for (let idx = 0; idx < pairsData.length; idx++) {
    const pd = pairsData[idx];
    const { pA, pB, b1 = 'A', b2 = 'T', isPam = false, isMut = false } = pd;
    if (!pA || !pB) continue;
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const dist = dir.length();
    if (!Number.isFinite(dist) || dist < 0.1) continue;
    dir.normalize();

    // Eixo local da hélice derivado dos pares adjacentes (funciona em qualquer orientação 3D)
    const prevMid = idx > 0 ? mids[idx - 1] : null;
    const nextMid = idx + 1 < mids.length ? mids[idx + 1] : null;
    let helixAxis = null;
    if (prevMid && nextMid) helixAxis = new THREE.Vector3().subVectors(nextMid, prevMid);
    else if (nextMid && mids[idx]) helixAxis = new THREE.Vector3().subVectors(nextMid, mids[idx]);
    else if (prevMid && mids[idx]) helixAxis = new THREE.Vector3().subVectors(mids[idx], prevMid);
    if (!helixAxis || helixAxis.lengthSq() < 1e-5) helixAxis = new THREE.Vector3(1, 0, 0);
    else helixAxis.normalize();

    const perp = new THREE.Vector3().crossVectors(dir, helixAxis);
    if (perp.lengthSq() < 1e-4) perp.crossVectors(dir, new THREE.Vector3(0, 1, 0));
    if (perp.lengthSq() < 1e-4) perp.set(0, 0, 1);
    perp.normalize();
    const plateNormal = new THREE.Vector3().crossVectors(perp, dir).normalize();
    basisMtx.makeBasis(dir, plateNormal, perp);
    const quat = new THREE.Quaternion().setFromRotationMatrix(basisMtx);

    const isPur1 = b1 === 'A' || b1 === 'G';
    const split = isBasic ? 0.50 : (isPur1 ? 0.58 : 0.42);
    const mid = new THREE.Vector3().lerpVectors(pA, pB, split);

    const len1 = Math.max(0.14, pA.distanceTo(mid) - (isBasic ? 0.04 : 0.10));
    const len2 = Math.max(0.14, pB.distanceTo(mid) - (isBasic ? 0.04 : 0.10));
    const c1 = isMut ? mutColor : (isPam ? pamColor : (baseColor[b1] || baseColor.A));
    const c2 = isMut ? mutColor : (isPam ? pamColor : (baseColor[b2] || baseColor.T));

    const item1 = {
      pos: new THREE.Vector3().addVectors(pA, mid).multiplyScalar(0.5),
      quat,
      scale: new THREE.Vector3(len1, isPur1 ? 0.12 : 0.10, isBasic ? 0.20 : (isPur1 ? 0.36 : 0.26)),
      color: c1
    };
    const item2 = {
      pos: new THREE.Vector3().addVectors(pB, mid).multiplyScalar(0.5),
      quat,
      scale: new THREE.Vector3(len2, !isPur1 ? 0.12 : 0.10, isBasic ? 0.20 : (!isPur1 ? 0.36 : 0.26)),
      color: c2
    };
    if (isPur1) { purPlates.push(item1); pyrPlates.push(item2); }
    else { pyrPlates.push(item1); purPlates.push(item2); }

    if (!isBasic) {
      const hbCount = (b1 === 'G' || b1 === 'C') ? 3 : 2;
      for (let h = 0; h < hbCount; h++) {
        const off = (h - (hbCount - 1) / 2) * 0.088;
        const hA = mid.clone().addScaledVector(dir, -0.09).addScaledVector(perp, off);
        const hB = mid.clone().addScaledVector(dir, 0.09).addScaledVector(perp, off);
        hbSegs.push([hA, hB]);
      }
    }

    if (isAdv && idx + 1 < pairsData.length) {
      const nxt = pairsData[idx + 1];
      if (nxt?.pA && nxt?.pB && pA.distanceTo(nxt.pA) < 1.35) {
        phosphates.push(new THREE.Vector3().addVectors(pA, nxt.pA).multiplyScalar(0.5));
        phosphates.push(new THREE.Vector3().addVectors(pB, nxt.pB).multiplyScalar(0.5));
      }
    }
  }

  const mtx = new THREE.Matrix4();
  const addPlates = (list, geo) => {
    if (!list.length) return;
    const inst = new THREE.InstancedMesh(geo, plateMat, list.length);
    for (let i = 0; i < list.length; i++) {
      const pl = list[i];
      mtx.compose(pl.pos, pl.quat, pl.scale);
      inst.setMatrixAt(i, mtx);
      inst.setColorAt(i, pl.color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  };
  addPlates(purPlates, pool.purinePlate);
  addPlates(pyrPlates, pool.pyrimidinePlate);

  if (hbSegs.length) {
    const hbInst = new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, hbSegs.length);
    for (let i = 0; i < hbSegs.length; i++) {
      placeCylinderMatrix(THREE, mtx, hbSegs[i][0], hbSegs[i][1], 0.022);
      hbInst.setMatrixAt(i, mtx);
    }
    hbInst.instanceMatrix.needsUpdate = true;
    group.add(hbInst);
  }

  if (phosphates.length) {
    const poInst = new THREE.InstancedMesh(pool.sphereLow, matBank.phosphate, phosphates.length);
    const qId = new THREE.Quaternion();
    const sc = new THREE.Vector3(0.105, 0.105, 0.105);
    const poMeta = {
      kind: 'phosphate',
      label: "Grupo Fosfato (PO₄⁻) · ligação fosfodiéster 3'→5'",
      title: 'Grupo Fosfato (PO₄⁻)',
      subtitle: "Esqueleto açúcar-fosfato (carga negativa)",
      body: "Une o carbono 3' de uma desoxirribose ao carbono 5' da seguinte por ligação fosfodiéster covalente."
    };
    for (let i = 0; i < phosphates.length; i++) {
      mtx.compose(phosphates[i], qId, sc);
      poInst.setMatrixAt(i, mtx);
    }
    poInst.instanceMatrix.needsUpdate = true;
    poInst.userData = { pickable: true, pickMeta: poMeta };
    group.add(poInst);
  }
}

export function buildTrnaLShape(THREE, mat, { accentMat = mat, baseMats = null, detailLevel = 'intermediate', scale = 1 } = {}) {
  const grp = new THREE.Group();
  const isBasic = detailLevel === 'basic';
  // Haste do anticódon (vertical) + cotovelo D/TψC + haste aceitadora 3'-CCA (~90°)
  const pts = [
    new THREE.Vector3(0, -0.60, 0),
    new THREE.Vector3(0, -0.02, 0.08),
    new THREE.Vector3(0.05, 0.48, 0.06),
    new THREE.Vector3(0.42, 0.64, -0.02),
    new THREE.Vector3(0.76, 0.74, 0)
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, isBasic ? 14 : 26, 0.125, 9, false), mat));

  // Braço complementar formando dupla-hélice local no L-shape
  const innerPts = [
    new THREE.Vector3(0.14, -0.44, -0.04),
    new THREE.Vector3(0.16, 0.16, 0.02),
    new THREE.Vector3(0.24, 0.44, 0.04),
    new THREE.Vector3(0.56, 0.56, -0.02)
  ];
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(innerPts), isBasic ? 10 : 18, 0.075, 7, false), accentMat));

  if (!isBasic) {
    // Cotovelo D/TψC + haste 3'-CCA
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), accentMat);
    elbow.position.set(-0.06, 0.46, 0.13);
    grp.add(elbow);
    const cca = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.20, 8), accentMat);
    cca.position.set(0.84, 0.78, 0);
    cca.rotation.z = -1.15;
    grp.add(cca);
    // 3 placas das bases do anticódon na ponta inferior voltadas ao códon do mRNA
    const bGeo = THREE.BoxGeometry ? new THREE.BoxGeometry(0.13, 0.22, 0.15) : new THREE.CylinderGeometry(0.055, 0.055, 0.22, 6);
    for (let k = -1; k <= 1; k++) {
      const bMat = Array.isArray(baseMats) ? (baseMats[k + 1] || accentMat) : accentMat;
      const b = new THREE.Mesh(bGeo, bMat);
      b.position.set(k * 0.24, -0.70, 0);
      grp.add(b);
    }
  }
  grp.scale.setScalar(scale);
  return grp;
}

/**
 * Bicamada fosfolipídica 3D procedural via InstancedMesh (cabeças polares + caudas hidrofóbicas duplas)
 * com abertura circular central opcional para canais transmembrana (ex.: CFTR).
 */
export function buildLipidBilayerInstanced(THREE, matBank, {
  width = 8.4,
  depth = 4.6,
  holeRadius = 1.35,
  yCenter = 0,
  detailLevel = 'intermediate'
} = {}) {
  const grp = new THREE.Group();
  const pool = getMolGeomPool(THREE);
  const isBasic = detailLevel === 'basic';
  const step = isBasic ? 0.78 : 0.56;
  const heads = [];
  const tails = [];
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  for (let x = -halfW; x <= halfW + 1e-4; x += step) {
    for (let z = -halfD; z <= halfD + 1e-4; z += step) {
      if (Math.hypot(x, z) < holeRadius) continue;
      const jitter = Math.sin(x * 3.1 + z * 2.7) * 0.05;
      heads.push(new THREE.Vector3(x, yCenter + 0.78 + jitter, z));
      heads.push(new THREE.Vector3(x, yCenter - 0.78 + jitter, z));
      if (!isBasic) {
        tails.push([new THREE.Vector3(x - 0.07, yCenter + 0.68 + jitter, z), new THREE.Vector3(x - 0.05, yCenter + 0.06, z)]);
        tails.push([new THREE.Vector3(x + 0.07, yCenter + 0.68 + jitter, z), new THREE.Vector3(x + 0.05, yCenter + 0.06, z)]);
        tails.push([new THREE.Vector3(x - 0.07, yCenter - 0.68 + jitter, z), new THREE.Vector3(x - 0.05, yCenter - 0.06, z)]);
        tails.push([new THREE.Vector3(x + 0.07, yCenter - 0.68 + jitter, z), new THREE.Vector3(x + 0.05, yCenter - 0.06, z)]);
      }
    }
  }

  const mtx = new THREE.Matrix4();
  const qId = new THREE.Quaternion();
  const hSc = new THREE.Vector3(0.20, 0.20, 0.20);
  if (heads.length) {
    const hInst = new THREE.InstancedMesh(pool.sphereLow, matBank.polar, heads.length);
    for (let i = 0; i < heads.length; i++) {
      mtx.compose(heads[i], qId, hSc);
      hInst.setMatrixAt(i, mtx);
    }
    hInst.instanceMatrix.needsUpdate = true;
    hInst.userData = {
      pickable: true,
      pickMeta: {
        kind: 'bilayer',
        label: 'Bicamada Fosfolipídica (cabeças polares + caudas apolares)',
        title: 'Membrana Plasmática (Bicamada)',
        subtitle: 'Barreira hidrofóbica seletiva',
        body: 'Cabeças fosfato hidrofílicas voltadas aos meios aquosos e caudas lipídicas apolares voltadas ao interior da membrana.'
      }
    };
    grp.add(hInst);
  }
  if (tails.length) {
    const tInst = new THREE.InstancedMesh(pool.cylUnit, matBank.apolar, tails.length);
    for (let i = 0; i < tails.length; i++) {
      placeCylinderMatrix(THREE, mtx, tails[i][0], tails[i][1], 0.036);
      tInst.setMatrixAt(i, mtx);
    }
    tInst.instanceMatrix.needsUpdate = true;
    grp.add(tInst);
  }
  return grp;
}
