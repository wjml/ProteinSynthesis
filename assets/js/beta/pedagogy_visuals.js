/**
 * assets/js/beta/pedagogy_visuals.js
 * Micro-diagramas SVG vetoriais para Simulado ENEM / Quiz (6 tipos científicos)
 * e painel visual de "Meu Progresso" (Sparkline ENEM + Mapa de Calor 11×2 do Atlas).
 * 100% Node-safe, zero CDN, tokens CSS e lazy-loaded via BETA_LAZY_ASSETS.
 */

import { elSvg } from './core/svg_export.js';

const ATLAS_ORDER = ['dogma', 'dna', 'rna', 'codons', 'diseases', 'crispr', 'mendel', 'popgen', 'cytogen', 'regulation', 'clinical'];

export function inferVisualSpecForQuestion(qObj) {
  if (!qObj || typeof qObj !== 'object') return null;
  if (qObj.visualSpec) return qObj.visualSpec;
  const text = String(qObj.q || '');
  const cat = String(qObj.cat || '');
  if (/RFLP|DdeI|eletroforese|gel de agarose|294\s*pb|175\s*pb/i.test(text)) {
    return { kind: 'gelRflp' };
  }
  if (/CYP2D6|CYP2C19|CYP2C9|VKORC1|CPIC|varfarina|code[ií]na|farmacogen/i.test(text)) {
    return { kind: 'pgxBateman' };
  }
  if (/Hardy-Weinberg|2pq|deriva|equil[ií]brio.*al[eé]l|p²|q²/i.test(text) || (cat === 'popgen' && /alelo|frequência|popula/i.test(text))) {
    return { kind: 'hwCurve' };
  }
  if (/operon|lacZ|alolactose|trpL|atenua[çc][ãa]o|cAMP-CAP/i.test(text)) {
    return { kind: 'operonLac' };
  }
  if (/VCF|VAF|Sanger|pileup|pico duplo|Phred/i.test(text)) {
    return { kind: 'vcfPileup' };
  }
  if (/splicing|[ií]ntron|[eé]xon|lariat|5'SS|NMD|50[–-]55\s*nt/i.test(text)) {
    return { kind: 'splicingCase' };
  }
  return null;
}

export function renderEnemMicroVisual(host, spec) {
  if (!host || !spec || typeof document === 'undefined') return null;
  host.textContent = '';
  const kind = spec.kind;
  const W = 420;
  const H = 112;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'stage-svg-responsive',
    role: 'img',
    'aria-label': `Micro-diagrama científico ${kind}`
  });

  if (kind === 'gelRflp') {
    svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 8, fill: 'var(--gel-bg)', stroke: 'var(--gel-border)' }));
    svg.appendChild(elSvg('text', { x: 14, y: 16, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ink-muted)' }, 'PCR-RFLP · DdeI (UV 302 nm)'));
    const lanes = [
      { x: 64, lbl: 'Ladder', bands: [[34, '300'], [54, '200'], [76, '100']], clr: 'var(--gel-ladder)' },
      { x: 168, lbl: 'HbAA', bands: [[58, '175 pb'], [72, '119 pb']], clr: 'var(--gel-band-wt)' },
      { x: 266, lbl: 'HbAS', bands: [[36, '294 pb'], [58, '175 pb'], [72, '119 pb']], clr: 'var(--gel-band-wt)' },
      { x: 356, lbl: 'HbSS', bands: [[36, '294 pb']], clr: 'var(--gel-band-mut)' }
    ];
    lanes.forEach((l) => {
      svg.appendChild(elSvg('rect', { x: l.x - 24, y: 24, width: 48, height: 64, rx: 4, fill: 'var(--gel-lane)', stroke: 'var(--gel-border)' }));
      l.bands.forEach(([by, tag]) => {
        svg.appendChild(elSvg('rect', { x: l.x - 16, y: by, width: 32, height: 3.6, rx: 1.5, fill: l.clr }));
        svg.appendChild(elSvg('text', { x: l.x + 20, y: by + 3, 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ink-muted)' }, tag));
      });
      svg.appendChild(elSvg('text', { x: l.x, y: 102, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: l.clr }, l.lbl));
    });
  } else if (kind === 'pgxBateman') {
    svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('rect', { x: 36, y: 16, width: 364, height: 22, fill: 'var(--danger)', opacity: 0.12 }));
    svg.appendChild(elSvg('rect', { x: 36, y: 38, width: 364, height: 36, fill: 'var(--success)', opacity: 0.12 }));
    svg.appendChild(elSvg('line', { x1: 36, y1: 92, x2: 400, y2: 92, stroke: 'var(--border)', 'stroke-width': 1.2 }));
    svg.appendChild(elSvg('path', { d: 'M 36 92 C 74 36, 120 42, 396 86', fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.2 }));
    svg.appendChild(elSvg('path', { d: 'M 36 92 C 78 16, 150 22, 396 62', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('text', { x: 42, y: 29, 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'UM / PM (Toxic.)'));
    svg.appendChild(elSvg('text', { x: 42, y: 58, 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, 'NM (Ref.)'));
    svg.appendChild(elSvg('text', { x: 218, y: 106, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'CPIC PK/PD · 0–24 h'));
  } else if (kind === 'hwCurve') {
    svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
    const ptsP2 = [], pts2pq = [], ptsQ2 = [];
    for (let i = 0; i <= 20; i++) {
      const p = i / 20;
      const x = 36 + p * 356;
      ptsP2.push(`${x.toFixed(1)},${(92 - p * p * 72).toFixed(1)}`);
      pts2pq.push(`${x.toFixed(1)},${(92 - 2 * p * (1 - p) * 72).toFixed(1)}`);
      ptsQ2.push(`${x.toFixed(1)},${(92 - (1 - p) * (1 - p) * 72).toFixed(1)}`);
    }
    svg.appendChild(elSvg('polyline', { points: ptsP2.join(' '), fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.1 }));
    svg.appendChild(elSvg('polyline', { points: pts2pq.join(' '), fill: 'none', stroke: 'var(--base-t)', 'stroke-width': 2.2, 'stroke-dasharray': '5 2.5' }));
    svg.appendChild(elSvg('polyline', { points: ptsQ2.join(' '), fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.1 }));
    svg.appendChild(elSvg('text', { x: 214, y: 16, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, 'Hardy-Weinberg: p² (AA) · 2pq (Aa, máx 0.5) · q² (aa)'));
    svg.appendChild(elSvg('text', { x: 36, y: 105, 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'p=0.0'));
    svg.appendChild(elSvg('text', { x: 214, y: 105, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'p=0.5'));
    svg.appendChild(elSvg('text', { x: 392, y: 105, 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'p=1.0'));
  } else if (kind === 'operonLac') {
    svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('line', { x1: 16, y1: 60, x2: 404, y2: 60, stroke: 'var(--muted)', 'stroke-width': 2.6 }));
    [
      [18, 42, 'lacI', 'var(--base-u)'],
      [66, 44, 'CAP', 'var(--accent)'],
      [116, 36, 'P', 'var(--strand-lead)'],
      [158, 42, 'O', 'var(--danger)'],
      [208, 62, 'lacZ', 'var(--accent)'],
      [276, 60, 'lacY', 'var(--accent)'],
      [342, 58, 'lacA', 'var(--accent)']
    ].forEach(([x, w, lbl, clr]) => {
      svg.appendChild(elSvg('rect', { x, y: 46, width: w, height: 26, rx: 6, fill: `color-mix(in srgb, ${clr} 18%, var(--surface))`, stroke: clr, 'stroke-width': 1.4 }));
      svg.appendChild(elSvg('text', { x: x + w / 2, y: 62, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, lbl));
    });
    svg.appendChild(elSvg('text', { x: 210, y: 24, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, 'Operon lac · cAMP-CAP (+) · LacI (−)'));
    svg.appendChild(elSvg('text', { x: 210, y: 96, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'trpL: 2–3 (ON) vs 3–4 (STOP)'));
  } else if (kind === 'vcfPileup') {
    svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 16, y: 18, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, 'Pileup / Sanger · REF: G vs ALT: A (VAF ≈ 50%)'));
    for (let r = 0; r < 5; r++) {
      const ry = 28 + r * 14;
      const isAlt = r >= 2;
      svg.appendChild(elSvg('rect', { x: 24, y: ry, width: 372, height: 9, rx: 3, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('rect', { x: 200, y: ry, width: 18, height: 9, rx: 2, fill: isAlt ? 'var(--danger)' : 'var(--accent)' }));
      svg.appendChild(elSvg('text', { x: 209, y: ry + 7.2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: '#ffffff' }, isAlt ? 'A' : 'G'));
    }
    svg.appendChild(elSvg('text', { x: 210, y: 105, 'text-anchor': 'middle', 'font-size': 7.6, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'DP = 5× · Heterozigoto (0/1)'));
  } else {
    // splicingCase
    svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('line', { x1: 20, y1: 58, x2: 400, y2: 58, stroke: 'var(--muted)', 'stroke-width': 2.5 }));
    svg.appendChild(elSvg('rect', { x: 24, y: 42, width: 88, height: 32, rx: 7, fill: 'var(--accent)' }));
    svg.appendChild(elSvg('text', { x: 68, y: 61, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--on-accent)' }, 'Exon 1'));
    svg.appendChild(elSvg('rect', { x: 122, y: 48, width: 146, height: 20, rx: 5, fill: 'var(--surface-alt)', stroke: 'var(--danger)', 'stroke-dasharray': '4 2' }));
    svg.appendChild(elSvg('text', { x: 195, y: 61, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, "5'-GU · A · AG-3'"));
    svg.appendChild(elSvg('path', { d: 'M 124 44 Q 195 14 266 44', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.8, 'stroke-dasharray': '3 2' }));
    svg.appendChild(elSvg('rect', { x: 278, y: 42, width: 116, height: 32, rx: 7, fill: 'var(--base-a)' }));
    svg.appendChild(elSvg('text', { x: 336, y: 61, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--on-base-a)' }, 'Exon 2 + EJC'));
    svg.appendChild(elSvg('text', { x: 210, y: 98, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, "Splicing U2 (2'-OH Lariat) · NMD >50–55 nt"));
  }

  host.appendChild(svg);
  return svg;
}

export function renderProgressInsightsSvg(host, {
  mockHistory = [],
  atlasVisited = [],
  atlasQuizDone = []
} = {}) {
  if (!host || typeof document === 'undefined') return null;
  host.textContent = '';

  const W = 640;
  const H = 132;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'stage-svg-responsive',
    role: 'img',
    'aria-label': 'Evolução dos simulados e mapa de calor do Atlas'
  });
  svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)' }));

  // Painel Esquerdo: Sparkline dos Simulados ENEM (%)
  svg.appendChild(elSvg('text', { x: 16, y: 20, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, 'Simulados ENEM (%)'));
  const sx0 = 36, sy0 = 32, sw = 258, sh = 74;
  svg.appendChild(elSvg('rect', { x: sx0, y: sy0, width: sw, height: sh, rx: 6, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  [100, 50, 0].forEach((val) => {
    const y = sy0 + (1 - val / 100) * sh;
    svg.appendChild(elSvg('line', { x1: sx0, y1: y.toFixed(1), x2: sx0 + sw, y2: y.toFixed(1), stroke: 'var(--border)', 'stroke-dasharray': '3 3', opacity: 0.7 }));
    svg.appendChild(elSvg('text', { x: sx0 - 5, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, String(val)));
  });

  const hist = (Array.isArray(mockHistory) ? mockHistory : []).slice(-12);
  if (hist.length > 0) {
    const pts = hist.map((m, i) => {
      const pct = Math.max(0, Math.min(100, Number(m?.pct ?? m) || 0));
      const x = hist.length === 1 ? sx0 + sw / 2 : sx0 + 8 + (i / (hist.length - 1)) * (sw - 16);
      const y = sy0 + (1 - pct / 100) * (sh - 10) + 5;
      return { x, y, pct };
    });
    if (pts.length > 1) {
      const polyPts = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
      svg.appendChild(elSvg('polyline', { points: polyPts, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
    }
    pts.forEach((p, idx) => {
      const c = elSvg('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 3.6, fill: p.pct >= 70 ? 'var(--success)' : 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 1.2 });
      c.appendChild(elSvg('title', {}, `#${idx + 1}: ${p.pct}%`));
      svg.appendChild(c);
    });
  } else {
    svg.appendChild(elSvg('text', { x: sx0 + sw / 2, y: sy0 + sh / 2 + 3, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Realize um simulado para traçar a curva'));
  }

  // Painel Direito: Mapa de Calor 11 Capítulos × 2 Marcos (Leitura + Cheque Rápido)
  const hx0 = 324;
  svg.appendChild(elSvg('text', { x: hx0, y: 20, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, 'Mapa do Atlas (11 Capítulos)'));
  const visSet = new Set(Array.isArray(atlasVisited) ? atlasVisited : []);
  const quizSet = new Set(Array.isArray(atlasQuizDone) ? atlasQuizDone : []);
  const cellW = 22;
  const gap = 4;
  const startX = hx0 + 42;
  svg.appendChild(elSvg('text', { x: hx0, y: 54, 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Leitura'));
  svg.appendChild(elSvg('text', { x: hx0, y: 84, 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Cheque'));

  ATLAS_ORDER.forEach((ch, idx) => {
    const cx = startX + idx * (cellW + gap);
    const readOk = visSet.has(ch);
    const quizOk = quizSet.has(ch);
    svg.appendChild(elSvg('text', { x: cx + cellW / 2, y: 36, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `C${idx + 1}`));
    svg.appendChild(elSvg('rect', {
      x: cx, y: 42, width: cellW, height: 20, rx: 4,
      fill: readOk ? 'var(--accent)' : 'var(--surface-alt)',
      stroke: readOk ? 'var(--accent)' : 'var(--border)',
      opacity: readOk ? 0.88 : 1
    }));
    svg.appendChild(elSvg('rect', {
      x: cx, y: 70, width: cellW, height: 20, rx: 4,
      fill: quizOk ? 'var(--success)' : 'var(--surface-alt)',
      stroke: quizOk ? 'var(--success)' : 'var(--border)',
      opacity: quizOk ? 0.9 : 1
    }));
  });
  svg.appendChild(elSvg('text', { x: hx0, y: 112, 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `${visSet.size}/11 · ${quizSet.size}/11 ✓`));

  host.appendChild(svg);
  return svg;
}
