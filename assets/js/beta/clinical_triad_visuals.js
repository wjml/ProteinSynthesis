/**
 * assets/js/beta/clinical_triad_visuals.js
 * Visualizações avançadas da Tríade Clínica (Onda 4 · v157):
 * - Translocação Recíproca animada Filadélfia t(9;22)(q34;q11) -> BCR-ABL1
 * - Comparação lado a lado Meiose I × Meiose II
 * - Fitas Bayesianas de Probabilidade Condicional (Priori -> Evidência -> Posteriori)
 * - Superposição farmacocinética Multidose (Bateman q8h)
 * 100% Node-safe e lazy-loaded via BETA_LAZY_ASSETS.
 */

import { elSvg } from './core/svg_export.js';

/**
 * Superposição oral Bateman 1-compartimento em regime multidose (q8h em 0h, 8h, 16h).
 */
export function computeMultidoseBatemanSeries(scale = 0.5, ke = 0.18, ka = 0.72, intervalHr = 8, totalHr = 24) {
  const safeKe = Math.max(0.02, Number(ke) || 0.18);
  const safeKa = Math.max(safeKe + 0.05, Number(ka) || 0.72);
  const tPeak = Math.log(safeKa / safeKe) / (safeKa - safeKe);
  const rawPeak = Math.max(0.01, Math.exp(-safeKe * tPeak) - Math.exp(-safeKa * tPeak));
  const doses = [];
  for (let d = 0; d < totalHr; d += intervalHr) doses.push(d);

  const series = [];
  let peakC = 0;
  let troughC = Infinity;
  for (let hr = 0; hr <= totalHr; hr += 0.5) {
    let c = 0;
    for (const d of doses) {
      if (hr >= d) {
        const dt = hr - d;
        c += Math.max(0, (Math.exp(-safeKe * dt) - Math.exp(-safeKa * dt)) / rawPeak) * scale;
      }
    }
    if (c > peakC) peakC = c;
    if (hr >= intervalHr && c < troughC) troughC = c;
    series.push({ hr, c: Number(c.toFixed(4)) });
  }
  return {
    series,
    doses,
    peakC: Number(peakC.toFixed(4)),
    troughC: Number((Number.isFinite(troughC) ? troughC : 0).toFixed(4))
  };
}

/**
 * Translocação Recíproca Filadélfia t(9;22)(q34;q11): troca animada de segmentos terminais q.
 */
export function renderPhiladelphiaTranslocSvg(host, { progress = 1 } = {}) {
  if (!host || typeof document === 'undefined') return null;
  host.textContent = '';
  const t = Math.max(0, Math.min(1, Number(progress)));
  const ease = t * t * (3 - 2 * t);

  const W = 580;
  const H = 144;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'stage-svg-responsive',
    role: 'img',
    'aria-label': 'Translocação Recíproca t(9;22)(q34;q11) · Cromossomo Filadélfia'
  });
  svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 16, y: 19, 'font-size': 8.4, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' },
    'Translocação Recíproca t(9;22)(q34;q11) · Cromossomo Filadélfia'));

  // Cromossomo 9 (esquerda -> der(9) mais longo)
  const x9 = 148;
  const x22 = 412;
  // Corpo fixo chr 9
  svg.appendChild(elSvg('rect', { x: x9 - 10, y: 34, width: 20, height: 64, rx: 8, fill: 'color-mix(in srgb, var(--accent) 26%, var(--surface))', stroke: 'var(--accent)', 'stroke-width': 1.8 }));
  svg.appendChild(elSvg('circle', { cx: x9, cy: 56, r: 4, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 1.6 }));
  svg.appendChild(elSvg('text', { x: x9 - 18, y: 60, 'text-anchor': 'end', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, ease > 0.5 ? 'der(9)' : 'chr 9'));

  // Corpo fixo chr 22
  svg.appendChild(elSvg('rect', { x: x22 - 10, y: 42, width: 20, height: 34, rx: 8, fill: 'color-mix(in srgb, var(--base-t) 26%, var(--surface))', stroke: 'var(--base-t)', 'stroke-width': 1.8 }));
  svg.appendChild(elSvg('circle', { cx: x22, cy: 52, r: 4, fill: 'var(--surface)', stroke: 'var(--base-t)', 'stroke-width': 1.6 }));
  svg.appendChild(elSvg('text', { x: x22 + 18, y: 60, 'text-anchor': 'start', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, ease > 0.5 ? 'der(22) Ph' : 'chr 22'));

  // Segmento móvel 9q34 (ABL1) migrando de x9 -> x22
  const seg9X = x9 + (x22 - x9) * ease;
  const seg9Y = 98 - 20 * ease - Math.sin(ease * Math.PI) * 18;
  svg.appendChild(elSvg('rect', { x: (seg9X - 10).toFixed(1), y: seg9Y.toFixed(1), width: 20, height: 20, rx: 5, fill: 'var(--danger)', stroke: 'var(--surface)', 'stroke-width': 1.3 }));
  svg.appendChild(elSvg('text', { x: seg9X.toFixed(1), y: (seg9Y + 12.5).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--on-danger)' }, 'ABL1'));

  // Segmento móvel 22q11 (BCR distal) migrando de x22 -> x9
  const seg22X = x22 + (x9 - x22) * ease;
  const seg22Y = 76 + 22 * ease + Math.sin(ease * Math.PI) * 14;
  svg.appendChild(elSvg('rect', { x: (seg22X - 10).toFixed(1), y: seg22Y.toFixed(1), width: 20, height: 28, rx: 5, fill: 'var(--base-u)', stroke: 'var(--surface)', 'stroke-width': 1.3 }));
  svg.appendChild(elSvg('text', { x: seg22X.toFixed(1), y: (seg22Y + 16).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--on-base-u)' }, '22q'));

  // Fusão BCR-ABL1 destacada quando concluída
  if (ease > 0.72) {
    svg.appendChild(elSvg('rect', { x: 224, y: 52, width: 132, height: 34, rx: 8, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 290, y: 66, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'BCR-ABL1 (p210)'));
    svg.appendChild(elSvg('text', { x: 290, y: 79, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, 'Tirosina-quinase ON'));
  }

  host.appendChild(svg);
  return svg;
}

/**
 * Comparação lado a lado Meiose I (100% aneuploides) vs Meiose II (50% normais / 50% aneuploides).
 */
export function renderMeiosisSplitCompareSvg(host, origin = 'maternal') {
  if (!host || typeof document === 'undefined') return null;
  host.textContent = '';

  const W = 640;
  const H = 156;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'stage-svg-responsive',
    role: 'img',
    'aria-label': `Comparação Meiose I versus Meiose II (${origin})`
  });

  const panels = [
    {
      x: 8, title: 'MEIOSE I (100% aneuploides)', clr: 'var(--danger)',
      gametes: [
        { lbl: 'n + 1', tone: 'var(--base-t)' },
        { lbl: 'n + 1', tone: 'var(--base-t)' },
        { lbl: 'n − 1', tone: 'var(--danger)' },
        { lbl: 'n − 1', tone: 'var(--danger)' }
      ]
    },
    {
      x: 326, title: 'MEIOSE II (50% normais / 50% aneuploides)', clr: 'var(--accent)',
      gametes: [
        { lbl: 'n (normal)', tone: 'var(--success)' },
        { lbl: 'n (normal)', tone: 'var(--success)' },
        { lbl: 'n + 1', tone: 'var(--base-t)' },
        { lbl: 'n − 1', tone: 'var(--danger)' }
      ]
    }
  ];

  panels.forEach((p) => {
    svg.appendChild(elSvg('rect', { x: p.x, y: 6, width: 306, height: 144, rx: 10, fill: 'var(--bg)', stroke: p.clr, 'stroke-width': 1.5 }));
    svg.appendChild(elSvg('text', { x: p.x + 153, y: 24, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: p.clr }, p.title));
    p.gametes.forEach((g, idx) => {
      const gx = p.x + 22 + idx * 70;
      svg.appendChild(elSvg('circle', { cx: gx + 24, cy: 76, r: 22, fill: 'var(--surface)', stroke: g.tone, 'stroke-width': 2 }));
      svg.appendChild(elSvg('text', { x: gx + 24, y: 79, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: g.tone }, g.lbl.split(' ')[0]));
      svg.appendChild(elSvg('text', { x: gx + 24, y: 114, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, g.lbl));
    });
  });

  host.appendChild(svg);
  return svg;
}

/**
 * Fitas Bayesianas de Probabilidade Condicional (Priori -> Evidência -> Posteriori) para AR e XR.
 */
export function renderBayesRibbonSvg(host, {
  patternKey = 'AR',
  consang = false,
  normalSons = 0,
  qFreq = 0.02
} = {}) {
  if (!host || typeof document === 'undefined') return null;
  if (patternKey !== 'AR' && patternKey !== 'XR') {
    host.hidden = true;
    host.textContent = '';
    return null;
  }
  host.hidden = false;
  host.textContent = '';

  const W = 580;
  const H = 104;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'stage-svg-responsive',
    role: 'img',
    'aria-label': `Fita Bayesiana de risco condicional ${patternKey}`
  });
  svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)' }));

  const nSons = Math.max(0, Math.min(6, Math.round(Number(normalSons) || 0)));
  const priorPct = 50;
  const postPct = patternKey === 'AR' ? 66.7 : Number((100 / (1 + Math.pow(2, nSons))).toFixed(1));
  const evLabel = patternKey === 'AR'
    ? (consang ? `Não-aa · F=1/16` : `Não-aa (q=${Number(qFreq || 0.02)})`)
    : `${nSons} XY normal (0.5^${nSons})`;

  const drawStage = (x, title, valTxt, frac, clr) => {
    svg.appendChild(elSvg('text', { x, y: 20, 'font-size': 7.8, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, title));
    svg.appendChild(elSvg('rect', { x, y: 28, width: 150, height: 42, rx: 7, fill: 'var(--surface-alt)', stroke: clr, 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('rect', { x: x + 4, y: 54, width: 142, height: 10, rx: 5, fill: 'var(--border)' }));
    svg.appendChild(elSvg('rect', { x: x + 4, y: 54, width: Math.max(4, Math.round((frac / 100) * 142)), height: 10, rx: 5, fill: clr }));
    svg.appendChild(elSvg('text', { x: x + 75, y: 45, 'text-anchor': 'middle', 'font-size': 9.0, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, valTxt));
  };

  drawStage(18, 'Priori', `P(Port.) = ${priorPct}%`, priorPct, 'var(--accent)');
  drawStage(214, 'Evidência', evLabel, patternKey === 'AR' ? 75 : Math.max(8, 100 * Math.pow(0.5, nSons)), 'var(--base-u)');
  drawStage(412, 'Posteriori', `P(Port.|E) = ${postPct}%`, postPct, postPct >= 50 ? 'var(--danger)' : 'var(--success)');

  // Fitas de conexão proporcionais
  svg.appendChild(elSvg('path', { d: 'M 170 49 H 210', stroke: 'var(--accent)', 'stroke-width': 3.5, 'stroke-linecap': 'round' }));
  svg.appendChild(elSvg('path', { d: 'M 366 49 H 408', stroke: postPct >= 50 ? 'var(--danger)' : 'var(--success)', 'stroke-width': Math.max(1.8, (postPct / 100) * 6).toFixed(1), 'stroke-linecap': 'round' }));
  svg.appendChild(elSvg('text', { x: 290, y: 92, 'text-anchor': 'middle', 'font-size': 7.6, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    patternKey === 'AR' ? 'Bayes AR: 2/3 (66.7%)' : `Bayes XR: 1 / (1 + 2^${nSons}) = ${postPct}%`));

  host.appendChild(svg);
  return svg;
}
