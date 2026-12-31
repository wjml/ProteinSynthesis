/**
 * assets/js/beta/three/scene_protein_3d.js
 * Construtor de cenas Three.js 3D editoriais para os 4 Níveis Estruturais Polipeptídicos
 * com detalhamento adaptativo (detailLevel: 'basic' | 'intermediate' | 'advanced'):
 * - 1ª Primária: zig-zag trans + planos peptídicos (advanced) + cadeias laterais estilizadas
 * - 2ª Secundária: Bishop Cartoon Ribbon (α-hélice chanfrada + folha-β com ponta de seta 3D) + pontes de H 3D tracejadas
 * - 3ª Terciária: domínio α+β compacto + envelope Cryo-EM Fresnel (dissolve na desnaturação) + pontes S–S + vibração coerente
 * - 4ª Quaternária: Hemoglobina α₂β₂ (porfirina planar + Fe²⁺ + O₂ + encaixe Val6 HbS), Insulina A+B e Colágeno tripla-hélice
 */

import { placeCylinderMatrix } from './mol_materials_3d.js';
import {
  buildBishopRibbonGeometry,
  updateBishopRibbonInPlace,
  buildOrganicSurfaceGeometry,
  buildDashedBondsInstanced,
  buildPorphyrinHemeGroup,
  buildLipidBilayerInstanced
} from './mol_primitives_3d.js';
import { clamp, smoothstep, remap } from './mol_choreo_3d.js';

const AROMATIC = new Set(['F', 'Y', 'W', 'H', 'P']);
const BRANCHED = new Set(['V', 'L', 'I']);

function colorHexForResidue(r, colorMode, nativePct, pal) {
  if (colorMode === 'chain') return pal.accent;
  if (colorMode === 'plddt') {
    const tiers = pal?.cbSafe
      ? ['#0072b2', '#56b4e9', '#f0e442', '#d55e00']
      : ['#0053d6', '#65cbf3', '#ffdb13', '#ff7d45'];
    return nativePct >= 85 ? tiers[0] : (nativePct >= 65 ? tiers[1] : (nativePct >= 45 ? tiers[2] : tiers[3]));
  }
  const t = String(r?.type || '').toLowerCase();
  if (t.includes('ácid') || t.includes('acid')) return pal.acid;
  if (t.includes('básic') || t.includes('basic')) return pal.basic;
  if (t.includes('polar') && !t.includes('apolar')) return pal.polar;
  return pal.apolar;
}

function computeResiduePositions(THREE, { residues, ss, level, progress, betaMode, nativePct, isCollagen = false }) {
  const n = Math.max(1, residues.length);
  const totalPts = Math.max(24, n);
  const unfold = 1 - clamp(nativePct / 100, 0, 1);
  const effP = Number.isFinite(Number(progress)) ? clamp(Number(progress), 0, 300) : clamp((level - 1) * 100, 0, 300);
  const t12 = smoothstep(0, 100, effP);
  const t23 = smoothstep(100, 200, effP);

  const hCount = Math.max(12, Math.round(totalPts * 0.54));
  const eTotal = Math.max(10, totalPts - hCount);
  const e1Len = Math.ceil(eTotal / 2);

  const pts = [];
  const ssOut = [];
  for (let i = 0; i < totalPts; i++) {
    const t = totalPts > 1 ? i / (totalPts - 1) : 0.5;
    // 1. Conformação Primária (zig-zag estendido N -> C)
    const span1 = Math.min(11.6, totalPts * 0.48);
    const p1 = new THREE.Vector3((t - 0.5) * span1, (i % 2 === 0 ? 0.42 : -0.42), Math.sin(i * 0.65) * 0.16);

    // 2. Conformação Secundária canônica (α-hélice real ou PP-II canhota no Colágeno + hairpin β)
    let p2;
    let ss2;
    if (i < hCount) {
      const u = hCount > 1 ? i / (hCount - 1) : 0;
      const ang = isCollagen ? (-i * ((2 * Math.PI) / 3.0)) : (i * ((2 * Math.PI) / 3.6));
      const hRad = isCollagen ? 0.52 : 0.72;
      p2 = new THREE.Vector3(-2.4 + Math.cos(ang) * hRad, -2.15 + u * 4.3, Math.sin(ang) * hRad);
      ss2 = 'H';
    } else if (i === hCount || i === hCount + 1) {
      // Loop conector suave em coil cilíndrico entre α-hélice e folha-β (sem dobra plana 90°)
      const lu = (i - hCount + 1) / 3;
      p2 = new THREE.Vector3(-1.4 + lu * 2.15, 2.25 + Math.sin(lu * Math.PI) * 0.45, 0.35 * (1 - lu));
      ss2 = 'C';
    } else {
      const ei = i - hCount - 2;
      const eEff = Math.max(4, eTotal - 2);
      const e1Eff = Math.ceil(eEff / 2);
      const inSecond = ei >= e1Eff;
      const localLen = inSecond ? Math.max(2, eEff - e1Eff) : Math.max(2, e1Eff);
      const localPos = inSecond ? ei - e1Eff : ei;
      const u = localLen > 1 ? localPos / (localLen - 1) : 0;
      const dir = betaMode === 'para' ? 1 : (inSecond ? 1 : -1);
      const y = (dir > 0 ? (u - 0.5) : (0.5 - u)) * 3.9;
      const x = inSecond ? 2.15 : 0.78;
      const isParaCross = betaMode === 'para' && inSecond && localPos === 0;
      const z = isParaCross ? -1.15 : (localPos % 2 === 0 ? 0.18 : -0.18);
      p2 = new THREE.Vector3(x, y, z);
      ss2 = isParaCross ? 'C' : 'E';
    }

    // 3. Conformação Terciária (domínio globular α+β compacto; desdobra com unfold)
    let gx; let gy; let gz;
    if (i < 9) {
      const u = i / 8;
      const a = i * ((2 * Math.PI) / 3.6);
      gx = -1.35 + Math.cos(a) * 0.55;
      gy = -1.6 + u * 3.2;
      gz = 0.45 + Math.sin(a) * 0.55;
    } else if (i < 13) {
      const u = (i - 9) / 3;
      gx = -0.35 + u * 1.4;
      gy = 1.45 - u * 2.9;
      gz = -0.55 + (i % 2 ? 0.14 : -0.14);
    } else if (i < 17) {
      const u = (i - 13) / 3;
      gx = 1.35 - u * 0.9;
      gy = -1.45 + u * 2.9;
      gz = -0.65 + (i % 2 ? -0.14 : 0.14);
    } else {
      const u = (i - 17) / Math.max(1, totalPts - 18);
      const a = (i - 17) * ((2 * Math.PI) / 3.6);
      gx = 1.25 + Math.cos(a) * 0.52;
      gy = 1.35 - u * 2.7;
      gz = 0.55 + Math.sin(a) * 0.52;
    }
    const cx = (t - 0.5) * 9.5;
    const cy = Math.sin(i * 0.85) * 1.15;
    const cz = Math.cos(i * 0.7) * 0.95;
    const p3 = new THREE.Vector3(
      gx * (1 - unfold) + cx * unfold,
      gy * (1 - unfold) + cy * unfold,
      gz * (1 - unfold) + cz * unfold
    );

    // Morph contínuo 1ª -> 2ª -> 3ª na MESMA cadeia (sem degrau binário em unfold > 0.55!)
    const cur = p1.clone().lerp(p2, t12).lerp(p3, t23);
    pts.push(cur);
    const rawBase = ss?.items?.[i % n]?.ss || ss?.states?.[i % n] || ss2;
    const normBase = rawBase === 'alpha' ? 'H' : (rawBase === 'beta' ? 'E' : (rawBase === 'H' || rawBase === 'E' ? rawBase : ss2));
    ssOut.push(t23 > 0.6 ? normBase : ss2);
  }
  return { pts, ssOut, effP, t12, t23 };
}

function buildRibbonProfile(THREE, { pts, ssOut, residues, repr, colorMode, nativePct, t12, t23, pal }) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const segs = Math.min(180, Math.max(24, pts.length * 4));
  const sampled = [];
  const styles = [];
  const unfold = clamp(1 - nativePct / 100, 0, 1);
  const denatKeep = 1 - t23 * smoothstep(0.05, 0.88, unfold);
  const effRib = smoothstep(0.15, 0.85, t12) * denatKeep;
  const baseW = 0.095 + 0.015 * (1 - t23 * unfold);
  for (let s = 0; s <= segs; s++) {
    const u = s / segs;
    sampled.push(curve.getPoint(u));
    const rIdx = Math.min(pts.length - 1, Math.round(u * (pts.length - 1)));
    const st = ssOut[rIdx] || 'C';
    const resObj = residues[rIdx % residues.length];
    const hex = (t12 > 0.5 && t23 < 0.5)
      ? (st === 'E' ? pal.strandLead : pal.accent)
      : colorHexForResidue(resObj, colorMode, nativePct, pal);
    const col = new THREE.Color(hex);
    if (repr === 'backbone' || effRib < 0.01) {
      styles.push({ w: baseW, h: baseW, flatness: 0, color: col });
    } else if (st === 'E') {
      const isEnd = rIdx >= pts.length - 1 || ssOut[rIdx + 1] !== 'E';
      const isPre = !isEnd && (rIdx + 2 >= pts.length || ssOut[rIdx + 2] !== 'E');
      const isShoulder = !isEnd && !isPre && (rIdx + 3 >= pts.length || ssOut[rIdx + 3] !== 'E');
      const targetW = isEnd ? 0.06 : (isPre ? 0.56 : (isShoulder ? 0.48 : 0.28));
      styles.push({ w: baseW + (targetW - baseW) * effRib, h: baseW + (0.07 - baseW) * effRib, flatness: effRib, color: col });
    } else if (st === 'H') {
      styles.push({ w: baseW + (0.30 - baseW) * effRib, h: baseW + (0.09 - baseW) * effRib, flatness: 0, color: col });
    } else {
      styles.push({ w: baseW, h: baseW, flatness: 0, color: col });
    }
  }
  return { sampled, styles };
}

function addBishopChain(THREE, parent, pts, colorHex, { w = 0.24, h = 0.085, flat = false, segs = 72, pickMeta = null } = {}, matBank) {
  if (pts.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(pts);
  const col = new THREE.Color(colorHex);
  const sampled = [];
  const styles = [];
  for (let i = 0; i <= segs; i++) {
    sampled.push(curve.getPoint(i / segs));
    styles.push({ w, h, flat, color: col });
  }
  const geo = buildBishopRibbonGeometry(THREE, sampled, styles, 10);
  const mesh = new THREE.Mesh(geo, matBank.vertexRibbon);
  if (pickMeta) mesh.userData = { pickable: true, pickMeta };
  parent.add(mesh);
  return mesh;
}

function addQuaternaryPreset(THREE, group, { model, hasDtt, allostericT = 1, repr, detailLevel = 'intermediate', assembleT = 1 }, matBank) {
  const kind = model?.quaternaryKind || model?.key || 'workbench';
  const pal = matBank.palette;
  const goldCol = pal.cbSafe ? '#e69f00' : '#eab308';
  const hbCol = pal.cbSafe ? '#f0e442' : '#facc15';
  const isBasic = detailLevel === 'basic';
  const dockT = clamp(assembleT, 0, 1);
  const spread = (1 - dockT) * 3.4;

  if (kind === 'collagen') {
    const steps = 42;
    const len = 11.2;
    const chainsPts = [];
    const chainHexes = [pal.accent, pal.strandLead, pal.strandLag];
    for (let c = 0; c < 3; c++) {
      const phase = (c * 2 * Math.PI) / 3;
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const superA = t * Math.PI * 4.5 + phase;
        const localA = t * Math.PI * 14 + phase;
        pts.push(new THREE.Vector3(
          (t - 0.5) * len,
          Math.cos(superA) * 0.72 + Math.cos(localA) * 0.14,
          Math.sin(superA) * 0.72 + Math.sin(localA) * 0.14
        ));
      }
      chainsPts.push(pts);
      addBishopChain(THREE, group, pts, chainHexes[c], {
        w: repr === 'backbone' ? 0.12 : 0.22,
        h: 0.08,
        segs: 84,
        pickMeta: {
          kind: 'subunit',
          label: `Cadeia α${c + 1} · Colágeno Tipo I (Gly-X-Y)`,
          title: `Cadeia α${c + 1} do Colágeno`,
          subtitle: 'Hélice levógira em super-hélice dextrógira',
          body: 'Glicina a cada 3º resíduo permite o empacotamento compacto no eixo da tripla-hélice.'
        }
      }, matBank);
    }
    if (!isBasic) {
      const hbPairs = [];
      for (let i = 4; i < steps - 4; i += 4) hbPairs.push([chainsPts[0][i], chainsPts[1][i]]);
      const hbInst = buildDashedBondsInstanced(THREE, hbPairs, matBank.hbondSolid, { radius: 0.028, dashes: 3 });
      if (hbInst) group.add(hbInst);
    }
    if (detailLevel === 'advanced') {
      const glyGeo = new THREE.SphereGeometry(0.14, 10, 8);
      for (let i = 3; i < steps - 3; i += 3) {
        const mid = new THREE.Vector3().addVectors(chainsPts[0][i], chainsPts[1][i]).add(chainsPts[2][i]).multiplyScalar(1 / 3);
        const gMesh = new THREE.Mesh(glyGeo, matBank.polar);
        gMesh.position.copy(mid);
        gMesh.userData = { pickable: true, pickMeta: { kind: 'gly', label: 'Glicina (Gly · eixo da tripla-hélice)', title: 'Glicina (Gly)', subtitle: 'Resíduo compacto (R = H)', body: 'Apenas a Glicina cabe no eixo interno da tripla-hélice do Colágeno (Gly-X-Y).' } };
        group.add(gMesh);
      }
    }
    group.userData.annotations = [
      { id: 'col-tri', anchor: [0, 0.9, 0], label: 'Tripla-Hélice (Gly-X-Y)', basicLabel: '3 Cadeias Trançadas', colorHex: pal.accent, priority: 1 },
      { id: 'col-hb', anchor: [1.2, -0.7, 0.5], label: 'Pontes de H Intercadeia', colorHex: hbCol, priority: 2 }
    ];
    group.userData.legend = [
      { label: 'Cadeia α1', colorHex: pal.accent },
      { label: 'Cadeia α2', colorHex: pal.strandLead },
      { label: 'Cadeia α3', colorHex: pal.strandLag }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 13.5, theta: 0.42, phi: 1.24 },
      { label: 'Tripla-Hélice', target: [0, 0, 0], radius: 6.2, theta: 1.52, phi: 1.55 }
    ];
    return;
  }

  if (kind === 'insulin') {
    const chainA = [];
    const chainB = [];
    const dttShift = hasDtt ? 0.55 : 0;
    for (let i = 0; i < 21; i++) {
      const t = i / 20;
      const ang = i * 1.45;
      chainA.push(new THREE.Vector3((t - 0.5) * 6.4, 1.35 + dttShift + Math.cos(ang) * 0.48, Math.sin(ang) * 0.48));
    }
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      const ang = i * 1.5;
      chainB.push(new THREE.Vector3((t - 0.5) * 8.2, -1.2 - dttShift + Math.cos(ang) * 0.58, Math.sin(ang) * 0.58));
    }
    addBishopChain(THREE, group, chainA, pal.accent, {
      w: 0.24, h: 0.085, segs: 60,
      pickMeta: { kind: 'subunit', label: 'Insulina · Cadeia A (21 aa)', title: 'Cadeia A (21 aa)', subtitle: 'Ponte intracadeia CysA6–CysA11', body: 'Duas α-hélices curtas estabilizadas por ponte dissulfeto interna.' }
    }, matBank);
    addBishopChain(THREE, group, chainB, pal.strandLead, {
      w: 0.26, h: 0.09, segs: 76,
      pickMeta: { kind: 'subunit', label: 'Insulina · Cadeia B (30 aa)', title: 'Cadeia B (30 aa)', subtitle: 'α-hélice central + cauda β', body: 'Ancora a cadeia A por duas pontes dissulfeto intercadeia (A7–B7 e A20–B19).' }
    }, matBank);

    const pairs = [
      [chainA[6], chainB[6], 'Ponte Dissulfeto A7–B7'],
      [chainA[19], chainB[18], 'Ponte Dissulfeto A20–B19'],
      [chainA[5], chainA[10], 'Ponte Intracadeia A6–A11']
    ];
    if (!hasDtt) {
      const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
      const mtx = new THREE.Matrix4();
      for (const [p1, p2, lbl] of pairs) {
        const m = new THREE.Mesh(cylGeo, matBank.disulfide);
        placeCylinderMatrix(THREE, mtx, p1, p2, 0.085);
        m.applyMatrix4(mtx);
        m.userData = { pickable: true, pickMeta: { kind: 'disulfide', label: lbl, title: lbl, subtitle: 'Ligação covalente Cys–S–S–Cys', body: 'Rompida por agentes redutores como DTT ou β-mercaptoetanol.' } };
        group.add(m);
      }
    } else {
      // DTT ativo: grupos tiol reduzidos (–SH) nos resíduos Cys livres
      const shGeo = new THREE.SphereGeometry(0.16, 12, 10);
      for (const [p1, p2] of pairs) {
        for (const pt of [p1, p2]) {
          const sh = new THREE.Mesh(shGeo, matBank.disulfide);
          sh.position.copy(pt);
          sh.userData = { pickable: true, pickMeta: { kind: 'disulfide', label: 'Tiol reduzido (Cys–SH · DTT ativo)', title: 'Grupo Tiol Livre (–SH)', subtitle: 'Ponte S–S reduzida por DTT', body: 'A redução das pontes dissulfeto dissocia as cadeias A e B da Insulina.' } };
          group.add(sh);
        }
      }
    }
    group.userData.annotations = [
      { id: 'ins-a', anchor: [0, 1.85 + dttShift, 0], label: 'Cadeia A (21 aa)', colorHex: pal.accent, priority: 1 },
      { id: 'ins-b', anchor: [0, -1.75 - dttShift, 0], label: 'Cadeia B (30 aa)', colorHex: pal.strandLead, priority: 1 },
      { id: 'ins-ss', anchor: [-1.1, 0.1, 0.3], label: hasDtt ? 'Tióis –SH (DTT)' : 'Pontes S–S', colorHex: goldCol, priority: 2 }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 12.2, theta: 0.42, phi: 1.24 },
      { label: 'Pontes S–S', target: [-1.1, 0.1, 0.3], radius: 5.5, theta: 0.25, phi: 1.15 }
    ];
    return;
  }

  if (kind === 'hemoglobin' || kind === 'hba' || kind === 'hbs') {
    const isSickle = Boolean(model?.isSickleMode);
    const shiftT = clamp(allostericT, 0, 1);
    const boundO2 = isSickle ? (shiftT < 0.55) : true;
    const subOffsets = [
      { label: 'α₁', pos: [-1.45, 1.05, 0.65], hex: pal.accent, pocketDir: [-0.35, 0.25, 0.90] },
      { label: 'α₂', pos: [1.45, -1.05, 0.65], hex: pal.strandLead, pocketDir: [0.35, -0.25, 0.90] },
      { label: 'β₁', pos: [1.45, 1.05, -0.65], hex: pal.strandLag, pocketDir: [0.45, 0.30, 0.85] },
      { label: 'β₂', pos: [-1.45, -1.05, -0.65], hex: pal.apolar, pocketDir: [-0.45, -0.30, 0.85] }
    ];
    const valGeo = new THREE.SphereGeometry(0.32, 16, 14);

    // Enovelamento globínico compacto de 6 segmentos α-helicoidais abraçando o bolso do Heme
    const buildGlobinFold = (center, pocketDir, si) => {
      const pts = [];
      const hAxes = [
        { p0: [-0.72, -0.78, -0.35], p1: [-0.68, 0.72, -0.28] },
        { p0: [-0.52, 0.78, -0.10], p1: [0.58, 0.65, -0.45] },
        { p0: [0.68, 0.52, -0.30], p1: [0.65, -0.72, -0.15] },
        { p0: [0.48, -0.78, 0.05], p1: [-0.55, -0.55, 0.25] },
        { p0: [-0.48, -0.40, 0.35], p1: [0.15, 0.55, 0.22] },
        { p0: [0.22, 0.45, 0.28], p1: [0.55, -0.35, 0.32] }
      ];
      hAxes.forEach((seg, hi) => {
        const steps = 8;
        const a0 = new THREE.Vector3(...seg.p0);
        const a1 = new THREE.Vector3(...seg.p1);
        const dir = new THREE.Vector3().subVectors(a1, a0).normalize();
        const ref = Math.abs(dir.y) > 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const u = new THREE.Vector3().crossVectors(dir, ref).normalize();
        const v = new THREE.Vector3().crossVectors(dir, u).normalize();
        for (let k = 0; k < steps; k++) {
          const f = k / (steps - 1);
          const ang = k * ((2 * Math.PI) / 3.6) + hi * 1.1 + si * 0.4;
          const p = new THREE.Vector3().lerpVectors(a0, a1, f)
            .addScaledVector(u, Math.cos(ang) * 0.20)
            .addScaledVector(v, Math.sin(ang) * 0.20);
          p.x += center[0];
          p.y += center[1];
          p.z += center[2];
          pts.push(p);
        }
      });
      void pocketDir;
      return pts;
    };

    const buildTetramer = (centerX, centerY, centerZ, rotY = 0, trackAllostery = false) => {
      const tet = new THREE.Group();
      tet.position.set(centerX, centerY, centerZ);
      tet.rotation.y = rotY;
      const dimerA = new THREE.Group();
      const dimerB = new THREE.Group();
      tet.add(dimerA, dimerB);
      const relAngle = shiftT * 0.26;
      const bpgGap = shiftT * 0.22;
      dimerA.rotation.y = -relAngle * 0.5;
      dimerB.rotation.y = relAngle * 0.5;
      dimerA.position.x = -bpgGap;
      dimerB.position.x = bpgGap;
      if (trackAllostery) {
        group.userData.hbAnim = { tet, dimerA, dimerB, isSickle };
      }
      subOffsets.forEach((s, si) => {
        const hostDimer = (si === 0 || si === 2) ? dimerA : dimerB;
        const dockPos = si === 0
          ? s.pos
          : [s.pos[0] * (1 + spread * 0.42), s.pos[1] * (1 + spread * 0.35), s.pos[2] * (1 + spread * 0.42)];
        const pts = buildGlobinFold(dockPos, s.pocketDir, si);
        addBishopChain(THREE, hostDimer, pts, s.hex, {
          w: 0.22, h: 0.08, segs: 96,
          pickMeta: {
            kind: 'subunit',
            label: `Subunidade ${s.label} (${isSickle && si >= 2 ? 'β-globina HbS · Val6' : 'Globina'})`,
            title: `Subunidade ${s.label}`,
            subtitle: boundO2 ? 'Estado R (Oxi)' : 'Estado T (Desoxi)',
            body: isSickle && si >= 2
              ? 'Substituição Glu6→Val6 expõe uma saliência hidrofóbica que polimeriza no estado T.'
              : 'Enovelamento globínico de α-hélices abrigando o bolso hidrofóbico do grupo Heme.'
          }
        }, matBank);

        const hemeGrp = buildPorphyrinHemeGroup(THREE, matBank, { boundO2, detailLevel });
        hemeGrp.position.set(
          dockPos[0] + s.pocketDir[0] * 0.42,
          dockPos[1] + s.pocketDir[1] * 0.35,
          dockPos[2] + s.pocketDir[2] * 0.55
        );
        hemeGrp.rotation.set(0.55 + si * 0.2, si * 0.35, 0.15);
        hostDimer.add(hemeGrp);

        if (isSickle && si >= 2) {
          const v6 = new THREE.Mesh(valGeo, matBank.hbVal6);
          v6.position.set(dockPos[0] * 1.32, dockPos[1] * 0.90, dockPos[2] * 1.12);
          v6.userData = {
            pickable: true,
            pickMeta: {
              kind: 'hbs_val6',
              label: 'Mutação Val6 (HbS · Saliência Hidrofóbica)',
              title: 'Mutação β6 Glu → Val (HbS)',
              subtitle: 'Anemia Falciforme · Polimerização desoxi-HbS',
              body: 'A Valina apolar encaixa-se no bolso hidrofóbico da subunidade β vizinha quando desoxigenada.'
            }
          };
          hostDimer.add(v6);
        }
      });
      if (!isBasic && shiftT > 0.3) {
        const bpg = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matBank.phosphate);
        bpg.position.set(0, 0, 0);
        bpg.userData = {
          pickable: true,
          pickMeta: {
            kind: 'bpg',
            label: 'Sítio Central 2,3-BPG (estabiliza Estado T)',
            title: '2,3-Bisfosfoglicerato (2,3-BPG)',
            subtitle: 'Efetor alostérico negativo',
            body: 'Encaixa-se na cavidade central entre as cadeias β no estado T (desoxi), reduzindo a afinidade pelo O₂.'
          }
        };
        tet.add(bpg);
      }
      return tet;
    };

    if (!isSickle) {
      group.add(buildTetramer(-3.2, 0, 0, 0.12, true));
      const solB = buildTetramer(3.2, 0, 0, -0.18, false);
      solB.scale.setScalar(0.92);
      group.add(solB);
    } else {
      group.add(buildTetramer(0, 0, 0, shiftT * 0.14, true));
      if (shiftT > 0.25) {
        const copies = shiftT > 0.65 ? [-1, 1] : [1];
        for (const side of copies) {
          const neighbor = buildTetramer(side * (5.6 - shiftT * 0.55), side * 0.25, 0, side * 0.32, false);
          neighbor.scale.setScalar(0.86);
          group.add(neighbor);
        }
      }
    }
    group.userData.supportsCutaway = !isBasic;
    group.userData.cutawayOffset = 0.25;
    group.userData.annotations = [
      { id: 'hb-a1', anchor: [isSickle ? -2.05 : -4.6, 2.3, 0.85], label: 'Subunidade α₁', basicLabel: 'Cadeia α', colorHex: pal.accent, priority: 1 },
      { id: 'hb-heme', anchor: [isSickle ? 1.72 : -1.5, 1.18, -0.72], label: boundO2 ? 'Heme Fe²⁺ + O₂ (Estado R)' : 'Heme Fe²⁺ (Desoxi · T)', basicLabel: 'Heme (Ferro)', colorHex: goldCol, priority: 1, cameraFocus: { target: [isSickle ? 1.72 : -1.5, 1.18, -0.72], radius: 4.8, theta: 0.65, phi: 1.15 } },
      ...(isSickle ? [{ id: 'hb-val6', anchor: [-2.7, -1.3, -1.0], label: 'Val6 → Bolso Hidrofóbico', colorHex: pal.danger, priority: 1, cameraFocus: { target: [-2.7, -1.3, -1.0], radius: 5.0, theta: -0.75, phi: 1.25 } }] : [])
    ];
    group.userData.legend = [
      { label: 'α₁ / α₂', colorHex: pal.accent },
      { label: 'β₁ / β₂', colorHex: pal.strandLag },
      { label: 'Heme Fe²⁺', colorHex: goldCol },
      ...(isSickle ? [{ label: 'Val6 (HbS)', colorHex: pal.danger }] : [])
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 14.2, theta: 0.42, phi: 1.24 },
      { label: 'Heme Fe²⁺', target: [isSickle ? 1.72 : -1.5, 1.18, -0.72], radius: 4.8, theta: 0.65, phi: 1.15 },
      ...(isSickle ? [{ label: 'Val6 HbS', target: [-2.7, -1.3, -1.0], radius: 5.0, theta: -0.75, phi: 1.25 }] : [])
    ];
    return;
  }

  // Ramos quaternários específicos: Truncada (STOP), CFTR (Canal Monomérico) e Monômero Globular
  const res = model?.residues || [];
  if (kind === 'truncated') {
    const shortPts = [];
    const nShort = Math.max(6, Math.min(12, res.length || 8));
    for (let i = 0; i < nShort; i++) {
      const t = i / (nShort - 1);
      shortPts.push(new THREE.Vector3((t - 0.5) * 4.8, Math.sin(i * 1.1) * 0.55, Math.cos(i * 0.9) * 0.45));
    }
    addBishopChain(THREE, group, shortPts, pal.danger, { w: 0.20, h: 0.08, segs: 36 }, matBank);
    const stopPos = shortPts[shortPts.length - 1].clone().add(new THREE.Vector3(0.42, 0, 0));
    const stopOrb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), matBank.hbVal6);
    stopOrb.position.copy(stopPos);
    stopOrb.userData = { pickable: true, pickMeta: { kind: 'stop', label: 'Códon STOP Precoce (Truncamento / NMD)', title: 'Proteína Truncada', subtitle: 'Sem montagem quaternária funcional', body: 'A tradução é interrompida precocemente, impedindo a formação de domínio funcional.' } };
    const stopRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.065, 8, 22), matBank.hbVal6);
    stopRing.position.copy(stopPos);
    // Silhueta translúcida comparativa da porção WT perdida após o STOP precoce
    const ghostPts = [];
    for (let i = 0; i < 6; i++) {
      ghostPts.push(new THREE.Vector3(stopPos.x + 0.55 + i * 0.62, Math.sin((nShort + i) * 1.1) * 0.52, Math.cos((nShort + i) * 0.9) * 0.42));
    }
    const ghostGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ghostPts), 24, 0.11, 8, false);
    const ghostMesh = new THREE.Mesh(ghostGeo, matBank.makeEnzymeShell(pal.muted || '#94a3b8', 0.22));
    group.add(stopOrb, stopRing, ghostMesh);
    group.userData.annotations = [
      { id: 'tr-stop', anchor: stopPos.clone(), label: 'Sítio STOP', basicLabel: 'STOP Precoce', colorHex: pal.danger, priority: 1, cameraFocus: { target: [stopPos.x, stopPos.y, stopPos.z], radius: 5.2, theta: 0.4, phi: 1.2 } }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0.6, 0, 0], radius: 10.6, theta: 0.42, phi: 1.24 },
      { label: 'Sítio STOP', target: [stopPos.x, stopPos.y, stopPos.z], radius: 5.2, theta: 0.4, phi: 1.2 }
    ];
    return;
  }
  if (kind === 'cftr') {
    const isMut = Boolean(model?.isMutant || model?.isDeltaF508 || (Array.isArray(wildRes) && wildRes.length !== res.length));
    group.add(buildLipidBilayerInstanced(THREE, matBank, {
      width: 7.8,
      depth: 4.2,
      holeRadius: 1.45,
      yCenter: 0,
      detailLevel
    }));
    const tmPts = [];
    for (let h = 0; h < 4; h++) {
      const a = (h * Math.PI) / 2;
      for (let k = 0; k < 8; k++) {
        const u = k / 7;
        tmPts.push(new THREE.Vector3(Math.cos(a) * 1.1 + Math.cos(k * 1.7) * 0.22, -1.6 + u * 3.2, Math.sin(a) * 1.1 + Math.sin(k * 1.7) * 0.22));
      }
    }
    addBishopChain(THREE, group, tmPts, isMut ? pal.danger : pal.accent, { w: 0.22, h: 0.085, segs: 96 }, matBank);
    const nbdMat = matBank.makeBioDomainMat(isMut ? pal.danger : pal.strandLead, { roughness: 0.36, sheen: 0.45, vertexColors: true });
    const nbdGeo = buildOrganicSurfaceGeometry(THREE, [
      { dir: [0.8, -0.4, 0.3], r: 0.62, sharp: 1.8 },
      { dir: [-0.6, 0.5, -0.2], r: 0.56, sharp: 1.8 }
    ], isBasic ? 2 : 3);
    const nbd1 = new THREE.Mesh(nbdGeo, nbdMat);
    nbd1.position.set(-0.78, -2.18, 0.15);
    const nbd2 = new THREE.Mesh(nbdGeo, isMut ? matBank.hbVal6 : nbdMat);
    nbd2.position.set(0.78, -2.18, -0.15);
    const f508Marker = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 8, 22), matBank.hbVal6);
    f508Marker.position.set(-0.78, -2.18, 0.58);
    f508Marker.userData = {
      pickable: true,
      pickMeta: {
        kind: 'cftr_f508',
        label: 'Sítio ΔF508 (Domínio NBD1 · CFTR)',
        title: 'Deleção ΔF508 (Phe508)',
        subtitle: 'Fibrose Cística · Misfolding no RE (ERAD)',
        body: 'A deleção in-frame de 3 nt (TTT) remove a Fenilalanina 508 no domínio NBD1, impedindo o dobramento estável do canal Cl⁻.'
      }
    };
    group.add(nbd1, nbd2, f508Marker);
    const clGeo = new THREE.SphereGeometry(0.18, 12, 10);
    const clYs = isMut ? [-1.55, -1.95] : [-1.25, 0.0, 1.35, 2.05];
    for (const cy of clYs) {
      const cl = new THREE.Mesh(clGeo, matBank.bases.C);
      cl.position.set(0, cy, 0);
      group.add(cl);
    }
    group.userData.annotations = [
      { id: 'cftr-ch', anchor: [0, 1.7, 0], label: isMut ? 'CFTR ΔF508 (Mal Dobrado · ERAD)' : 'Canal CFTR (TMD + Cl⁻)', colorHex: isMut ? pal.danger : pal.accent, priority: 1 },
      { id: 'cftr-nbd', anchor: [-0.78, -2.18, 0.58], label: 'Sítio ΔF508', basicLabel: 'Sítio ΔF508', colorHex: pal.danger, priority: 1, cameraFocus: { target: [-0.78, -2.18, 0.3], radius: 5.2, theta: -0.35, phi: 1.3 } }
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 11.8, theta: 0.45, phi: 1.22 },
      { label: 'Poro Cl⁻', target: [0, 0.2, 0], radius: 5.6, theta: 0.12, phi: 1.02 },
      { label: 'Sítio ΔF508', target: [-0.78, -2.18, 0.3], radius: 5.2, theta: -0.35, phi: 1.3 }
    ];
    return;
  }
  if (kind === 'monomer') {
    const { pts: monoPts } = computeResiduePositions(THREE, { residues: res, ss: null, level: 3, progress: 200, betaMode: 'anti', nativePct: 100 });
    addBishopChain(THREE, group, monoPts, pal.accent, { w: 0.24, h: 0.085, segs: 60 }, matBank);
    group.userData.annotations = [
      { id: 'mono-dom', anchor: [0, 1.8, 0], label: 'Domínio Monomérico Funcional', colorHex: pal.accent, priority: 1 }
    ];
    return;
  }

  // Fallback quaternário (dímero da Bancada com subunidade B voando até acoplar!)
  const { pts: basePts } = computeResiduePositions(THREE, { residues: res, ss: null, level: 3, progress: 200, betaMode: 'anti', nativePct: 100 });
  const subA = basePts.map((p) => p.clone().add(new THREE.Vector3(-2.1 * dockT, 0, 0)));
  const subB = basePts.map((p) => p.clone().multiply(new THREE.Vector3(-1, 1, -1)).add(new THREE.Vector3(2.1 + spread * 1.2, spread * 0.4, 0)));
  addBishopChain(THREE, group, subA, pal.accent, { w: 0.24, h: 0.085, segs: 52 }, matBank);
  if (dockT > 0.05) addBishopChain(THREE, group, subB, pal.strandLead, { w: 0.24, h: 0.085, segs: 52 }, matBank);
}

export function buildProtein3dScene(THREE, opts, matBank) {
  const {
    model,
    ss,
    forces,
    wildRes = null,
    level = 1,
    progress,
    betaMode = 'anti',
    hasDtt = false,
    allostericT = 0,
    repr = 'cartoon',
    colorMode = 'chem',
    detailLevel = 'intermediate'
  } = opts || {};

  const group = new THREE.Group();
  const pal = matBank.palette;
  const hbCol = pal.cbSafe ? '#f0e442' : '#facc15';
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const isCollagen = model?.quaternaryKind === 'collagen' || model?.key === 'collagen';
  const residues = model?.residues?.length ? model.residues : [{ aa: 'M', name: 'Metionina', type: 'Apolar', mw: 149 }];
  const effP = Number.isFinite(Number(progress)) ? clamp(Number(progress), 0, 300) : clamp((level - 1) * 100, 0, 300);

  if (effP > 205 || (level === 4 && progress === undefined)) {
    const assembleT = progress === undefined ? 1 : smoothstep(205, 295, effP);
    addQuaternaryPreset(THREE, group, { model, hasDtt, allostericT, repr, detailLevel, assembleT }, matBank);
    return group;
  }

  const nativePct = effP > 130 ? (forces?.foldedPct ?? forces?.nativePct ?? 100) : 100;
  const { pts, ssOut, t12, t23 } = computeResiduePositions(THREE, { residues, ss, level, progress: effP, betaMode, nativePct, isCollagen });
  const thermalGroup = new THREE.Group();
  group.add(thermalGroup);
  group.userData.thermalGroup = thermalGroup;
  group.userData.basePoints = pts.map((p) => p.clone());
  group.userData.residueMeshes = [];

  // 1. Bishop Cartoon Ribbon (larga continuamente de tubo 1ª -> ribbon α/β 2ª -> glóbulo 3ª -> coil desnaturado!)
  if (repr !== 'cpk' && pts.length >= 2) {
    const { sampled, styles } = buildRibbonProfile(THREE, { pts, ssOut, residues, repr, colorMode, nativePct, t12, t23, pal });
    const ribbonGeo = buildBishopRibbonGeometry(THREE, sampled, styles, isBasic ? 8 : 12);
    const ribbonMesh = new THREE.Mesh(ribbonGeo, matBank.vertexRibbon);
    thermalGroup.add(ribbonMesh);
    group.userData.ribbonMesh = ribbonMesh;
    group.userData.ribbonRadialSegs = isBasic ? 8 : 12;
  }

  // 2. Esferas Cα clicáveis + cadeias laterais conectadas sem vão de ar (Primária)
  const showCaSpheres = t12 < 0.45 || repr === 'cpk' || repr === 'backbone';
  const showPrimDecor = t12 < 0.45 && !isBasic && repr !== 'cpk' && repr !== 'backbone';
  const sphereGeo = new THREE.SphereGeometry(repr === 'cpk' ? 0.48 : (t12 < 0.45 ? 0.28 : 0.22), 14, 12);
  const ringGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.06, 6);
  const stubGeo = new THREE.CylinderGeometry(0.052, 0.065, 0.34, 7);
  const branchGeo = new THREE.CylinderGeometry(0.044, 0.052, 0.26, 7);

  const mutRings = [];
  const sidechainRefs = [];
  const sharedMutGeo = new THREE.TorusGeometry(0.42, 0.065, 8, 20);

  pts.forEach((p, idx) => {
    const mappedIdx = idx % residues.length;
    const r = residues[mappedIdx] || {};
    let mat = matBank.chemForType(r.type);
    if (colorMode === 'chain') mat = matBank.chains[0];
    else if (colorMode === 'plddt') mat = matBank.plddtForScore(t23 > 0.5 ? nativePct : 92);
    if (idx === 0 && t12 < 0.45) mat = matBank.nTerm;
    else if (idx === pts.length - 1 && t12 < 0.45) mat = matBank.cTerm;

    const mesh = new THREE.Mesh(sphereGeo, showCaSpheres ? mat : matBank.hitProxy);
    mesh.position.copy(p);
    mesh.userData = {
      pickable: true,
      origMat: mat,
      basePos: p.clone(),
      pickMeta: {
        kind: 'residue',
        resIdx: mappedIdx,
        label: `${r.aa || '?'} #${mappedIdx + 1} · ${r.name || r.aa || ''} (${r.type || 'Apolar'})`
      }
    };
    thermalGroup.add(mesh);
    group.userData.residueMeshes.push(mesh);

    // Realce 3D de resíduo mutado (rastreado para acompanhar qualquer morph!)
    if (Array.isArray(wildRes) && wildRes[mappedIdx]?.aa && wildRes[mappedIdx].aa !== r.aa && idx < residues.length) {
      const mRing = new THREE.Mesh(sharedMutGeo, matBank.hbVal6);
      mRing.position.copy(p);
      thermalGroup.add(mRing);
      mutRings.push({ idx, mesh: mRing });
    }

    if (showPrimDecor && r.aa !== 'G') {
      const dirY = idx % 2 === 0 ? 1 : -1;
      const stemMat = (r.aa === 'C' || r.aa === 'M') ? matBank.disulfide : mat;
      // Haste Cα→Cβ fisicamente conectada à esfera Cα (0.19..0.53 sobrepondo r=0.28, zero vão de ar!)
      const side = new THREE.Mesh(stubGeo, stemMat);
      side.position.set(p.x, p.y + dirY * 0.36, p.z);
      thermalGroup.add(side);
      sidechainRefs.push({ idx, mesh: side, dx: 0, dy: dirY * 0.36 });

      if (AROMATIC.has(r.aa)) {
        // Anel aromático hexagonal acoplado diretamente na ponta da haste Cβ (zero flutuação!)
        const ring = new THREE.Mesh(ringGeo, mat);
        ring.position.set(p.x, p.y + dirY * 0.58, p.z);
        ring.rotation.x = Math.PI / 2;
        thermalGroup.add(ring);
        sidechainRefs.push({ idx, mesh: ring, dx: 0, dy: dirY * 0.58 });
      } else if (BRANCHED.has(r.aa)) {
        // Bifurcação em Y (Cγ1 / Cγ2) acoplada diretamente no topo da haste Cβ
        const tipL = new THREE.Mesh(branchGeo, mat);
        tipL.position.set(p.x - 0.09, p.y + dirY * 0.54, p.z);
        tipL.rotation.z = dirY * 0.55;
        const tipR = new THREE.Mesh(branchGeo, mat);
        tipR.position.set(p.x + 0.09, p.y + dirY * 0.54, p.z);
        tipR.rotation.z = dirY * -0.55;
        thermalGroup.add(tipL, tipR);
        sidechainRefs.push(
          { idx, mesh: tipL, dx: -0.09, dy: dirY * 0.54 },
          { idx, mesh: tipR, dx: 0.09, dy: dirY * 0.54 }
        );
      }
    }
  });

  // 3. Pontes de Hidrogênio 3D dinâmicas (zeradas na criação e ativadas apenas na 2ª ordem!)
  let hbInst = null;
  if (!isBasic && pts.length >= 5) {
    hbInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), matBank.hbondSolid, 160);
    const zeroInitM = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < hbInst.count; i++) hbInst.setMatrixAt(i, zeroInitM);
    hbInst.instanceMatrix.needsUpdate = true;
    hbInst.frustumCulled = false;
    hbInst.visible = false;
    thermalGroup.add(hbInst);
  }
  const updateDynamicHbonds = (curPts, curSs, curT12, curT23) => {
    if (!hbInst) return;
    if (curT12 <= 0.48 || curT23 >= 0.70 || curPts.length < 5) {
      hbInst.visible = false;
      return;
    }
    const allHbPairs = [];
    if (!isCollagen) {
      for (let i = 0; i + 4 < curPts.length; i++) {
        if (curSs[i] === 'H' && curSs[i + 4] === 'H') {
          const pA = curPts[i];
          const pB = curPts[i + 4];
          if (Math.hypot(pA.x - pB.x, pA.z - pB.z) < 0.78 && pA.distanceTo(pB) < 2.25) {
            allHbPairs.push([pA, pB]);
          }
        }
      }
    }
    const eIdx = [];
    curSs.forEach((s, i) => { if (s === 'E') eIdx.push(i); });
    const halfE = Math.floor(eIdx.length / 2);
    for (let k = 0; k < halfE; k += 2) {
      const a = curPts[eIdx[k]];
      const b = curPts[eIdx[betaMode === 'para' ? (halfE + k) : (eIdx.length - 1 - k)]];
      if (a && b && a.distanceTo(b) < 2.8) allHbPairs.push([a, b]);
    }
    const zipFrac = remap(curT12, 0.48, 0.90) * (1 - remap(curT23, 0.25, 0.68));
    const activePairs = allHbPairs.slice(0, Math.max(0, Math.round(allHbPairs.length * zipFrac)));
    const mtx = new THREE.Matrix4();
    const zeroMtx = new THREE.Matrix4().makeScale(0, 0, 0);
    const segA = new THREE.Vector3();
    const segB = new THREE.Vector3();
    let idxOut = 0;
    for (const [pA, pB] of activePairs) {
      for (let d = 0; d < 4 && idxOut < hbInst.count; d++) {
        const u0 = (d + 0.14) / 4;
        const u1 = (d + 0.76) / 4;
        segA.lerpVectors(pA, pB, u0);
        segB.lerpVectors(pA, pB, u1);
        placeCylinderMatrix(THREE, mtx, segA, segB, 0.03);
        hbInst.setMatrixAt(idxOut++, mtx);
      }
    }
    for (let i = idxOut; i < hbInst.count; i++) hbInst.setMatrixAt(i, zeroMtx);
    hbInst.instanceMatrix.needsUpdate = true;
    hbInst.visible = idxOut > 0;
  };
  updateDynamicHbonds(pts, ssOut, t12, t23);

  // 4. Nível 3: Envelope Cryo-EM Fresnel construído da forma nativa canônica (effP=200, unfold=0) e modulado continuamente
  const disulfideRefs = [];
  const saltBridgeRefs = [];
  if (t23 > 0.25) {
    group.userData.supportsCutaway = !isBasic;
    group.userData.cutawayOffset = 0.20;
    if (!isBasic) {
      const canonPts = computeResiduePositions(THREE, { residues, ss, level: 3, progress: 200, betaMode, nativePct: 100, isCollagen }).pts;
      const lobes = [];
      const stride = Math.max(2, Math.floor(canonPts.length / 8));
      for (let i = 0; i < canonPts.length; i += stride) {
        const p = canonPts[i];
        const rad = p.length();
        if (rad > 0.15) {
          lobes.push({ dir: [p.x / rad, p.y / rad, p.z / rad], r: Math.min(2.35, rad + 0.82), sharp: 2.2 });
        }
      }
      const shellGeo = buildOrganicSurfaceGeometry(THREE, lobes.length ? lobes : [{ dir: [1, 0, 0], r: 2.0, sharp: 1.8 }], 3);
      const shellFade = 1 - smoothstep(0.12, 0.88, clamp(1 - nativePct / 100, 0, 1));
      const op = 0.16 * shellFade * remap(t23, 0.25, 1.0);
      const shell = new THREE.Mesh(shellGeo, matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: op, vertexColors: true }));
      shell.renderOrder = 2;
      shell.visible = op > 0.008;
      thermalGroup.add(shell);
      group.userData.cryoShell = shell;
    }
    const disPairIndices = [];
    if (Array.isArray(forces?.disulfidePairs) && forces.disulfidePairs.length) {
      for (const dp of forces.disulfidePairs) {
        const ia = Array.isArray(dp) ? dp[0] : (dp?.a ?? dp?.i);
        const ib = Array.isArray(dp) ? dp[1] : (dp?.b ?? dp?.j);
        if (Number.isInteger(ia) && Number.isInteger(ib) && pts[ia] && pts[ib]) disPairIndices.push([ia, ib]);
      }
    } else {
      const cysIdx = [];
      residues.forEach((r, i) => { if (r?.aa === 'C') cysIdx.push(i); });
      for (let k = 0; k + 1 < cysIdx.length; k += 2) {
        if (pts[cysIdx[k]] && pts[cysIdx[k + 1]]) disPairIndices.push([cysIdx[k], cysIdx[k + 1]]);
      }
    }
    if (!hasDtt && disPairIndices.length) {
      const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
      for (const [ia, ib] of disPairIndices) {
        const bond = new THREE.Mesh(cylGeo, matBank.disulfide);
        bond.matrixAutoUpdate = false;
        thermalGroup.add(bond);
        disulfideRefs.push({ kind: 'bond', ia, ib, mesh: bond });
      }
    } else if (hasDtt && disPairIndices.length) {
      const shGeo = new THREE.SphereGeometry(0.16, 10, 8);
      for (const [ia, ib] of disPairIndices) {
        for (const iEnd of [ia, ib]) {
          const sh = new THREE.Mesh(shGeo, matBank.disulfide);
          sh.userData = { pickable: true, pickMeta: { kind: 'disulfide', label: 'Tiol reduzido (Cys–SH · DTT ativo)', title: 'Grupo Tiol Livre (–SH)', subtitle: 'Ponte S–S clivada por DTT', body: 'Agentes redutores convertem dissulfetos em grupos tiol livres.' } };
          thermalGroup.add(sh);
          disulfideRefs.push({ kind: 'thiol', ia: iEnd, mesh: sh });
        }
      }
    }
    if (!isBasic && Array.isArray(forces?.saltBridges) && forces.saltBridges.length) {
      const sbCyl = new THREE.CylinderGeometry(1, 1, 1, 6);
      for (const sb of forces.saltBridges) {
        const ia = Array.isArray(sb) ? sb[0] : (sb?.a ?? sb?.posIdx ?? sb?.i);
        const ib = Array.isArray(sb) ? sb[1] : (sb?.b ?? sb?.negIdx ?? sb?.j);
        if (Number.isInteger(ia) && Number.isInteger(ib) && pts[ia] && pts[ib]) {
          const sbMesh = new THREE.Mesh(sbCyl, matBank.basic);
          sbMesh.matrixAutoUpdate = false;
          thermalGroup.add(sbMesh);
          saltBridgeRefs.push({ ia, ib, mesh: sbMesh });
        }
      }
    }
  }

  const updateTertiaryBonds = (curPts, curT23, curNative) => {
    const showBonds = curT23 > 0.40;
    const mtx = new THREE.Matrix4();
    for (const ref of disulfideRefs) {
      ref.mesh.visible = showBonds;
      if (!showBonds) continue;
      if (ref.kind === 'bond' && curPts[ref.ia] && curPts[ref.ib]) {
        placeCylinderMatrix(THREE, mtx, curPts[ref.ia], curPts[ref.ib], 0.085);
        ref.mesh.matrix.copy(mtx);
      } else if (ref.kind === 'thiol' && curPts[ref.ia]) {
        ref.mesh.position.copy(curPts[ref.ia]);
      }
    }
    const showSb = showBonds && curNative > 40;
    for (const ref of saltBridgeRefs) {
      ref.mesh.visible = showSb;
      if (showSb && curPts[ref.ia] && curPts[ref.ib]) {
        placeCylinderMatrix(THREE, mtx, curPts[ref.ia], curPts[ref.ib], 0.032);
        ref.mesh.matrix.copy(mtx);
      }
    }
  };
  updateTertiaryBonds(pts, t23, nativePct);

  group.userData.dynamicExtras = {
    mutRings,
    sidechainRefs,
    hbInst,
    updateDynamicHbonds,
    updateTertiaryBonds
  };

  // 5. Anotações 3D ancoradas diretamente em Object3Ds vivos (acompanham morph e vibração!)
  const nMesh = group.userData.residueMeshes[0];
  const cMesh = group.userData.residueMeshes[group.userData.residueMeshes.length - 1];
  const hIdxMid = Math.max(0, ssOut.indexOf('H') >= 0 ? Math.min(pts.length - 1, ssOut.indexOf('H') + 4) : 2);
  const eIdxFirst = ssOut.indexOf('E');
  const eIdxMid = eIdxFirst >= 0 ? Math.min(pts.length - 1, eIdxFirst + 2) : Math.max(0, pts.length - 3);
  const isSecPhase = effP >= 45 && effP <= 155;
  const isTertPhase = effP > 155;
  group.userData.annotations = isSecPhase
    ? [
      { id: 'p2-h', anchor: group.userData.residueMeshes[hIdxMid], offset: [-0.35, 0.35, 0.2], label: isCollagen ? 'Hélice PP-II (Canhota)' : 'α-Hélice (Ribbon)', basicLabel: 'Hélice α', subtitle: 'Estrutura secundária', body: 'Estabilizada por pontes de hidrogênio intracadeia entre resíduos i e i+4.', colorHex: pal.accent, priority: 1 },
      { id: 'p2-e', anchor: group.userData.residueMeshes[eIdxMid], offset: [0.35, 0.35, 0.2], label: betaMode === 'para' ? 'Folha-β Paralela' : 'Folha-β Antiparalela', basicLabel: 'Folha β', subtitle: 'Fitas β estendidas', body: 'Fitas adjacentes estabilizadas por pontes de hidrogênio inter-fitas.', colorHex: pal.strandLead, priority: 1 },
      { id: 'p2-hb', anchor: group.userData.residueMeshes[eIdxMid], offset: [0, -0.35, 0.15], label: 'Pontes de H', subtitle: 'Estabilização secundária', body: 'Ligações não covalentes C=O···H–N que mantêm α-hélices e folhas-β.', colorHex: hbCol, priority: 2, visibleWhen: () => Boolean(hbInst?.visible) }
    ]
    : [
      { id: 'p-n', anchor: nMesh, offset: [0, 0.35, 0], label: 'N-Terminal', basicLabel: 'Início (N)', subtitle: 'Extremidade amino livre (−NH₃⁺)', body: 'Primeiro aminoácido incorporado na tradução ribossomal.', colorHex: pal.basic, priority: 1 },
      { id: 'p-c', anchor: cMesh, offset: [0, 0.35, 0], label: 'C-Terminal', basicLabel: 'Fim (C)', subtitle: 'Extremidade carboxila livre (−COO⁻)', body: 'Último aminoácido adicionado antes do códon STOP.', colorHex: pal.danger, priority: 1 },
      ...(isTertPhase ? [{ id: 'p-fold', anchor: group.userData.residueMeshes[Math.floor(pts.length * 0.5)], offset: [0, 0.35, 0.25], label: nativePct < 60 ? `Desnaturada (${Math.round(nativePct)}%)` : 'Núcleo Hidrofóbico', subtitle: 'Dobramento terciário', body: 'Resíduos apolares colapsam para o interior excluindo água (efeito hidrofóbico).', colorHex: nativePct < 60 ? pal.danger : pal.apolar, priority: 2 }] : [])
    ];
  group.userData.legend = isSecPhase
    ? [{ label: 'α-Hélice', colorHex: pal.accent }, { label: 'Folha-β', colorHex: pal.strandLead }, { label: 'Pontes H', colorHex: hbCol }]
    : [{ label: 'Apolar', colorHex: pal.apolar }, { label: 'Polar', colorHex: pal.polar }, { label: 'Ácido', colorHex: pal.acid }, { label: 'Básico', colorHex: pal.basic }];
  group.userData.focusPresets = isSecPhase
    ? [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 11.8, theta: 0.42, phi: 1.24 },
      { label: 'α-Hélice', target: [-2.4, 0, 0], radius: 5.8, theta: -0.42, phi: 1.18 },
      { label: 'Folha-β', target: [1.5, 0, 0], radius: 5.8, theta: 0.55, phi: 1.12 }
    ]
    : (isTertPhase
      ? [
        { label: 'Visão Geral', target: [0, 0, 0], radius: 10.5, theta: 0.42, phi: 1.24 },
        { label: 'Núcleo Hidrofóbico', target: [0, 0, 0], radius: 5.0, theta: 0.68, phi: 1.08 }
      ]
      : [
        { label: 'Visão Geral', target: [0, 0, 0], radius: 12.5, theta: 0.32, phi: 1.26 },
        { label: 'N-Term', target: pts[0].clone(), radius: 4.8, theta: -0.35, phi: 1.18 },
        { label: 'C-Term', target: pts[pts.length - 1].clone(), radius: 4.8, theta: 0.35, phi: 1.18 }
      ]);

  return group;
}

export function updateProtein3dState(group, opts = {}, THREE, matBank) {
  if (!group?.userData || !THREE || !matBank) return false;
  const ud = group.userData;
  if (ud.hbAnim) {
    const shiftT = clamp(opts.allostericT ?? 0, 0, 1);
    const relAngle = shiftT * 0.26;
    const bpgGap = shiftT * 0.22;
    ud.hbAnim.dimerA.rotation.y = -relAngle * 0.5;
    ud.hbAnim.dimerB.rotation.y = relAngle * 0.5;
    ud.hbAnim.dimerA.position.x = -bpgGap;
    ud.hbAnim.dimerB.position.x = bpgGap;
    if (ud.hbAnim.isSickle) ud.hbAnim.tet.rotation.y = shiftT * 0.14;
    return true;
  }

  const { model, ss, forces, level = 1, progress, betaMode = 'anti', repr = 'cartoon', colorMode = 'chem' } = opts;
  const effP = Number.isFinite(Number(progress)) ? clamp(Number(progress), 0, 300) : clamp((level - 1) * 100, 0, 300);
  if (effP > 205) return false;

  const isCollagen = model?.quaternaryKind === 'collagen' || model?.key === 'collagen';
  const residues = model?.residues?.length ? model.residues : [{ aa: 'M', name: 'Metionina', type: 'Apolar', mw: 149 }];
  const nativePct = effP > 130 ? (forces?.foldedPct ?? forces?.nativePct ?? 100) : 100;
  const { pts, ssOut, t12, t23 } = computeResiduePositions(THREE, { residues, ss, level, progress: effP, betaMode, nativePct, isCollagen });

  if (Array.isArray(ud.residueMeshes) && ud.residueMeshes.length === pts.length) {
    const showCa = t12 < 0.45 || repr === 'cpk' || repr === 'backbone';
    for (let i = 0; i < pts.length; i++) {
      const m = ud.residueMeshes[i];
      m.position.copy(pts[i]);
      if (m.userData?.basePos) m.userData.basePos.copy(pts[i]);
      if (m.userData?.origMat) m.material = showCa ? m.userData.origMat : matBank.hitProxy;
    }
  }

  // Atualizar TODOS os elementos decorativos (cadeias laterais, planos peptídicos, anéis de mutação, pontes H, S–S e salinas) in-place!
  const ex = ud.dynamicExtras;
  if (ex) {
    for (const mr of ex.mutRings) {
      if (pts[mr.idx]) mr.mesh.position.copy(pts[mr.idx]);
    }
    const showSc = t12 < 0.45;
    for (const sc of ex.sidechainRefs) {
      sc.mesh.visible = showSc;
      if (showSc && pts[sc.idx]) {
        sc.mesh.position.set(pts[sc.idx].x + sc.dx, pts[sc.idx].y + sc.dy, pts[sc.idx].z);
      }
    }
    ex.updateDynamicHbonds?.(pts, ssOut, t12, t23);
    ex.updateTertiaryBonds?.(pts, t23, nativePct);
  }

  if (ud.ribbonMesh && repr !== 'cpk' && pts.length >= 2) {
    const { sampled, styles } = buildRibbonProfile(THREE, { pts, ssOut, residues, repr, colorMode, nativePct, t12, t23, pal: matBank.palette });
    updateBishopRibbonInPlace(THREE, ud.ribbonMesh.geometry, sampled, styles, ud.ribbonRadialSegs || 12);
  }

  if (ud.cryoShell?.material) {
    const shellFade = 1 - smoothstep(0.12, 0.88, clamp(1 - nativePct / 100, 0, 1));
    const op = 0.16 * shellFade * remap(t23, 0.25, 1.0);
    ud.cryoShell.visible = op > 0.008;
    if (ud.cryoShell.visible) ud.cryoShell.material.opacity = op;
  }
  return true;
}

export function getProtein3dTopologyKey(opts = {}) {
  const m = opts.model || {};
  const effP = Number.isFinite(Number(opts.progress)) ? clamp(Number(opts.progress), 0, 300) : clamp(((opts.level || 1) - 1) * 100, 0, 300);
  const regime = effP > 205 ? 'Q' : (effP < 45 ? 'M1' : (effP <= 155 ? 'M2' : 'M3'));
  const hbTier = (regime === 'Q' && m.isSickleMode) ? (opts.allostericT > 0.65 ? 'F2' : (opts.allostericT > 0.25 ? 'F1' : 'F0')) : '';
  return `${m.key || 'wb'}|${m.isSickleMode ? 1 : 0}|${regime}${hbTier}|${opts.betaMode || 'anti'}|${opts.repr || 'cartoon'}|${opts.colorMode || 'chem'}|${opts.hasDtt ? 1 : 0}|${opts.detailLevel || 'intermediate'}`;
}

export function updateThermalVibration(group, phase, tempC) {
  const tg = group?.userData?.thermalGroup;
  if (!tg || tempC <= 42) {
    if (tg) tg.position.set(0, 0, 0);
    return;
  }
  // Vibração coerente do grupo inteiro: nunca descola esferas Cα do backbone!
  const amp = clamp((tempC - 42) / 53, 0, 1) * 0.14;
  tg.position.set(
    Math.sin(phase * 9.5) * amp,
    Math.cos(phase * 8.1) * amp * 0.85,
    Math.sin(phase * 7.3) * amp * 0.6
  );
  tg.rotation.z = Math.sin(phase * 5.2) * amp * 0.18;
}
