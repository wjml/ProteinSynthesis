/**
 * assets/js/beta/three/scene_pdb_3d.js
 * Renderizador WebGL 3D editorial para arquivos .pdb / .cif (AlphaFold / RCSB PDB):
 * - Cartoon Ribbon real via transporte paralelo de Bishop (α-hélice chanfrada + folha-β com ponta de seta 3D)
 * - Classificação secundária real via ângulos diedros (φ, ψ) de Ramachandran
 * - Vertex Colors nativos para pLDDT (4 faixas AlphaFold), Bioquímica ou Cadeia em 1 draw call por segmento
 * - Suporta até 1.200 resíduos a 60 fps + raycast em cada resíduo + legenda e rótulos adaptados ao Nível
 */

import { computeRamachandranAngles } from '../pdb_ramachandran_engine.js';
import { placeCylinderMatrix } from './mol_materials_3d.js';
import { buildBishopRibbonGeometry } from './mol_primitives_3d.js';

const AA3_TYPE = {
  ALA: 'Apolar', VAL: 'Apolar', LEU: 'Apolar', ILE: 'Apolar', PRO: 'Apolar', PHE: 'Apolar', TRP: 'Apolar', MET: 'Apolar',
  GLY: 'Polar', SER: 'Polar', THR: 'Polar', CYS: 'Polar', TYR: 'Polar', ASN: 'Polar', GLN: 'Polar',
  ASP: 'Ácido', GLU: 'Ácido',
  LYS: 'Básico', ARG: 'Básico', HIS: 'Básico'
};

const AA3_SCALE = {
  GLY: 0.72, ALA: 0.82, SER: 0.86, CYS: 0.90, PRO: 0.92, THR: 0.94, VAL: 0.96,
  ASP: 0.96, ASN: 0.96, ILE: 1.04, LEU: 1.04, GLU: 1.04, GLN: 1.04, MET: 1.06,
  HIS: 1.08, LYS: 1.12, PHE: 1.16, ARG: 1.18, TYR: 1.20, TRP: 1.28
};

function colorForResidue(THREE, res, chainIdx, colorMode, palette) {
  if (colorMode === 'plddt') {
    const s = Number(res.plddt) || 0;
    if (s >= 90) return new THREE.Color('#0053d6');
    if (s >= 70) return new THREE.Color('#65cbf3');
    if (s >= 50) return new THREE.Color('#ffdb13');
    return new THREE.Color('#ff7d45');
  }
  if (colorMode === 'chem') {
    const t = AA3_TYPE[String(res.resName || '').toUpperCase()] || 'Apolar';
    if (t === 'Ácido') return new THREE.Color(palette.acid);
    if (t === 'Básico') return new THREE.Color(palette.basic);
    if (t === 'Polar') return new THREE.Color(palette.polar);
    return new THREE.Color(palette.apolar);
  }
  const chainPalette = [palette.accent, palette.strandLead, palette.strandLag, palette.apolar, palette.success, palette.iridescentEnd];
  return new THREE.Color(chainPalette[chainIdx % chainPalette.length]);
}

function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function classifySecondary(residues, ssHints = null) {
  const n = residues.length;
  const raw = new Array(n).fill('C');
  let hintHits = 0;
  if (ssHints && typeof ssHints === 'object') {
    for (let i = 0; i < n; i++) {
      const h = ssHints[`${residues[i].chain || 'A'}:${residues[i].resSeq}`];
      if (h === 'H' || h === 'E') { raw[i] = h; hintHits++; }
    }
  }
  if (hintHits === 0) {
    try {
      const rama = computeRamachandranAngles(residues);
      for (const pt of rama.points || []) {
        if (pt.region === 'alpha_helix') raw[pt.index] = 'H';
        else if (pt.region === 'beta_sheet') raw[pt.index] = 'E';
      }
    } catch { /* fallback */ }
    // Fallback geométrico por distâncias Cα–Cα (funciona mesmo em PDBs sintéticos ou Cα-only)
    for (let i = 0; i < n; i++) {
      if (raw[i] !== 'C') continue;
      const ca = residues[i].CA;
      if (!ca) continue;
      if (i + 3 < n && residues[i + 3].CA && residues[i + 3].chain === residues[i].chain) {
        const d3 = dist3(ca, residues[i + 3].CA);
        const d4 = (i + 4 < n && residues[i + 4].CA && residues[i + 4].chain === residues[i].chain)
          ? dist3(ca, residues[i + 4].CA) : 6.2;
        if (d3 >= 4.2 && d3 <= 6.0 && d4 >= 5.2 && d4 <= 7.2) {
          raw[i] = 'H';
          continue;
        }
        const d2 = (i + 2 < n && residues[i + 2].CA) ? dist3(ca, residues[i + 2].CA) : 0;
        if (d2 >= 5.8 && d3 >= 8.2 && d3 <= 11.8) {
          raw[i] = 'E';
        }
      }
    }
  }
  // Suavização: mantém H >= 3 e E >= 2
  const out = raw.slice();
  for (let i = 0; i < out.length; i++) {
    if (out[i] === 'H') {
      const run = (out[i - 1] === 'H' ? 1 : 0) + 1 + (out[i + 1] === 'H' ? 1 : 0);
      if (run < 2) out[i] = 'C';
    } else if (out[i] === 'E') {
      if (out[i - 1] !== 'E' && out[i + 1] !== 'E') out[i] = 'C';
    }
  }
  return out;
}

export function buildPdb3dScene(THREE, parsed, { repr = 'cartoon', colorMode = 'chain', detailLevel = 'intermediate' } = {}, matBank) {
  const group = new THREE.Group();
  const residues = (parsed?.residues || []).filter((r) => r && r.CA);
  if (!residues.length) return group;

  const ssArr = classifySecondary(residues, parsed?.ssHints);

  // 1. Centralizar e normalizar escala (~11 unidades de diâmetro)
  let cx = 0; let cy = 0; let cz = 0;
  for (const r of residues) { cx += r.CA.x; cy += r.CA.y; cz += r.CA.z; }
  cx /= residues.length; cy /= residues.length; cz /= residues.length;

  let maxR = 1;
  const centered = residues.map((r, i) => {
    const v = new THREE.Vector3(r.CA.x - cx, r.CA.y - cy, r.CA.z - cz);
    const d = v.length();
    if (d > maxR) maxR = d;
    return { res: r, v, ss: ssArr[i] || 'C', idx: i };
  });
  const scale = 5.5 / maxR;
  centered.forEach((c) => c.v.multiplyScalar(scale));

  const chainOrder = [...new Set(residues.map((r) => r.chain || 'A'))];
  const chainIndexOf = (ch) => Math.max(0, chainOrder.indexOf(ch || 'A'));

  // 2. Quebrar por cadeia e gaps > 5.2 Å
  const segments = [];
  let curSeg = null;
  let prevRaw = null;
  for (const item of centered) {
    const ch = item.res.chain || 'A';
    const raw = item.res.CA;
    const gap = prevRaw && curSeg?.chain === ch
      ? Math.hypot(raw.x - prevRaw.x, raw.y - prevRaw.y, raw.z - prevRaw.z)
      : 999;
    if (!curSeg || curSeg.chain !== ch || gap > 5.2) {
      curSeg = { chain: ch, items: [] };
      segments.push(curSeg);
    }
    curSeg.items.push(item);
    prevRaw = raw;
  }

  // 3. Cartoon Ribbon Bishop (com vertex colors reais pLDDT/chem/chain e ponta de seta β)
  if (repr !== 'cpk') {
    const subDiv = detailLevel === 'basic' ? 2 : 3;
    for (const seg of segments) {
      if (seg.items.length < 2) continue;
      const ptsRaw = seg.items.map((it) => it.v);
      const curve = new THREE.CatmullRomCurve3(ptsRaw);
      const totalSamples = Math.min(480, Math.max(12, seg.items.length * subDiv));
      const sampledPts = [];
      const styles = [];
      const guideNormals = [];
      const chIdx = chainIndexOf(seg.chain);

      for (let s = 0; s <= totalSamples; s++) {
        const u = s / totalSamples;
        sampledPts.push(curve.getPoint(u));
        const resPos = u * (seg.items.length - 1);
        const rIdx = Math.min(seg.items.length - 1, Math.round(resPos));
        const item = seg.items[rIdx];
        const col = colorForResidue(THREE, item.res, chIdx, colorMode, matBank.palette);
        if (item.ss === 'E' && rIdx > 0 && rIdx + 1 < seg.items.length) {
          // Normal pelo plano de 3 Cα consecutivos: evita folha-β vista de quina!
          const vPrev = new THREE.Vector3().subVectors(seg.items[rIdx - 1].v, item.v);
          const vNext = new THREE.Vector3().subVectors(seg.items[rIdx + 1].v, item.v);
          const plN = new THREE.Vector3().crossVectors(vPrev, vNext);
          if (plN.lengthSq() > 1e-4) guideNormals.push(plN.normalize());
          else guideNormals.push(new THREE.Vector3(0, 0, 1));
        } else if (item.res.C && item.res.O) {
          guideNormals.push(new THREE.Vector3(
            item.res.O.x - item.res.C.x,
            item.res.O.y - item.res.C.y,
            item.res.O.z - item.res.C.z
          ));
        } else {
          guideNormals.push(null);
        }

        if (repr === 'backbone') {
          styles.push({ w: 0.085, h: 0.085, flat: false, color: col });
        } else if (item.ss === 'H') {
          styles.push({ w: 0.28, h: 0.09, flat: false, color: col });
        } else if (item.ss === 'E') {
          const isEndOfBeta = rIdx >= seg.items.length - 1 || seg.items[rIdx + 1]?.ss !== 'E';
          const isPreEnd = !isEndOfBeta && (rIdx + 2 >= seg.items.length || seg.items[rIdx + 2]?.ss !== 'E');
          const w = isEndOfBeta ? 0.08 : (isPreEnd ? 0.50 : 0.30);
          styles.push({ w, h: 0.075, flat: true, color: col });
        } else {
          styles.push({ w: 0.08, h: 0.08, flat: false, color: col });
        }
      }

      const geo = buildBishopRibbonGeometry(THREE, sampledPts, styles, detailLevel === 'basic' ? 8 : 10, { guideNormals });
      group.add(new THREE.Mesh(geo, matBank.vertexRibbon));
    }
  }

  // 4. InstancedMesh para átomos Cα (pickable em todos os modos + CPK escalado por volume)
  const baseRadius = repr === 'cpk' ? 0.34 : (repr === 'backbone' ? 0.15 : 0.14);
  const sphereGeo = new THREE.SphereGeometry(baseRadius, 12, 10);
  const instMat = repr === 'cartoon'
    ? matBank.hitProxy
    : new (THREE.MeshPhysicalMaterial || THREE.MeshStandardMaterial)({
      color: 0xffffff,
      roughness: 0.26,
      metalness: 0.05,
      ...(THREE.MeshPhysicalMaterial ? { clearcoat: 0.55 } : {})
    });
  const instMesh = new THREE.InstancedMesh(sphereGeo, instMat, centered.length);
  const mtx = new THREE.Matrix4();
  const qId = new THREE.Quaternion();
  const scV = new THREE.Vector3();
  const metaList = [];

  for (let i = 0; i < centered.length; i++) {
    const { res, v, ss } = centered[i];
    const aaScale = repr === 'cpk' ? (AA3_SCALE[String(res.resName || '').toUpperCase()] || 1.0) : 1.0;
    scV.setScalar(aaScale);
    mtx.compose(v, qId, scV);
    instMesh.setMatrixAt(i, mtx);
    instMesh.setColorAt(i, colorForResidue(THREE, res, chainIndexOf(res.chain), colorMode, matBank.palette));
    const ssTag = ss === 'H' ? 'α-hélice' : (ss === 'E' ? 'Folha-β' : 'Loop');
    metaList.push({
      kind: 'pdb',
      resIdx: i,
      label: `${res.resName} ${res.chain}:${res.resSeq} · ${ssTag}${res.plddt ? ` · pLDDT ${res.plddt.toFixed(1)}` : ''}`,
      title: `${res.resName} (${res.chain}:${res.resSeq})`,
      subtitle: `${ssTag}${res.plddt ? ` · pLDDT ${res.plddt.toFixed(1)}` : ''}`,
      body: `Classe bioquímica: ${AA3_TYPE[String(res.resName || '').toUpperCase()] || 'Apolar'}.`
    });
  }
  instMesh.instanceMatrix.needsUpdate = true;
  if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
  instMesh.userData = { pickable: true, pickItems: metaList, instanceMeta: metaList };
  group.add(instMesh);

  // 4b. Pontes Dissulfeto nativas (SSBOND) e Heteroátomos/Ligantes (HETATM)
  if (Array.isArray(parsed?.ssBonds) && parsed.ssBonds.length) {
    const byKey = new Map(centered.map((c) => [`${c.res.chain || 'A'}:${c.res.resSeq}`, c.v]));
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
    const ssMtx = new THREE.Matrix4();
    for (const sb of parsed.ssBonds) {
      const pA = byKey.get(sb.a);
      const pB = byKey.get(sb.b);
      if (pA && pB) {
        const mesh = new THREE.Mesh(cylGeo, matBank.disulfide);
        placeCylinderMatrix(THREE, ssMtx, pA, pB, 0.085);
        mesh.applyMatrix4(ssMtx);
        mesh.userData = { pickable: true, pickMeta: { kind: 'ssbond', label: `Ponte S–S (${sb.a} — ${sb.b})`, title: 'Ponte Dissulfeto (SSBOND)', subtitle: `${sb.a} ↔ ${sb.b}`, body: 'Ligação covalente entre cisteínas registrada no arquivo PDB/mmCIF.' } };
        group.add(mesh);
      }
    }
  }
  if (Array.isArray(parsed?.hetAtoms) && parsed.hetAtoms.length) {
    const hetGeo = new THREE.SphereGeometry(0.20, 12, 10);
    for (const h of parsed.hetAtoms.slice(0, 60)) {
      const v = new THREE.Vector3((h.x - cx) * scale, (h.y - cy) * scale, (h.z - cz) * scale);
      const hm = new THREE.Mesh(hetGeo, h.resName === 'HEM' ? matBank.hbHeme : matBank.hbIron);
      hm.position.copy(v);
      hm.userData = { pickable: true, pickMeta: { kind: 'hetatm', label: `Ligante ${h.resName} (${h.name})`, title: `HETATM ${h.resName}`, subtitle: `Átomo ${h.name} · Cadeia ${h.chain}`, body: 'Cofator, íon metálico ou ligante ligado à estrutura 3D.' } };
      group.add(hm);
    }
  }

  // Halo 3D de destaque para seleção bidirecional (PDB <-> Ramachandran)
  const highlightRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 10, 24), matBank.atpGlow);
  highlightRing.visible = false;
  group.add(highlightRing);
  group.userData.highlightRing = highlightRing;
  group.userData.centeredCoords = centered.map((c) => c.v.clone());

  // 5. Legenda cromática + Rótulos 3D + Foco Guiado
  const pal = matBank.palette;
  const firstPt = centered[0].v;
  const lastPt = centered[centered.length - 1].v;
  group.userData.annotations = [
    { id: 'pdb-n', anchor: firstPt.clone(), label: 'N-Terminal', basicLabel: 'Início (N)', colorHex: pal.basic, priority: 1, cameraFocus: { target: firstPt.clone(), radius: 5.2 } },
    { id: 'pdb-c', anchor: lastPt.clone(), label: 'C-Terminal', basicLabel: 'Fim (C)', colorHex: pal.danger, priority: 1, cameraFocus: { target: lastPt.clone(), radius: 5.2 } }
  ];
  group.userData.legend = colorMode === 'plddt'
    ? [
      { label: 'pLDDT >90', colorHex: '#0053d6' },
      { label: '70–90', colorHex: '#65cbf3' },
      { label: '50–70', colorHex: '#ffdb13' },
      { label: '<50', colorHex: '#ff7d45' }
    ]
    : (colorMode === 'chem'
      ? [
        { label: 'Apolar', colorHex: pal.apolar },
        { label: 'Polar', colorHex: pal.polar },
        { label: 'Ácido', colorHex: pal.acid },
        { label: 'Básico', colorHex: pal.basic }
      ]
      : chainOrder.slice(0, 4).map((ch, idx) => ({ label: `Cadeia ${ch}`, colorHex: [pal.accent, pal.strandLead, pal.strandLag, pal.apolar][idx % 4] })));
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 13 },
    { label: 'N-Term', target: firstPt.clone(), radius: 5.5, advancedOnly: true },
    { label: 'C-Term', target: lastPt.clone(), radius: 5.5, advancedOnly: true }
  ];

  return group;
}

export function highlightPdbResidue(group, resIdx) {
  const ring = group?.userData?.highlightRing;
  const coords = group?.userData?.centeredCoords;
  if (!ring || !coords) return null;
  if (!Number.isInteger(resIdx) || resIdx < 0 || resIdx >= coords.length) {
    ring.visible = false;
    return null;
  }
  ring.position.copy(coords[resIdx]);
  ring.visible = true;
  return coords[resIdx];
}
