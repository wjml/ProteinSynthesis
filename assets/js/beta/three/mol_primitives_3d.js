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

export function buildBishopRibbonGeometry(THREE, pts, styles, radialSegs = 12) {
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
  const n0 = new THREE.Vector3(0, 1, 0);
  if (Math.abs(n0.dot(tangents[0])) > 0.92) n0.set(1, 0, 0);
  n0.sub(tangents[0].clone().multiplyScalar(n0.dot(tangents[0]))).normalize();
  normals[0] = n0;

  const q = new THREE.Quaternion();
  for (let i = 1; i < n; i++) {
    q.setFromUnitVectors(tangents[i - 1], tangents[i]);
    normals[i] = normals[i - 1].clone().applyQuaternion(q).normalize();
  }

  const positions = [];
  const colors = [];
  const indices = [];
  const ring = radialSegs + 1;
  const B = new THREE.Vector3();
  const fallbackCol = new THREE.Color('#0f766e');

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const T = tangents[i];
    const N = normals[i];
    B.crossVectors(T, N).normalize();
    const st = styles[i] || styles[styles.length - 1] || {};
    const w = Number.isFinite(st.w) ? st.w : 0.16;
    const h = Number.isFinite(st.h) ? st.h : 0.16;
    const flat = Boolean(st.flat);
    const col = st.color || fallbackCol;

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = flat ? Math.sign(ca) * Math.pow(Math.abs(ca), 0.48) * w : ca * w;
      const sy = flat ? Math.sign(sa) * Math.pow(Math.abs(sa), 0.48) * h : sa * h;
      positions.push(
        p.x + N.x * sx + B.x * sy,
        p.y + N.y * sx + B.y * sy,
        p.z + N.z * sx + B.z * sy
      );
      colors.push(col.r, col.g, col.b);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      const c = (i + 1) * ring + j + 1;
      const d = i * ring + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildOrganicSurfaceGeometry(THREE, lobes = [], detail = 3) {
  const GeoCtor = THREE.IcosahedronGeometry || THREE.SphereGeometry;
  const geo = THREE.IcosahedronGeometry
    ? new GeoCtor(1, detail)
    : new GeoCtor(1, 20, 16);
  const pos = geo.attributes.position;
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
    const micro = 0.045 * Math.sin(v.x * 6.7 + v.y * 5.1) * Math.cos(v.z * 6.2);
    v.multiplyScalar(baseR + micro);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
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
  const geo = new THREE.CylinderGeometry(1, 1, 1, 7);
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

  const baseColor = {
    A: new THREE.Color(pal.basic),
    T: new THREE.Color(pal.apolar),
    U: new THREE.Color(pal.strandLag),
    C: new THREE.Color(pal.success),
    G: new THREE.Color(pal.acid)
  };
  const pamColor = new THREE.Color('#fbbf24');
  const mutColor = new THREE.Color(pal.danger);

  const plateGeo = THREE.BoxGeometry
    ? new THREE.BoxGeometry(1, 1, 1)
    : new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  const plateMat = new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.06,
    ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.62, clearcoatRoughness: 0.18 } : {})
  });

  const plates = [];
  const hbSegs = [];
  const phosphates = [];

  for (const pd of pairsData) {
    const { pA, pB, b1 = 'A', b2 = 'T', isPam = false, isMut = false } = pd;
    if (!pA || !pB) continue;
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const dist = dir.length();
    if (!Number.isFinite(dist) || dist < 0.1) continue;
    dir.normalize();

    const isPur1 = b1 === 'A' || b1 === 'G';
    const split = isBasic ? 0.50 : (isPur1 ? 0.58 : 0.42);
    const mid = new THREE.Vector3().lerpVectors(pA, pB, split);
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);

    const len1 = Math.max(0.14, pA.distanceTo(mid) - (isBasic ? 0.04 : 0.12));
    const len2 = Math.max(0.14, pB.distanceTo(mid) - (isBasic ? 0.04 : 0.12));
    const c1 = isMut ? mutColor : (isPam ? pamColor : (baseColor[b1] || baseColor.A));
    const c2 = isMut ? mutColor : (isPam ? pamColor : (baseColor[b2] || baseColor.T));

    plates.push({
      pos: new THREE.Vector3().addVectors(pA, mid).multiplyScalar(0.5),
      quat,
      scale: new THREE.Vector3(len1, isPur1 ? 0.12 : 0.10, isBasic ? 0.16 : (isPur1 ? 0.30 : 0.21)),
      color: c1
    });
    plates.push({
      pos: new THREE.Vector3().addVectors(pB, mid).multiplyScalar(0.5),
      quat,
      scale: new THREE.Vector3(len2, !isPur1 ? 0.12 : 0.10, isBasic ? 0.16 : (!isPur1 ? 0.30 : 0.21)),
      color: c2
    });

    if (!isBasic) {
      const hbCount = (b1 === 'G' || b1 === 'C') ? 3 : 2;
      const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(1, 0, 0));
      if (perp.lengthSq() < 0.01) perp.set(0, 0, 1);
      perp.normalize();
      for (let h = 0; h < hbCount; h++) {
        const off = (h - (hbCount - 1) / 2) * 0.085;
        const hA = mid.clone().addScaledVector(dir, -0.09).addScaledVector(perp, off);
        const hB = mid.clone().addScaledVector(dir, 0.09).addScaledVector(perp, off);
        hbSegs.push([hA, hB]);
      }
    }

    if (isAdv) {
      const radA = new THREE.Vector3(0, pA.y, pA.z);
      if (radA.lengthSq() > 0.01) phosphates.push(pA.clone().add(radA.normalize().multiplyScalar(0.15)));
      const radB = new THREE.Vector3(0, pB.y, pB.z);
      if (radB.lengthSq() > 0.01) phosphates.push(pB.clone().add(radB.normalize().multiplyScalar(0.15)));
    }
  }

  const mtx = new THREE.Matrix4();
  if (plates.length) {
    const inst = new THREE.InstancedMesh(plateGeo, plateMat, plates.length);
    for (let i = 0; i < plates.length; i++) {
      const pl = plates[i];
      mtx.compose(pl.pos, pl.quat, pl.scale);
      inst.setMatrixAt(i, mtx);
      inst.setColorAt(i, pl.color);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }

  if (hbSegs.length) {
    const hbGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
    const hbInst = new THREE.InstancedMesh(hbGeo, matBank.hbondSolid, hbSegs.length);
    for (let i = 0; i < hbSegs.length; i++) {
      placeCylinderMatrix(THREE, mtx, hbSegs[i][0], hbSegs[i][1], 0.022);
      hbInst.setMatrixAt(i, mtx);
    }
    hbInst.instanceMatrix.needsUpdate = true;
    group.add(hbInst);
  }

  if (phosphates.length) {
    const poGeo = new THREE.SphereGeometry(0.13, 10, 8);
    const poInst = new THREE.InstancedMesh(poGeo, matBank.phosphate, phosphates.length);
    for (let i = 0; i < phosphates.length; i++) {
      mtx.makeTranslation(phosphates[i].x, phosphates[i].y, phosphates[i].z);
      poInst.setMatrixAt(i, mtx);
    }
    poInst.instanceMatrix.needsUpdate = true;
    group.add(poInst);
  }
}

export function buildTrnaLShape(THREE, mat, { accentMat = mat, detailLevel = 'intermediate', scale = 1 } = {}) {
  const grp = new THREE.Group();
  const isBasic = detailLevel === 'basic';
  // Haste do anticódon (vertical) + cotovelo D/TψC + haste aceitadora 3'-CCA (em ~90°)
  const pts = [
    new THREE.Vector3(0, -0.58, 0),
    new THREE.Vector3(0, 0.05, 0.10),
    new THREE.Vector3(0.06, 0.48, 0.06),
    new THREE.Vector3(0.42, 0.62, -0.02),
    new THREE.Vector3(0.72, 0.72, 0)
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  grp.add(new THREE.Mesh(new THREE.TubeGeometry(curve, isBasic ? 14 : 24, 0.095, 8, false), mat));

  if (!isBasic) {
    // Cotovelo D/TψC
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), accentMat);
    elbow.position.set(-0.04, 0.46, 0.14);
    grp.add(elbow);
    // 3 bases do anticódon na ponta inferior
    const bGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.22, 6);
    for (let k = -1; k <= 1; k++) {
      const b = new THREE.Mesh(bGeo, accentMat);
      b.position.set(k * 0.12, -0.68, 0);
      grp.add(b);
    }
  }
  grp.scale.setScalar(scale);
  return grp;
}
