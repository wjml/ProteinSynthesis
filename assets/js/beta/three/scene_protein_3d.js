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
  buildOrganicSurfaceGeometry,
  buildDashedBondsInstanced,
  buildPorphyrinHemeGroup
} from './mol_primitives_3d.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const AROMATIC = new Set(['F', 'Y', 'W', 'H', 'P']);
const BRANCHED = new Set(['V', 'L', 'I']);

function colorHexForResidue(r, colorMode, nativePct, pal) {
  if (colorMode === 'chain') return pal.accent;
  if (colorMode === 'plddt') return nativePct >= 85 ? '#0053d6' : (nativePct >= 65 ? '#65cbf3' : (nativePct >= 45 ? '#ffdb13' : '#ff7d45'));
  const t = String(r?.type || '').toLowerCase();
  if (t.includes('ácid') || t.includes('acid')) return pal.acid;
  if (t.includes('básic') || t.includes('basic')) return pal.basic;
  if (t.includes('polar') && !t.includes('apolar')) return pal.polar;
  return pal.apolar;
}

function computeResiduePositions(THREE, { residues, ss, level, progress, betaMode, nativePct }) {
  const n = Math.max(1, residues.length);
  const pts = [];
  const ssOut = [];
  const unfold = 1 - clamp(nativePct / 100, 0, 1);

  if (level === 2 || (level !== 1 && level !== 3 && progress >= 50 && progress < 150)) {
    // Motivo contínuo bem-formado: metade α-hélice (ou todo H) + folha-β de 2 fitas (sem fios cruzando!)
    const hCount = Math.max(4, Math.min(n, Math.round(n * 0.55)));
    const eTotal = Math.max(0, n - hCount);
    const e1Len = Math.ceil(eTotal / 2);
    for (let i = 0; i < n; i++) {
      if (i < hCount) {
        const u = hCount > 1 ? i / (hCount - 1) : 0;
        const ang = i * ((2 * Math.PI) / 3.6);
        pts.push(new THREE.Vector3(-2.6 + Math.cos(ang) * 0.72, -2.0 + u * 4.0, Math.sin(ang) * 0.72));
        ssOut.push('H');
      } else {
        const ei = i - hCount;
        const inSecond = ei >= e1Len;
        const localLen = inSecond ? Math.max(1, eTotal - e1Len) : Math.max(1, e1Len);
        const localPos = inSecond ? ei - e1Len : ei;
        const u = localLen > 1 ? localPos / (localLen - 1) : 0;
        const dir = betaMode === 'para' ? 1 : (inSecond ? 1 : -1);
        const y = (dir > 0 ? (u - 0.5) : (0.5 - u)) * 3.6;
        const x = inSecond ? 1.85 : 0.55;
        const z = (localPos % 2 === 0 ? 0.16 : -0.16);
        pts.push(new THREE.Vector3(x, y, z));
        ssOut.push('E');
      }
    }
    return { pts, ssOut };
  }

  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    let x = 0; let y = 0; let z = 0;
    const st = ss?.states?.[i] || 'C';
    if (level === 1 || progress < 50) {
      const span = Math.min(13.5, n * 0.85);
      x = (t - 0.5) * span;
      y = (i % 2 === 0 ? 0.42 : -0.42);
      z = Math.sin(i * 0.65) * 0.18;
      ssOut.push('C');
    } else {
      const phi = i * 2.399963;
      const rGlob = 2.4 * Math.cbrt((i + 1) / n) + 0.55;
      const gx = Math.cos(phi) * rGlob * Math.sin(t * Math.PI * 0.85 + 0.22);
      const gy = (t - 0.5) * 4.2 + Math.sin(phi * 1.7) * 0.75;
      const gz = Math.sin(phi) * rGlob * Math.sin(t * Math.PI * 0.85 + 0.22);

      const cx = (t - 0.5) * Math.min(13, n * 0.72);
      const cy = Math.sin(i * 0.9) * 1.25;
      const cz = Math.cos(i * 0.7) * 1.05;

      x = gx * (1 - unfold) + cx * unfold;
      y = gy * (1 - unfold) + cy * unfold;
      z = gz * (1 - unfold) + cz * unfold;
      ssOut.push(unfold > 0.55 ? 'C' : (st === 'H' || st === 'E' ? st : 'H'));
    }
    pts.push(new THREE.Vector3(x, y, z));
  }
  return { pts, ssOut };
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

function addQuaternaryPreset(THREE, group, { model, hasDtt, allostericT = 1, repr, detailLevel = 'intermediate' }, matBank) {
  const kind = model?.quaternaryKind || model?.key || 'workbench';
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';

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
    group.userData.annotations = [
      { id: 'col-tri', anchor: [0, 0.9, 0], label: 'Tripla-Hélice (Gly-X-Y)', basicLabel: '3 Cadeias Trançadas', colorHex: pal.accent, priority: 1 },
      { id: 'col-hb', anchor: [1.2, -0.7, 0.5], label: 'Pontes de H Intercadeia', colorHex: '#facc15', priority: 2 }
    ];
    group.userData.legend = [
      { label: 'Cadeia α1', colorHex: pal.accent },
      { label: 'Cadeia α2', colorHex: pal.strandLead },
      { label: 'Cadeia α3', colorHex: pal.strandLag }
    ];
    return;
  }

  if (kind === 'insulin') {
    const chainA = [];
    const chainB = [];
    for (let i = 0; i < 21; i++) {
      const t = i / 20;
      const ang = i * 1.45;
      chainA.push(new THREE.Vector3((t - 0.5) * 6.4, 1.35 + Math.cos(ang) * 0.48, Math.sin(ang) * 0.48));
    }
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      const ang = i * 1.5;
      chainB.push(new THREE.Vector3((t - 0.5) * 8.2, -1.2 + Math.cos(ang) * 0.58, Math.sin(ang) * 0.58));
    }
    addBishopChain(THREE, group, chainA, pal.accent, {
      w: 0.24, h: 0.085, segs: 60,
      pickMeta: { kind: 'subunit', label: 'Insulina · Cadeia A (21 aa)', title: 'Cadeia A (21 aa)', subtitle: 'Ponte intracadeia CysA6–CysA11', body: 'Duas α-hélices curtas estabilizadas por ponte dissulfeto interna.' }
    }, matBank);
    addBishopChain(THREE, group, chainB, pal.strandLead, {
      w: 0.26, h: 0.09, segs: 76,
      pickMeta: { kind: 'subunit', label: 'Insulina · Cadeia B (30 aa)', title: 'Cadeia B (30 aa)', subtitle: 'α-hélice central + cauda β', body: 'Ancora a cadeia A por duas pontes dissulfeto intercadeia (A7–B7 e A20–B19).' }
    }, matBank);

    if (!hasDtt) {
      const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
      const pairs = [
        [chainA[6], chainB[6], 'Ponte Dissulfeto A7–B7'],
        [chainA[19], chainB[18], 'Ponte Dissulfeto A20–B19'],
        [chainA[5], chainA[10], 'Ponte Intracadeia A6–A11']
      ];
      const mtx = new THREE.Matrix4();
      for (const [p1, p2, lbl] of pairs) {
        const m = new THREE.Mesh(cylGeo, matBank.disulfide);
        placeCylinderMatrix(THREE, mtx, p1, p2, 0.085);
        m.applyMatrix4(mtx);
        m.userData = { pickable: true, pickMeta: { kind: 'disulfide', label: lbl, title: lbl, subtitle: 'Ligação covalente Cys–S–S–Cys', body: 'Rompida por agentes redutores como DTT ou β-mercaptoetanol.' } };
        group.add(m);
      }
    }
    group.userData.annotations = [
      { id: 'ins-a', anchor: [0, 1.85, 0], label: 'Cadeia A (21 aa)', colorHex: pal.accent, priority: 1 },
      { id: 'ins-b', anchor: [0, -1.75, 0], label: 'Cadeia B (30 aa)', colorHex: pal.strandLead, priority: 1 },
      { id: 'ins-ss', anchor: [-1.1, 0.1, 0.3], label: 'Pontes S–S', colorHex: '#eab308', priority: 2 }
    ];
    return;
  }

  if (kind === 'hemoglobin' || kind === 'hba' || kind === 'hbs') {
    const isSickle = Boolean(model?.isSickleMode);
    const shiftT = clamp(allostericT, 0, 1);
    const boundO2 = shiftT < 0.55;
    const subOffsets = [
      { label: 'α₁', pos: [-2.05, 1.40, 0.85], hex: pal.accent },
      { label: 'α₂', pos: [2.05, -1.40, 0.85], hex: pal.strandLead },
      { label: 'β₁', pos: [2.05, 1.40, -0.85], hex: pal.strandLag },
      { label: 'β₂', pos: [-2.05, -1.40, -0.85], hex: pal.apolar }
    ];
    const valGeo = new THREE.SphereGeometry(0.35, 16, 14);

    const buildTetramer = (centerX, centerY, centerZ, rotY = 0) => {
      const tet = new THREE.Group();
      tet.position.set(centerX, centerY, centerZ);
      tet.rotation.y = rotY;
      subOffsets.forEach((s, si) => {
        const pts = [];
        for (let k = 0; k < 24; k++) {
          const u = k / 23;
          const a = k * 1.82 + si;
          pts.push(new THREE.Vector3(
            s.pos[0] + Math.cos(a) * (0.92 + Math.sin(u * Math.PI) * 0.42),
            s.pos[1] + (u - 0.5) * 2.0,
            s.pos[2] + Math.sin(a) * (0.92 + Math.sin(u * Math.PI) * 0.42)
          ));
        }
        addBishopChain(THREE, tet, pts, s.hex, {
          w: 0.25, h: 0.085, segs: 52,
          pickMeta: {
            kind: 'subunit',
            label: `Subunidade ${s.label} (${isSickle && si >= 2 ? 'β-globina HbS · Val6' : 'Globina'})`,
            title: `Subunidade ${s.label}`,
            subtitle: boundO2 ? 'Estado R (Oxi)' : 'Estado T (Desoxi)',
            body: isSickle && si >= 2
              ? 'Substituição Glu6→Val6 expõe uma saliência hidrofóbica que polimeriza no estado T.'
              : 'Enovelamento globínico de 8 α-hélices abrigando o bolso hidrofóbico do grupo Heme.'
          }
        }, matBank);

        const hemeGrp = buildPorphyrinHemeGroup(THREE, matBank, { boundO2, detailLevel });
        hemeGrp.position.set(s.pos[0] * 0.84, s.pos[1] * 0.84, s.pos[2] * 0.84);
        hemeGrp.rotation.set(0.5 + si * 0.4, si * 0.5, 0.2);
        tet.add(hemeGrp);

        if (isSickle && si >= 2) {
          const v6 = new THREE.Mesh(valGeo, matBank.hbVal6);
          v6.position.set(s.pos[0] * 1.32, s.pos[1] * 0.90, s.pos[2] * 1.12);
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
          tet.add(v6);
        }
      });
      return tet;
    };

    group.add(buildTetramer(0, 0, 0, shiftT * 0.14));
    if (isSickle && shiftT > 0.25) {
      const copies = shiftT > 0.65 ? [-1, 1] : [1];
      for (const side of copies) {
        const neighbor = buildTetramer(side * (6.1 - shiftT * 0.65), side * 0.3, 0, side * 0.38);
        neighbor.scale.setScalar(0.84);
        group.add(neighbor);
      }
    }
    group.userData.annotations = [
      { id: 'hb-a1', anchor: [-2.05, 2.3, 0.85], label: 'Subunidade α₁', basicLabel: 'Cadeia α', colorHex: pal.accent, priority: 1 },
      { id: 'hb-heme', anchor: [1.72, 1.18, -0.72], label: boundO2 ? 'Heme Fe²⁺ + O₂' : 'Heme Fe²⁺ (Desoxi)', basicLabel: 'Heme (Ferro)', colorHex: '#f59e0b', priority: 1, cameraFocus: { target: [1.72, 1.18, -0.72], radius: 4.8 } },
      ...(isSickle ? [{ id: 'hb-val6', anchor: [-2.7, -1.3, -1.0], label: 'Val6 (HbS)', colorHex: pal.danger, priority: 1, cameraFocus: { target: [-2.7, -1.3, -1.0], radius: 5.0 } }] : [])
    ];
    group.userData.legend = [
      { label: 'α₁ / α₂', colorHex: pal.accent },
      { label: 'β₁ / β₂', colorHex: pal.strandLag },
      { label: 'Heme Fe²⁺', colorHex: '#f59e0b' },
      ...(isSickle ? [{ label: 'Val6 (HbS)', colorHex: pal.danger }] : [])
    ];
    group.userData.focusPresets = [
      { label: 'Visão Geral', target: [0, 0, 0], radius: 13.5 },
      { label: 'Heme Fe²⁺', target: [1.72, 1.18, -0.72], radius: 4.8 },
      ...(isSickle ? [{ label: 'Val6 HbS', target: [-2.7, -1.3, -1.0], radius: 5.0 }] : [])
    ];
    return;
  }

  // Fallback quaternário (dímero da Bancada)
  const res = model?.residues || [];
  const { pts: basePts } = computeResiduePositions(THREE, { residues: res, ss: null, level: 3, progress: 200, betaMode: 'anti', nativePct: 100 });
  const subA = basePts.map((p) => p.clone().add(new THREE.Vector3(-2.1, 0, 0)));
  const subB = basePts.map((p) => p.clone().multiply(new THREE.Vector3(-1, 1, -1)).add(new THREE.Vector3(2.1, 0, 0)));
  addBishopChain(THREE, group, subA, pal.accent, { w: 0.24, h: 0.085, segs: 52 }, matBank);
  addBishopChain(THREE, group, subB, pal.strandLead, { w: 0.24, h: 0.085, segs: 52 }, matBank);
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
    colorMode = 'chem',
    detailLevel = 'intermediate'
  } = opts || {};

  const group = new THREE.Group();
  const pal = matBank.palette;
  const isBasic = detailLevel === 'basic';
  const isAdv = detailLevel === 'advanced';
  const residues = model?.residues?.length ? model.residues : [{ aa: 'M', name: 'Metionina', type: 'Apolar', mw: 149 }];

  if (level === 4 || progress >= 250) {
    addQuaternaryPreset(THREE, group, { model, hasDtt, allostericT, repr, detailLevel }, matBank);
    return group;
  }

  const nativePct = level === 3 ? (forces?.nativePct ?? 100) : 100;
  const { pts, ssOut } = computeResiduePositions(THREE, { residues, ss, level, progress, betaMode, nativePct });
  const thermalGroup = new THREE.Group();
  group.add(thermalGroup);
  group.userData.thermalGroup = thermalGroup;
  group.userData.basePoints = pts.map((p) => p.clone());
  group.userData.residueMeshes = [];

  // 1. Bishop Cartoon Ribbon (α chanfrada + folha-β com ponta de seta 3D + vertex colors!)
  if (repr !== 'cpk' && pts.length >= 2) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const segs = Math.min(180, Math.max(24, pts.length * 4));
    const sampled = [];
    const styles = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      sampled.push(curve.getPoint(u));
      const rIdx = Math.min(pts.length - 1, Math.round(u * (pts.length - 1)));
      const st = ssOut[rIdx] || 'C';
      const hex = level === 2
        ? (st === 'E' ? pal.strandLead : pal.accent)
        : colorHexForResidue(residues[rIdx], colorMode, nativePct, pal);
      const col = new THREE.Color(hex);
      if (repr === 'backbone' || level === 1) {
        styles.push({ w: 0.11, h: 0.11, flat: false, color: col });
      } else if (st === 'E') {
        const isEnd = rIdx >= pts.length - 1 || ssOut[rIdx + 1] !== 'E';
        const isPre = !isEnd && (rIdx + 2 >= pts.length || ssOut[rIdx + 2] !== 'E');
        styles.push({ w: isEnd ? 0.08 : (isPre ? 0.50 : 0.30), h: 0.075, flat: true, color: col });
      } else if (st === 'H') {
        styles.push({ w: 0.30, h: 0.09, flat: false, color: col });
      } else {
        styles.push({ w: 0.095, h: 0.095, flat: false, color: col });
      }
    }
    const ribbonGeo = buildBishopRibbonGeometry(THREE, sampled, styles, isBasic ? 8 : 12);
    thermalGroup.add(new THREE.Mesh(ribbonGeo, matBank.vertexRibbon));
  }

  // 2. Esferas Cα clicáveis + planos peptídicos (Nível 1 advanced) + cadeias laterais estilizadas
  const showCaSpheres = level === 1 || repr === 'cpk' || repr === 'backbone';
  const sphereGeo = new THREE.SphereGeometry(repr === 'cpk' ? 0.48 : (level === 1 ? 0.30 : 0.22), 14, 12);
  const ringGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 6);
  const stubGeo = new THREE.CylinderGeometry(0.055, 0.07, 0.46, 7);
  const planeGeo = THREE.BoxGeometry ? new THREE.BoxGeometry(0.62, 0.34, 0.04) : null;
  const planeMat = planeGeo ? matBank.makeEnzymeShell(pal.iridescentEnd, { opacity: 0.18 }) : null;

  pts.forEach((p, idx) => {
    const r = residues[idx] || {};
    let mat = matBank.chemForType(r.type);
    if (colorMode === 'chain') mat = matBank.chains[0];
    else if (colorMode === 'plddt') mat = matBank.plddtForScore(level === 3 ? nativePct : 92);
    if (idx === 0 && level === 1) mat = matBank.nTerm;
    else if (idx === pts.length - 1 && level === 1) mat = matBank.cTerm;

    const mesh = new THREE.Mesh(sphereGeo, showCaSpheres ? mat : matBank.makeEnzymeShell('#ffffff', { opacity: 0.01 }));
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
    thermalGroup.add(mesh);
    group.userData.residueMeshes.push(mesh);

    if (level === 1 && !isBasic) {
      const dirY = idx % 2 === 0 ? 1 : -1;
      if (r.aa !== 'G') {
        if (AROMATIC.has(r.aa)) {
          const ring = new THREE.Mesh(ringGeo, mat);
          ring.position.set(p.x, p.y + dirY * 0.56, p.z);
          ring.rotation.x = Math.PI / 2;
          thermalGroup.add(ring);
        } else {
          const side = new THREE.Mesh(stubGeo, r.aa === 'C' || r.aa === 'M' ? matBank.disulfide : mat);
          side.position.set(p.x, p.y + dirY * 0.38, p.z);
          thermalGroup.add(side);
          if (BRANCHED.has(r.aa)) {
            const tip = new THREE.Mesh(stubGeo, mat);
            tip.scale.set(0.8, 0.55, 0.8);
            tip.position.set(p.x + 0.16, p.y + dirY * 0.58, p.z);
            tip.rotation.z = dirY * -0.5;
            thermalGroup.add(tip);
          }
        }
      }
      if (isAdv && planeGeo && idx + 1 < pts.length) {
        const pl = new THREE.Mesh(planeGeo, planeMat);
        pl.position.addVectors(p, pts[idx + 1]).multiplyScalar(0.5);
        thermalGroup.add(pl);
      }
    }
  });

  // 3. Pontes de Hidrogênio 3D tracejadas no nível 2 (α i→i+4 e inter-fitas β)
  if (level === 2 && !isBasic && pts.length >= 5) {
    const hbPairs = [];
    for (let i = 0; i + 4 < pts.length; i++) {
      if (ssOut[i] === 'H' && ssOut[i + 4] === 'H' && pts[i].distanceTo(pts[i + 4]) < 3.5) {
        hbPairs.push([pts[i], pts[i + 4]]);
      }
    }
    const eIdx = [];
    ssOut.forEach((s, i) => { if (s === 'E') eIdx.push(i); });
    const halfE = Math.floor(eIdx.length / 2);
    for (let k = 0; k < halfE; k += 2) {
      const a = pts[eIdx[k]];
      const b = pts[eIdx[betaMode === 'para' ? (halfE + k) : (eIdx.length - 1 - k)]];
      if (a && b && a.distanceTo(b) < 2.6) hbPairs.push([a, b]);
    }
    const hbInst = buildDashedBondsInstanced(THREE, hbPairs, matBank.hbondSolid, { radius: 0.03, dashes: 4 });
    if (hbInst) thermalGroup.add(hbInst);
  }

  // 4. Nível 3: Envelope Cryo-EM Fresnel (dissolve conforme nativePct cai) + Pontes S–S
  if (level === 3) {
    if (!isBasic && nativePct > 35) {
      const shellGeo = buildOrganicSurfaceGeometry(THREE, [
        { dir: [1, 0.5, 0.2], r: 3.1, sharp: 1.5 },
        { dir: [-0.9, -0.4, 0.3], r: 2.9, sharp: 1.6 },
        { dir: [0.1, 0.9, -0.7], r: 2.8, sharp: 1.7 }
      ], 3);
      const op = 0.06 + ((nativePct - 35) / 65) * 0.11;
      const shell = new THREE.Mesh(shellGeo, matBank.makeEnzymeShell(pal.accent, { rimHex: pal.iridescentEnd, opacity: op }));
      shell.renderOrder = 2;
      thermalGroup.add(shell);
    }
    if (!hasDtt) {
      const cysIdx = [];
      residues.forEach((r, i) => { if (r?.aa === 'C') cysIdx.push(i); });
      const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
      const mtx = new THREE.Matrix4();
      for (let k = 0; k + 1 < cysIdx.length; k += 2) {
        const p1 = pts[cysIdx[k]];
        const p2 = pts[cysIdx[k + 1]];
        if (p1 && p2) {
          const bond = new THREE.Mesh(cylGeo, matBank.disulfide);
          placeCylinderMatrix(THREE, mtx, p1, p2, 0.085);
          bond.applyMatrix4(mtx);
          thermalGroup.add(bond);
        }
      }
    }
  }

  // 5. Anotações 3D + Legenda + Foco Guiado
  const nPt = pts[0];
  const cPt = pts[pts.length - 1];
  group.userData.annotations = level === 2
    ? [
      { id: 'p2-h', anchor: [-2.6, 1.5, 0.4], label: 'α-Hélice (Ribbon)', basicLabel: 'Hélice α', colorHex: pal.accent, priority: 1 },
      { id: 'p2-e', anchor: [1.85, 1.4, 0], label: 'Folha-β (Seta 3D)', basicLabel: 'Folha β', colorHex: pal.strandLead, priority: 1 },
      { id: 'p2-hb', anchor: [1.1, 0, 0.2], label: 'Pontes de H', colorHex: '#facc15', priority: 2 }
    ]
    : [
      { id: 'p-n', anchor: nPt.clone(), label: 'N-Terminal', basicLabel: 'Início (N)', colorHex: pal.basic, priority: 1 },
      { id: 'p-c', anchor: cPt.clone(), label: 'C-Terminal', basicLabel: 'Fim (C)', colorHex: pal.danger, priority: 1 }
    ];
  group.userData.legend = level === 2
    ? [{ label: 'α-Hélice', colorHex: pal.accent }, { label: 'Folha-β', colorHex: pal.strandLead }, { label: 'Pontes H', colorHex: '#facc15' }]
    : [{ label: 'Apolar', colorHex: pal.apolar }, { label: 'Polar', colorHex: pal.polar }, { label: 'Ácido', colorHex: pal.acid }, { label: 'Básico', colorHex: pal.basic }];

  return group;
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
