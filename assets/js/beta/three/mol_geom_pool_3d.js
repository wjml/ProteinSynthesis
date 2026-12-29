/**
 * assets/js/beta/three/mol_geom_pool_3d.js
 * Pool compartilhado de geometrias moleculares unitárias (userData.pooled = true).
 * Protegidas contra dispose prematuro em disposeObject3dTree; zero ExtrudeGeometry no vendor.
 */

const poolByThree = new WeakMap();

function buildExtrudedPolygonPrism(THREE, polyXZ) {
  const n = polyXZ.length;
  const positions = [];
  const indices = [];
  const halfY = 0.5;
  const bevY = 0.38;
  const bevS = 0.88;

  // Top cap (y = +0.50, scaled 0.88 for 12% specular bevel)
  const topCenterIdx = 0;
  positions.push(0, halfY, 0);
  for (let i = 0; i < n; i++) {
    positions.push(polyXZ[i][0] * bevS, halfY, polyXZ[i][1] * bevS);
  }
  for (let i = 0; i < n; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % n);
    indices.push(topCenterIdx, b, a);
  }

  // Bottom cap (y = -0.50, scaled 0.88)
  const botCenterIdx = positions.length / 3;
  positions.push(0, -halfY, 0);
  const botRingStart = botCenterIdx + 1;
  for (let i = 0; i < n; i++) {
    positions.push(polyXZ[i][0] * bevS, -halfY, polyXZ[i][1] * bevS);
  }
  for (let i = 0; i < n; i++) {
    const a = botRingStart + i;
    const b = botRingStart + ((i + 1) % n);
    indices.push(botCenterIdx, a, b);
  }

  const pushQuad = (a0, a1, b1, b0) => {
    const base = positions.length / 3;
    positions.push(a0[0], a0[1], a0[2], a1[0], a1[1], a1[2], b1[0], b1[1], b1[2], b0[0], b0[1], b0[2]);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // Top bevel (~45°), vertical wall, and bottom bevel (~45°)
  for (let i = 0; i < n; i++) {
    const p0 = polyXZ[i];
    const p1 = polyXZ[(i + 1) % n];
    const t0 = [p0[0] * bevS, halfY, p0[1] * bevS];
    const t1 = [p1[0] * bevS, halfY, p1[1] * bevS];
    const u0 = [p0[0], bevY, p0[1]];
    const u1 = [p1[0], bevY, p1[1]];
    const d0 = [p0[0], -bevY, p0[1]];
    const d1 = [p1[0], -bevY, p1[1]];
    const b0 = [p0[0] * bevS, -halfY, p0[1] * bevS];
    const b1 = [p1[0] * bevS, -halfY, p1[1] * bevS];
    pushQuad(t0, t1, u1, u0);
    pushQuad(u0, u1, d1, d0);
    pushQuad(d0, d1, b1, b0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.pooled = true;
  return geo;
}

const PYRIMIDINE_POLY = [
  [-0.50, 0.00],
  [-0.25, -0.46],
  [0.25, -0.46],
  [0.50, 0.00],
  [0.25, 0.46],
  [-0.25, 0.46]
];

// Anel bicíclico fundido (6 + 5 membros) para Purinas (A, G)
const PURINE_POLY = [
  [-0.50, -0.22],
  [-0.26, -0.48],
  [0.06, -0.44],
  [0.22, -0.32],
  [0.50, -0.22],
  [0.50, 0.22],
  [0.22, 0.32],
  [0.06, 0.44],
  [-0.26, 0.48],
  [-0.50, 0.22]
];

export function getMolGeomPool(THREE) {
  let pool = poolByThree.get(THREE);
  if (pool) return pool;
  const mark = (g) => { g.userData.pooled = true; return g; };
  pool = {
    sphereLow: mark(new THREE.SphereGeometry(1, 14, 10)),
    sphereMed: mark(new THREE.SphereGeometry(1, 20, 14)),
    cylUnit: mark(new THREE.CylinderGeometry(1, 1, 1, 10)),
    hexRing: mark(new THREE.CylinderGeometry(1, 1, 1, 6)),
    purinePlate: buildExtrudedPolygonPrism(THREE, PURINE_POLY),
    pyrimidinePlate: buildExtrudedPolygonPrism(THREE, PYRIMIDINE_POLY)
  };
  poolByThree.set(THREE, pool);
  return pool;
}
