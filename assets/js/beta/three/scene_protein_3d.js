/**
 * assets/js/beta/three/scene_protein_3d.js
 * Construtor de cenas Three.js 3D para os 4 Níveis Estruturais Polipeptídicos:
 * - 1ª Primária (ligações peptídicas planares + cadeias laterais)
 * - 2ª Secundária (α-hélice ribbon + pontes H i→i+4, folhas-β paralelas/antiparalelas)
 * - 3ª Terciária (glóbulo enovelado + desnaturação térmica Browniana de Anfinsen + pontes S–S)
 * - 4ª Quaternária (Hemoglobina α₂β₂ HbA/HbS com polimerização de fibra, Colágeno tripla-hélice, Insulina A+B)
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function computeResiduePositions(THREE, { residues, ss, level, progress, betaMode, nativePct }) {
  const n = Math.max(1, residues.length);
  const pts = [];
  const unfold = 1 - clamp(nativePct / 100, 0, 1);

  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    let x = 0;
    let y = 0;
    let z = 0;

    if (level === 1 || progress < 50) {
      // 1ª Primária: zig-zag trans planar estendido (N→C)
      const span = Math.min(14, n * 0.85);
      x = (t - 0.5) * span;
      y = (i % 2 === 0 ? 0.42 : -0.42);
      z = Math.sin(i * 0.65) * 0.22;
    } else if (level === 2 || progress < 150) {
      const state = ss?.states?.[i] || (i % 9 < 5 ? 'H' : 'E');
      if (state === 'E') {
        // Folha-β pregueada (2-3 fitas)
        const strandLen = Math.max(4, Math.ceil(n / 3));
        const strandIdx = Math.floor(i / strandLen);
        const posInStrand = i % strandLen;
        const dir = betaMode === 'para' ? 1 : (strandIdx % 2 === 0 ? 1 : -1);
        const frac = strandLen > 1 ? posInStrand / (strandLen - 1) : 0;
        x = (dir > 0 ? frac - 0.5 : 0.5 - frac) * 7.2;
        y = (strandIdx - 1) * 1.85 + (posInStrand % 2 === 0 ? 0.24 : -0.24);
        z = (posInStrand % 2 === 0 ? 0.35 : -0.35);
      } else {
        // α-hélice canônica (3.6 res/volta, passo axial)
        const angle = i * ((2 * Math.PI) / 3.6);
        const span = Math.min(11, n * 0.52);
        x = (t - 0.5) * span;
        y = Math.cos(angle) * 1.15;
        z = Math.sin(angle) * 1.15;
      }
    } else {
      // 3ª Terciária: glóbulo compacto interpolado com random coil (desnaturação Anfinsen)
      const phi = i * 2.399963; // ângulo áureo
      const rGlob = 2.6 * Math.cbrt((i + 1) / n) + 0.55;
      const gx = Math.cos(phi) * rGlob * Math.sin(t * Math.PI * 0.85 + 0.22);
      const gy = (t - 0.5) * 4.4 + Math.sin(phi * 1.7) * 0.85;
      const gz = Math.sin(phi) * rGlob * Math.sin(t * Math.PI * 0.85 + 0.22);

      // Random coil estendido quando desnaturado
      const cx = (t - 0.5) * Math.min(13, n * 0.72);
      const cy = Math.sin(i * 0.9) * 1.35;
      const cz = Math.cos(i * 0.7) * 1.15;

      x = gx * (1 - unfold) + cx * unfold;
      y = gy * (1 - unfold) + cy * unfold;
      z = gz * (1 - unfold) + cz * unfold;
    }
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

function addRibbonTube(THREE, group, points, radius, material, tubularSegs = 64) {
  if (points.length < 2) return;
  const curve = new THREE.CatmullRomCurve3(points);
  const geom = new THREE.TubeGeometry(curve, Math.max(16, tubularSegs), radius, 10, false);
  const mesh = new THREE.Mesh(geom, material);
  group.add(mesh);
}

function addQuaternaryPreset(THREE, group, { model, hasDtt, allostericT = 1, repr }, matBank) {
  const kind = model?.quaternaryKind || model?.key || 'workbench';

  if (kind === 'collagen') {
    // Tripla-hélice de Colágeno Tipo I (3 cadeias α entrelaçadas)
    const steps = 42;
    const len = 11.5;
    for (let c = 0; c < 3; c++) {
      const phase = (c * 2 * Math.PI) / 3;
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const superAngle = t * Math.PI * 4.5 + phase;
        const localAngle = t * Math.PI * 14 + phase;
        const x = (t - 0.5) * len;
        const y = Math.cos(superAngle) * 0.72 + Math.cos(localAngle) * 0.16;
        const z = Math.sin(superAngle) * 0.72 + Math.sin(localAngle) * 0.16;
        pts.push(new THREE.Vector3(x, y, z));
      }
      addRibbonTube(THREE, group, pts, repr === 'backbone' ? 0.14 : 0.24, matBank.chains[c % matBank.chains.length], 96);
    }
    return;
  }

  if (kind === 'insulin') {
    // Cadeia A (21 aa) e Cadeia B (30 aa) + 2 pontes dissulfeto intercadeia
    const chainA = [];
    const chainB = [];
    for (let i = 0; i < 21; i++) {
      const t = i / 20;
      const ang = i * 1.4;
      chainA.push(new THREE.Vector3((t - 0.5) * 6.8, 1.35 + Math.cos(ang) * 0.55, Math.sin(ang) * 0.55));
    }
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      const ang = i * 1.5;
      chainB.push(new THREE.Vector3((t - 0.5) * 8.4, -1.25 + Math.cos(ang) * 0.68, Math.sin(ang) * 0.68));
    }
    addRibbonTube(THREE, group, chainA, 0.22, matBank.chains[0], 64);
    addRibbonTube(THREE, group, chainB, 0.24, matBank.chains[1], 76);

    if (!hasDtt) {
      const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
      const pairs = [[chainA[6], chainB[6]], [chainA[19], chainB[18]], [chainA[5], chainA[10]]];
      for (const [p1, p2] of pairs) {
        const m = new THREE.Mesh(cylGeo, matBank.disulfide);
        const mtx = new THREE.Matrix4();
        placeCylinderMatrix(THREE, mtx, p1, p2, 0.09);
        m.applyMatrix4(mtx);
        group.add(m);
      }
    }
    return;
  }

  if (kind === 'hemoglobin' || kind === 'hba' || kind === 'hbs') {
    const isSickle = Boolean(model?.isSickleMode);
    const shiftT = clamp(allostericT, 0, 1);
    const subOffsets = [
      { label: 'α₁', pos: [-2.1, 1.45, 0.9], mat: matBank.chains[0] },
      { label: 'α₂', pos: [2.1, -1.45, 0.9], mat: matBank.chains[1] },
      { label: 'β₁', pos: [2.1, 1.45, -0.9], mat: matBank.chains[2] },
      { label: 'β₂', pos: [-2.1, -1.45, -0.9], mat: matBank.chains[3] }
    ];
    const hemeGeo = new THREE.TorusGeometry(0.55, 0.12, 10, 24);
    const ironGeo = new THREE.SphereGeometry(0.22, 14, 14);
    const valGeo = new THREE.SphereGeometry(0.36, 16, 16);

    const buildTetramer = (centerX, centerY, centerZ, rotY = 0) => {
      const tet = new THREE.Group();
      tet.position.set(centerX, centerY, centerZ);
      tet.rotation.y = rotY;
      subOffsets.forEach((s, si) => {
        const pts = [];
        for (let k = 0; k < 22; k++) {
          const u = k / 21;
          const a = k * 1.85 + si;
          pts.push(new THREE.Vector3(
            s.pos[0] + Math.cos(a) * (0.95 + Math.sin(u * Math.PI) * 0.45),
            s.pos[1] + (u - 0.5) * 2.1,
            s.pos[2] + Math.sin(a) * (0.95 + Math.sin(u * Math.PI) * 0.45)
          ));
        }
        addRibbonTube(THREE, tet, pts, 0.22, s.mat, 48);
        const heme = new THREE.Mesh(hemeGeo, matBank.hbHeme);
        heme.position.set(s.pos[0] * 0.85, s.pos[1] * 0.85, s.pos[2] * 0.85);
        heme.rotation.set(si * 0.7, si * 0.5, 0);
        tet.add(heme);
        const fe = new THREE.Mesh(ironGeo, matBank.hbIron);
        fe.position.copy(heme.position);
        tet.add(fe);

        // Destaque Val6 hidrofóbico nas subunidades β sob HbS
        if (isSickle && si >= 2) {
          const v6 = new THREE.Mesh(valGeo, matBank.hbVal6);
          v6.position.set(s.pos[0] * 1.32, s.pos[1] * 0.92, s.pos[2] * 1.15);
          tet.add(v6);
        }
      });
      return tet;
    };

    group.add(buildTetramer(0, 0, 0, 0));
    // Polimerização em fibra helicoidal de desoxi-HbS (estado T)
    if (isSickle && shiftT > 0.25) {
      const copies = shiftT > 0.65 ? [-1, 1] : [1];
      for (const side of copies) {
        const neighbor = buildTetramer(side * (6.2 - shiftT * 0.7), side * 0.35, 0, side * 0.42);
        neighbor.scale.setScalar(0.84);
        group.add(neighbor);
      }
    }
    return;
  }

  // Fallback quaternário para proteína da Bancada (dímero simétrico)
  const res = model?.residues || [];
  const basePts = computeResiduePositions(THREE, { residues: res, ss: null, level: 3, progress: 200, betaMode: 'anti', nativePct: 100 });
  const subA = basePts.map((p) => p.clone().add(new THREE.Vector3(-2.1, 0, 0)));
  const subB = basePts.map((p) => p.clone().multiply(new THREE.Vector3(-1, 1, -1)).add(new THREE.Vector3(2.1, 0, 0)));
  addRibbonTube(THREE, group, subA, 0.22, matBank.chains[0], 56);
  addRibbonTube(THREE, group, subB, 0.22, matBank.chains[1], 56);
}

export function buildProtein3dScene(THREE, opts, matBank) {
  const {
    model,
    ss,
    forces,
    level = 1,
    progress = 0,
    betaMode = 'anti',
    hasDtt = false,
    allostericT = 1,
    repr = 'cartoon',
    colorMode = 'chem'
  } = opts || {};

  const group = new THREE.Group();
  const residues = model?.residues?.length ? model.residues : [{ aa: 'M', name: 'Metionina', type: 'Apolar', mw: 149 }];

  if (level === 4 || progress >= 250) {
    addQuaternaryPreset(THREE, group, { model, hasDtt, allostericT, repr }, matBank);
    return group;
  }

  const nativePct = level === 3 ? (forces?.nativePct ?? 100) : 100;
  const pts = computeResiduePositions(THREE, { residues, ss, level, progress, betaMode, nativePct });
  group.userData.basePoints = pts.map((p) => p.clone());
  group.userData.residueMeshes = [];

  // 1. Tubo / Ribbon do backbone
  if (repr !== 'cpk' && pts.length >= 2) {
    const tubeMat = colorMode === 'chain'
      ? matBank.chains[0]
      : (level === 2 ? matBank.helix : matBank.backbone);
    const tubeRadius = repr === 'backbone' ? 0.11 : (level === 1 ? 0.13 : 0.20);
    addRibbonTube(THREE, group, pts, tubeRadius, tubeMat, Math.min(160, Math.max(24, pts.length * 4)));
  }

  // 2. Esferas Cα clicáveis + cadeias laterais no nível 1 / CPK
  const sphereGeo = new THREE.SphereGeometry(repr === 'cpk' ? 0.52 : (level === 1 ? 0.34 : 0.24), 16, 14);
  const stubGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.55, 8);
  const resGroup = new THREE.Group();
  group.add(resGroup);

  pts.forEach((p, idx) => {
    const r = residues[idx] || {};
    let mat = matBank.chemForType(r.type);
    if (colorMode === 'chain') mat = matBank.chains[0];
    else if (colorMode === 'plddt') mat = matBank.plddtForScore(level === 3 ? nativePct : 92);
    if (idx === 0 && level === 1) mat = matBank.nTerm;
    else if (idx === pts.length - 1 && level === 1) mat = matBank.cTerm;

    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.position.copy(p);
    mesh.userData = {
      pickable: true,
      basePos: p.clone(),
      pickMeta: {
        kind: 'residue',
        resIdx: idx,
        label: `${r.aa || '?'} #${idx + 1} · ${r.name || r.aa || ''} (${r.type || 'Apolar'})`
      }
    };
    resGroup.add(mesh);
    group.userData.residueMeshes.push(mesh);

    if (level === 1 || repr === 'cpk') {
      const side = new THREE.Mesh(stubGeo, mat);
      const dirY = idx % 2 === 0 ? 0.42 : -0.42;
      side.position.set(p.x, p.y + dirY, p.z);
      resGroup.add(side);
    }
  });

  // 3. Pontes de Hidrogênio no nível 2 (i → i+4 em α-hélice ou inter-fitas em β)
  if (level === 2 && pts.length >= 5) {
    const hbCoords = [];
    for (let i = 0; i + 4 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 4];
      if (a.distanceTo(b) < 3.6) {
        hbCoords.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
    if (hbCoords.length >= 6) {
      const hbGeo = new THREE.BufferGeometry();
      hbGeo.setAttribute('position', new THREE.Float32BufferAttribute(hbCoords, 3));
      group.add(new THREE.LineSegments(hbGeo, matBank.hbond));
    }
  }

  // 4. Pontes dissulfeto Cys–S–S–Cys no nível 3 (rompem com DTT)
  if (level === 3 && !hasDtt) {
    const cysIdx = [];
    residues.forEach((r, i) => { if (r?.aa === 'C') cysIdx.push(i); });
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
    for (let k = 0; k + 1 < cysIdx.length; k += 2) {
      const p1 = pts[cysIdx[k]];
      const p2 = pts[cysIdx[k + 1]];
      if (p1 && p2) {
        const bond = new THREE.Mesh(cylGeo, matBank.disulfide);
        const mtx = new THREE.Matrix4();
        placeCylinderMatrix(THREE, mtx, p1, p2, 0.08);
        bond.applyMatrix4(mtx);
        group.add(bond);
      }
    }
  }

  return group;
}

export function updateThermalVibration(group, phase, tempC) {
  const meshes = group?.userData?.residueMeshes;
  if (!meshes || !meshes.length || tempC <= 42) return;
  const amp = clamp((tempC - 42) / 53, 0, 1) * 0.28;
  for (let i = 0; i < meshes.length; i++) {
    const m = meshes[i];
    const base = m.userData?.basePos;
    if (!base) continue;
    m.position.set(
      base.x + Math.sin(phase * 3.1 + i * 1.7) * amp,
      base.y + Math.cos(phase * 2.7 + i * 2.3) * amp,
      base.z + Math.sin(phase * 2.3 + i * 1.1) * amp
    );
  }
}
