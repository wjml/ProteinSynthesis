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

  // Top face (y = +0.5, fan from center 0)
  const topCenterIdx = 0;
  positions.push(0, halfY, 0);
  for (let i = 0; i < n; i++) {
    positions.push(polyXZ[i][0], halfY, polyXZ[i][1]);
  }
  for (let i = 0; i < n; i++) {
    const a = 1 + i;
    const b = 1 + ((i + 1) % n);
    indices.push(topCenterIdx, b, a);
  }

  // Bottom face (y = -0.5)
  const botCenterIdx = positions.length / 3;
  positions.push(0, -halfY, 0);
  const botRingStart = botCenterIdx + 1;
  for (let i = 0; i < n; i++) {
    positions.push(polyXZ[i][0], -halfY, polyXZ[i][1]);
  }
  for (let i = 0; i < n; i++) {
    const a = botRingStart + i;
    const b = botRingStart + ((i + 1) % n);
    indices.push(botCenterIdx, a, b);
  }

  // Side quads (duplicated vertices for crisp prism bevel normals)
  for (let i = 0; i < n; i++) {
    const p0 = polyXZ[i];
    const p1 = polyXZ[(i + 1) % n];
    const base = positions.length / 3;
    positions.push(
      p0[0], halfY, p0[1],
      p1[0], halfY, p1[1],
      p1[0], -halfY, p1[1],
      p0[0], -halfY, p0[1]
    );
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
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
    sphereLow: mark(new THREE.SphereGeometry(1, 10, 8)),
    sphereMed: mark(new THREE.SphereGeometry(1, 14, 12)),
    cylUnit: mark(new THREE.CylinderGeometry(1, 1, 1, 7)),
    hexRing: mark(new THREE.CylinderGeometry(1, 1, 1, 6)),
    purinePlate: buildExtrudedPolygonPrism(THREE, PURINE_POLY),
    pyrimidinePlate: buildExtrudedPolygonPrism(THREE, PYRIMIDINE_POLY)
  };
  poolByThree.set(THREE, pool);
  return pool;
}
