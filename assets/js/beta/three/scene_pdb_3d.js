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
import { getMolGeomPool } from './mol_geom_pool_3d.js';
import { buildBishopRibbonGeometry, buildOrganicSurfaceGeometry } from './mol_primitives_3d.js';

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

function getPlddtHexes(palette) {
  return palette?.cbSafe
    ? ['#0072b2', '#56b4e9', '#f0e442', '#d55e00']
    : ['#0053d6', '#65cbf3', '#ffdb13', '#ff7d45'];
}

function colorForResidue(THREE, res, chainIdx, colorMode, palette) {
  if (colorMode === 'plddt') {
    const s = Number(res.plddt) || 0;
    const tiers = getPlddtHexes(palette);
    if (s >= 90) return new THREE.Color(tiers[0]);
    if (s >= 70) return new THREE.Color(tiers[1]);
    if (s >= 50) return new THREE.Color(tiers[2]);
    return new THREE.Color(tiers[3]);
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

function buildPdbLegend(colorMode, palette, chainOrder) {
  if (colorMode === 'plddt') {
    const tiers = getPlddtHexes(palette);
    return [
      { label: 'pLDDT >90', colorHex: tiers[0] },
      { label: '70–90', colorHex: tiers[1] },
      { label: '50–70', colorHex: tiers[2] },
      { label: '<50', colorHex: tiers[3] }
    ];
  }
  if (colorMode === 'chem') {
    return [
      { label: 'Apolar', colorHex: palette.apolar },
      { label: 'Polar', colorHex: palette.polar },
      { label: 'Ácido', colorHex: palette.acid },
      { label: 'Básico', colorHex: palette.basic }
    ];
  }
  return chainOrder.slice(0, 4).map((ch, idx) => ({
    label: `Cadeia ${ch}`,
    colorHex: [palette.accent, palette.strandLead, palette.strandLag, palette.apolar][idx % 4]
  }));
}

export function getPdb3dTopologyKey(parsed, opts = {}) {
  return `${parsed?.title || 'pdb'}|${parsed?.residues?.length || 0}|${opts.repr || 'cartoon'}|${opts.detailLevel || 'intermediate'}|${opts.mutResIdx ?? -1}`;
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

export function buildPdb3dScene(THREE, parsed, { repr = 'cartoon', colorMode = 'chain', detailLevel = 'intermediate', mutResIdx = -1 } = {}, matBank) {
  const group = new THREE.Group();
  const residues = (parsed?.residues || []).filter((r) => r && r.CA);
  if (!residues.length) return group;

  const ssArr = classifySecondary(residues, parsed?.ssHints);
  const ramaMap = new Map();
  try {
    const rama = computeRamachandranAngles(residues);
    for (const pt of rama.points || []) ramaMap.set(pt.index, pt);
  } catch { /* fallback */ }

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
  const ribbonEntries = [];
  if (repr !== 'cpk') {
    const subDiv = detailLevel === 'basic' ? 2 : 3;
    const radialSegs = detailLevel === 'basic' ? 8 : 10;
    for (const seg of segments) {
      if (seg.items.length < 2) continue;
      const ptsRaw = seg.items.map((it) => it.v);
      const curve = new THREE.CatmullRomCurve3(ptsRaw);
      const totalSamples = Math.min(480, Math.max(12, seg.items.length * subDiv));
      const sampledPts = [];
      const styles = [];
      const guideNormals = [];
      const sampleResItems = [];
      const chIdx = chainIndexOf(seg.chain);

      for (let s = 0; s <= totalSamples; s++) {
        const u = s / totalSamples;
        sampledPts.push(curve.getPoint(u));
        const resPos = u * (seg.items.length - 1);
        const rIdx = Math.min(seg.items.length - 1, Math.round(resPos));
        const item = seg.items[rIdx];
        sampleResItems.push(item);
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

      const geo = buildBishopRibbonGeometry(THREE, sampledPts, styles, radialSegs, { guideNormals });
      const mesh = new THREE.Mesh(geo, matBank.vertexRibbon);
      group.add(mesh);
      ribbonEntries.push({ geo, sampleResItems, chIdx, ring: radialSegs });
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
    const rm = ramaMap.get(i);
    const dihedralStr = rm && Number.isFinite(rm.phi) && Number.isFinite(rm.psi)
      ? ` · φ=${rm.phi.toFixed(0)}° ψ=${rm.psi.toFixed(0)}°`
      : '';
    metaList.push({
      kind: 'pdb',
      resIdx: i,
      phi: rm?.phi ?? null,
      psi: rm?.psi ?? null,
      label: `${res.resName} ${res.chain}:${res.resSeq} · ${ssTag}${res.plddt ? ` · pLDDT ${res.plddt.toFixed(1)}` : ''}${dihedralStr}`,
      title: `${res.resName} (${res.chain}:${res.resSeq})`,
      subtitle: `${ssTag}${res.plddt ? ` · pLDDT ${res.plddt.toFixed(1)}` : ''}${dihedralStr}`,
      body: `Classe bioquímica: ${AA3_TYPE[String(res.resName || '').toUpperCase()] || 'Apolar'}.`
    });
  }
  instMesh.instanceMatrix.needsUpdate = true;
  if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
  instMesh.userData = { pickable: true, pickItems: metaList, instanceMeta: metaList };
  group.add(instMesh);

  // 4b. Pontes Dissulfeto nativas (SSBOND) e Ligantes HETATM Ball-and-Stick em 2 InstancedMeshes
  const pool = getMolGeomPool(THREE);
  let primarySiteAnchor = null;
  let primarySiteLabel = '';
  if (Array.isArray(parsed?.ssBonds) && parsed.ssBonds.length) {
    const byKey = new Map(centered.map((c) => [`${c.res.chain || 'A'}:${c.res.resSeq}`, c.v]));
    const ssMtx = new THREE.Matrix4();
    for (const sb of parsed.ssBonds) {
      const pA = byKey.get(sb.a);
      const pB = byKey.get(sb.b);
      if (pA && pB) {
        const mesh = new THREE.Mesh(pool.cylUnit, matBank.disulfide);
        placeCylinderMatrix(THREE, ssMtx, pA, pB, 0.085);
        mesh.applyMatrix4(ssMtx);
        mesh.userData = { pickable: true, pickMeta: { kind: 'ssbond', label: `Ponte S–S (${sb.a} — ${sb.b})`, title: 'Ponte Dissulfeto (SSBOND)', subtitle: `${sb.a} ↔ ${sb.b}`, body: 'Ligação covalente entre cisteínas registrada no arquivo PDB/mmCIF.' } };
        group.add(mesh);
        if (!primarySiteAnchor) {
          primarySiteAnchor = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
          primarySiteLabel = `Ponte S–S (${sb.a})`;
        }
      }
    }
  }
  if (Array.isArray(parsed?.hetAtoms) && parsed.hetAtoms.length) {
    const METALS = new Set(['ZN', 'MG', 'FE', 'CA', 'MN', 'CU', 'NA', 'K']);
    const CPK_HEX = { C: '#64748b', N: '#2563eb', O: '#dc2626', S: '#eab308', P: '#f97316', FE: '#d97706', ZN: '#6366f1', MG: '#16a34a' };
    const filteredHet = parsed.hetAtoms.slice(0, 180).filter((h) => {
      const rn = String(h.resName || '').toUpperCase();
      return !(detailLevel === 'basic' && (rn === 'HOH' || rn === 'WAT'));
    });
    if (filteredHet.length) {
      const hetItems = [];
      const hetByGroup = new Map();
      const hetMeta = [];
      for (const h of filteredHet) {
        const rn = String(h.resName || '').toUpperCase();
        const isWater = rn === 'HOH' || rn === 'WAT';
        const el = String(h.element || h.name || 'C').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 2);
        const v = new THREE.Vector3((h.x - cx) * scale, (h.y - cy) * scale, (h.z - cz) * scale);
        const r = isWater ? 0.09 : (METALS.has(rn) || METALS.has(el) ? 0.24 : 0.16);
        const colHex = isWater ? matBank.palette.polar : (rn === 'HEM' && el === 'C' ? '#dc2626' : (CPK_HEX[el] || CPK_HEX[el[0]] || '#f59e0b'));
        const entry = { h, rn, isWater, v, r, col: new THREE.Color(colHex) };
        hetItems.push(entry);
        hetMeta.push({
          kind: 'hetatm',
          label: `${isWater ? 'Água' : 'Ligante'} ${rn} (${h.name})`,
          title: `HETATM ${rn}`,
          subtitle: `Átomo ${h.name} · Cadeia ${h.chain}`,
          body: isWater ? 'Molécula de água cristalográfica.' : 'Cofator, íon metálico ou ligante ligado à estrutura 3D.'
        });
        if (!isWater) {
          const gk = `${h.chain || ''}:${h.resSeq ?? ''}:${rn}`;
          if (!hetByGroup.has(gk)) hetByGroup.set(gk, []);
          hetByGroup.get(gk).push(entry);
        }
      }
      const hetAtomInst = new THREE.InstancedMesh(pool.sphereLow, matBank.basePlate, hetItems.length);
      const hMtx = new THREE.Matrix4();
      const hQ = new THREE.Quaternion();
      const hSc = new THREE.Vector3();
      for (let i = 0; i < hetItems.length; i++) {
        hSc.setScalar(hetItems[i].r);
        hMtx.compose(hetItems[i].v, hQ, hSc);
        hetAtomInst.setMatrixAt(i, hMtx);
        hetAtomInst.setColorAt(i, hetItems[i].col);
      }
      hetAtomInst.instanceMatrix.needsUpdate = true;
      if (hetAtomInst.instanceColor) hetAtomInst.instanceColor.needsUpdate = true;
      hetAtomInst.userData = { pickable: true, pickItems: hetMeta };
      group.add(hetAtomInst);

      // Ligações covalentes intra-ligante (0.4–1.95 Å reais) em 1 único InstancedMesh
      const bondPairs = [];
      let bestGrp = null;
      for (const list of hetByGroup.values()) {
        if (!bestGrp || list.length > bestGrp.length) bestGrp = list;
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            const dReal = Math.hypot(list[i].h.x - list[j].h.x, list[i].h.y - list[j].h.y, list[i].h.z - list[j].h.z);
            if (dReal >= 0.4 && dReal <= 1.95) bondPairs.push([list[i].v, list[j].v]);
          }
        }
      }
      if (bondPairs.length) {
        const hetBondInst = new THREE.InstancedMesh(pool.cylUnit, matBank.backbone, bondPairs.length);
        for (let i = 0; i < bondPairs.length; i++) {
          placeCylinderMatrix(THREE, hMtx, bondPairs[i][0], bondPairs[i][1], 0.052);
          hetBondInst.setMatrixAt(i, hMtx);
        }
        hetBondInst.instanceMatrix.needsUpdate = true;
        group.add(hetBondInst);
      }
      if (bestGrp?.length) {
        const cent = new THREE.Vector3();
        bestGrp.forEach((e) => cent.add(e.v));
        cent.multiplyScalar(1 / bestGrp.length);
        primarySiteAnchor = cent;
        primarySiteLabel = `Ligante ${bestGrp[0].rn}`;
      }
    }
  }

  // 4c. Superfície molecular Fresnel + Corte Transversal em advanced + cartoon
  if (detailLevel === 'advanced' && repr === 'cartoon' && centered.length >= 8) {
    const lobes = [];
    const stride = Math.max(2, Math.floor(centered.length / 10));
    for (let i = 0; i < centered.length; i += stride) {
      const p = centered[i].v;
      const rad = p.length();
      if (rad > 0.25) lobes.push({ dir: [p.x / rad, p.y / rad, p.z / rad], r: Math.min(5.8, rad + 0.95), sharp: 2.3 });
    }
    if (lobes.length) {
      const surf = new THREE.Mesh(
        buildOrganicSurfaceGeometry(THREE, lobes, 3),
        matBank.makeEnzymeShell(matBank.palette.accent, { rimHex: matBank.palette.iridescentEnd, opacity: 0.09, vertexColors: true })
      );
      surf.renderOrder = 2;
      group.add(surf);
      group.userData.supportsCutaway = true;
      group.userData.cutawayOffset = 0.25;
    }
  }

  // Halo 3D de destaque + até 6 contatos espaciais (<= 5 Å) para seleção bidirecional (PDB <-> Ramachandran)
  const highlightRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 10, 24), matBank.atpGlow);
  highlightRing.visible = false;
  group.add(highlightRing);
  const contactInst = new THREE.InstancedMesh(pool.cylUnit, matBank.hbondSolid, 6);
  contactInst.visible = false;
  group.add(contactInst);
  if (Number.isInteger(mutResIdx) && mutResIdx >= 0 && mutResIdx < centered.length) {
    highlightRing.position.copy(centered[mutResIdx].v);
    highlightRing.visible = true;
  }
  group.userData._THREE = THREE;
  group.userData.highlightRing = highlightRing;
  group.userData.contactInst = contactInst;
  group.userData.pdbScale = scale;
  group.userData.centeredCoords = centered.map((c) => c.v.clone());
  group.userData._pdbCache = { centered, chainOrder, instMesh, ribbonEntries };

  // 5. Legenda cromática + Rótulos 3D + Foco Guiado (inclui Ligante/SSBOND se presente)
  const pal = matBank.palette;
  const firstPt = centered[0].v;
  const lastPt = centered[centered.length - 1].v;
  group.userData.annotations = [
    { id: 'pdb-n', anchor: firstPt.clone(), label: 'N-Terminal', basicLabel: 'Início (N)', colorHex: pal.basic, priority: 1, cameraFocus: { target: firstPt.clone(), radius: 5.2, theta: -0.35, phi: 1.18 } },
    { id: 'pdb-c', anchor: lastPt.clone(), label: 'C-Terminal', basicLabel: 'Fim (C)', colorHex: pal.danger, priority: 1, cameraFocus: { target: lastPt.clone(), radius: 5.2, theta: 0.45, phi: 1.18 } },
    ...(primarySiteAnchor ? [{ id: 'pdb-site', anchor: primarySiteAnchor.clone(), label: primarySiteLabel, colorHex: pal.warn, priority: 1, cameraFocus: { target: primarySiteAnchor.clone(), radius: 4.8, theta: 0.62, phi: 1.10 } }] : [])
  ];
  group.userData.legend = buildPdbLegend(colorMode, pal, chainOrder);
  group.userData.focusPresets = [
    { label: 'Visão Geral', target: [0, 0, 0], radius: 13, theta: 0.42, phi: 1.24 },
    ...(primarySiteAnchor ? [{ label: primarySiteLabel, target: primarySiteAnchor.clone(), radius: 4.8, theta: 0.62, phi: 1.10 }] : []),
    { label: 'N-Term', target: firstPt.clone(), radius: 5.5, theta: -0.35, phi: 1.18, advancedOnly: true },
    { label: 'C-Term', target: lastPt.clone(), radius: 5.5, theta: 0.45, phi: 1.18, advancedOnly: true }
  ];

  return group;
}

export function updatePdb3dState(group, parsed, { colorMode = 'chain' } = {}, THREE, matBank) {
  const cache = group?.userData?._pdbCache;
  if (!cache || !THREE || !matBank) return false;
  const { centered, chainOrder, instMesh, ribbonEntries } = cache;
  const chainIndexOf = (ch) => Math.max(0, chainOrder.indexOf(ch || 'A'));

  for (let i = 0; i < centered.length; i++) {
    instMesh.setColorAt(i, colorForResidue(THREE, centered[i].res, chainIndexOf(centered[i].res.chain), colorMode, matBank.palette));
  }
  if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;

  for (const entry of ribbonEntries) {
    const colAttr = entry.geo.attributes?.color;
    if (!colAttr) continue;
    const arr = colAttr.array;
    let ptr = 0;
    const nSamples = entry.sampleResItems.length;
    for (let s = 0; s < nSamples; s++) {
      const col = colorForResidue(THREE, entry.sampleResItems[s].res, entry.chIdx, colorMode, matBank.palette);
      for (let j = 0; j < entry.ring; j++) {
        if (ptr + 2 < arr.length) {
          arr[ptr++] = col.r;
          arr[ptr++] = col.g;
          arr[ptr++] = col.b;
        }
      }
    }
    // Atualizar tampas finais (N-term e C-term)
    const capVerts = entry.ring + 1;
    const firstCol = colorForResidue(THREE, entry.sampleResItems[0].res, entry.chIdx, colorMode, matBank.palette);
    const lastCol = colorForResidue(THREE, entry.sampleResItems[nSamples - 1].res, entry.chIdx, colorMode, matBank.palette);
    for (let k = 0; k < capVerts && ptr + 2 < arr.length; k++) {
      arr[ptr++] = firstCol.r * 0.94;
      arr[ptr++] = firstCol.g * 0.94;
      arr[ptr++] = firstCol.b * 0.94;
    }
    for (let k = 0; k < capVerts && ptr + 2 < arr.length; k++) {
      arr[ptr++] = lastCol.r * 0.94;
      arr[ptr++] = lastCol.g * 0.94;
      arr[ptr++] = lastCol.b * 0.94;
    }
    colAttr.needsUpdate = true;
  }
  group.userData.legend = buildPdbLegend(colorMode, matBank.palette, chainOrder);
  return true;
}

export function highlightPdbResidue(group, resIdx) {
  const ring = group?.userData?.highlightRing;
  const coords = group?.userData?.centeredCoords;
  const contactInst = group?.userData?.contactInst;
  const THREE = group?.userData?._THREE;
  if (!ring || !coords) return null;
  if (!Number.isInteger(resIdx) || resIdx < 0 || resIdx >= coords.length) {
    ring.visible = false;
    if (contactInst) contactInst.visible = false;
    return null;
  }
  const pt = coords[resIdx];
  ring.position.copy(pt);
  if (THREE && coords.length > 1) {
    const prev = coords[Math.max(0, resIdx - 1)];
    const next = coords[Math.min(coords.length - 1, resIdx + 1)];
    const tang = new THREE.Vector3().subVectors(next, prev);
    if (tang.lengthSq() > 1e-6) {
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tang.normalize());
    }
  }
  ring.visible = true;
  if (contactInst && THREE) {
    const maxDist = 5.0 * (group.userData.pdbScale || 0.25);
    const mtx = new THREE.Matrix4();
    const zeroSc = new THREE.Vector3(0, 0, 0);
    const qId = new THREE.Quaternion();
    const upV = new THREE.Vector3(0, 1, 0);
    let used = 0;
    for (let j = 0; j < coords.length && used < 6; j++) {
      if (Math.abs(j - resIdx) <= 2) continue;
      if (pt.distanceTo(coords[j]) <= maxDist) {
        placeCylinderMatrix(THREE, mtx, pt, coords[j], 0.028);
        contactInst.setMatrixAt(used++, mtx);
      }
    }
    for (let k = used; k < 6; k++) {
      mtx.compose(upV, qId, zeroSc);
      contactInst.setMatrixAt(k, mtx);
    }
    contactInst.instanceMatrix.needsUpdate = true;
    contactInst.visible = used > 0;
  }
  return pt;
}
