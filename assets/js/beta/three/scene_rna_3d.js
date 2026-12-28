/**
 * assets/js/beta/three/scene_rna_3d.js
 * Cena Three.js 3D editorial de Dobramento de RNA (Nussinov -> Multi-Stem A-RNA 3D) com LOD:
 * - Extrai stems contíguos reais (corrige colapso multi-stem/bulge!)
 * - Constrói hélices A-RNA (11 pb/volta, sulco assimétrico) e arcos 3D in-loco para alças/bulges
 * - Pontes de H diferenciadas (3 G≡C, 2 A=U, 2 wobble G·U) + melting térmico progressivo por `tempC`
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';

function parseDotBracketPairs(db = '') {
  const stack = [];
  const pairs = [];
  for (let i = 0; i < db.length; i++) {
    if (db[i] === '(') stack.push(i);
    else if (db[i] === ')' && stack.length) pairs.push([stack.pop(), i]);
  }
  return pairs;
}

function extractStems(validPairs) {
  const sorted = validPairs.slice().sort((a, b) => a[0] - b[0]);
  const stems = [];
  for (const [i, j] of sorted) {
    const last = stems[stems.length - 1];
    if (last) {
      const prev = last[last.length - 1];
      if (i === prev[0] + 1 && j === prev[1] - 1) {
        last.push([i, j]);
        continue;
      }
    }
    stems.push([[i, j]]);
  }
  return stems;
}

export function buildRna3dScene(THREE, opts = {}, matBank) {
  const {
    rna = 'GGCGUGGUUUCGCCACGCCUUUUUU',
    dotBracket = '',
    pairs = [],
    tempC = 37,
    detailLevel = 'intermediate'
  } = opts;

  const group = new THREE.Group();
  const seq = String(rna || '').toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '').slice(0, 80) || 'GGCGUGGUUUCGCCACGCCUUUUUU';
  const n = seq.length;
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const T = Number.isFinite(Number(tempC)) ? Number(tempC) : 37;

  const rawPairs = (Array.isArray(pairs) && pairs.length) ? pairs : parseDotBracketPairs(dotBracket);
  const partnerOf = new Int32Array(n).fill(-1);
  const validPairs = [];
  for (const p of rawPairs) {
    const a = Array.isArray(p) ? p[0] : p?.i;
    const b = Array.isArray(p) ? p[1] : p?.j;
    if (Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b < n && a < b) {
      partnerOf[a] = b;
      partnerOf[b] = a;
      validPairs.push([a, b]);
    }
  }

  // 1. Layout 3D multi-stem (A-RNA: 11 pb/volta, phaseGap = 2.15 rad)
  const stems = extractStems(validPairs);
  const pts = new Array(n).fill(null);
  const stemCount = Math.max(1, stems.length);

  stems.forEach((stem, sIdx) => {
    const spreadAngle = stemCount > 1 ? ((sIdx / (stemCount - 1)) - 0.5) * 1.15 : 0;
    const baseOffset = new THREE.Vector3(
      stemCount > 1 ? (sIdx - (stemCount - 1) * 0.5) * 2.8 : 0,
      -1.2,
      (sIdx % 2 === 0 ? 1 : -1) * (stemCount > 1 ? 0.55 : 0)
    );
    const axisDir = new THREE.Vector3(Math.sin(spreadAngle), Math.cos(spreadAngle), 0).normalize();
    const uVec = new THREE.Vector3(Math.cos(spreadAngle), -Math.sin(spreadAngle), 0).normalize();
    const vVec = new THREE.Vector3(0, 0, 1);

    stem.forEach(([a, b], step) => {
      const ang = step * ((2 * Math.PI) / 11);
      const rad = 0.88;
      const h = step * 0.36;
      const center = baseOffset.clone().addScaledVector(axisDir, h);
      pts[a] = center.clone().addScaledVector(uVec, Math.cos(ang) * rad).addScaledVector(vVec, Math.sin(ang) * rad);
      pts[b] = center.clone().addScaledVector(uVec, Math.cos(ang + 2.15) * rad).addScaledVector(vVec, Math.sin(ang + 2.15) * rad);
    });
  });

  // 2. Interpolar regiões não pareadas (hairpins, bulges, caudas) in-loco sem rasgar a cena!
  let i = 0;
  while (i < n) {
    if (pts[i]) { i++; continue; }
    let j = i;
    while (j < n && !pts[j]) j++;
    const prevPt = i > 0 ? pts[i - 1] : null;
    const nextPt = j < n ? pts[j] : null;
    const spanLen = j - i;

    for (let k = 0; k < spanLen; k++) {
      const idx = i + k;
      const u = (k + 1) / (spanLen + 1);
      if (prevPt && nextPt) {
        // Hairpin loop ou bulge interno: arco 3D suave entre prevPt e nextPt
        const p = new THREE.Vector3().lerpVectors(prevPt, nextPt, u);
        const bulgeH = Math.min(1.6, 0.45 + spanLen * 0.14);
        const arch = Math.sin(u * Math.PI) * bulgeH;
        p.y += arch;
        p.z += Math.sin(u * Math.PI * 2) * 0.32;
        pts[idx] = p;
      } else if (nextPt) {
        // Cauda 5'
        const dist = (spanLen - k) * 0.42;
        pts[idx] = nextPt.clone().add(new THREE.Vector3(-dist * 0.85, -dist * 0.35, Math.sin(idx * 0.7) * 0.35));
      } else if (prevPt) {
        // Cauda 3'
        const dist = (k + 1) * 0.42;
        pts[idx] = prevPt.clone().add(new THREE.Vector3(dist * 0.85, -dist * 0.35, Math.cos(idx * 0.7) * 0.35));
      } else {
        // RNA totalmente aberto (sem pares)
        const t = idx / Math.max(1, n - 1);
        pts[idx] = new THREE.Vector3((t - 0.5) * 6.4, Math.sin(t * Math.PI * 3) * 0.9, Math.cos(t * Math.PI * 3) * 0.65);
      }
    }
    i = j;
  }

  // 3. Esqueleto fosfodiéster 5' -> 3'
  const rnaGroup = new THREE.Group();
  rnaGroup.userData.animRole = 'rna-fold';
  rnaGroup.userData.tempC = T;

  const curve = new THREE.CatmullRomCurve3(pts);
  rnaGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(48, n * 3), 0.105, 9, false), matBank.backbone));

  // 4. Bases (A/U/C/G) clicáveis com PhysMat
  const PhysMat = THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial;
  const baseMats = {
    A: new PhysMat({ color: new THREE.Color(pal.accent), roughness: 0.26, metalness: 0.06 }),
    U: new PhysMat({ color: new THREE.Color(pal.strandLag), roughness: 0.26, metalness: 0.06 }),
    C: new PhysMat({ color: new THREE.Color(pal.strandLead), roughness: 0.26, metalness: 0.06 }),
    G: new PhysMat({ color: new THREE.Color(pal.warn), roughness: 0.26, metalness: 0.06 })
  };
  const ntGeo = new THREE.SphereGeometry(0.17, 12, 10);
  for (let idx = 0; idx < n; idx++) {
    const ch = seq[idx];
    const m = new THREE.Mesh(ntGeo, baseMats[ch] || matBank.accent);
    m.position.copy(pts[idx]);
    const p = partnerOf[idx];
    m.userData = {
      pickable: true,
      pickMeta: {
        label: p !== -1 ? `nt #${idx + 1} · ${ch} pareado com #${p + 1} (${seq[p]})` : `nt #${idx + 1} · ${ch} (alça / não pareado)`,
        title: `Base ${ch} (#${idx + 1})`,
        subtitle: p !== -1 ? `Pareada com ${seq[p]} (#${p + 1})` : 'Região de alça (hairpin / bulge)',
        body: p !== -1 ? 'Estabiliza a hélice A-RNA por empilhamento π e pontes de hidrogênio.' : 'Região flexível exposta a interações com proteínas e ribozimas.'
      }
    };
    rnaGroup.add(m);
  }

  // 5. Pontes de H diferenciadas (3 G≡C, 2 A=U, 2 G·U wobble) com melting térmico progressivo
  const bondSegs = [];
  const colGc = new THREE.Color(pal.accent);
  const colAu = new THREE.Color(pal.strandLead);
  const colGu = new THREE.Color(pal.warn);

  for (const [a, b] of validPairs) {
    const pair = seq[a] + seq[b];
    const isGc = pair === 'GC' || pair === 'CG';
    const isGu = pair === 'GU' || pair === 'UG';
    // Em alta temperatura (melting térmico), pares A=U/G·U rompem antes de G≡C
    if (T >= 75 && !isGc) continue;
    const hbCount = isBasic ? 1 : (isGc ? 3 : 2);
    const col = isGc ? colGc : (isGu ? colGu : colAu);
    const dir = new THREE.Vector3().subVectors(pts[b], pts[a]).normalize();
    const perp = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0));
    if (perp.lengthSq() < 0.01) perp.set(0, 0, 1);
    perp.normalize();
    for (let h = 0; h < hbCount; h++) {
      const off = (h - (hbCount - 1) / 2) * 0.085;
      bondSegs.push({
        a: pts[a].clone().addScaledVector(perp, off),
        b: pts[b].clone().addScaledVector(perp, off),
        col
      });
    }
  }

  if (bondSegs.length) {
    const rungGeo = new THREE.CylinderGeometry(1, 1, 1, 7);
    const rungMat = new PhysMat({ color: 0xffffff, roughness: 0.26, metalness: 0.06 });
    const inst = new THREE.InstancedMesh(rungGeo, rungMat, bondSegs.length);
    const mtx = new THREE.Matrix4();
    bondSegs.forEach((sg, idx) => {
      placeCylinderMatrix(THREE, mtx, sg.a, sg.b, isBasic ? 0.05 : 0.028);
      inst.setMatrixAt(idx, mtx);
      inst.setColorAt(idx, sg.col);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    rnaGroup.add(inst);
  }

  group.add(rnaGroup);
  group.userData.annotations = [
    { id: 'rna-5', anchor: pts[0].clone(), label: "Extremidade 5'", basicLabel: "Início 5'", colorHex: pal.basic, priority: 1 },
    { id: 'rna-3', anchor: pts[n - 1].clone(), label: "Extremidade 3'", basicLabel: "Fim 3'", colorHex: pal.danger, priority: 1 },
    ...(stems.length ? [{ id: 'rna-stem', anchor: pts[stems[0][Math.floor(stems[0].length / 2)][0]].clone(), label: `Hélice A-RNA (${stems.length} stem${stems.length > 1 ? 's' : ''})`, basicLabel: 'Haste Pareada', colorHex: pal.accent, priority: 1 }] : [])
  ];
  group.userData.legend = [
    { label: 'G≡C (3H)', colorHex: pal.accent },
    { label: 'A=U (2H)', colorHex: pal.strandLead },
    { label: 'G·U (Wobble)', colorHex: pal.warn }
  ];
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 11 }
  ];

  return group;
}

export function updateRna3dFrame(group, _dt, now) {
  if (!group) return;
  const t = (now || 0) * 0.001;
  group.children.forEach((child) => {
    if (child.userData?.animRole === 'rna-fold') {
      const tempC = Number(child.userData.tempC) || 37;
      const amp = 0.015 + Math.max(0, Math.min(1, (tempC - 20) / 75)) * 0.08;
      child.position.y = Math.sin(t * (1.8 + amp * 16)) * amp;
    }
  });
}
