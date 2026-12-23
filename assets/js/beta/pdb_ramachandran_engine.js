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
  let title = '';

  const upsertAtom = (chain, resSeq, resName, atomName, x, y, z, bFactor) => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    if (atomName !== 'N' && atomName !== 'CA' && atomName !== 'C') return;
    const key = `${chain}:${resSeq}`;
    let entry = resMap.get(key);
    if (!entry) {
      if (resMap.size >= MAX_RESIDUES) return;
      entry = { chain, resSeq, resName, N: null, CA: null, C: null, plddt: 0 };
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
      if (line.startsWith('_atom_site.')) {
        inAtomLoop = true;
        cols.push(line.slice('_atom_site.'.length));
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
        if (iGrp >= 0 && toks[iGrp] !== 'ATOM') continue;
        const iAtom = idx('label_atom_id', 'auth_atom_id');
        const iComp = idx('label_comp_id', 'auth_comp_id');
        const iChain = idx('label_asym_id', 'auth_asym_id');
        const iSeq = idx('label_seq_id', 'auth_seq_id');
        const iX = idx('Cartn_x');
        const iY = idx('Cartn_y');
        const iZ = idx('Cartn_z');
        const iB = idx('B_iso_or_equiv');
        if (iAtom < 0 || iX < 0 || iY < 0 || iZ < 0) continue;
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
    residues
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

function classifyRamachandran(phi, psi) {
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
    const prev = i > 0 && residues[i - 1].chain === cur.chain ? residues[i - 1] : null;
    const next = i + 1 < residues.length && residues[i + 1].chain === cur.chain ? residues[i + 1] : null;
    const phi = prev ? dihedralDeg(prev.C, cur.N, cur.CA, cur.C) : null;
    const psi = next ? dihedralDeg(cur.N, cur.CA, cur.C, next.N) : null;
    if (phi === null || psi === null) continue;
    const region = classifyRamachandran(phi, psi);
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

export function projectBackbone3d(residues = [], { rotX = 0.35, rotY = 0.55, width = 460, height = 320 } = {}) {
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
    return {
      index: i,
      chain: r.chain,
      resSeq: r.resSeq,
      resName: r.resName,
      plddt: r.plddt || 0,
      color: r.plddt > 0 ? plddtColor(r.plddt) : '#0f766e',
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
    segments.push({ a, b, zAvg: (a.z + b.z) / 2, color: a.color });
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
  const state = { rotX, rotY, dragging: false, lastX: 0, lastY: 0 };

  const draw = () => {
    const proj = projectBackbone3d(parsed.residues, { rotX: state.rotX, rotY: state.rotY, width: 470, height: 310 });
    const segMarkup = proj.segments.map((s) => (
      `<line x1="${s.a.x}" y1="${s.a.y + 22}" x2="${s.b.x}" y2="${s.b.y + 22}" stroke="${s.color}" stroke-width="3.2" stroke-linecap="round" opacity="0.92"/>`
    )).join('');
    const mutPt = mutResIdx >= 0 && proj.points[mutResIdx] ? proj.points[mutResIdx] : null;
    const mutMarkup = mutPt
      ? `<circle cx="${mutPt.x}" cy="${mutPt.y + 22}" r="7" fill="#dc2626" stroke="#ffffff" stroke-width="2"/>`
      : '';

    // Diagrama de Ramachandran à direita (x: 520..736, y: 46..262 => 216x216 px)
    const rx0 = 520;
    const ry0 = 46;
    const rSize = 216;
    const mapPhi = (phi) => Number((rx0 + ((phi + 180) / 360) * rSize).toFixed(1));
    const mapPsi = (psi) => Number((ry0 + ((180 - psi) / 360) * rSize).toFixed(1));
    const ramaDots = rama.points.map((pt) => {
      const fill = pt.region === 'alpha_helix' ? '#0f766e'
        : pt.region === 'beta_sheet' ? '#2563eb'
        : pt.region === 'outlier' ? '#dc2626' : '#64748b';
      return `<circle cx="${mapPhi(pt.phi)}" cy="${mapPsi(pt.psi)}" r="2.6" fill="${fill}" opacity="0.88"/>`;
    }).join('');

    svg.innerHTML = [
      '<rect x="0" y="0" width="760" height="360" rx="12" fill="var(--bg-surface, #f8fafc)"/>',
      `<text x="16" y="22" font-size="11" font-weight="700" fill="var(--text-primary, #0f172a)">${escXml(parsed.title.slice(0, 48))} (${parsed.residueCount} res · arraste 360°)</text>`,
      segMarkup,
      mutMarkup,
      `<rect x="${rx0}" y="${ry0}" width="${rSize}" height="${rSize}" fill="var(--bg-elevated, #ffffff)" stroke="var(--border-subtle, #cbd5e1)" stroke-width="1"/>`,
      `<line x1="${rx0 + rSize / 2}" y1="${ry0}" x2="${rx0 + rSize / 2}" y2="${ry0 + rSize}" stroke="var(--border-subtle, #cbd5e1)" stroke-dasharray="3 3"/>`,
      `<line x1="${rx0}" y1="${ry0 + rSize / 2}" x2="${rx0 + rSize}" y2="${ry0 + rSize / 2}" stroke="var(--border-subtle, #cbd5e1)" stroke-dasharray="3 3"/>`,
      `<rect x="${mapPhi(-100)}" y="${mapPsi(-10)}" width="${(65 / 360 * rSize).toFixed(1)}" height="${(65 / 360 * rSize).toFixed(1)}" fill="#0f766e" opacity="0.14"/>`,
      `<rect x="${mapPhi(-180)}" y="${mapPsi(180)}" width="${(120 / 360 * rSize).toFixed(1)}" height="${(95 / 360 * rSize).toFixed(1)}" fill="#2563eb" opacity="0.12"/>`,
      ramaDots,
      `<text x="${rx0}" y="36" font-size="10" font-weight="700" fill="var(--text-primary, #0f172a)">Ramachandran φ / ψ</text>`,
      `<text x="${rx0}" y="${ry0 + rSize + 16}" font-size="9" fill="var(--text-secondary, #475569)">α: ${rama.alphaPct}% · β: ${rama.betaPct}% · Fav: ${rama.favoredPct}%</text>`,
      `<text x="${rx0}" y="${ry0 + rSize + 30}" font-size="9" fill="var(--text-secondary, #475569)">pLDDT médio: ${proj.meanPlddt} · Outliers: ${rama.outlierCount}</text>`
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
      state.dragging = true;
      state.lastX = e.clientX || 0;
      state.lastY = e.clientY || 0;
      svg.style.cursor = 'grabbing';
    };
    const onMove = (e) => {
      if (!state.dragging) return;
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
