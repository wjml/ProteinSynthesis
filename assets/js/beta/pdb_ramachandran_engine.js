/**
 * assets/js/beta/pdb_ramachandran_engine.js
 * Parser local de estruturas 3D (.pdb e .cif/mmCIF AlphaFold), cálculo real de ângulos
 * diedros de Ramachandran (φ/ψ) e projeção 3D interativa de backbone Cα em SVG puro (v150).
 */

const MAX_RESIDUES = 1200;
const escXml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function splitCifTokens(line) {
  const out = [];
  let i = 0;
  const n = line.length;
  while (i < n) {
    while (i < n && (line[i] === ' ' || line[i] === '\t')) i++;
    if (i >= n) break;
    const ch = line[i];
    if (ch === "'" || ch === '"') {
      const q = ch;
      i++;
      const start = i;
      while (i < n && line[i] !== q) i++;
      out.push(line.slice(start, i));
      if (i < n) i++;
    } else {
      const start = i;
      while (i < n && line[i] !== ' ' && line[i] !== '\t') i++;
      out.push(line.slice(start, i));
    }
  }
  return out;
}

export function parsePdbOrCif(rawText = '') {
  const text = String(rawText || '');
  const lines = text.split(/\r?\n/);
  const isCif = /(?:^|\n)\s*_atom_site\./m.test(text);
  const resMap = new Map();
  const ssHints = {};
  const ssBonds = [];
  const hetAtoms = [];
  let title = '';

  const upsertAtom = (chain, resSeq, resName, atomName, x, y, z, bFactor) => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    if (atomName !== 'N' && atomName !== 'CA' && atomName !== 'C' && atomName !== 'O') return;
    const key = `${chain}:${resSeq}`;
    let entry = resMap.get(key);
    if (!entry) {
      if (resMap.size >= MAX_RESIDUES) return;
      entry = { chain, resSeq, resName, N: null, CA: null, C: null, O: null, plddt: 0 };
      resMap.set(key, entry);
    }
    entry[atomName] = { x, y, z };
    if (atomName === 'CA' || entry.plddt === 0) {
      entry.plddt = Number.isFinite(bFactor) ? bFactor : 0;
    }
  };

  if (isCif) {
    const cols = [];
    let inAtomLoop = false;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      if (line.startsWith('_struct.title')) {
        const toks = splitCifTokens(line);
        if (toks[1]) title = toks[1];
        continue;
      }
      if (line === 'loop_') {
        inAtomLoop = false;
        cols.length = 0;
        continue;
      }
      if (line.startsWith('_struct_conf.')) {
        inAtomLoop = 'struct_conf';
        cols.push(line.slice('_struct_conf.'.length));
        continue;
      }
      if (line.startsWith('_struct_sheet_range.')) {
        inAtomLoop = 'struct_sheet';
        cols.push(line.slice('_struct_sheet_range.'.length));
        continue;
      }
      if (line.startsWith('_atom_site.')) {
        inAtomLoop = true;
        cols.push(line.slice('_atom_site.'.length));
        continue;
      }
      if (inAtomLoop === 'struct_conf' || inAtomLoop === 'struct_sheet') {
        if (line.startsWith('_') || line.startsWith('data_')) {
          inAtomLoop = false;
          continue;
        }
        const toks = splitCifTokens(line);
        if (toks.length < cols.length) continue;
        const iCh = cols.indexOf('beg_label_asym_id') >= 0 ? cols.indexOf('beg_label_asym_id') : cols.indexOf('beg_auth_asym_id');
        const iS1 = cols.indexOf('beg_label_seq_id') >= 0 ? cols.indexOf('beg_label_seq_id') : cols.indexOf('beg_auth_seq_id');
        const iS2 = cols.indexOf('end_label_seq_id') >= 0 ? cols.indexOf('end_label_seq_id') : cols.indexOf('end_auth_seq_id');
        const ch = iCh >= 0 ? toks[iCh] : 'A';
        const s1 = Number.parseInt(toks[iS1], 10);
        const s2 = Number.parseInt(toks[iS2], 10);
        const tag = inAtomLoop === 'struct_sheet' ? 'E' : 'H';
        if (Number.isFinite(s1) && Number.isFinite(s2)) {
          for (let q = s1; q <= s2; q++) ssHints[`${ch}:${q}`] = tag;
        }
        continue;
      }
      if (inAtomLoop) {
        if (line.startsWith('_') || line.startsWith('data_')) {
          inAtomLoop = false;
          continue;
        }
        const toks = splitCifTokens(line);
        if (toks.length < cols.length) continue;
        const idx = (a, b) => {
          const i1 = cols.indexOf(a);
          return i1 >= 0 ? i1 : (b ? cols.indexOf(b) : -1);
        };
        const iGrp = idx('group_PDB');
        const grpVal = iGrp >= 0 ? toks[iGrp] : 'ATOM';
        const iAtom = idx('label_atom_id', 'auth_atom_id');
        const iComp = idx('label_comp_id', 'auth_comp_id');
        const iChain = idx('label_asym_id', 'auth_asym_id');
        const iSeq = idx('label_seq_id', 'auth_seq_id');
        const iX = idx('Cartn_x');
        const iY = idx('Cartn_y');
        const iZ = idx('Cartn_z');
        const iB = idx('B_iso_or_equiv');
        if (iAtom < 0 || iX < 0 || iY < 0 || iZ < 0) continue;
        if (grpVal === 'HETATM') {
          const comp = iComp >= 0 ? toks[iComp] : 'HET';
          if (comp !== 'HOH' && hetAtoms.length < 80) {
            const hx = Number.parseFloat(toks[iX]);
            const hy = Number.parseFloat(toks[iY]);
            const hz = Number.parseFloat(toks[iZ]);
            if (Number.isFinite(hx) && Number.isFinite(hy) && Number.isFinite(hz)) {
              hetAtoms.push({
                name: toks[iAtom], resName: comp, chain: iChain >= 0 ? toks[iChain] : 'A',
                x: hx, y: hy, z: hz
              });
            }
          }
          continue;
        }
        if (grpVal !== 'ATOM') continue;
        upsertAtom(
          iChain >= 0 ? toks[iChain] : 'A',
          iSeq >= 0 ? (Number.parseInt(toks[iSeq], 10) || resMap.size + 1) : resMap.size + 1,
          iComp >= 0 ? toks[iComp] : 'UNK',
          toks[iAtom],
          Number.parseFloat(toks[iX]),
          Number.parseFloat(toks[iY]),
          Number.parseFloat(toks[iZ]),
          iB >= 0 ? Number.parseFloat(toks[iB]) : 0
        );
      }
    }
  } else {
    for (const line of lines) {
      if (line.startsWith('TITLE') && !title) {
        title = line.slice(10).trim();
        continue;
      }
      if (line.startsWith('HEADER') && !title) {
        title = line.slice(10, 50).trim();
        continue;
      }
      if (line.startsWith('HELIX ')) {
        const ch = (line[19] || 'A').trim() || 'A';
        const s1 = Number.parseInt(line.slice(21, 25).trim(), 10);
        const s2 = Number.parseInt(line.slice(33, 37).trim(), 10);
        if (Number.isFinite(s1) && Number.isFinite(s2)) {
          for (let q = s1; q <= s2; q++) ssHints[`${ch}:${q}`] = 'H';
        }
        continue;
      }
      if (line.startsWith('SHEET ')) {
        const ch = (line[21] || 'A').trim() || 'A';
        const s1 = Number.parseInt(line.slice(22, 26).trim(), 10);
        const s2 = Number.parseInt(line.slice(33, 37).trim(), 10);
        if (Number.isFinite(s1) && Number.isFinite(s2)) {
          for (let q = s1; q <= s2; q++) ssHints[`${ch}:${q}`] = 'E';
        }
        continue;
      }
      if (line.startsWith('SSBOND')) {
        const ch1 = (line[15] || 'A').trim() || 'A';
        const s1 = Number.parseInt(line.slice(17, 21).trim(), 10);
        const ch2 = (line[29] || 'A').trim() || 'A';
        const s2 = Number.parseInt(line.slice(31, 35).trim(), 10);
        if (Number.isFinite(s1) && Number.isFinite(s2)) ssBonds.push({ a: `${ch1}:${s1}`, b: `${ch2}:${s2}` });
        continue;
      }
      if (line.startsWith('HETATM')) {
        const resName = line.slice(17, 20).trim();
        if (resName !== 'HOH' && hetAtoms.length < 80) {
          const x = Number.parseFloat(line.slice(30, 38));
          const y = Number.parseFloat(line.slice(38, 46));
          const z = Number.parseFloat(line.slice(46, 54));
          if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
            hetAtoms.push({ name: line.slice(12, 16).trim(), resName, chain: (line[21] || 'A').trim() || 'A', x, y, z });
          }
        }
        continue;
      }
      if (!line.startsWith('ATOM  ')) continue;
      const atomName = line.slice(12, 16).trim();
      const resName = line.slice(17, 20).trim() || 'UNK';
      const chain = (line[21] || 'A').trim() || 'A';
      const resSeq = Number.parseInt(line.slice(22, 26).trim(), 10);
      const x = Number.parseFloat(line.slice(30, 38));
      const y = Number.parseFloat(line.slice(38, 46));
      const z = Number.parseFloat(line.slice(46, 54));
      const bFactor = Number.parseFloat(line.slice(60, 66));
      if (!Number.isFinite(resSeq)) continue;
      upsertAtom(chain, resSeq, resName, atomName, x, y, z, bFactor);
    }
  }

  const residues = [...resMap.values()].filter((r) => r.CA);
  const chains = [...new Set(residues.map((r) => r.chain))];
  return {
    format: isCif ? 'cif' : 'pdb',
    title: title || (isCif ? 'Estrutura mmCIF' : 'Estrutura PDB'),
    chains,
    residueCount: residues.length,
    residues,
    ssHints,
    ssBonds,
    hetAtoms
  };
}

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (a) => Math.hypot(a.x, a.y, a.z);

function dihedralDeg(p0, p1, p2, p3) {
  if (!p0 || !p1 || !p2 || !p3) return null;
  const b0 = sub(p0, p1);
  const b1 = sub(p2, p1);
  const b2 = sub(p3, p2);
  const b1Len = norm(b1);
  if (b1Len < 1e-6) return null;
  const b1u = { x: b1.x / b1Len, y: b1.y / b1Len, z: b1.z / b1Len };
  const v = sub(b0, { x: b1u.x * dot(b0, b1u), y: b1u.y * dot(b0, b1u), z: b1u.z * dot(b0, b1u) });
  const w = sub(b2, { x: b1u.x * dot(b2, b1u), y: b1u.y * dot(b2, b1u), z: b1u.z * dot(b2, b1u) });
  const x = dot(v, w);
  const y = dot(cross(b1u, v), w);
  const deg = Math.atan2(y, x) * (180 / Math.PI);
  return Number.isFinite(deg) ? Number(deg.toFixed(1)) : null;
}

function classifyRamachandran(phi, psi, resName = '') {
  const rn = String(resName || '').toUpperCase();
  if (rn === 'PRO') {
    if (phi >= -95 && phi <= -35 && psi >= -65 && psi <= 5) return 'alpha_helix';
    if (phi >= -95 && phi <= -35 && (psi >= 100 || psi <= -155)) return 'beta_sheet';
    if (phi >= -105 && phi <= -25 && psi >= -80 && psi <= 180) return 'favored';
    return 'outlier';
  }
  if (rn === 'GLY') {
    if (phi >= -100 && phi <= -35 && psi >= -75 && psi <= -10) return 'alpha_helix';
    if (phi >= -180 && phi <= -60 && (psi >= 85 || psi <= -155)) return 'beta_sheet';
    if (phi >= 30 && phi <= 145 && psi >= -180 && psi <= 180) return 'favored';
    if (phi >= -180 && phi <= -20 && psi >= -180 && psi <= 180) return 'favored';
    return 'outlier';
  }
  if (phi >= -100 && phi <= -35 && psi >= -75 && psi <= -10) return 'alpha_helix';
  if (phi >= -180 && phi <= -60 && (psi >= 85 || psi <= -155)) return 'beta_sheet';
  if (phi >= 35 && phi <= 95 && psi >= 10 && psi <= 75) return 'left_helix';
  if ((phi >= -165 && phi <= -25 && psi >= -95 && psi <= 55) || (phi >= -180 && phi <= -40 && psi >= 55 && psi <= 180)) {
    return 'favored';
  }
  return 'outlier';
}

export function computeRamachandranAngles(residues = []) {
  const points = [];
  let alpha = 0;
  let beta = 0;
  let favored = 0;
  let outlierCount = 0;

  for (let i = 0; i < residues.length; i++) {
    const cur = residues[i];
    const prevRaw = i > 0 && residues[i - 1].chain === cur.chain ? residues[i - 1] : null;
    const nextRaw = i + 1 < residues.length && residues[i + 1].chain === cur.chain ? residues[i + 1] : null;
    const prev = (prevRaw?.C && cur.N && norm(sub(prevRaw.C, cur.N)) <= 2.5) ? prevRaw : null;
    const next = (cur.C && nextRaw?.N && norm(sub(cur.C, nextRaw.N)) <= 2.5) ? nextRaw : null;
    const phi = prev ? dihedralDeg(prev.C, cur.N, cur.CA, cur.C) : null;
    const psi = next ? dihedralDeg(cur.N, cur.CA, cur.C, next.N) : null;
    if (phi === null || psi === null) continue;
    const region = classifyRamachandran(phi, psi, cur.resName);
    if (region === 'alpha_helix') { alpha++; favored++; }
    else if (region === 'beta_sheet') { beta++; favored++; }
    else if (region === 'left_helix' || region === 'favored') { favored++; }
    else { outlierCount++; }
    points.push({ index: i, chain: cur.chain, resSeq: cur.resSeq, resName: cur.resName, phi, psi, region });
  }

  const totalMeasured = points.length;
  const pct = (c) => (totalMeasured > 0 ? Number(((c / totalMeasured) * 100).toFixed(1)) : 0);
  return {
    points,
    totalMeasured,
    alphaPct: pct(alpha),
    betaPct: pct(beta),
    favoredPct: pct(favored),
    outlierCount
  };
}

function plddtColor(val) {
  if (val >= 90) return '#0053D6';
  if (val >= 70) return '#65CBF3';
  if (val >= 50) return '#FFDB13';
  return '#FF7D45';
}

function assignSecondaryStructure(residues = [], rama = null, ssHints = null) {
  const raw = new Array(residues.length).fill('C');
  const pts = rama?.points || computeRamachandranAngles(residues).points;
  for (const pt of pts) {
    if (pt.region === 'alpha_helix') raw[pt.index] = 'H';
    else if (pt.region === 'beta_sheet') raw[pt.index] = 'E';
  }
  if (Array.isArray(ssHints) && ssHints.length) {
    for (let i = 0; i < residues.length; i++) {
      const r = residues[i];
      for (const h of ssHints) {
        if (h.chain === r.chain && r.resSeq >= h.start && r.resSeq <= h.end) {
          raw[i] = h.type === 'H' ? 'H' : (h.type === 'E' ? 'E' : raw[i]);
          break;
        }
      }
    }
  }
  // Suavização: mantém 'H' em corridas >= 3 resíduos e 'E' em corridas >= 2 resíduos adjacentes
  return raw.map((ch, i) => {
    if (ch === 'C') return 'C';
    if (ch === 'H') {
      const len = (raw[i - 1] === 'H' ? 1 : 0) + 1 + (raw[i + 1] === 'H' ? 1 : 0)
        + (raw[i - 1] === 'H' && raw[i - 2] === 'H' ? 1 : 0)
        + (raw[i + 1] === 'H' && raw[i + 2] === 'H' ? 1 : 0);
      return len >= 3 ? 'H' : 'C';
    }
    if (raw[i - 1] === ch || raw[i + 1] === ch) return ch;
    return 'C';
  });
}

export function projectBackbone3d(residues = [], { rotX = 0.35, rotY = 0.55, width = 460, height = 320, rama = null, ssHints = null } = {}) {
  if (!residues.length) return { points: [], segments: [], meanPlddt: 0 };
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let plddtSum = 0;
  for (const r of residues) {
    cx += r.CA.x;
    cy += r.CA.y;
    cz += r.CA.z;
    plddtSum += r.plddt || 0;
  }
  const n = residues.length;
  cx /= n; cy /= n; cz /= n;

  let maxR = 1;
  for (const r of residues) {
    const d = Math.hypot(r.CA.x - cx, r.CA.y - cy, r.CA.z - cz);
    if (d > maxR) maxR = d;
  }

  const ssList = assignSecondaryStructure(residues, rama, ssHints);
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const scale = (Math.min(width, height) * 0.40) / maxR;
  const ox = width / 2;
  const oy = height / 2;

  const points = residues.map((r, i) => {
    const dx = r.CA.x - cx;
    const dy = r.CA.y - cy;
    const dz = r.CA.z - cz;
    const x1 = dx * cosY - dz * sinY;
    const z1 = dx * sinY + dz * cosY;
    const y2 = dy * cosX - z1 * sinX;
    const z2 = dy * sinX + z1 * cosX;
    const persp = 1 / (1 - (z2 / (maxR * 4.5)));
    const depth01 = Number(Math.max(0, Math.min(1, (z2 + maxR) / (2 * maxR))).toFixed(3));
    return {
      index: i,
      chain: r.chain,
      resSeq: r.resSeq,
      resName: r.resName,
      secStruct: ssList[i] || 'C',
      plddt: r.plddt || 0,
      color: r.plddt > 0 ? plddtColor(r.plddt) : '#0f766e',
      depth01,
      x: Number((ox + x1 * scale * persp).toFixed(2)),
      y: Number((oy - y2 * scale * persp).toFixed(2)),
      z: Number(z2.toFixed(2))
    };
  });

  const segments = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (a.chain !== b.chain) continue;
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(points.length - 1, i + 2)];
    // Controle quadrático Catmull-Rom suave para ribbon contínuo
    const ctrlX = Number(((a.x + b.x) * 0.5 + ((a.x - pPrev.x) - (pNext.x - b.x)) * 0.08).toFixed(2));
    const ctrlY = Number(((a.y + b.y) * 0.5 + ((a.y - pPrev.y) - (pNext.y - b.y)) * 0.08).toFixed(2));
    const zAvg = (a.z + b.z) / 2;
    const depth01 = (a.depth01 + b.depth01) / 2;
    // Sombreamento Lambertiano simplificado por orientação do segmento no plano 2D+Z
    const tx = b.x - a.x;
    const ty = b.y - a.y;
    const tLen = Math.hypot(tx, ty) || 1;
    const lightDot = ((-ty / tLen) * -0.45 + (tx / tLen) * -0.55 + depth01 * 0.7);
    const shade = Number(Math.max(0.55, Math.min(1.15, 0.72 + lightDot * 0.35)).toFixed(2));
    const isBetaEnd = a.secStruct === 'E' && b.secStruct !== 'E';
    segments.push({ a, b, ctrlX, ctrlY, zAvg, depth01, shade, secStruct: a.secStruct, isBetaEnd, color: a.color });
  }
  segments.sort((u, v) => u.zAvg - v.zAvg);

  return { points, segments, meanPlddt: Number((plddtSum / n).toFixed(1)) };
}

export function renderPdbBackboneSvg(container, parsed, { rotX = 0.35, rotY = 0.55, mutResIdx = -1 } = {}) {
  if (!container || !parsed?.residues?.length) return null;
  const isSvgNode = String(container.tagName || '').toLowerCase() === 'svg';
  const svg = isSvgNode ? container : document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 760 360');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Estrutura 3D ${parsed.title} e diagrama de Ramachandran`);

  const rama = computeRamachandranAngles(parsed.residues);
  const ramaByIndex = new Map(rama.points.map((pt) => [pt.index, pt]));
  const state = { rotX, rotY, dragging: false, lastX: 0, lastY: 0, hoverIdx: -1 };

  const draw = () => {
    const proj = projectBackbone3d(parsed.residues, { rotX: state.rotX, rotY: state.rotY, width: 470, height: 310, rama });
    const segMarkup = proj.segments.map((s) => {
      const yA = (s.a.y + 22).toFixed(2);
      const yB = (s.b.y + 22).toFixed(2);
      const cY = (s.ctrlY + 22).toFixed(2);
      const op = (0.38 + s.depth01 * 0.60).toFixed(2);
      const isH = s.secStruct === 'H';
      const isE = s.secStruct === 'E';
      const baseW = isH ? (5.2 + s.depth01 * 2.6) : (isE ? (4.4 + s.depth01 * 2.0) : (2.2 + s.depth01 * 1.4));
      const d = `M ${s.a.x} ${yA} Q ${s.ctrlX} ${cY} ${s.b.x} ${yB}`;
      const outline = `<path d="${d}" fill="none" stroke="var(--svg-shadow-color, #0f172a)" stroke-width="${(baseW + 1.8).toFixed(1)}" stroke-linecap="round" opacity="${(0.18 + s.depth01 * 0.28).toFixed(2)}"/>`;
      const body = `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${baseW.toFixed(1)}" stroke-linecap="round" opacity="${op}" data-pdb-res="${s.a.index}"/>`;
      const hi = (isH || isE) && s.shade > 0.85
        ? `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="${(baseW * 0.28).toFixed(1)}" stroke-linecap="round" opacity="0.34" pointer-events="none"/>`
        : '';
      let arrow = '';
      if (s.isBetaEnd) {
        const ang = Math.atan2((s.b.y - s.a.y), (s.b.x - s.a.x));
        const sz = 6.5;
        const p1x = (s.b.x + Math.cos(ang) * sz).toFixed(1);
        const p1y = (s.b.y + 22 + Math.sin(ang) * sz).toFixed(1);
        const p2x = (s.b.x + Math.cos(ang + 2.4) * sz).toFixed(1);
        const p2y = (s.b.y + 22 + Math.sin(ang + 2.4) * sz).toFixed(1);
        const p3x = (s.b.x + Math.cos(ang - 2.4) * sz).toFixed(1);
        const p3y = (s.b.y + 22 + Math.sin(ang - 2.4) * sz).toFixed(1);
        arrow = `<polygon points="${p1x},${p1y} ${p2x},${p2y} ${p3x},${p3y}" fill="${s.color}" opacity="${op}"/>`;
      }
      return outline + body + hi + arrow;
    }).join('');

    const activeIdx = state.hoverIdx >= 0 ? state.hoverIdx : mutResIdx;
    const activePt = activeIdx >= 0 && proj.points[activeIdx] ? proj.points[activeIdx] : null;
    const activeMarkup = activePt
      ? `<circle cx="${activePt.x}" cy="${(activePt.y + 22).toFixed(2)}" r="7.5" fill="none" stroke="#dc2626" stroke-width="2.4"/><circle cx="${activePt.x}" cy="${(activePt.y + 22).toFixed(2)}" r="3.4" fill="#dc2626"/>`
      : '';

    // Diagrama de Ramachandran estilo MolProbity à direita (x: 520..736, y: 46..262)
    const rx0 = 520;
    const ry0 = 46;
    const rSize = 216;
    const mapPhi = (phi) => Number((rx0 + ((phi + 180) / 360) * rSize).toFixed(1));
    const mapPsi = (psi) => Number((ry0 + ((180 - psi) / 360) * rSize).toFixed(1));
    const polyPts = (coords) => coords.map(([ph, ps]) => `${mapPhi(ph)},${mapPsi(ps)}`).join(' ');
    const alphaContour = polyPts([[-105, -20], [-85, -5], [-45, -15], [-38, -55], [-68, -72], [-102, -55]]);
    const betaContour = polyPts([[-175, 172], [-115, 175], [-68, 150], [-65, 105], [-125, 92], [-172, 118]]);
    const leftContour = polyPts([[42, 65], [82, 68], [90, 22], [55, 15], [38, 38]]);

    const ramaDots = rama.points.map((pt) => {
      const isActive = pt.index === activeIdx;
      const fill = isActive ? '#dc2626'
        : (pt.region === 'alpha_helix' ? '#0f766e'
          : pt.region === 'beta_sheet' ? '#2563eb'
            : pt.region === 'outlier' ? '#dc2626' : '#64748b');
      return `<circle cx="${mapPhi(pt.phi)}" cy="${mapPsi(pt.psi)}" r="${isActive ? 5.2 : 2.8}" fill="${fill}" stroke="${isActive ? '#ffffff' : 'none'}" stroke-width="1.4" opacity="${isActive ? 1 : 0.88}" data-pdb-res="${pt.index}"/>`;
    }).join('');

    const activeRama = activeIdx >= 0 ? ramaByIndex.get(activeIdx) : null;
    const activeInfo = activePt
      ? `${activePt.resName}${activePt.resSeq} (${activePt.secStruct}) · pLDDT ${activePt.plddt.toFixed(0)}${activeRama ? ` · φ ${activeRama.phi}° / ψ ${activeRama.psi}°` : ''}`
      : `pLDDT médio: ${proj.meanPlddt} · Outliers: ${rama.outlierCount}`;

    svg.innerHTML = [
      '<rect x="0" y="0" width="760" height="360" rx="12" fill="var(--bg-surface, #f8fafc)"/>',
      `<text x="16" y="22" font-size="11" font-weight="700" fill="var(--text-primary, #0f172a)">${escXml(parsed.title.slice(0, 48))} (${parsed.residueCount} res · Ribbon 3D · arraste 360°)</text>`,
      segMarkup,
      activeMarkup,
      `<rect x="${rx0}" y="${ry0}" width="${rSize}" height="${rSize}" fill="var(--bg-elevated, #ffffff)" stroke="var(--border-subtle, #cbd5e1)" stroke-width="1"/>`,
      `<line x1="${rx0 + rSize / 2}" y1="${ry0}" x2="${rx0 + rSize / 2}" y2="${ry0 + rSize}" stroke="var(--border-subtle, #cbd5e1)" stroke-dasharray="3 3"/>`,
      `<line x1="${rx0}" y1="${ry0 + rSize / 2}" x2="${rx0 + rSize}" y2="${ry0 + rSize / 2}" stroke="var(--border-subtle, #cbd5e1)" stroke-dasharray="3 3"/>`,
      `<polygon points="${alphaContour}" fill="#0f766e" opacity="0.16" stroke="#0f766e" stroke-width="0.9"/>`,
      `<polygon points="${betaContour}" fill="#2563eb" opacity="0.14" stroke="#2563eb" stroke-width="0.9"/>`,
      `<polygon points="${leftContour}" fill="#d97706" opacity="0.14" stroke="#d97706" stroke-width="0.8"/>`,
      ramaDots,
      `<text x="${rx0}" y="36" font-size="10" font-weight="700" fill="var(--text-primary, #0f172a)">Ramachandran φ / ψ (MolProbity)</text>`,
      `<text x="${rx0}" y="${ry0 + rSize + 16}" font-size="9" fill="var(--text-secondary, #475569)">α: ${rama.alphaPct}% · β: ${rama.betaPct}% · Fav: ${rama.favoredPct}%</text>`,
      `<text x="${rx0}" y="${ry0 + rSize + 30}" font-size="8.5" font-weight="600" fill="var(--text-primary, #0f172a)">${escXml(activeInfo)}</text>`
    ].join('');
  };

  draw();

  if (!isSvgNode) {
    container.innerHTML = '';
    container.appendChild(svg);
  }

  if (typeof svg.addEventListener === 'function') {
    svg.style.cursor = 'grab';
    const onDown = (e) => {
      const hit = e.target?.getAttribute?.('data-pdb-res');
      if (hit !== null && hit !== undefined) {
        state.hoverIdx = Number.parseInt(hit, 10);
        draw();
      }
      state.dragging = true;
      state.lastX = e.clientX || 0;
      state.lastY = e.clientY || 0;
      svg.style.cursor = 'grabbing';
    };
    const onMove = (e) => {
      if (!state.dragging) {
        const hit = e.target?.getAttribute?.('data-pdb-res');
        const nextIdx = hit !== null && hit !== undefined ? Number.parseInt(hit, 10) : -1;
        if (nextIdx !== state.hoverIdx) {
          state.hoverIdx = nextIdx;
          draw();
        }
        return;
      }
      const dx = (e.clientX || 0) - state.lastX;
      const dy = (e.clientY || 0) - state.lastY;
      state.lastX = e.clientX || 0;
      state.lastY = e.clientY || 0;
      state.rotY += dx * 0.012;
      state.rotX += dy * 0.012;
      draw();
    };
    const onUp = () => {
      state.dragging = false;
      svg.style.cursor = 'grab';
    };
    svg.onpointerdown = onDown;
    svg.onpointermove = onMove;
    svg.onpointerup = onUp;
    svg.onpointerleave = onUp;
  }

  return { svg, rama, redraw: draw };
}
