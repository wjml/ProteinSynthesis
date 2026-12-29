/**
 * assets/js/beta/research_svg_renderers.js
 * Renderizadores SVG puros de Pesquisa (Agarose, Sanger, RT-qPCR, Curva Padrão, Melt, Bulmer) e Construtor NSGC.
 */

import { computeGelMigration, inferCustomPedigreePatterns } from './research_engines.js';
import { estimateBpFromRf } from './core/explorable_runtime.js';
import { elSvg } from './core/svg_export.js';
import { $ } from './core/dom_utils.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function renderQpcrStandardCurveSvg(host, stdData) {
  if (!host || !stdData?.points?.length) return;
  host.textContent = '';
  const svg = elSvg('svg', { viewBox: '0 0 640 245', class: 'qpcr-svg', role: 'img', 'aria-label': 'Curva padrão RT-qPCR Ct versus log10 da diluição com faixa MIQE' });
  const padL = 54, padR = 26, padT = 26, padB = 42;
  const w = 640 - padL - padR;
  const h = 245 - padT - padB;
  const ctMin = 15, ctMax = 38;
  const xFor = (logDil) => padL + ((logDil - (-4)) / 4) * w;
  const yFor = (ct) => padT + (1 - (Math.max(ctMin, Math.min(ctMax, ct)) - ctMin) / (ctMax - ctMin)) * h;

  svg.appendChild(elSvg('rect', { x: padL, y: padT, width: w, height: h, rx: 6, fill: 'var(--surface)', stroke: 'var(--border)' }));
  const bandPts = [
    `${xFor(0).toFixed(1)},${yFor(19).toFixed(1)}`,
    `${xFor(-4).toFixed(1)},${yFor(19 + (-3.10) * (-4)).toFixed(1)}`,
    `${xFor(-4).toFixed(1)},${yFor(19 + (-3.58) * (-4)).toFixed(1)}`
  ].join(' ');
  svg.appendChild(elSvg('polygon', { points: bandPts, fill: 'var(--success)', opacity: 0.14 }));

  for (let ct = 16; ct <= 36; ct += 4) {
    const y = yFor(ct);
    svg.appendChild(elSvg('line', { x1: padL, y1: y.toFixed(1), x2: padL + w, y2: y.toFixed(1), stroke: 'var(--border)', 'stroke-dasharray': '3 3', opacity: 0.65 }));
    svg.appendChild(elSvg('text', { x: padL - 8, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 9, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, String(ct)));
  }
  const supMap = { '-4': '10⁻⁴', '-3': '10⁻³', '-2': '10⁻²', '-1': '10⁻¹', '0': '10⁰' };
  [-4, -3, -2, -1, 0].forEach((ld) => {
    const x = xFor(ld);
    svg.appendChild(elSvg('line', { x1: x.toFixed(1), y1: padT, x2: x.toFixed(1), y2: padT + h, stroke: 'var(--border)', 'stroke-dasharray': '3 3', opacity: 0.5 }));
    svg.appendChild(elSvg('text', { x: x.toFixed(1), y: padT + h + 14, 'text-anchor': 'middle', 'font-size': 9, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, supMap[String(ld)] || `10^${ld}`));
  });
  const pts = stdData.points;
  const linePts = pts.map(p => `${xFor(p.logDil).toFixed(1)},${yFor(p.ct).toFixed(1)}`).join(' ');
  const miqeOk = stdData.eff >= 90 && stdData.eff <= 110;
  svg.appendChild(elSvg('polyline', { points: linePts, fill: 'none', stroke: miqeOk ? 'var(--accent)' : 'var(--danger)', 'stroke-width': 2.4 }));
  pts.forEach((p) => {
    const cx = xFor(p.logDil);
    const cy = yFor(p.ct);
    svg.appendChild(elSvg('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 4.5, fill: miqeOk ? 'var(--accent)' : 'var(--danger)', stroke: 'var(--surface)', 'stroke-width': 1.5 }));
    svg.appendChild(elSvg('text', { x: cx.toFixed(1), y: (cy - 8).toFixed(1), 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, p.ct.toFixed(2)));
  });
  svg.appendChild(elSvg('text', { x: padL + w / 2, y: 236, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: 'var(--muted)' }, 'Diluição Seriada (log₁₀) · Faixa verde = MIQE (E 90–110%, Slope −3,58 a −3,10)'));
  svg.appendChild(elSvg('text', { x: 16, y: padT + h / 2, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: 'var(--muted)', transform: `rotate(-90 16 ${padT + h / 2})` }, 'Ct (Ciclos)'));
  svg.appendChild(elSvg('text', { x: padL + 8, y: 17, 'font-size': 10, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: miqeOk ? 'var(--success)' : 'var(--danger)' }, `Curva Padrão: E = ${stdData.eff}% · Slope = ${stdData.slope} · R² = ${stdData.r2} ${miqeOk ? '✓ MIQE' : '⚠ Fora MIQE'}`));
  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 1. GEL DE AGAROSE / PAGE VIRTUAL (FERGUSON + CORANTES + LADDER)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAgaroseGelSvg(host, {
  ladder,
  lanes = [],
  matrix = 'agarose',
  gelPct = 2.0,
  runMin = 45,
  ladderKey = '100bp',
  voltage = 100,
  elapsedFrac = 1,
  rulerRf = null
} = {}) {
  if (!host) return null;
  host.textContent = '';

  const sampleFrags = lanes.flatMap(l => l.frags || []).filter(v => Number.isFinite(v) && v > 0);
  const minFrag = sampleFrags.length ? Math.min(...sampleFrags) : 100;
  const effMatrix = matrix || (minFrag < 50 ? 'page' : 'agarose');
  const effPct = gelPct || (effMatrix === 'page' ? 12 : 2.0);
  const effLadderKey = ladderKey || (effMatrix === 'page' ? 'page_ultralow' : '100bp');
  const frac = Math.max(0.04, Math.min(1, Number.isFinite(Number(elapsedFrac)) ? Number(elapsedFrac) : 1));

  const mig = computeGelMigration({
    lanes,
    matrix: effMatrix,
    gelPct: effPct,
    runMin,
    ladderKey: effLadderKey,
    voltage
  });
  if (Array.isArray(ladder) && ladder.length && mig.lanes[0]) {
    mig.lanes[0].frags = ladder;
    const recalc = computeGelMigration({ lanes: [{ label: 'Ladder', frags: ladder, isLadder: true }], matrix: effMatrix, gelPct: effPct, runMin, ladderKey: effLadderKey, voltage });
    mig.lanes[0].bands = recalc.lanes[1]?.bands || mig.lanes[0].bands;
  }

  const W = 580;
  const H = 256;
  const yTop = 48;
  const yBot = 212;
  const gelSpan = yBot - yTop;
  const rfToY = (rf) => yTop + Math.min(1.06, Math.max(0.02, rf)) * gelSpan;

  const matLabel = mig.matrix === 'page' ? `PAGE ${mig.gelPct.toFixed(0)}%` : `AGAROSE ${mig.gelPct.toFixed(1)}%`;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Simulador de eletroforese em gel ${matLabel} (${mig.runMin} min) com ladder e fragmentos de restrição` });

  // Fundo escuro UV com filtro bloom e vinheta radial de transiluminador (tokens --gel-*)
  const gelDefs = elSvg('defs', {});
  gelDefs.innerHTML = [
    '<filter id="gel-uv-bloom" x="-20%" y="-60%" width="140%" height="220%">',
    '  <feGaussianBlur in="SourceGraphic" stdDeviation="2.0" result="blur"/>',
    '  <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>',
    '</filter>',
    '<radialGradient id="gel-uv-vignette" cx="50%" cy="46%" r="65%">',
    '  <stop offset="0%" stop-color="var(--gel-uv-center, #172033)" stop-opacity="0.45"/>',
    '  <stop offset="100%" stop-color="var(--gel-bg)" stop-opacity="0.96"/>',
    '</radialGradient>'
  ].join('');
  svg.appendChild(gelDefs);
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: W - 8, height: H - 8, rx: 12, fill: 'var(--gel-bg)', stroke: 'var(--gel-border)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('rect', { x: 5, y: 5, width: W - 10, height: H - 10, rx: 11, fill: 'url(#gel-uv-vignette)', 'pointer-events': 'none' }));
  const voltTag = mig.voltage && mig.voltage !== 100 ? ` · ${mig.voltage} V` : '';
  const liveTag = frac < 0.99 ? ` · ${Math.round(mig.runMin * frac)}/${mig.runMin} min` : ` · ${mig.runMin} min`;
  svg.appendChild(elSvg('text', { x: 16, y: 20, 'font-size': 8.0, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ink-muted)' },
    `GEL ${matLabel}${liveTag}${voltTag} · UV 302 nm`));
  svg.appendChild(elSvg('text', { x: W - 16, y: 20, 'text-anchor': 'end', 'font-size': 8.0, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ladder)' }, 'Polo (−) topo → Polo (+) base'));

  // Corantes de rastreamento (Xileno Cianol 6 3 vs Azul de Bromofenol 2 2 — daltonic-safe)
  [
    { lbl: `XC ~${mig.dyes.xcBp}pb`, rf: mig.dyes.xcRf * frac, clr: 'var(--gel-dye-xc, #a78bfa)', dash: '6 3' },
    { lbl: `BPB ~${mig.dyes.bpbBp}pb`, rf: mig.dyes.bpbRf * frac, clr: 'var(--gel-dye-bpb, #38bdf8)', dash: '2 2' }
  ].forEach((d) => {
    if (d.rf >= 0.05 && d.rf <= 1.01) {
      const dy = rfToY(d.rf);
      svg.appendChild(elSvg('line', { x1: 18, y1: dy.toFixed(1), x2: W - 18, y2: dy.toFixed(1), stroke: d.clr, 'stroke-width': 1.0, 'stroke-dasharray': d.dash, opacity: 0.50 }));
      svg.appendChild(elSvg('text', { x: W - 18, y: (dy - 2.5).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: d.clr, opacity: 0.85 }, d.lbl));
    }
  });

  // Borda inferior do gel para sinalizar run-off + eixo vertical de escala (pb)
  svg.appendChild(elSvg('line', { x1: 16, y1: yBot, x2: W - 16, y2: yBot, stroke: 'var(--gel-border, #475569)', 'stroke-width': 1, 'stroke-dasharray': '2 3' }));
  svg.appendChild(elSvg('line', { x1: 16, y1: yTop, x2: 16, y2: yBot, stroke: 'var(--gel-border, #475569)', 'stroke-width': 1 }));
  svg.appendChild(elSvg('text', {
    x: 11, y: (yTop + yBot) / 2, 'text-anchor': 'middle',
    'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ink-muted, #94a3b8)',
    transform: `rotate(-90 11 ${((yTop + yBot) / 2).toFixed(1)})`
  }, 'Tamanho (pb)'));

  const colW = (W - 60) / Math.max(1, mig.lanes.length);
  const isCbSafe = Boolean(typeof document !== 'undefined' && document.body?.classList?.contains('cb-safe'));

  mig.lanes.forEach((lane, idx) => {
    const cx = 44 + idx * colW + colW * 0.42;
    const bw = Math.min(52, colW * 0.50);
    // Poço (well) no topo
    svg.appendChild(elSvg('rect', { x: cx - bw / 2, y: 30, width: bw, height: 10, rx: 2, fill: 'var(--gel-well-bg, #1e293b)', stroke: 'var(--gel-border, #64748b)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: cx, y: H - 12, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ink, #e2e8f0)' }, lane.label));

    const runOffBps = [];
    const maxBp = Math.max(300, ...(lane.bands || []).map((b) => b.bp || 0));
    const placedLabelYs = [];
    (lane.bands || []).forEach((band) => {
      if (band.runOff && frac >= 0.99) {
        runOffBps.push(band.bp);
        return;
      }
      const effRf = band.rf * frac;
      if (effRf > 1.02) {
        runOffBps.push(band.bp);
        return;
      }
      const y = rfToY(effRf);
      // Intensidade e espessura proporcionais à massa de DNA (bandas ref 500/1000pb 2× mais brilhantes)
      const isLadderRef = lane.isLadder && (band.bp === 500 || band.bp === 1000);
      const massNorm = Math.max(0.35, Math.min(1, Math.sqrt((band.bp || 150) / maxBp)));
      const bandH = isLadderRef ? 4.8 : (2.6 + massNorm * 1.8);
      const bandOp = isLadderRef ? 1 : (0.58 + massNorm * 0.42);
      const glow = lane.isLadder ? 'var(--gel-ladder)' : (isCbSafe ? 'var(--gel-band-mut)' : 'var(--gel-band-wt)');
      const coreClr = lane.isLadder ? 'var(--gel-ladder)' : (isCbSafe ? 'var(--gel-band-mut-ink)' : 'var(--gel-band-wt-ink)');
      const txtClr = lane.isLadder ? 'var(--gel-ink-muted)' : (isCbSafe ? 'var(--gel-band-mut-ink)' : 'var(--gel-band-wt-ink)');

      const gBand = elSvg('g', { class: 'gel-band-anim' });
      gBand.appendChild(elSvg('title', {}, `${lane.label}: ${band.bp} pb · Rf ${Number(band.rf || 0).toFixed(2)}`));
      gBand.appendChild(elSvg('rect', { x: cx - bw / 2 - 2, y: (y - bandH * 0.9).toFixed(1), width: bw + 4, height: (bandH * 1.8).toFixed(1), rx: 3.5, fill: glow, opacity: (0.28 * bandOp).toFixed(2), filter: 'url(#gel-uv-bloom)' }));
      gBand.appendChild(elSvg('rect', { x: cx - bw / 2, y: (y - bandH / 2).toFixed(1), width: bw, height: bandH.toFixed(1), rx: 1.8, fill: coreClr, opacity: bandOp.toFixed(2) }));
      // De-colisão vertical gulosa dos rótulos de tamanho
      let ly = y + 2.8;
      while (placedLabelYs.some((py) => Math.abs(py - ly) < 9.5)) ly += 9.5;
      placedLabelYs.push(ly);
      const lblX = lane.isLadder ? cx - bw / 2 - 4 : cx + bw / 2 + 4;
      const anchor = lane.isLadder ? 'end' : 'start';
      gBand.appendChild(elSvg('text', { x: lblX, y: Math.min(yBot - 2, ly).toFixed(1), 'text-anchor': anchor, 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: txtClr }, `${band.bp}pb`));
      svg.appendChild(gBand);
    });
    if (runOffBps.length) {
      svg.appendChild(elSvg('text', { x: cx, y: yBot + 11, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--gel-runoff, #f87171)' },
        `${runOffBps.join('/')} pb ↓`));
    }
  });

  // Régua UV interativa arrastável (calibração log-linear contra o Ladder)
  if (rulerRf !== null && Number.isFinite(Number(rulerRf))) {
    const rClamped = Math.max(0.05, Math.min(0.98, Number(rulerRf)));
    const ry = rfToY(rClamped);
    const estBp = estimateBpFromRf(rClamped / Math.max(0.05, frac), mig.lanes[0]?.bands || []);
    const gRuler = elSvg('g', {
      class: 'svg-drag-handle-y',
      'data-gel-ruler': '1',
      tabindex: '0',
      role: 'slider',
      'aria-label': `Régua UV calibradora: aproximadamente ${estBp} pb`,
      'aria-valuemin': '5',
      'aria-valuemax': '98',
      'aria-valuenow': String(Math.round(rClamped * 100))
    });
    gRuler.appendChild(elSvg('rect', { x: 16, y: (ry - 8).toFixed(1), width: W - 32, height: 16, fill: 'transparent' }));
    gRuler.appendChild(elSvg('line', { x1: 18, y1: ry.toFixed(1), x2: W - 18, y2: ry.toFixed(1), stroke: 'var(--gel-ruler, #22d3ee)', 'stroke-width': 1.6, 'stroke-dasharray': '5 3' }));
    gRuler.appendChild(elSvg('polygon', { points: `18,${(ry - 4.5).toFixed(1)} 25,${ry.toFixed(1)} 18,${(ry + 4.5).toFixed(1)}`, fill: 'var(--gel-ruler, #22d3ee)' }));
    gRuler.appendChild(elSvg('rect', { x: W - 98, y: (ry - 9).toFixed(1), width: 78, height: 18, rx: 9, fill: 'var(--gel-bg, #0f172a)', stroke: 'var(--gel-ruler, #22d3ee)', 'stroke-width': 1.2 }));
    gRuler.appendChild(elSvg('text', { x: W - 59, y: (ry + 3).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ruler-ink, #67e8f9)' }, `↕ ~${estBp} pb`));
    svg.appendChild(gRuler);
  }

  host.appendChild(svg);
  return mig;
}

/* ═══════════════════════════════════════════════════════════════
 * 2. ELETROFEROGRAMA SANGER 4-CANAIS (PHRED SEPARADO · SCROLL · ZOOM)
 * ═══════════════════════════════════════════════════════════════ */
export function computeSangerPhred(i, { isMixed, isDiff, isIndelShift, nearDiff = false }) {
  if (isMixed && isIndelShift) {
    return isDiff ? 12 + ((i * 5) % 5) : 22 + ((i * 3) % 4);
  }
  if (isMixed && isDiff) return 18;
  const ripple = ((i * 7 + 3) % 5) - 1; // -1..+3
  let q = i < 2 ? 34 + i * 2 : (i > 80 ? Math.max(24, 41 - Math.floor((i - 80) * 0.12)) : 40 + ripple);
  if (nearDiff) q = Math.max(33, q - 3);
  return Math.max(6, Math.min(48, q));
}

export function renderSangerSvg(host, wtSeq = '', mutSeq = '', zygosity = 'het', { showPhred = true, pxPerBase = 26 } = {}) {
  if (!host) return { n: 0, pxPerBase: 26, padL: 36, variantPos: -1, indelPos: -1 };
  host.textContent = '';

  const rawWt = String(wtSeq || 'ATGGTGCACCTGACTCCTGAG').toUpperCase().replace(/[^ATCG]/g, '');
  const rawMut = String(mutSeq || rawWt).toUpperCase().replace(/[^ATCG]/g, '');
  const truncated = rawWt.length > 300 || rawMut.length > 300;
  const sWt = rawWt.slice(0, 300);
  const sMutRaw = rawMut.slice(0, 300);
  let sMut = sMutRaw;
  // Em indel_het, detecta a posição real da primeira divergência/indel entre WT e Mut quando houver
  let realDiffIdx = -1;
  for (let k = 0; k < Math.min(sWt.length, sMutRaw.length); k++) {
    if (sWt[k] !== sMutRaw[k]) { realDiffIdx = k; break; }
  }
  const fallbackIndel = Math.min(Math.max(2, Math.floor(sWt.length / 3)), Math.max(2, sWt.length - 3));
  const indelPos = zygosity === 'indel_het'
    ? (realDiffIdx >= 2 && sMutRaw.length !== sWt.length ? realDiffIdx : fallbackIndel)
    : -1;
  let syntheticIndel = false;
  if (zygosity === 'indel_het' && sWt.length > indelPos + 1 && sMutRaw.length === sWt.length) {
    // Modela deleção de 1 pb em heterozigose propagando sobreposição de fase até o fim da leitura
    sMut = sWt.slice(0, indelPos) + sWt.slice(indelPos + 1) + (sMutRaw[indelPos] || 'A');
    syntheticIndel = true;
  }
  const n = Math.max(1, Math.max(sWt.length, sMut.length));

  const step = Math.max(12, Math.min(48, Number(pxPerBase) || 26));
  const padL = 44;
  const padR = 18;
  const traceW = n * step;
  const W = Math.max(580, Math.round(padL + padR + traceW));
  const H = showPhred ? 202 : 158;
  const baseY = showPhred ? 162 : 120;
  const peakH = 74;
  const isCbSafe = Boolean(typeof document !== 'undefined' && document.body?.classList?.contains('cb-safe'));

  const svg = elSvg('svg', {
    width: W,
    height: H,
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': `Eletroferograma Sanger capilar modo ${zygosity} com ${n} pb`
  });
  svg.appendChild(elSvg('rect', { x: 1, y: 1, width: W - 2, height: H - 2, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  if (showPhred) {
    svg.appendChild(elSvg('text', {
      x: 10, y: 28, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700,
      'font-family': 'var(--font-mono)', fill: 'var(--muted)', transform: 'rotate(-90 10 28)'
    }, 'Phred (Q)'));
  }
  svg.appendChild(elSvg('text', {
    x: 11, y: baseY - peakH * 0.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700,
    'font-family': 'var(--font-mono)', fill: 'var(--muted)',
    transform: `rotate(-90 11 ${(baseY - peakH * 0.5).toFixed(1)})`
  }, 'RFU'));
  // Ticks numéricos de RFU (0, 500, 1000) no eixo Y
  [[0, '0'], [0.5, '500'], [1.0, '1k']].forEach(([frac, lbl]) => {
    const ty = baseY - frac * peakH;
    svg.appendChild(elSvg('text', { x: padL - 5, y: (ty + 2.5).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, lbl));
  });
  svg.appendChild(elSvg('text', {
    x: (padL + traceW / 2).toFixed(1), y: H - 6, 'text-anchor': 'middle',
    'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)'
  }, 'Posição (pb)'));

  const clrMap = {
    A: 'var(--sanger-a)',
    T: 'var(--sanger-t)',
    C: 'var(--sanger-c)',
    G: 'var(--sanger-g)'
  };

  // Faixa 1 (opcional): Phred Q-score dedicada acima da linha de bases (zero colisão com curvas!)
  const stripTop = 10;
  const stripBase = 44;
  const stripH = 32;
  if (showPhred) {
    const yQ20 = stripBase - (20 / 50) * stripH;
    const yQ40 = stripBase - (40 / 50) * stripH;
    svg.appendChild(elSvg('text', {
      x: padL - 5, y: (yQ40 + 2.5).toFixed(1), 'text-anchor': 'end',
      'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)'
    }, 'Q40'));
    svg.appendChild(elSvg('text', {
      x: padL - 5, y: (yQ20 + 2.5).toFixed(1), 'text-anchor': 'end',
      'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)'
    }, 'Q20'));
    svg.appendChild(elSvg('line', {
      x1: padL, x2: padL + traceW, y1: yQ20.toFixed(1), y2: yQ20.toFixed(1),
      stroke: 'var(--danger)', 'stroke-width': 0.85, 'stroke-dasharray': '3 3', opacity: 0.45
    }));
    svg.appendChild(elSvg('line', {
      x1: padL, x2: padL + traceW, y1: 49, y2: 49,
      stroke: 'var(--border)', 'stroke-width': 0.9, opacity: 0.75
    }));
  }

  const samplesPerBase = Math.max(14, Math.round(step * 0.65));
  const samples = Math.max(260, n * samplesPerBase);
  const sampleDx = traceW / (samples - 1);
  const channels = {
    A: new Float32Array(samples),
    T: new Float32Array(samples),
    C: new Float32Array(samples),
    G: new Float32Array(samples)
  };
  const sigma = step * 0.235;
  const isMixed = zygosity === 'het' || zygosity === 'indel_het';
  const yCall = showPhred ? 65 : 24;
  let variantPos = -1;
  let lastTickX = -999;
  const tickEvery = step >= 28 ? 2 : (step >= 18 ? 5 : 10);

  for (let i = 0; i < n; i++) {
    const cx = padL + (i + 0.5) * step;
    const b1 = sWt[i] || sMut[i];
    const b2 = sMut[i] || sWt[i];
    const isDiff = Boolean(b1 && b2 && b1 !== b2);
    const isIndelShift = indelPos >= 0 && i >= indelPos;
    if (variantPos < 0 && isMixed && (isDiff || isIndelShift)) variantPos = i;

    const prevDiff = i > 0 && sWt[i - 1] && sMut[i - 1] && sWt[i - 1] !== sMut[i - 1];
    const nextDiff = i + 1 < n && sWt[i + 1] && sMut[i + 1] && sWt[i + 1] !== sMut[i + 1];
    const nearDiff = isMixed && !isIndelShift && (prevDiff || nextDiff);

    const IUPAC_PAIR = { AG: 'R', GA: 'R', CT: 'Y', TC: 'Y', CG: 'S', GC: 'S', AT: 'W', TA: 'W', GT: 'K', TG: 'K', AC: 'M', CA: 'M' };
    const iupacCode = (isMixed && isDiff) ? (IUPAC_PAIR[`${b1}${b2}`] || '') : '';
    const callTxt = (isMixed && isDiff) ? (iupacCode ? `${iupacCode}(${b1}/${b2})` : `${b1}/${b2}`) : (zygosity === 'mut' ? (b2 || '—') : (b1 || '—'));
    const qVal = computeSangerPhred(i, { isMixed, isDiff, isIndelShift, nearDiff });
    const pErrPct = (Math.pow(10, -qVal / 10) * 100).toFixed(2);

    if (showPhred) {
      const barH = Math.max(2, (qVal / 50) * stripH);
      const barW = Math.max(4, step * 0.52);
      const barClr = qVal >= 30 ? 'var(--accent)' : (qVal >= 20 ? 'var(--supercoil)' : 'var(--danger)');
      const barOp = qVal < 20 ? 0.80 : (qVal < 30 ? 0.72 : 0.55);
      const barEl = elSvg('rect', {
        x: (cx - barW / 2).toFixed(1),
        y: (stripBase - barH).toFixed(1),
        width: barW.toFixed(1),
        height: barH.toFixed(1),
        rx: 1.5,
        fill: barClr,
        opacity: barOp
      });
      barEl.appendChild(elSvg('title', {}, `Pos ${i + 1}: ${callTxt} · Phred Q${qVal} (P_erro ${pErrPct}%)`));
      svg.appendChild(barEl);
    }

    // Indicação sutil de heterozigoto/indel sem retângulos cobrindo as curvas Gaussianas
    const markVariant = (isDiff && isMixed) || (isIndelShift && i === indelPos);
    if (markVariant) {
      const pillW = Math.max(14, Math.min(26, step * 0.84));
      svg.appendChild(elSvg('rect', {
        x: (cx - pillW / 2).toFixed(1),
        y: (yCall - 10.2).toFixed(1),
        width: pillW.toFixed(1),
        height: 13.5,
        rx: 3.5,
        fill: 'var(--danger-soft)',
        stroke: 'var(--danger)',
        'stroke-width': 0.65
      }));
      svg.appendChild(elSvg('line', {
        x1: cx.toFixed(1), x2: cx.toFixed(1),
        y1: (yCall + 4.5).toFixed(1), y2: baseY,
        stroke: 'var(--danger)', 'stroke-width': 0.9, 'stroke-dasharray': '2 3', opacity: 0.28
      }));
    }
    if (isIndelShift && i === indelPos) {
      svg.appendChild(elSvg('text', {
        x: cx.toFixed(1), y: (yCall - 11.8).toFixed(1), 'text-anchor': 'middle',
        'font-size': 7.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--danger)'
      }, '▼ indel'));
    }

    // Amostragem gaussiana localizada O(samplesPerBase) por posição
    const sStart = Math.max(0, Math.floor((cx - padL - step * 2.8) / sampleDx));
    const sEnd = Math.min(samples - 1, Math.ceil((cx - padL + step * 2.8) / sampleDx));
    const sigLocal = (isIndelShift && !isDiff) ? sigma * 1.12 : sigma;
    const inv2Sig2 = -0.5 / (sigLocal * sigLocal);
    const shiftX = Math.min(1.6, step * 0.045);

    for (let s = sStart; s <= sEnd; s++) {
      const x = padL + s * sampleDx;
      if (zygosity === 'wt' && b1) {
        const dx = x - cx;
        channels[b1][s] += Math.exp(dx * dx * inv2Sig2);
      } else if (zygosity === 'mut' && b2) {
        const dx = x - cx;
        channels[b2][s] += Math.exp(dx * dx * inv2Sig2);
      } else if (isMixed && (isDiff || isIndelShift)) {
        const dx1 = x - (cx - shiftX);
        const dx2 = x - (cx + shiftX);
        if (b1) channels[b1][s] += Math.exp(dx1 * dx1 * inv2Sig2) * 0.56;
        if (b2) channels[b2][s] += Math.exp(dx2 * dx2 * inv2Sig2) * 0.48;
      } else if (b1) {
        const dx = x - cx;
        channels[b1][s] += Math.exp(dx * dx * inv2Sig2);
      }
    }

    const callClr = (isMixed && (isDiff || isIndelShift)) ? 'var(--danger)' : (clrMap[zygosity === 'mut' ? b2 : b1] || 'var(--fg)');
    const callFont = step < 17 ? 7.5 : (isDiff && isMixed ? 7.6 : 9.0);
    const callEl = elSvg('text', {
      x: cx.toFixed(1), y: yCall, 'text-anchor': 'middle',
      'font-size': callFont, 'font-weight': 800,
      'font-family': 'var(--font-mono)', fill: callClr
    }, callTxt);
    callEl.appendChild(elSvg('title', {}, `Pos ${i + 1}: ${callTxt} · Phred Q${qVal} (P_erro ${pErrPct}%)`));
    svg.appendChild(callEl);

    const isMajorTick = i === 0 || (i + 1) % tickEvery === 0 || (isDiff && isMixed && !isIndelShift) || i === indelPos;
    if (isMajorTick && cx - lastTickX >= 18) {
      svg.appendChild(elSvg('text', {
        x: cx.toFixed(1), y: baseY + 18, 'text-anchor': 'middle',
        'font-size': 7.5, 'font-family': 'var(--font-mono)',
        fill: (isMixed && (isDiff || isIndelShift)) ? 'var(--danger)' : 'var(--muted)'
      }, String(i + 1)));
      lastTickX = cx;
    }
  }

  svg.appendChild(elSvg('line', { x1: padL, x2: padL + traceW, y1: baseY, y2: baseY, stroke: 'var(--border)', 'stroke-width': 1 }));
  ['A', 'T', 'C', 'G'].forEach((b) => {
    const arr = channels[b];
    const pts = [];
    for (let s = 0; s < samples; s++) {
      const x = padL + s * sampleDx;
      const y = baseY - Math.min(1.05, arr[s]) * peakH;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const firstX = padL.toFixed(1);
    const lastX = (padL + traceW).toFixed(1);
    const areaD = `M ${firstX},${baseY} L ${pts.join(' L ')} L ${lastX},${baseY} Z`;
    svg.appendChild(elSvg('path', { d: areaD, fill: clrMap[b], 'fill-opacity': '0.06', stroke: 'none' }));
    const polyAttrs = {
      fill: 'none', stroke: clrMap[b], 'stroke-width': 1.85,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', points: pts.join(' ')
    };
    if (isCbSafe && b === 'T') polyAttrs['stroke-dasharray'] = '5 2.5';
    svg.appendChild(elSvg('polyline', polyAttrs));
    if (isCbSafe && b === 'T') {
      for (let i = 0; i < n; i++) {
        const activeBase = zygosity === 'mut' ? sMut[i] : sWt[i];
        const isTPeak = activeBase === 'T' || (isMixed && (sWt[i] === 'T' || sMut[i] === 'T'));
        if (isTPeak) {
          const cx = padL + (i + 0.5) * step;
          const peakIdx = Math.max(0, Math.min(samples - 1, Math.round((cx - padL) / sampleDx)));
          const tAmp = Math.min(1.05, channels.T[peakIdx] || 0.5);
          svg.appendChild(elSvg('text', {
            x: cx.toFixed(1), y: (baseY - tAmp * peakH - 3).toFixed(1), 'text-anchor': 'middle',
            'font-size': 7.5, fill: clrMap.T, 'aria-hidden': 'true'
          }, '◆'));
        }
      }
    }
  });

  host.appendChild(svg);
  return { n, pxPerBase: step, padL, variantPos, indelPos, truncated, syntheticIndel };
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CURVAS RT-qPCR (AMPLIFICAÇÃO & MELTING -dF/dT)
 * ═══════════════════════════════════════════════════════════════ */
export function renderQpcrMeltSvg(host, meltData) {
  if (!host || !meltData?.curve?.length) return;
  host.textContent = '';

  const W = 580;
  const H = 206;
  const padL = 48;
  const padR = 16;
  const padT = 30;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Curva de Melting SYBR Green (−dF/dT) com Tm ${meltData.tmAmplicon} °C` });

  [0, 0.5, 1].forEach((v) => {
    const y = padT + (1 - v) * plotH;
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, v.toFixed(1)));
  });
  svg.appendChild(elSvg('text', {
    x: 13, y: padT + plotH / 2, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700,
    'font-family': 'var(--font-mono)', fill: 'var(--muted)',
    transform: `rotate(-90 13 ${(padT + plotH / 2).toFixed(1)})`
  }, '−dF/dT'));
  [65, 70, 75, 80, 85, 90, 95].forEach((t) => {
    const x = padL + ((t - 65) / 30) * plotW;
    svg.appendChild(elSvg('text', { x: x.toFixed(1), y: H - 17, 'text-anchor': 'middle', 'font-size': 8.0, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `${t}°C`));
  });
  svg.appendChild(elSvg('text', { x: padL + plotW / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Temperatura (°C)'));

  const pts = meltData.curve.map((pt) => {
    const x = padL + ((pt.temp - 65) / 30) * plotW;
    const y = padT + (1 - Math.min(1.05, pt.dFdT)) * plotH;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const areaD = `M ${padL},${padT + plotH} L ${pts.replace(/ /g, ' L ')} L ${W - padR},${padT + plotH} Z`;
  svg.appendChild(elSvg('path', { d: areaD, fill: 'var(--accent)', 'fill-opacity': '0.16', stroke: 'none' }));
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.4, points: pts }));

  const tmX = padL + ((meltData.tmAmplicon - 65) / 30) * plotW;
  svg.appendChild(elSvg('line', { x1: tmX.toFixed(1), y1: padT, x2: tmX.toFixed(1), y2: padT + plotH, stroke: 'var(--accent)', 'stroke-dasharray': '3 3' }));
  svg.appendChild(elSvg('text', { x: tmX.toFixed(1), y: 18, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' },
    `Amplicon Específico (Tm ${meltData.tmAmplicon} °C)`));

  if (meltData.hasPrimerDimer) {
    const dX = padL + ((73.5 - 65) / 30) * plotW;
    const dPeakY = padT + (1 - 0.34) * plotH;
    svg.appendChild(elSvg('line', { x1: dX.toFixed(1), y1: (dPeakY - 8).toFixed(1), x2: dX.toFixed(1), y2: padT + plotH, stroke: 'var(--danger)', 'stroke-dasharray': '3 3' }));
    svg.appendChild(elSvg('text', { x: dX.toFixed(1), y: (dPeakY - 12).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, '⚠ Dímero (73,5 °C)'));
  }

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CURVAS DE AMPLIFICAÇÃO RT-qPCR (FLUORESCÊNCIA × CICLOS 1–40)
 * ═══════════════════════════════════════════════════════════════ */
export function renderQpcrSvg(host, params) {
  if (!host) return;
  host.textContent = '';

  const isLog = params.scaleMode === 'log';
  const W = 580;
  const H = 208;
  const padL = 48;
  const padR = 16;
  const padT = 38;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Curvas de amplificação RT-qPCR em escala ${isLog ? 'logarítmica' : 'linear'} em 40 ciclos` });

  const toNormY = (f) => {
    if (!isLog) return Math.max(0, Math.min(1, f));
    const lg = Math.log10(Math.max(0.005, Math.min(1, f)));
    return Math.max(0, Math.min(1, (lg - (-2.3)) / 2.3));
  };

  // Grade & Eixos
  const yTicks = isLog
    ? [{ n: toNormY(0.01), lbl: '10⁻²' }, { n: toNormY(0.1), lbl: '10⁻¹' }, { n: toNormY(1), lbl: '10⁰' }]
    : [{ n: 0, lbl: '0' }, { n: 0.5, lbl: '50%' }, { n: 1, lbl: '100%' }];
  yTicks.forEach(({ n, lbl }) => {
    const y = padT + (1 - n) * plotH;
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y.toFixed(1), y2: y.toFixed(1), stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 6, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 8.2, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, lbl));
  });
  svg.appendChild(elSvg('text', {
    x: 12, y: padT + plotH / 2, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 700,
    'font-family': 'var(--font-mono)', fill: 'var(--muted)',
    transform: `rotate(-90 12 ${(padT + plotH / 2).toFixed(1)})`
  }, isLog ? 'log₁₀(ΔRn)' : 'ΔRn (Linear)'));

  [0, 10, 20, 30, 40].forEach((c) => {
    const x = padL + (c / 40) * plotW;
    svg.appendChild(elSvg('text', { x, y: H - 18, 'text-anchor': 'middle', 'font-size': 8.4, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `C${c}`));
  });
  svg.appendChild(elSvg('text', { x: padL + plotW / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Ciclo PCR'));

  // Limiar de detecção (Threshold arrastável verticalmente e operável por teclado!)
  let thFrac = Number(params.threshold ?? 0.15);
  const thY = padT + (1 - toNormY(thFrac)) * plotH;
  const thLine = elSvg('line', { x1: padL, x2: W - padR, y1: thY.toFixed(1), y2: thY.toFixed(1), stroke: 'var(--danger)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' });
  const thLabel = elSvg('text', { x: W - padR - 2, y: (thY - 4).toFixed(1), 'text-anchor': 'end', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, `Threshold (${Math.round(thFrac * 100)}% · arraste)`);
  const thHit = elSvg('rect', {
    x: padL, y: (thY - 7).toFixed(1), width: plotW, height: 14, fill: 'transparent',
    tabindex: 0, role: 'slider', 'aria-label': 'Ajustar limiar Threshold Ct',
    'aria-valuemin': 3, 'aria-valuemax': 85, 'aria-valuenow': Math.round(thFrac * 100), 'aria-valuetext': `${Math.round(thFrac * 100)}%`
  });
  svg.append(thLine, thLabel, thHit);

  // Linha basal NTC (No Template Control)
  const ntcY = padT + (1 - toNormY(0.008)) * plotH;
  svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: ntcY.toFixed(1), y2: ntcY.toFixed(1), stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '2 3', opacity: 0.6 }));

  const curves = [
    { label: 'Alvo Trat.', ct: params.ctTargetTreat, clr: 'var(--accent)', dash: '' },
    { label: 'Alvo Ctrl', ct: params.ctTargetCtrl, clr: 'var(--base-a)', dash: '' },
    { label: 'Ref Ctrl', ct: params.ctRefCtrl, clr: 'var(--base-t)', dash: '5 3' },
    { label: 'Ref Trat.', ct: params.ctRefTreat, clr: 'var(--strand-lead)', dash: '2 2' }
  ];

  // Logística calibrada exatamente pela eficiência PCR: k = ln(1 + E/100) (em E=100%, k = ln 2 ≈ 0.693)
  const effToSlope = (ePct) => Math.log(1 + Math.max(40, Math.min(130, Number(ePct) || 100)) / 100);
  const kTarget = effToSlope(params.effTarget);
  const kRef = effToSlope(params.effRef);
  const ctDots = [];
  curves.forEach((cv, idx) => {
    const k = idx < 2 ? kTarget : kRef;
    const mid = cv.ct + Math.log((1 - 0.15) / 0.15) / k;
    const pts = [];
    for (let cyc = 0; cyc <= 40; cyc += 0.5) {
      const f = 1 / (1 + Math.exp(-k * (cyc - mid)));
      const x = padL + (cyc / 40) * plotW;
      const y = padT + (1 - toNormY(f)) * plotH;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: cv.clr, 'stroke-width': 2.1, 'stroke-dasharray': cv.dash, points: pts.join(' ') }));
    const ctAtTh = mid - Math.log(Math.max(0.01, (1 - thFrac) / thFrac)) / k;
    const ctX = padL + (Math.max(0, Math.min(40, ctAtTh)) / 40) * plotW;
    const dot = elSvg('circle', { cx: ctX.toFixed(1), cy: thY.toFixed(1), r: 3.4, fill: cv.clr });
    const lx = padL + 4 + idx * 138;
    const ly = 15;
    svg.appendChild(elSvg('line', { x1: lx, y1: ly, x2: lx + 12, y2: ly, stroke: cv.clr, 'stroke-width': 2.2, 'stroke-dasharray': cv.dash }));
    const legEl = elSvg('text', { x: lx + 16, y: ly + 2.8, 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: cv.clr }, `${cv.label} (${ctAtTh.toFixed(1)})`);
    ctDots.push({ dot, legEl, label: cv.label, mid, k });
    svg.appendChild(dot);
    svg.appendChild(legEl);
  });

  // Interatividade: arrastar ou usar teclado na linha Threshold atualiza posição, pontos Ct, legenda e ΔΔCt ao vivo
  let draggingTh = false;
  const applyThreshold = (nextFrac) => {
    thFrac = Math.min(0.85, Math.max(0.03, Number(nextFrac) || 0.15));
    const localY = padT + (1 - toNormY(thFrac)) * plotH;
    const pct = Math.round(thFrac * 100);
    thLine.setAttribute('y1', localY.toFixed(1));
    thLine.setAttribute('y2', localY.toFixed(1));
    thLabel.setAttribute('y', (localY - 4).toFixed(1));
    thLabel.textContent = `Threshold (${pct}% · arraste)`;
    thHit.setAttribute('y', (localY - 7).toFixed(1));
    thHit.setAttribute('aria-valuenow', String(pct));
    thHit.setAttribute('aria-valuetext', `${pct}%`);
    const effCts = [];
    ctDots.forEach(({ dot, legEl, label, mid, k }) => {
      const cAt = mid - Math.log(Math.max(0.01, (1 - thFrac) / thFrac)) / k;
      effCts.push(Number(cAt.toFixed(2)));
      dot.setAttribute('cx', (padL + (Math.max(0, Math.min(40, cAt)) / 40) * plotW).toFixed(1));
      dot.setAttribute('cy', localY.toFixed(1));
      if (legEl) legEl.textContent = `${label} (${cAt.toFixed(1)})`;
    });
    if (typeof params.onThresholdChange === 'function' && effCts.length === 4) {
      params.onThresholdChange(thFrac, {
        ctTargetTreat: effCts[0],
        ctTargetCtrl: effCts[1],
        ctRefCtrl: effCts[2],
        ctRefTreat: effCts[3]
      });
    }
  };
  const updateThFromClientY = (clientY) => {
    const ctm = svg.getScreenCTM?.();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = 0; pt.y = clientY;
    const localY = Math.max(padT + 8, Math.min(padT + plotH - 8, pt.matrixTransform(ctm.inverse()).y));
    const norm = 1 - (localY - padT) / plotH;
    const nextFrac = isLog ? Math.pow(10, -2.3 + norm * 2.3) : norm;
    applyThreshold(nextFrac);
  };
  thHit.addEventListener('pointerdown', (ev) => { draggingTh = true; thHit.setPointerCapture?.(ev.pointerId); updateThFromClientY(ev.clientY); });
  thHit.addEventListener('pointermove', (ev) => { if (draggingTh) updateThFromClientY(ev.clientY); });
  thHit.addEventListener('pointerup', () => { draggingTh = false; });
  thHit.addEventListener('keydown', (ev) => {
    const step = ev.key === 'PageUp' || ev.key === 'PageDown' ? 0.10 : 0.02;
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight' || ev.key === 'PageUp') { ev.preventDefault(); applyThreshold(thFrac + step); }
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft' || ev.key === 'PageDown') { ev.preventDefault(); applyThreshold(thFrac - step); }
  });

  svg.appendChild(elSvg('text', { x: padL + 4, y: padT + 10, 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    `E_alvo=${Number(params.effTarget || 100).toFixed(0)}% · E_ref=${Number(params.effRef || 100).toFixed(0)}% · NTC basal`));

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 4. GRÁFICO DO EFEITO BULMER (GANHO CONSTANTE vs BULMER)
 * ═══════════════════════════════════════════════════════════════ */
export function renderBulmerSvg(host, sim) {
  if (!host || !sim?.series?.length) return;
  host.textContent = '';

  const W = 560;
  const H = 160;
  const padL = 44;
  const padR = 40;
  const padT = 26;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(115, sim.meanNaiveFinal + 4);
  const minVal = 98;
  const toY = (v) => padT + (1 - (v - minVal) / Math.max(1, maxVal - minVal)) * plotH;
  const toH2Y = (h2) => padT + (1 - Math.max(0, Math.min(1, h2))) * plotH;
  const toX = (g) => padL + (g / (sim.series.length - 1)) * plotW;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curva de ganho genético e queda de herdabilidade h²(t) no Efeito Bulmer' });
  [minVal, (minVal + maxVal) / 2, maxVal].forEach((v) => {
    const y = toY(v);
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 5, y: y + 3, 'text-anchor': 'end', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, v.toFixed(0)));
  });
  svg.appendChild(elSvg('text', { x: 11, y: padT + plotH / 2, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)', transform: `rotate(-90 11 ${(padT + plotH / 2).toFixed(1)})` }, 'Média Fenot.'));
  [1.0, 0.5, 0.0].forEach((hv) => {
    const hy = toH2Y(hv);
    svg.appendChild(elSvg('text', { x: W - padR + 5, y: (hy + 3).toFixed(1), 'text-anchor': 'start', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--base-t)' }, hv.toFixed(1)));
  });
  svg.appendChild(elSvg('text', { x: W - 8, y: padT + plotH / 2, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--base-t)', transform: `rotate(90 ${W - 8} ${(padT + plotH / 2).toFixed(1)})` }, 'h²(t)'));

  const naivePts = sim.series.map(s => `${toX(s.gen).toFixed(1)},${toY(s.meanNaive).toFixed(1)}`).join(' ');
  const bulmerPts = sim.series.map(s => `${toX(s.gen).toFixed(1)},${toY(s.meanBulmer).toFixed(1)}`).join(' ');
  const h2Pts = sim.series.map(s => `${toX(s.gen).toFixed(1)},${toH2Y(s.h2 ?? sim.h2Final).toFixed(1)}`).join(' ');
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.7, 'stroke-dasharray': '5 3', points: naivePts }));
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, points: bulmerPts }));
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--base-t)', 'stroke-width': 1.9, 'stroke-dasharray': '3 2', points: h2Pts }));

  // Legenda SVG com traços reais
  svg.appendChild(elSvg('line', { x1: padL, y1: 12, x2: padL + 14, y2: 12, stroke: 'var(--accent)', 'stroke-width': 2.4 }));
  svg.appendChild(elSvg('text', { x: padL + 18, y: 15, 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, `Bulmer (Vₐ −${sim.pctReduction}%)`));
  svg.appendChild(elSvg('line', { x1: 215, y1: 12, x2: 229, y2: 12, stroke: 'var(--base-t)', 'stroke-width': 1.9, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('text', { x: 233, y: 15, 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--base-t)' }, `h²(t) → ${sim.h2Final}`));
  svg.appendChild(elSvg('line', { x1: 356, y1: 12, x2: 370, y2: 12, stroke: 'var(--muted)', 'stroke-width': 1.7, 'stroke-dasharray': '5 3' }));
  svg.appendChild(elSvg('text', { x: 374, y: 15, 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `Sem Bulmer (h²=${sim.h2Init})`));

  [0, 2, 4, 6, 8, 10].forEach((g) => {
    svg.appendChild(elSvg('text', { x: toX(g), y: H - 15, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `G${g}`));
  });
  svg.appendChild(elSvg('text', { x: padL + plotW / 2, y: H - 3, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Geração de Seleção (t)'));
  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 5. CONSTRUTOR EDITÁVEL DE HEREDOGRAMAS NSGC (3 GERAÇÕES)
 * ═══════════════════════════════════════════════════════════════ */
export function initNsgcBuilder({ exportSvgAsPng, serializeStandaloneSvg, downloadBlob }) {
  const host = $('nsgc-svg-host');
  const outEl = $('nsgc-infer-out');
  if (!host) return;

  let consang = false;
  let probandId = 'III-1';
  let activeTool = 'status';
  const toolBtns = document.querySelectorAll('#nsgc-tool-bar [data-nsgc-tool]');
  const syncToolBtns = () => {
    toolBtns.forEach((b) => {
      const isAct = (b.dataset.nsgcTool || 'status') === activeTool;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-pressed', String(isAct));
    });
  };
  toolBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTool = btn.dataset.nsgcTool || 'status';
      syncToolBtns();
    });
  });

  // Template imutável NSGC (ordem estrita esquerda → direita por geração)
  const INITIAL_MEMBERS = [
    { id: 'I-1', gen: 1, x: 210, y: 42, sex: 'M', status: 'normal', deceased: false },
    { id: 'I-2', gen: 1, x: 370, y: 42, sex: 'F', status: 'carrier', deceased: false },
    { id: 'II-1', gen: 2, x: 130, y: 118, sex: 'M', status: 'normal', deceased: false, parents: ['I-1', 'I-2'] },
    { id: 'II-2', gen: 2, x: 230, y: 118, sex: 'F', status: 'normal', deceased: false, parents: ['I-1', 'I-2'] },
    { id: 'II-3', gen: 2, x: 330, y: 118, sex: 'F', status: 'carrier', deceased: false, parents: ['I-1', 'I-2'] },
    { id: 'II-4', gen: 2, x: 450, y: 118, sex: 'M', status: 'normal', deceased: false },
    { id: 'III-1', gen: 3, x: 310, y: 194, sex: 'M', status: 'affected', deceased: false, parents: ['II-3', 'II-4'] },
    { id: 'III-2', gen: 3, x: 390, y: 194, sex: 'F', status: 'normal', deceased: false, parents: ['II-3', 'II-4'] },
    { id: 'III-3', gen: 3, x: 470, y: 194, sex: 'M', status: 'normal', deceased: false, parents: ['II-3', 'II-4'] }
  ];
  const cloneInitial = () => INITIAL_MEMBERS.map(m => ({ ...m, parents: m.parents ? [...m.parents] : undefined }));
  let members = cloneInitial();

  const cycleStatus = { normal: 'affected', affected: 'carrier', carrier: 'normal' };
  const statusPt = { normal: 'Normal', affected: 'Afetado', carrier: 'Portador' };
  const toolHintPt = {
    status: 'alternar estado (Normal/Afetado/Portador)',
    sex: 'alternar sexo (□/○)',
    deceased: 'marcar ou remover falecido (/)',
    proband: 'definir como probando (↗P)'
  };

  const render = (focusMemberId = null) => {
    host.textContent = '';
    const svg = elSvg('svg', { viewBox: '0 0 580 242', role: 'group', 'aria-label': 'Construtor interativo de heredogramas padrão NSGC' });
    const byId = new Map(members.map(m => [m.id, m]));
    const R = 15;

    const ln = (x1, y1, x2, y2, stroke = 'var(--muted)', sw = 1.8) => svg.appendChild(elSvg('line', {
      x1, y1, x2, y2, stroke, 'stroke-width': sw, 'stroke-linecap': 'round'
    }));

    // 1. Casamento Gen I (I-1 × I-2) → Irmandade Gen II (II-1, II-2, II-3 — nunca o cônjuge II-4!)
    const i1 = byId.get('I-1');
    const i2 = byId.get('I-2');
    const gen2Kids = members.filter(m => m.parents && m.parents.includes('I-1'));
    if (i1 && i2 && gen2Kids.length) {
      const mid1 = (i1.x + i2.x) / 2;
      const barY1 = 76;
      ln(i1.x + R, i1.y, i2.x - R, i2.y);
      ln(mid1, i1.y, mid1, barY1);
      const minX = Math.min(...gen2Kids.map(k => k.x));
      const maxX = Math.max(...gen2Kids.map(k => k.x));
      ln(minX, barY1, maxX, barY1);
      gen2Kids.forEach(k => ln(k.x, barY1, k.x, k.y - R));
    }

    // 2. Casamento Gen II (II-3 × II-4) → Irmandade Gen III (III-1, III-2, III-3)
    const ii3 = byId.get('II-3');
    const ii4 = byId.get('II-4');
    const gen3Kids = members.filter(m => m.parents && m.parents.includes('II-3'));
    if (ii3 && ii4 && gen3Kids.length) {
      const mid2 = (ii3.x + ii4.x) / 2;
      const barY2 = 154;
      if (consang) {
        ln(ii3.x + R, ii3.y - 3, ii4.x - R, ii4.y - 3, 'var(--danger)', 1.9);
        ln(ii3.x + R, ii3.y + 3, ii4.x - R, ii4.y + 3, 'var(--danger)', 1.9);
        svg.appendChild(elSvg('text', {
          x: mid2, y: ii3.y - 9, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 800,
          'font-family': 'var(--font-mono)', fill: 'var(--danger)'
        }, 'Consang. (=)'));
        ln(mid2, ii3.y + 3, mid2, barY2);
      } else {
        ln(ii3.x + R, ii3.y, ii4.x - R, ii4.y);
        ln(mid2, ii3.y, mid2, barY2);
      }
      const minX = Math.min(...gen3Kids.map(k => k.x));
      const maxX = Math.max(...gen3Kids.map(k => k.x));
      ln(minX, barY2, maxX, barY2);
      gen3Kids.forEach(k => ln(k.x, barY2, k.x, k.y - R));
    }

    // Rótulos de geração I, II, III
    [['I', 46], ['II', 122], ['III', 198]].forEach(([lbl, y]) => {
      svg.appendChild(elSvg('text', { x: 24, y, 'font-size': 11, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, lbl));
    });

    members.forEach((m) => {
      const isProband = m.id === probandId;
      const stateBits = [
        m.sex === 'M' ? 'Masculino' : 'Feminino',
        statusPt[m.status] || m.status,
        m.deceased ? 'Falecido' : null,
        isProband ? 'Probando' : null
      ].filter(Boolean).join(', ');
      const g = elSvg('g', {
        class: 'repl-svg-enz-hit nsgc-node',
        'data-member-id': m.id,
        tabindex: '0',
        role: 'button',
        'aria-label': `Indivíduo ${m.id} (${stateBits}). Clique para ${toolHintPt[activeTool] || toolHintPt.status}.`
      });
      // Alvo de toque/clique acessível >= 40×40
      g.appendChild(elSvg('rect', { x: m.x - 20, y: m.y - 20, width: 40, height: 40, fill: 'transparent' }));
      const fill = m.status === 'affected' ? 'var(--accent)' : 'var(--surface)';
      const stroke = 'var(--fg)';
      if (m.sex === 'M') {
        g.appendChild(elSvg('rect', { x: m.x - R, y: m.y - R, width: R * 2, height: R * 2, rx: 3, fill, stroke, 'stroke-width': 2 }));
      } else {
        g.appendChild(elSvg('circle', { cx: m.x, cy: m.y, r: R, fill, stroke, 'stroke-width': 2 }));
      }
      if (m.status === 'carrier') {
        g.appendChild(elSvg('circle', { cx: m.x, cy: m.y, r: 4.6, fill: 'var(--accent)' }));
      }
      if (m.deceased) {
        g.appendChild(elSvg('line', { x1: m.x - 18, y1: m.y + 18, x2: m.x + 18, y2: m.y - 18, stroke: 'var(--surface)', 'stroke-width': 4.2, 'stroke-linecap': 'round' }));
        g.appendChild(elSvg('line', { x1: m.x - 18, y1: m.y + 18, x2: m.x + 18, y2: m.y - 18, stroke: 'var(--fg)', 'stroke-width': 2.1, 'stroke-linecap': 'round' }));
      }
      if (isProband) {
        if (m.deceased) {
          // Desloca para quadrante inferior direito para zero colisão com a diagonal de falecimento
          g.appendChild(elSvg('path', { d: `M ${m.x + 30} ${m.y + 27} L ${m.x + 18} ${m.y + 16}`, stroke: 'var(--danger)', 'stroke-width': 2, 'stroke-linecap': 'round' }));
          g.appendChild(elSvg('polygon', { points: `${m.x + 16},${m.y + 14} ${m.x + 23},${m.y + 15} ${m.x + 18},${m.y + 21}`, fill: 'var(--danger)' }));
          g.appendChild(elSvg('text', { x: m.x + 34, y: m.y + 31, 'font-size': 8.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'P'));
        } else {
          g.appendChild(elSvg('path', { d: `M ${m.x - 30} ${m.y + 27} L ${m.x - 18} ${m.y + 16}`, stroke: 'var(--danger)', 'stroke-width': 2, 'stroke-linecap': 'round' }));
          g.appendChild(elSvg('polygon', { points: `${m.x - 16},${m.y + 14} ${m.x - 23},${m.y + 15} ${m.x - 18},${m.y + 21}`, fill: 'var(--danger)' }));
          g.appendChild(elSvg('text', { x: m.x - 36, y: m.y + 31, 'font-size': 8.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'P'));
        }
      }
      g.appendChild(elSvg('text', { x: m.x, y: m.y + 29, 'text-anchor': 'middle', 'font-size': 9, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, m.id));

      const toggle = (shiftKey = false, altKey = false, viaKbd = false) => {
        const mode = shiftKey ? 'sex' : (altKey ? 'deceased' : activeTool);
        if (mode === 'sex') {
          m.sex = m.sex === 'M' ? 'F' : 'M';
        } else if (mode === 'deceased') {
          m.deceased = !m.deceased;
        } else if (mode === 'proband') {
          probandId = m.id;
        } else {
          m.status = cycleStatus[m.status] || 'normal';
        }
        render(viaKbd ? m.id : null);
      };
      g.addEventListener('click', (e) => toggle(e.shiftKey, e.altKey, false));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle(e.shiftKey, e.altKey, true);
        }
      });
      svg.appendChild(g);
    });

    host.appendChild(svg);
    if (focusMemberId) {
      svg.querySelector(`[data-member-id="${focusMemberId}"]`)?.focus();
    }
    if (outEl) {
      const pats = inferCustomPedigreePatterns(members, { consang });
      outEl.textContent = `Padrões compatíveis (NSGC): ${pats.join(' · ')}`;
    }
  };

  $('nsgc-consang-toggle')?.addEventListener('change', (e) => { consang = Boolean(e.target.checked); render(); });
  $('nsgc-reset-btn')?.addEventListener('click', () => {
    members = cloneInitial();
    probandId = 'III-1';
    consang = false;
    activeTool = 'status';
    syncToolBtns();
    if ($('nsgc-consang-toggle')) $('nsgc-consang-toggle').checked = false;
    render();
  });
  $('nsgc-png-btn')?.addEventListener('click', () => exportSvgAsPng(host.querySelector('svg'), 'heredograma-nsgc-custom.png'));
  $('nsgc-svg-btn')?.addEventListener('click', () => {
    const svg = host.querySelector('svg');
    if (!svg) return;
    const { xml } = serializeStandaloneSvg(svg, { withBg: true });
    downloadBlob(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), 'heredograma-nsgc-custom.svg');
  });
  syncToolBtns();
  render();
}


/* ═══════════════════════════════════════════════════════════════
 * DESEQUILÍBRIO DE LIGAÇÃO (LD: Dₜ & r²ₜ) E CITOGENÉTICA MOLECULAR
 * ═══════════════════════════════════════════════════════════════ */
export function renderLdDecaySvg(host, ld) {
  if (!host) return;
  host.textContent = '';
  const W = 580;
  const H = 176;
  const padL = 48;
  const padR = 46;
  const padT = 28;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curvas de decaimento de LD (D e r²) ao longo de 30 gerações' });
  svg.appendChild(elSvg('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: padL, y: 15, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' },
    `DECAIMENTO LD: Dₜ & r²ₜ (r=${ld.r.toFixed(2)} · t½=${Number.isFinite(ld.halfLife) ? `${ld.halfLife} ger.` : '∞'})`));

  const maxAbsD = Math.max(0.25, Math.abs(ld.D));
  const dToY = (d) => padT + ((maxAbsD - d) / (2 * maxAbsD)) * plotH;
  const zeroY = dToY(0);
  svg.appendChild(elSvg('line', { x1: padL, y1: zeroY.toFixed(1), x2: W - padR, y2: zeroY.toFixed(1), stroke: 'var(--muted)', 'stroke-dasharray': '4 3', opacity: 0.6 }));
  [[maxAbsD, `+${maxAbsD.toFixed(2)}`], [0, '0.00'], [-maxAbsD, `−${maxAbsD.toFixed(2)}`]].forEach(([v, txt]) => {
    svg.appendChild(elSvg('text', { x: padL - 5, y: (dToY(v) + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, txt));
  });
  svg.appendChild(elSvg('text', { x: 11, y: padT + plotH / 2, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--accent)', transform: `rotate(-90 11 ${(padT + plotH / 2).toFixed(1)})` }, 'Dₜ'));

  const r2Scale = (r2Val) => padT + (1 - Math.max(0, Math.min(1, r2Val))) * plotH;
  [1.0, 0.5, 0.0].forEach((rv) => {
    svg.appendChild(elSvg('text', { x: W - padR + 5, y: (r2Scale(rv) + 3).toFixed(1), 'text-anchor': 'start', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--base-u)' }, rv.toFixed(2)));
  });
  svg.appendChild(elSvg('text', { x: W - 9, y: padT + plotH / 2, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--base-u)', transform: `rotate(90 ${W - 9} ${(padT + plotH / 2).toFixed(1)})` }, 'r²ₜ'));

  const ptsD = ld.trajectory.map((pt, i) => `${(padL + (i / (ld.trajectory.length - 1)) * plotW).toFixed(1)},${dToY(pt.D).toFixed(1)}`).join(' ');
  const ptsR2 = ld.trajectory.map((_, i) => {
    const r2t = (Number(ld.r2) || 0) * Math.pow(1 - ld.r, 2 * i);
    return `${(padL + (i / (ld.trajectory.length - 1)) * plotW).toFixed(1)},${r2Scale(r2t).toFixed(1)}`;
  }).join(' ');
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, points: ptsD }));
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 2.0, 'stroke-dasharray': '4 2.5', points: ptsR2 }));

  if (Number.isFinite(ld.halfLife) && ld.halfLife > 0 && ld.halfLife <= 30 && Math.abs(ld.D) > 0.005) {
    const hx = padL + (ld.halfLife / 30) * plotW;
    const hy = dToY(ld.D / 2);
    svg.appendChild(elSvg('line', { x1: hx.toFixed(1), y1: hy.toFixed(1), x2: hx.toFixed(1), y2: (padT + plotH).toFixed(1), stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }));
    svg.appendChild(elSvg('circle', { cx: hx.toFixed(1), cy: hy.toFixed(1), r: 3.5, fill: 'var(--danger)' }));
    svg.appendChild(elSvg('text', { x: Math.min(W - padR - 44, hx + 6).toFixed(1), y: (hy - 4).toFixed(1), 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, `t½=${ld.halfLife}`));
  }

  svg.appendChild(elSvg('line', { x1: W - 178, y1: 12, x2: W - 164, y2: 12, stroke: 'var(--accent)', 'stroke-width': 2.4 }));
  svg.appendChild(elSvg('text', { x: W - 160, y: 15, 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, 'Dₜ'));
  svg.appendChild(elSvg('line', { x1: W - 124, y1: 12, x2: W - 110, y2: 12, stroke: 'var(--base-u)', 'stroke-width': 2.0, 'stroke-dasharray': '4 2.5' }));
  svg.appendChild(elSvg('text', { x: W - 106, y: 15, 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--base-u)' }, 'r²ₜ (GWAS)'));

  [0, 10, 20, 30].forEach((g) => {
    const x = padL + (g / 30) * plotW;
    svg.appendChild(elSvg('text', { x: x.toFixed(1), y: H - 17, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `G${g}`));
  });
  svg.appendChild(elSvg('text', { x: padL + plotW / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Gerações (t)'));
  host.appendChild(svg);
}

export function renderMolecularCytoSvg(host, data) {
  if (!host) return;
  host.textContent = '';
  const W = 720;
  const H = 205;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': `Comparativo Citogenética Molecular (${data.name}): Bandas G, FISH e aCGH`
  });

  svg.appendChild(elSvg('rect', { x: 6, y: 6, width: 176, height: 193, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 16, y: 22, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, '1. BANDAS G (~5 Mb)'));
  svg.appendChild(elSvg('text', { x: 16, y: 34, 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `Locus ${data.locus}`));
  const isAcro = /^(13|14|15|21|22)[pq]/i.test(data.locus || '');
  [62, 120].forEach((cx, ci) => {
    if (isAcro) {
      svg.appendChild(elSvg('circle', { cx, cy: 52, r: 4.5, fill: 'var(--surface)', stroke: 'var(--fg)', 'stroke-width': 1.3 }));
      svg.appendChild(elSvg('line', { x1: cx, y1: 56.5, x2: cx, y2: 64, stroke: 'var(--fg)', 'stroke-width': 1.4 }));
      svg.appendChild(elSvg('rect', { x: cx - 8, y: 64, width: 16, height: 11, rx: 5, fill: 'var(--surface)', stroke: 'var(--fg)', 'stroke-width': 1.5 }));
      svg.appendChild(elSvg('circle', { cx, cy: 78, r: 4.2, fill: 'var(--muted)' }));
      svg.appendChild(elSvg('rect', { x: cx - 10, y: 81, width: 20, height: 83, rx: 9, fill: 'var(--surface)', stroke: 'var(--fg)', 'stroke-width': 1.5 }));
      [92, 108, 126, 144].forEach((by, bi) => {
        const isLocusBand = ci === 1 && bi === 1 && data.gBandVisible;
        svg.appendChild(elSvg('rect', {
          x: cx - 8.5, y: by, width: 17, height: isLocusBand ? 4 : 7,
          fill: isLocusBand ? 'var(--danger)' : (bi % 2 === 0 ? 'var(--fg)' : 'var(--muted)'),
          opacity: isLocusBand ? 0.85 : 0.45
        }));
      });
    } else {
      svg.appendChild(elSvg('rect', { x: cx - 10, y: 48, width: 20, height: 42, rx: 9, fill: 'var(--surface)', stroke: 'var(--fg)', 'stroke-width': 1.5 }));
      svg.appendChild(elSvg('rect', { x: cx - 10, y: 94, width: 20, height: 70, rx: 9, fill: 'var(--surface)', stroke: 'var(--fg)', 'stroke-width': 1.5 }));
      svg.appendChild(elSvg('circle', { cx, cy: 92, r: 4.5, fill: 'var(--muted)' }));
      const isPArm = /^\d+p/i.test(data.locus || '');
      [56, 72, 108, 128, 146].forEach((by, bi) => {
        const isLocusBand = ci === 1 && ((isPArm && bi === 1) || (!isPArm && bi === 2)) && data.gBandVisible;
        svg.appendChild(elSvg('rect', {
          x: cx - 8.5, y: by, width: 17, height: isLocusBand ? 4 : 7,
          fill: isLocusBand ? 'var(--danger)' : (bi % 2 === 0 ? 'var(--fg)' : 'var(--muted)'),
          opacity: isLocusBand ? 0.85 : 0.45
        }));
      });
    }
  });
  const gBadgeClr = data.gBandVisible ? 'var(--base-t)' : 'var(--muted)';
  svg.appendChild(elSvg('text', { x: 94, y: 185, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: gBadgeClr },
    data.gBandVisible ? 'Limítrofe (~5 Mb)' : 'Invisível (< 5 Mb)'));

  const isCbSafe = Boolean(typeof document !== 'undefined' && document.body?.classList?.contains('cb-safe'));
  const ctrlGlow = isCbSafe ? '#38bdf8' : '#22c55e';
  const ctrlCore = isCbSafe ? '#7dd3fc' : '#4ade80';
  const targGlow = isCbSafe ? '#f59e0b' : '#ef4444';
  const targCore = isCbSafe ? '#fde047' : '#f87171';
  svg.appendChild(elSvg('rect', { x: 192, y: 6, width: 186, height: 193, rx: 10, fill: 'var(--gel-bg)', stroke: 'var(--gel-border)' }));
  svg.appendChild(elSvg('text', { x: 202, y: 22, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: '#e2e8f0' }, '2. FISH (~100 kb)'));
  svg.appendChild(elSvg('text', { x: 202, y: 34, 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--gel-ink-muted)' }, 'Núcleo DAPI · ■ Ctrl / ● Alvo'));
  svg.appendChild(elSvg('circle', { cx: 285, cy: 104, r: 54, fill: '#172d58', stroke: '#3b82f6', 'stroke-width': 1.8 }));
  [[262, 86], [308, 120]].forEach(([sx, sy]) => {
    svg.appendChild(elSvg('rect', { x: sx - 6, y: sy - 6, width: 12, height: 12, rx: 2, fill: ctrlGlow, opacity: 0.3 }));
    svg.appendChild(elSvg('rect', { x: sx - 3.6, y: sy - 3.6, width: 7.2, height: 7.2, rx: 1, fill: ctrlCore }));
  });
  const redCoords = data.fishProbeCount === 1
    ? [[272, 92]]
    : (data.fishProbeCount === 3 ? [[272, 92], [296, 114], [304, 104]] : [[272, 92], [298, 114]]);
  redCoords.forEach(([sx, sy]) => {
    svg.appendChild(elSvg('circle', { cx: sx, cy: sy, r: 7.5, fill: targGlow, opacity: 0.34 }));
    svg.appendChild(elSvg('circle', { cx: sx, cy: sy, r: 4.2, fill: targCore }));
  });
  svg.appendChild(elSvg('text', { x: 285, y: 174, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: ctrlCore }, `■ Controle: ${data.fishControlCount} sinais`));
  svg.appendChild(elSvg('text', { x: 285, y: 188, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: targCore }, `● Alvo: ${data.fishProbeCount} sinal(is)`));

  const ax = 388;
  const aw = 326;
  svg.appendChild(elSvg('rect', { x: ax, y: 6, width: aw, height: 193, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: ax + 12, y: 22, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--fg)' }, '3. aCGH / MICROARRAY (~10 kb)'));
  svg.appendChild(elSvg('text', { x: ax + aw - 10, y: 22, 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, data.coords));

  const plotL = ax + 46;
  const plotR = ax + aw - 14;
  const plotT = 38;
  const plotB = 160;
  const log2ToY = (v) => plotT + ((1.0 - v) / 2.5) * (plotB - plotT);
  svg.appendChild(elSvg('text', { x: ax + 11, y: (plotT + plotB) / 2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)', transform: `rotate(-90 ${ax + 11} ${((plotT + plotB) / 2).toFixed(1)})` }, 'log₂(T/R)'));

  if (data.type !== 'normal') {
    const rx1 = plotL + (11 / 35) * (plotR - plotL);
    const rx2 = plotL + (24 / 35) * (plotR - plotL);
    svg.appendChild(elSvg('rect', {
      x: rx1.toFixed(1), y: plotT, width: (rx2 - rx1).toFixed(1), height: plotB - plotT,
      fill: data.type === 'del' ? 'var(--danger-soft)' : 'var(--accent-soft)', opacity: 0.7
    }));
    const cbsVal = data.type === 'del' ? -1.0 : 0.58;
    const cbsClr = data.type === 'del' ? 'var(--danger)' : 'var(--accent)';
    svg.appendChild(elSvg('line', { x1: plotL, y1: log2ToY(0).toFixed(1), x2: rx1.toFixed(1), y2: log2ToY(0).toFixed(1), stroke: 'var(--strand-lead)', 'stroke-width': 2.2 }));
    svg.appendChild(elSvg('line', { x1: rx1.toFixed(1), y1: log2ToY(cbsVal).toFixed(1), x2: rx2.toFixed(1), y2: log2ToY(cbsVal).toFixed(1), stroke: cbsClr, 'stroke-width': 2.8 }));
    svg.appendChild(elSvg('line', { x1: rx2.toFixed(1), y1: log2ToY(0).toFixed(1), x2: plotR, y2: log2ToY(0).toFixed(1), stroke: 'var(--strand-lead)', 'stroke-width': 2.2 }));
    svg.appendChild(elSvg('text', { x: ((rx1 + rx2) / 2).toFixed(1), y: (log2ToY(cbsVal) - 5).toFixed(1), 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: cbsClr }, data.type === 'del' ? 'CBS: CN=1' : 'CBS: CN=3'));
  } else {
    svg.appendChild(elSvg('line', { x1: plotL, y1: log2ToY(0).toFixed(1), x2: plotR, y2: log2ToY(0).toFixed(1), stroke: 'var(--strand-lead)', 'stroke-width': 2.2 }));
  }

  [[0.58, '+0.58', 'var(--accent)'], [0, '0.0', 'var(--muted)'], [-1.0, '−1.0', 'var(--danger)']].forEach(([val, lbl, clr]) => {
    const y = log2ToY(val);
    svg.appendChild(elSvg('line', { x1: plotL, y1: y.toFixed(1), x2: plotR, y2: y.toFixed(1), stroke: clr, 'stroke-width': val === 0 ? 1.2 : 1, 'stroke-dasharray': val === 0 ? '' : '4 3', opacity: 0.7 }));
    svg.appendChild(elSvg('text', { x: plotL - 4, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: clr }, lbl));
  });

  data.probes.forEach((p, idx) => {
    const px = plotL + (idx / (data.probes.length - 1)) * (plotR - plotL);
    const py = log2ToY(p.log2);
    const clr = p.inCritical && data.type === 'del'
      ? 'var(--danger)'
      : (p.inCritical && data.type === 'dup' ? 'var(--accent)' : 'var(--strand-lead)');
    svg.appendChild(elSvg('circle', { cx: px.toFixed(1), cy: py.toFixed(1), r: p.inCritical && data.type !== 'normal' ? 3.2 : 2.3, fill: clr }));
  });
  svg.appendChild(elSvg('text', { x: (plotL + plotR) / 2, y: 186, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    `Genes críticos: ${data.genes}`));

  host.appendChild(svg);
}
