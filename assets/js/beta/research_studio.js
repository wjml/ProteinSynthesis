/**
 * assets/js/beta/research_studio.js
 * Controladores e ilustrações SVG científicas da Rodada D2 (Pós-Graduação & Pesquisa):
 * - Designer de Primers (SantaLucia NN) + Gel de Agarose Virtual (Linear/Circular + PCR-RFLP)
 * - Eletroferograma Sanger 4-canais (WT / Heterozigoto pico duplo / Mut) + RT-qPCR (ΔΔCt)
 * - Classificador Clínico ACMG/AMP 2015
 * - Construtor Editável de Heredogramas NSGC
 * - Extensões in-place: Base Editing CBE/ABE + Off-Targets (CRISPR), 8 Classes + LOD (Ligação) e Efeito Bulmer (Melhoramento)
 */

import {
  safeNumInput,
  designPrimerPair,
  HBB_DIAGNOSTIC_RFLP,
  HBB_PARALOG_LOCI,
  GEL_ENZYMES,
  GEL_LADDERS,
  simulateVirtualDigest,
  computeGelMigration,
  simulateBaseEditing,
  scanCrisprOffTargets,
  analyzeThreePointEightClasses,
  simulateBulmerEffect,
  ACMG_CRITERIA,
  classifyAcmg2015,
  computeQpcrDdct,
  computeQpcrStandardCurve,
  computeMeltCurve,
  inferCustomPedigreePatterns,
  computePairwiseAlignment,
  analyzeMolecularCytogenetics,
  computeLinkageDisequilibrium
} from './research_engines.js';
import { convertCodingToTemplate } from './bio.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const $ = (id) => document.getElementById(id);

function elSvg(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text) node.textContent = text;
  return node;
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
  ladderKey = '100bp'
} = {}) {
  if (!host) return null;
  host.textContent = '';

  const sampleFrags = lanes.flatMap(l => l.frags || []).filter(v => Number.isFinite(v) && v > 0);
  const minFrag = sampleFrags.length ? Math.min(...sampleFrags) : 100;
  const effMatrix = matrix || (minFrag < 50 ? 'page' : 'agarose');
  const effPct = gelPct || (effMatrix === 'page' ? 12 : 2.0);
  const effLadderKey = ladderKey || (effMatrix === 'page' ? 'page_ultralow' : '100bp');

  const mig = computeGelMigration({
    lanes,
    matrix: effMatrix,
    gelPct: effPct,
    runMin,
    ladderKey: effLadderKey
  });
  if (Array.isArray(ladder) && ladder.length && mig.lanes[0]) {
    mig.lanes[0].frags = ladder;
    const recalc = computeGelMigration({ lanes: [{ label: 'Ladder', frags: ladder, isLadder: true }], matrix: effMatrix, gelPct: effPct, runMin, ladderKey: effLadderKey });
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

  // Fundo escuro UV (transiluminador SYBR Safe / EtBr)
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: W - 8, height: H - 8, rx: 12, fill: '#0b1220', stroke: '#334155', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: 16, y: 20, 'font-size': 8.0, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#94a3b8' },
    `GEL ${matLabel} · ${mig.runMin} min · UV 302 nm`));
  svg.appendChild(elSvg('text', { x: W - 16, y: 20, 'text-anchor': 'end', 'font-size': 8.0, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#38bdf8' }, 'Polo (−) topo → Polo (+) base'));

  // Corantes de rastreamento (Xileno Cianol & Azul de Bromofenol)
  [
    { lbl: `XC ~${mig.dyes.xcBp}pb`, rf: mig.dyes.xcRf, clr: '#a78bfa' },
    { lbl: `BPB ~${mig.dyes.bpbBp}pb`, rf: mig.dyes.bpbRf, clr: '#38bdf8' }
  ].forEach((d) => {
    if (d.rf >= 0.05 && d.rf <= 1.01) {
      const dy = rfToY(d.rf);
      svg.appendChild(elSvg('line', { x1: 18, y1: dy.toFixed(1), x2: W - 18, y2: dy.toFixed(1), stroke: d.clr, 'stroke-width': 0.9, 'stroke-dasharray': '4 4', opacity: 0.45 }));
      svg.appendChild(elSvg('text', { x: W - 18, y: (dy - 2.5).toFixed(1), 'text-anchor': 'end', 'font-size': 6.8, 'font-family': 'IBM Plex Mono, monospace', fill: d.clr, opacity: 0.85 }, d.lbl));
    }
  });

  // Borda inferior do gel para sinalizar run-off
  svg.appendChild(elSvg('line', { x1: 16, y1: yBot, x2: W - 16, y2: yBot, stroke: '#475569', 'stroke-width': 1, 'stroke-dasharray': '2 3' }));

  const colW = (W - 60) / Math.max(1, mig.lanes.length);

  mig.lanes.forEach((lane, idx) => {
    const cx = 44 + idx * colW + colW * 0.42;
    const bw = Math.min(52, colW * 0.50);
    // Poço (well) no topo
    svg.appendChild(elSvg('rect', { x: cx - bw / 2, y: 30, width: bw, height: 10, rx: 2, fill: '#1e293b', stroke: '#64748b', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: cx, y: H - 12, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#e2e8f0' }, lane.label));

    const runOffBps = [];
    (lane.bands || []).forEach((band) => {
      if (band.runOff) {
        runOffBps.push(band.bp);
        return;
      }
      const y = rfToY(band.rf);
      const glow = lane.isLadder ? '#38bdf8' : '#34d399';
      svg.appendChild(elSvg('rect', { x: cx - bw / 2 - 2, y: y - 3.5, width: bw + 4, height: 7, rx: 3.5, fill: glow, opacity: 0.25 }));
      svg.appendChild(elSvg('rect', { x: cx - bw / 2, y: y - 1.8, width: bw, height: 3.6, rx: 1.8, fill: lane.isLadder ? '#7dd3fc' : '#6ee7b7' }));
      const lblX = lane.isLadder ? cx - bw / 2 - 4 : cx + bw / 2 + 4;
      const anchor = lane.isLadder ? 'end' : 'start';
      svg.appendChild(elSvg('text', { x: lblX, y: y + 2.8, 'text-anchor': anchor, 'font-size': 7.3, 'font-family': 'IBM Plex Mono, monospace', fill: lane.isLadder ? '#94a3b8' : '#a7f3d0' }, `${band.bp}pb`));
    });
    if (runOffBps.length) {
      svg.appendChild(elSvg('text', { x: cx, y: yBot + 11, 'text-anchor': 'middle', 'font-size': 7.0, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#f87171' },
        `${runOffBps.join('/')} pb ↓`));
    }
  });

  host.appendChild(svg);
  return mig;
}

/* ═══════════════════════════════════════════════════════════════
 * 2. ELETROFEROGRAMA SANGER 4-CANAIS (+ PHRED Q-SCORE & INDEL HET)
 * ═══════════════════════════════════════════════════════════════ */
export function renderSangerSvg(host, wtSeq = '', mutSeq = '', zygosity = 'het', { showPhred = true } = {}) {
  if (!host) return;
  host.textContent = '';

  const sWt = String(wtSeq || 'ATGGTGCACCTGACTCCTGAG').toUpperCase().replace(/[^ATCG]/g, '').slice(0, 24);
  let sMut = String(mutSeq || sWt).toUpperCase().replace(/[^ATCG]/g, '').slice(0, 24);
  const indelPos = zygosity === 'indel_het' ? Math.min(8, Math.max(3, Math.floor(sWt.length / 3))) : -1;
  if (zygosity === 'indel_het' && sWt.length > indelPos + 2) {
    // Modela deleção de 1 pb em heterozigose deslocando todos os picos subsequentes (-1 nt)
    sMut = sWt.slice(0, indelPos) + sWt.slice(indelPos + 1) + (mutSeq[indelPos] || 'A');
  }
  const n = Math.max(1, Math.min(24, Math.max(sWt.length, sMut.length)));

  const W = 620;
  const H = 164;
  const padL = 22;
  const step = (W - padL * 2) / n;
  const baseY = 126;
  const peakH = 72;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Eletroferograma Sanger capilar modo ${zygosity}` });
  svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));

  const clrMap = {
    A: 'var(--sanger-a)',
    T: 'var(--sanger-t)',
    C: 'var(--sanger-c)',
    G: 'var(--sanger-g)'
  };
  ['A', 'C', 'G', 'T'].forEach((b, bi) => {
    const lx = W - 122 + bi * 28;
    svg.appendChild(elSvg('circle', { cx: lx, cy: 13, r: 3.2, fill: clrMap[b] }));
    svg.appendChild(elSvg('text', { x: lx + 6, y: 15.8, 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: clrMap[b] }, b));
  });
  if (showPhred) {
    svg.appendChild(elSvg('text', { x: padL, y: 15, 'font-size': 7.3, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
      zygosity === 'indel_het' ? 'Phred Q ↓ após indel (-1 pb)' : 'Phred Q-score (barras de fundo)'));
  }

  const samples = 260;
  const channels = { A: new Float32Array(samples), T: new Float32Array(samples), C: new Float32Array(samples), G: new Float32Array(samples) };
  const sigma = step * 0.25;
  const isMixed = zygosity === 'het' || zygosity === 'indel_het';

  for (let i = 0; i < n; i++) {
    const cx = padL + (i + 0.5) * step;
    const b1 = sWt[i] || sMut[i];
    const b2 = sMut[i] || sWt[i];
    const isDiff = b1 && b2 && b1 !== b2;
    const isIndelShift = indelPos >= 0 && i >= indelPos;

    if (showPhred) {
      const qVal = (isMixed && (isDiff || isIndelShift)) ? (isIndelShift ? 15 : 19) : 39;
      const barH = (qVal / 45) * 44;
      const barClr = qVal < 22 ? 'var(--danger)' : 'var(--accent)';
      svg.appendChild(elSvg('rect', {
        x: (cx - step * 0.34).toFixed(1),
        y: (baseY - barH).toFixed(1),
        width: (step * 0.68).toFixed(1),
        height: barH.toFixed(1),
        rx: 2,
        fill: barClr,
        opacity: qVal < 22 ? 0.16 : 0.08
      }));
    }

    if ((isDiff && isMixed) || (isIndelShift && i === indelPos)) {
      svg.appendChild(elSvg('rect', { x: cx - step * 0.45, y: 18, width: step * 0.9, height: baseY - 16, rx: 4, fill: 'var(--danger-soft)', opacity: 0.55 }));
    }

    for (let s = 0; s < samples; s++) {
      const x = padL + (s / (samples - 1)) * (W - padL * 2);
      if (zygosity === 'wt' && b1) {
        channels[b1][s] += Math.exp(-0.5 * ((x - cx) / sigma) ** 2);
      } else if (zygosity === 'mut' && b2) {
        channels[b2][s] += Math.exp(-0.5 * ((x - cx) / sigma) ** 2);
      } else if (isMixed && (isDiff || isIndelShift)) {
        const g1 = Math.exp(-0.5 * ((x - (cx - 0.95)) / sigma) ** 2);
        const g2 = Math.exp(-0.5 * ((x - (cx + 1.15)) / sigma) ** 2);
        if (b1) channels[b1][s] += g1 * 0.56;
        if (b2) channels[b2][s] += g2 * 0.48;
      } else if (b1) {
        channels[b1][s] += Math.exp(-0.5 * ((x - cx) / sigma) ** 2);
      }
    }

    const callTxt = (isMixed && isDiff) ? `${b1}/${b2}` : (zygosity === 'mut' ? (b2 || '—') : (b1 || '—'));
    const callClr = (isMixed && (isDiff || isIndelShift)) ? 'var(--danger)' : (clrMap[zygosity === 'mut' ? b2 : b1] || 'var(--fg)');
    svg.appendChild(elSvg('text', {
      x: cx.toFixed(1), y: 29, 'text-anchor': 'middle',
      'font-size': isDiff && isMixed ? 7.8 : 9.2, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: callClr
    }, callTxt));
    if ((i + 1) % 3 === 1 || (isDiff && isMixed)) {
      svg.appendChild(elSvg('text', {
        x: cx.toFixed(1), y: 146, 'text-anchor': 'middle',
        'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: isDiff ? 'var(--danger)' : 'var(--muted)'
      }, String(i + 1)));
    }
  }

  svg.appendChild(elSvg('line', { x1: padL, x2: W - padL, y1: baseY, y2: baseY, stroke: 'var(--border)', 'stroke-width': 1 }));
  ['A', 'T', 'C', 'G'].forEach((b) => {
    const arr = channels[b];
    const pts = [];
    for (let s = 0; s < samples; s++) {
      const x = padL + (s / (samples - 1)) * (W - padL * 2);
      const y = baseY - Math.min(1.05, arr[s]) * peakH;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const firstX = padL.toFixed(1);
    const lastX = (W - padL).toFixed(1);
    const areaD = `M ${firstX},${baseY} L ${pts.join(' L ')} L ${lastX},${baseY} Z`;
    svg.appendChild(elSvg('path', { d: areaD, fill: clrMap[b], 'fill-opacity': '0.12', stroke: 'none' }));
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: clrMap[b], 'stroke-width': 1.85, points: pts.join(' ') }));
  });

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CURVAS RT-qPCR (AMPLIFICAÇÃO & MELTING -dF/dT)
 * ═══════════════════════════════════════════════════════════════ */
export function renderQpcrMeltSvg(host, meltData) {
  if (!host || !meltData?.curve?.length) return;
  host.textContent = '';

  const W = 580;
  const H = 196;
  const padL = 40;
  const padR = 16;
  const padT = 30;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Curva de Melting SYBR Green (−dF/dT) com Tm ${meltData.tmAmplicon} °C` });

  [0, 0.5, 1].forEach((v) => {
    const y = padT + (1 - v) * plotH;
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
  });
  [65, 73.5, 80, 85, 90, 95].forEach((t) => {
    const x = padL + ((t - 65) / 30) * plotW;
    svg.appendChild(elSvg('text', { x: x.toFixed(1), y: H - 7, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `${t}°C`));
  });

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
  svg.appendChild(elSvg('text', { x: tmX.toFixed(1), y: 18, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
    `Amplicon Específico (Tm ${meltData.tmAmplicon} °C)`));

  if (meltData.hasPrimerDimer) {
    const dX = padL + ((73.5 - 65) / 30) * plotW;
    svg.appendChild(elSvg('line', { x1: dX.toFixed(1), y1: padT + 40, x2: dX.toFixed(1), y2: padT + plotH, stroke: 'var(--danger)', 'stroke-dasharray': '3 3' }));
    svg.appendChild(elSvg('text', { x: dX.toFixed(1), y: padT + 34, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, '⚠ Dímero (73,5 °C)'));
  }

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CURVAS DE AMPLIFICAÇÃO RT-qPCR (FLUORESCÊNCIA × CICLOS 1–40)
 * ═══════════════════════════════════════════════════════════════ */
export function renderQpcrSvg(host, params) {
  if (!host) return;
  host.textContent = '';

  const W = 580;
  const H = 196;
  const padL = 38;
  const padR = 16;
  const padT = 38;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curvas sigmoidais de amplificação RT-qPCR em 40 ciclos (Alvo e Referência Ctrl/Trat)' });

  // Grade & Eixos
  [0, 0.5, 1].forEach((v) => {
    const y = padT + (1 - v) * plotH;
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 8.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, v === 0 ? '0' : `${v * 100}%`));
  });
  [0, 10, 20, 30, 40].forEach((c) => {
    const x = padL + (c / 40) * plotW;
    svg.appendChild(elSvg('text', { x, y: H - 7, 'text-anchor': 'middle', 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `C${c}`));
  });

  // Limiar de detecção (Threshold = 15% RFU)
  const thY = padT + (1 - 0.15) * plotH;
  svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: thY, y2: thY, stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '4 3' }));
  svg.appendChild(elSvg('text', { x: W - padR - 2, y: thY - 4, 'text-anchor': 'end', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'Threshold (Ct)'));

  const curves = [
    { label: 'Alvo Trat.', ct: params.ctTargetTreat, clr: 'var(--accent)', dash: '' },
    { label: 'Alvo Ctrl', ct: params.ctTargetCtrl, clr: 'var(--base-a)', dash: '' },
    { label: 'Ref Ctrl', ct: params.ctRefCtrl, clr: 'var(--base-t)', dash: '5 3' },
    { label: 'Ref Trat.', ct: params.ctRefTreat, clr: 'var(--strand-lead)', dash: '2 2' }
  ];

  // Logística calibrada pela eficiência PCR (E%): maior eficiência → inclinação exponencial mais íngreme
  const effToSlope = (ePct) => 0.55 * (Math.log(1 + Math.max(40, Math.min(130, Number(ePct) || 100)) / 100) / Math.LN2);
  const kTarget = effToSlope(params.effTarget);
  const kRef = effToSlope(params.effRef);
  curves.forEach((cv, idx) => {
    const k = idx < 2 ? kTarget : kRef;
    const mid = cv.ct + 1.735 / k;
    const pts = [];
    for (let cyc = 0; cyc <= 40; cyc += 0.5) {
      const f = 1 / (1 + Math.exp(-k * (cyc - mid)));
      const x = padL + (cyc / 40) * plotW;
      const y = padT + (1 - f) * plotH;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: cv.clr, 'stroke-width': 2.1, 'stroke-dasharray': cv.dash, points: pts.join(' ') }));
    const ctX = padL + (Math.max(0, Math.min(40, cv.ct)) / 40) * plotW;
    svg.appendChild(elSvg('circle', { cx: ctX.toFixed(1), cy: thY.toFixed(1), r: 3.2, fill: cv.clr }));
    // Legenda em 2 linhas × 2 colunas no topo (sem colisão)
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const lx = padL + 8 + col * 248;
    const ly = 11 + row * 15;
    svg.appendChild(elSvg('circle', { cx: lx, cy: ly, r: 3.4, fill: cv.clr }));
    svg.appendChild(elSvg('text', { x: lx + 7, y: ly + 3, 'font-size': 8.1, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: cv.clr }, `${cv.label} (Ct ${cv.ct.toFixed(1)})`));
  });
  svg.appendChild(elSvg('text', { x: padL + 4, y: padT + 10, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
    `Eficiência: E_alvo=${Number(params.effTarget || 100).toFixed(0)}% · E_ref=${Number(params.effRef || 100).toFixed(0)}%`));

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 4. GRÁFICO DO EFEITO BULMER (GANHO CONSTANTE vs BULMER)
 * ═══════════════════════════════════════════════════════════════ */
export function renderBulmerSvg(host, sim) {
  if (!host || !sim?.series?.length) return;
  host.textContent = '';

  const W = 540;
  const H = 136;
  const padL = 36;
  const padR = 14;
  const padT = 24;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(115, sim.meanNaiveFinal + 4);
  const minVal = 98;
  const toY = (v) => padT + (1 - (v - minVal) / Math.max(1, maxVal - minVal)) * plotH;
  const toX = (g) => padL + (g / (sim.series.length - 1)) * plotW;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curva de ganho genético comparando modelo constante e Efeito Bulmer' });
  [minVal, (minVal + maxVal) / 2, maxVal].forEach((v) => {
    const y = toY(v);
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 5, y: y + 3, 'text-anchor': 'end', 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, v.toFixed(0)));
  });

  const naivePts = sim.series.map(s => `${toX(s.gen).toFixed(1)},${toY(s.meanNaive).toFixed(1)}`).join(' ');
  const bulmerPts = sim.series.map(s => `${toX(s.gen).toFixed(1)},${toY(s.meanBulmer).toFixed(1)}`).join(' ');
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.8, 'stroke-dasharray': '5 3', points: naivePts }));
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, points: bulmerPts }));

  svg.appendChild(elSvg('text', { x: padL + 4, y: 13, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, `── Bulmer (h²→${sim.h2Final}, Vₐ −${sim.pctReduction}%)`));
  svg.appendChild(elSvg('text', { x: W - padR, y: 13, 'text-anchor': 'end', 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `┄ Sem Bulmer (h²=${sim.h2Init})`));
  [0, 2, 4, 6, 8, 10].forEach((g) => {
    svg.appendChild(elSvg('text', { x: toX(g), y: H - 5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `G${g}`));
  });
  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 5. CONSTRUTOR EDITÁVEL DE HEREDOGRAMAS NSGC (3 GERAÇÕES)
 * ═══════════════════════════════════════════════════════════════ */
function initNsgcBuilder({ exportSvgAsPng, serializeStandaloneSvg, downloadBlob }) {
  const host = $('nsgc-svg-host');
  const outEl = $('nsgc-infer-out');
  if (!host) return;

  let consang = false;
  let probandId = 'III-1';
  let activeTool = 'status';
  const toolBtns = document.querySelectorAll('#nsgc-tool-bar [data-nsgc-tool]');
  toolBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTool = btn.dataset.nsgcTool || 'status';
      toolBtns.forEach(b => b.classList.toggle('active', b === btn));
    });
  });
  const members = [
    { id: 'I-1', gen: 1, x: 210, y: 42, sex: 'M', status: 'normal', deceased: false },
    { id: 'I-2', gen: 1, x: 370, y: 42, sex: 'F', status: 'carrier', deceased: false },
    { id: 'II-1', gen: 2, x: 130, y: 118, sex: 'M', status: 'normal', deceased: false, parents: ['I-1', 'I-2'] },
    { id: 'II-2', gen: 2, x: 240, y: 118, sex: 'F', status: 'carrier', deceased: false, parents: ['I-1', 'I-2'] },
    { id: 'II-3', gen: 2, x: 350, y: 118, sex: 'M', status: 'normal', deceased: false },
    { id: 'II-4', gen: 2, x: 460, y: 118, sex: 'F', status: 'normal', deceased: false, parents: ['I-1', 'I-2'] },
    { id: 'III-1', gen: 3, x: 195, y: 194, sex: 'M', status: 'affected', deceased: false, parents: ['II-3', 'II-2'] },
    { id: 'III-2', gen: 3, x: 285, y: 194, sex: 'F', status: 'normal', deceased: false, parents: ['II-3', 'II-2'] },
    { id: 'III-3', gen: 3, x: 375, y: 194, sex: 'M', status: 'normal', deceased: false, parents: ['II-3', 'II-2'] }
  ];

  const cycleStatus = { normal: 'affected', affected: 'carrier', carrier: 'normal' };

  const render = () => {
    host.textContent = '';
    const svg = elSvg('svg', { viewBox: '0 0 580 238', role: 'group', 'aria-label': 'Construtor interativo de heredogramas padrão NSGC' });

    // Linhas genealógicas (I-1 × I-2 → II-1, II-2, II-4; II-2 × II-3 → III-1, III-2, III-3)
    const ln = (x1, y1, x2, y2) => svg.appendChild(elSvg('line', { x1, y1, x2, y2, stroke: 'var(--muted)', 'stroke-width': 1.8 }));
    ln(226, 42, 354, 42);
    ln(290, 42, 290, 76);
    ln(130, 76, 460, 76);
    ln(130, 76, 130, 102);
    ln(240, 76, 240, 102);
    ln(460, 76, 460, 102);

    // Casamento II-2 × II-3 (linha dupla se consanguíneo)
    if (consang) {
      ln(256, 115, 334, 115);
      ln(256, 121, 334, 121);
    } else {
      ln(256, 118, 334, 118);
    }
    ln(295, 118, 295, 154);
    ln(195, 154, 375, 154);
    ln(195, 154, 195, 178);
    ln(285, 154, 285, 178);
    ln(375, 154, 375, 178);

    // Rótulos de geração I, II, III
    [['I', 46], ['II', 122], ['III', 198]].forEach(([lbl, y]) => {
      svg.appendChild(elSvg('text', { x: 24, y, 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, lbl));
    });

    members.forEach((m) => {
      const g = elSvg('g', {
        class: 'repl-svg-enz-hit',
        tabindex: '0',
        role: 'button',
        'aria-label': `Indivíduo ${m.id} (${m.sex === 'M' ? 'Masculino' : 'Feminino'}, ${m.status}). Clique para alternar estado ou Shift+Clique para alternar sexo.`
      });
      const fill = m.status === 'affected' ? 'var(--accent)' : 'var(--surface)';
      const stroke = m.status === 'affected' ? 'var(--accent)' : 'var(--fg)';
      if (m.sex === 'M') {
        g.appendChild(elSvg('rect', { x: m.x - 15, y: m.y - 15, width: 30, height: 30, rx: 3, fill, stroke, 'stroke-width': 2 }));
      } else {
        g.appendChild(elSvg('circle', { cx: m.x, cy: m.y, r: 15, fill, stroke, 'stroke-width': 2 }));
      }
      if (m.status === 'carrier') {
        g.appendChild(elSvg('circle', { cx: m.x, cy: m.y, r: 4.5, fill: 'var(--accent)' }));
      }
      if (m.deceased) {
        g.appendChild(elSvg('line', { x1: m.x - 19, y1: m.y + 19, x2: m.x + 19, y2: m.y - 19, stroke: 'var(--danger)', 'stroke-width': 1.8 }));
      }
      if (m.id === probandId) {
        g.appendChild(elSvg('path', { d: `M ${m.x - 28} ${m.y + 24} L ${m.x - 17} ${m.y + 13}`, stroke: 'var(--danger)', 'stroke-width': 2 }));
        g.appendChild(elSvg('polygon', { points: `${m.x - 15},${m.y + 11} ${m.x - 22},${m.y + 13} ${m.x - 17},${m.y + 18}`, fill: 'var(--danger)' }));
      }
      g.appendChild(elSvg('text', { x: m.x, y: m.y + 28, 'text-anchor': 'middle', 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, m.id));

      const toggle = (shiftKey = false, altKey = false) => {
        const mode = shiftKey ? 'sex' : (altKey ? 'deceased' : activeTool);
        if (mode === 'sex') {
          m.sex = m.sex === 'M' ? 'F' : 'M';
        } else if (mode === 'deceased') {
          m.deceased = !m.deceased;
        } else {
          m.status = cycleStatus[m.status] || 'normal';
        }
        render();
      };
      g.addEventListener('click', (e) => toggle(e.shiftKey, e.altKey));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle(e.shiftKey, e.altKey);
        }
      });
      svg.appendChild(g);
    });

    host.appendChild(svg);
    if (outEl) {
      const pats = inferCustomPedigreePatterns(members);
      outEl.textContent = `Padrões compatíveis (NSGC): ${pats.join(' · ')}`;
    }
  };

  $('nsgc-consang-toggle')?.addEventListener('change', (e) => { consang = Boolean(e.target.checked); render(); });
  $('nsgc-reset-btn')?.addEventListener('click', () => {
    members.forEach((m) => { m.status = 'normal'; m.deceased = false; });
    members[6].status = 'affected';
    consang = false;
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
  render();
}

/* ═══════════════════════════════════════════════════════════════
 * 6. INICIALIZADOR MASTER DA RODADA D2
 * ═══════════════════════════════════════════════════════════════ */
export function initResearchStudio({
  getContext,
  getActiveCrisprTarget,
  onApplyEditedDna,
  exportSvgAsPng,
  serializeStandaloneSvg,
  downloadBlob
}) {
  const mounted = new Set();
  let renderPcrAndGelFn = null;
  let renderSangerFn = null;

  const mountResearchLab = () => {
    if (mounted.has('research')) return;
    mounted.add('research');

    // Sub-abas do Laboratório Pesquisa & Pós
    document.querySelectorAll('#research-mode-tabs [data-res-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.resTab;
        document.querySelectorAll('#research-mode-tabs [data-res-tab]').forEach(b => b.classList.toggle('active', b === btn));
        ['pcr', 'sanger', 'pairwise', 'acmg'].forEach((id) => {
          const p = $(`research-sub-${id}`);
          if (p) p.hidden = id !== tab;
        });
      });
    });

    // 1. Designer de Primers (SantaLucia NN) + Gel de Agarose / PAGE Virtual (PCR-RFLP)
    const enzSel = $('gel-enzyme-select');
    const enz2Sel = $('gel-enzyme2-select');
    if (enzSel && !enzSel.options.length) {
      GEL_ENZYMES.forEach((e) => {
        const opt = document.createElement('option');
        opt.value = e.name;
        opt.textContent = `${e.name} (${e.site})`;
        enzSel.appendChild(opt);
        if (enz2Sel) {
          const opt2 = document.createElement('option');
          opt2.value = e.name;
          opt2.textContent = `${e.name} (${e.site})`;
          enz2Sel.appendChild(opt2);
        }
      });
    }

    let useHbbDiagnostic = false;
    $('gel-matrix-select')?.addEventListener('change', () => {
      const mat = $('gel-matrix-select')?.value;
      const pctEl = $('gel-pct-input');
      const ladEl = $('gel-ladder-select');
      if (mat === 'page') {
        if (pctEl && safeNumInput(pctEl, 2) < 5) pctEl.value = '10';
        if (ladEl && ladEl.value === '100bp') ladEl.value = 'page_ultralow';
      } else {
        if (pctEl && safeNumInput(pctEl, 10) > 4.5) pctEl.value = '2.0';
        if (ladEl && ladEl.value === 'page_ultralow') ladEl.value = '100bp';
      }
      renderPcrAndGel();
    });

    const renderPcrAndGel = () => {
      const ctx = getContext();
      const curCoding = useHbbDiagnostic
        ? HBB_DIAGNOSTIC_RFLP.mut
        : (ctx.currentAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG');
      const wtCoding = useHbbDiagnostic
        ? HBB_DIAGNOSTIC_RFLP.wt
        : (ctx.wildAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG');
      const pLen = safeNumInput($('pcr-primer-len'), 18, { min: 12, max: 26 });
      const naMm = safeNumInput($('pcr-na-mm'), 50, { min: 5, max: 500 });
      const mgMm = safeNumInput($('pcr-mg-mm'), 1.5, { min: 0, max: 10 });
      const dntpMm = safeNumInput($('pcr-dntp-mm'), 0.8, { min: 0, max: 4 });
      const primerNm = safeNumInput($('pcr-primer-nm'), 250, { min: 25, max: 2000 });
      const taRaw = $('pcr-ta-override')?.value ?? '';
      const taOverride = taRaw !== '' ? safeNumInput(taRaw, null, { min: 30, max: 80 }) : null;
      const cycles = safeNumInput($('pcr-cycles'), 30, { min: 15, max: 45 });

      const pair = designPrimerPair(curCoding, { targetLen: pLen, naMm, mgMm, dntpMm, primerNm, taOverride, cycles });
      const out = $('pcr-primers-out');
      if (out) {
        if (!pair.valid) {
          out.textContent = pair.reason;
        } else {
          const srcTag = useHbbDiagnostic ? `[${HBB_DIAGNOSTIC_RFLP.label}] ` : '';
          const taInfo = taOverride !== null ? `${pair.taUsed} °C manual (ótimo ${pair.taOpt} °C)` : `${pair.taOpt} °C`;
          out.textContent =
            `${srcTag}Amplicon: ${pair.ampliconBp} pb | Ta: ${taInfo} | ${pair.cycles} ciclos | ΔTm = ${pair.deltaTm} °C ([Na⁺]=${naMm} mM, [Mg²⁺]=${mgMm} mM, dNTP=${pair.dntpMm} mM, Primer=${pair.primerNm} nM)\n` +
            `${pair.qualityNote}\n` +
            `Fwd (5'→3', ${pair.fwd.len} nt): ${pair.fwd.seq} · Tm ${pair.fwd.tm} °C · GC ${pair.fwd.gcPct}% · Clamp ${pair.fwd.gcClamp ? '✓' : '—'}\n` +
            `Rev (5'→3', ${pair.rev.len} nt): ${pair.rev.seq} · Tm ${pair.rev.tm} °C · GC ${pair.rev.gcPct}% · Clamp ${pair.rev.gcClamp ? '✓' : '—'}`;
        }
      }

      const enzName = $('gel-enzyme-select')?.value || GEL_ENZYMES[0].name;
      const enz2Name = $('gel-enzyme2-select')?.value || 'none';
      const topo = $('gel-topology-select')?.value || 'linear';
      const matrix = $('gel-matrix-select')?.value || 'agarose';
      const gelPct = safeNumInput($('gel-pct-input'), matrix === 'page' ? 10 : 2.0, { min: 0.7, max: 15 });
      const ladderKey = $('gel-ladder-select')?.value || (matrix === 'page' ? 'page_ultralow' : '100bp');
      const runMin = safeNumInput($('gel-runtime-min'), 45, { min: 15, max: 90 });
      const showHet = $('gel-het-lane') ? Boolean($('gel-het-lane').checked) : true;

      const digWt = simulateVirtualDigest(wtCoding, enzName, topo, enz2Name);
      const digCur = simulateVirtualDigest(curCoding, enzName, topo, enz2Name);
      const hetFrags = [...new Set([...digWt.fragments, ...digCur.fragments])].sort((a, b) => b - a);
      const lanes = [
        { label: useHbbDiagnostic ? 'HbAA (WT)' : 'WT Dig.', frags: digWt.fragments },
        ...(showHet ? [{ label: useHbbDiagnostic ? 'HbAS (Het)' : 'Het WT/Mut', frags: hetFrags }] : []),
        { label: useHbbDiagnostic ? 'HbSS (Mut)' : 'Atual Dig.', frags: digCur.fragments },
        { label: 'Sem Corte', frags: [curCoding.length] }
      ];
      const mig = renderAgaroseGelSvg($('gel-svg-host'), { lanes, matrix, gelPct, runMin, ladderKey });
      if ($('gel-summary-out')) {
        const alertTxt = mig?.alerts?.length ? `\n${mig.alerts.join(' · ')}` : '';
        $('gel-summary-out').textContent =
          `${digCur.enzyme} (${topo}) · ${mig?.ladderLabel || ''} · ${matrix === 'page' ? `PAGE ${gelPct}%` : `Agarose ${gelPct}%`} (${runMin} min): ` +
          `${useHbbDiagnostic ? 'HbAA' : 'WT'} → [${digWt.fragments.join(' + ')} pb] | ${useHbbDiagnostic ? 'HbSS' : 'Atual'} → [${digCur.fragments.join(' + ')} pb] · ${digCur.note || ''}${alertTxt}`;
      }
    };
    renderPcrAndGelFn = () => {
      useHbbDiagnostic = false;
      $('pcr-load-hbb294-btn')?.classList.remove('active');
      renderPcrAndGel();
    };
    [
      'pcr-primer-len', 'pcr-na-mm', 'pcr-mg-mm', 'pcr-dntp-mm', 'pcr-primer-nm', 'pcr-ta-override', 'pcr-cycles',
      'gel-enzyme-select', 'gel-enzyme2-select', 'gel-topology-select', 'gel-pct-input', 'gel-ladder-select', 'gel-runtime-min', 'gel-het-lane'
    ].forEach(id => $(id)?.addEventListener('change', renderPcrAndGel));
    $('pcr-load-hbb294-btn')?.addEventListener('click', () => {
      useHbbDiagnostic = !useHbbDiagnostic;
      $('pcr-load-hbb294-btn')?.classList.toggle('active', useHbbDiagnostic);
      if (useHbbDiagnostic && $('gel-enzyme-select')) $('gel-enzyme-select').value = 'DdeI (HbS RFLP)';
      renderPcrAndGel();
    });
    $('pcr-run-btn')?.addEventListener('click', renderPcrAndGel);
    $('gel-png-btn')?.addEventListener('click', () => exportSvgAsPng($('gel-svg-host')?.querySelector('svg'), 'gel-agarose-rflp.png'));
    renderPcrAndGel();

    // 2. Sanger 4-canais (Phred + Indel) + RT-qPCR (Amplificação & Melting)
    const renderSanger = () => {
      const ctx = getContext();
      const curCoding = ctx.currentAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGTGGAG';
      const wtCoding = ctx.wildAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGAGGAG';
      const zyg = $('sanger-zygosity')?.value || 'het';
      const showPhred = $('sanger-phred-toggle') ? Boolean($('sanger-phred-toggle').checked) : true;
      renderSangerSvg($('sanger-svg-host'), wtCoding, curCoding, zyg, { showPhred });
    };
    renderSangerFn = renderSanger;
    $('sanger-zygosity')?.addEventListener('change', renderSanger);
    $('sanger-phred-toggle')?.addEventListener('change', renderSanger);
    $('sanger-png-btn')?.addEventListener('click', () => exportSvgAsPng($('sanger-svg-host')?.querySelector('svg'), 'eletroferograma-sanger.png'));
    renderSanger();

    let qpcrView = 'amp';
    const renderQpcr = () => {
      const params = {
        ctTargetCtrl: safeNumInput($('qpcr-t-ctrl'), 24.0, { min: 1, max: 45 }),
        ctRefCtrl: safeNumInput($('qpcr-r-ctrl'), 18.5, { min: 1, max: 45 }),
        ctTargetTreat: safeNumInput($('qpcr-t-treat'), 21.0, { min: 1, max: 45 }),
        ctRefTreat: safeNumInput($('qpcr-r-treat'), 18.6, { min: 1, max: 45 }),
        effTargetPct: safeNumInput($('qpcr-eff'), 100, { min: 70, max: 125 }),
        effRefPct: safeNumInput($('qpcr-eff-ref'), 100, { min: 70, max: 125 })
      };
      const res = computeQpcrDdct(params);
      const stdT = computeQpcrStandardCurve(res.effTarget);
      if (qpcrView === 'melt') {
        const hasDimer = Boolean($('qpcr-dimer-toggle')?.checked);
        renderQpcrMeltSvg($('qpcr-svg-host'), computeMeltCurve({ tmAmplicon: 82.5, hasPrimerDimer: hasDimer }));
      } else {
        renderQpcrSvg($('qpcr-svg-host'), {
          ...params,
          effTarget: res.effTarget,
          effRef: res.effRef
        });
      }
      if ($('qpcr-out')) {
        $('qpcr-out').textContent =
          `${res.method} · ΔCt(Ctrl)=${res.dCtCtrl} | ΔCt(Trat)=${res.dCtTreat} | ΔΔCt=${res.ddCt} | E_alvo=${res.effTarget}% (Slope=${stdT.slope}, R²=${stdT.r2}) · E_ref=${res.effRef}% → ${res.direction} · ${res.miqeNote}`;
      }
    };
    document.querySelectorAll('#qpcr-view-tabs [data-qpcr-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        qpcrView = btn.dataset.qpcrView || 'amp';
        document.querySelectorAll('#qpcr-view-tabs [data-qpcr-view]').forEach(b => b.classList.toggle('active', b === btn));
        renderQpcr();
      });
    });
    ['qpcr-t-ctrl', 'qpcr-r-ctrl', 'qpcr-t-treat', 'qpcr-r-treat', 'qpcr-eff', 'qpcr-eff-ref', 'qpcr-dimer-toggle'].forEach(id => $(id)?.addEventListener('change', renderQpcr));
    renderQpcr();

    // 3. Classificador Clínico ACMG / AMP 2015 + Barra Bayesiana Tavtigian + Presets
    const acmgGrid = $('acmg-criteria-grid');
    const ACMG_PRESETS = {
      hbs: ['PS3', 'PS4', 'PM1', 'PM3', 'PP3', 'PP4'],
      brca1: ['PVS1', 'PM2', 'PP1', 'PP4'],
      tp53: ['PM1', 'PM2', 'PP3'],
      benign: ['BA1', 'BS2', 'BP4']
    };
    const acmgSelected = new Set(ACMG_PRESETS.hbs);
    const syncAcmgCheckboxes = () => {
      acmgGrid?.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = acmgSelected.has(cb.value);
      });
    };
    const renderAcmgResult = () => {
      const res = classifyAcmg2015([...acmgSelected]);
      const badge = $('acmg-tier-badge');
      if (badge) {
        badge.textContent = `${res.tier} · ${res.label}`;
        badge.className = `mutation-badge${res.tone === 'danger' ? ' is-mut' : ''}`;
      }
      if ($('acmg-rule-out')) $('acmg-rule-out').textContent = res.rule;
      const bar = $('acmg-bayes-bar');
      if (bar) {
        bar.textContent = '';
        const top = document.createElement('div');
        top.className = 'acmg-bayes-meta';
        const lbl = document.createElement('strong');
        lbl.className = 'mono';
        lbl.textContent = `Probabilidade Posterior Bayesiana (Tavtigian): ${res.posteriorPct}% (${res.bayesPoints} pts)`;
        const tierTxt = document.createElement('span');
        tierTxt.className = 'mono';
        tierTxt.textContent = res.posteriorPct >= 99 ? 'Classe 5 (≥99%)' : (res.posteriorPct >= 90 ? 'Classe 4 (90–98,9%)' : (res.posteriorPct > 10 ? 'VUS (10–89,9%)' : 'Benigna (<10%)'));
        top.append(lbl, tierTxt);

        const track = document.createElement('div');
        track.className = 'acmg-bayes-track';
        const marker = document.createElement('div');
        marker.className = 'acmg-bayes-marker';
        marker.style.left = `${Math.max(1, Math.min(99, res.posteriorPct))}%`;
        track.appendChild(marker);

        const ticks = document.createElement('div');
        ticks.className = 'acmg-bayes-meta mono';
        ['0% Benigna', '10% VUS', '90% LP', '99–100% Patogênica'].forEach((t) => {
          const sp = document.createElement('span');
          sp.textContent = t;
          ticks.appendChild(sp);
        });
        bar.append(top, track, ticks);
      }
    };
    if (acmgGrid) {
      acmgGrid.textContent = '';
      ACMG_CRITERIA.forEach((c) => {
        const lbl = document.createElement('label');
        lbl.className = 'acmg-chip';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = c.code;
        cb.checked = acmgSelected.has(c.code);
        cb.addEventListener('change', () => {
          if (cb.checked) acmgSelected.add(c.code);
          else acmgSelected.delete(c.code);
          document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.remove('active'));
          renderAcmgResult();
        });
        const codeEl = document.createElement('strong');
        codeEl.className = 'mono';
        codeEl.textContent = c.code;
        const txt = document.createElement('span');
        txt.textContent = c.label;
        lbl.append(cb, codeEl, txt);
        acmgGrid.appendChild(lbl);
      });
      renderAcmgResult();
    }
    document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const list = ACMG_PRESETS[btn.dataset.acmgPreset];
        if (!list) return;
        acmgSelected.clear();
        list.forEach(c => acmgSelected.add(c));
        document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.toggle('active', b === btn));
        syncAcmgCheckboxes();
        renderAcmgResult();
      });
    });
    $('acmg-clear-btn')?.addEventListener('click', () => {
      acmgSelected.clear();
      document.querySelectorAll('#acmg-presets [data-acmg-preset]').forEach(b => b.classList.remove('active'));
      syncAcmgCheckboxes();
      renderAcmgResult();
    });

    // Sub-aba Pairwise (aba NSGC agora vive em Heredogramas & Bayes)

    // 8. Rodada F (5C): Alinhamento Pairwise Livre (DNA / Proteína)
    const PW_PRESETS = {
      hbs: {
        mode: 'dna',
        a: 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCC',
        b: 'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCC'
      },
      cftr: {
        mode: 'dna',
        a: 'ATCATCTTTGGTGTTTCCTATGATGAATATAGA',
        b: 'ATCATCGGTGTTTCCTATGATGAATATAGA'
      },
      prot: {
        mode: 'protein',
        algorithm: 'global',
        a: 'MVHLTPEEKSAVTALWGKVNVDEVGGEALGR',
        b: 'MVHLTPVEKSAVTALWGKVNVDELGGEALGR'
      },
      sw_motif: {
        mode: 'protein',
        algorithm: 'local',
        a: 'WWWWWDDDDDMVHLTPEEKSAVTALWGKVNVDWWWWW',
        b: 'PPPPPMVHLTPDEKSAVTALWGKVNVEPPPPP'
      }
    };
    const renderPairwise = () => {
      const mode = $('pw-mode-select')?.value || 'dna';
      const algorithm = $('pw-algo-select')?.value || 'global';
      const gapOpen = safeNumInput($('pw-gap-open'), mode === 'protein' ? 10 : 5, { min: 1, max: 30 });
      const gapExtend = safeNumInput($('pw-gap-extend'), 1, { min: 0, max: 10 });
      const seqA = $('pw-seq-a')?.value || '';
      const seqB = $('pw-seq-b')?.value || '';
      const res = computePairwiseAlignment(seqA, seqB, { mode, algorithm, gapOpen, gapExtend });
      const badge = $('pw-stats-badge');
      const view = $('pw-aln-view');
      if (!view) return;
      if (!res.valid) {
        if (badge) badge.textContent = 'Aguardando sequências';
        view.textContent = res.reason;
        return;
      }
      if (badge) {
        const simExtra = mode === 'protein' ? ` · Positivos ${res.similarityPct}%` : '';
        const locExtra = res.algorithm === 'local' ? ` · SW A[${res.startA}..${res.endA}]×B[${res.startB}..${res.endB}]` : '';
        badge.textContent = `${res.algorithm === 'local' ? 'Smith-Waterman' : 'NW-Gotoh'} (${res.matrixLabel}) · Score ${res.score} · Identidade ${res.identityPct}%${simExtra}${locExtra} · Gaps ${res.gaps}`;
      }
      view.textContent = '';
      const chunk = 52;
      let curA = res.algorithm === 'local' ? Math.max(1, res.startA || 1) : 1;
      let curB = res.algorithm === 'local' ? Math.max(1, res.startB || 1) : 1;
      for (let s = 0; s < res.length; s += chunk) {
        const block = document.createElement('div');
        block.className = 'pw-block';
        const subA = res.alignedA.slice(s, s + chunk);
        const subM = res.midline.slice(s, s + chunk);
        const subB = res.alignedB.slice(s, s + chunk);
        const advA = subA.replace(/-/g, '').length;
        const advB = subB.replace(/-/g, '').length;
        const lblA = advA > 0 ? curA : Math.max(1, curA - 1);
        const lblB = advB > 0 ? curB : Math.max(1, curB - 1);

        const makeRow = (lbl, str, refMid) => {
          const row = document.createElement('div');
          row.className = 'pw-row';
          const tag = document.createElement('span');
          tag.className = 'pw-lbl';
          tag.textContent = lbl;
          row.appendChild(tag);
          for (let i = 0; i < str.length; i++) {
            const ch = document.createElement('span');
            const mCh = refMid[i];
            ch.className = mCh === '|' ? 'pw-ch is-match' : (mCh === ':' ? 'pw-ch is-cons' : (str[i] === '-' ? 'pw-ch is-gap' : 'pw-ch is-diff'));
            ch.textContent = str[i];
            row.appendChild(ch);
          }
          return row;
        };
        const midRow = document.createElement('div');
        midRow.className = 'pw-row pw-mid';
        midRow.textContent = `      ${subM}`;
        block.append(
          makeRow(`A ${String(lblA).padStart(3, ' ')} `, subA, subM),
          midRow,
          makeRow(`B ${String(lblB).padStart(3, ' ')} `, subB, subM)
        );
        view.appendChild(block);
        curA += advA;
        curB += advB;
      }
    };
    document.querySelectorAll('[data-pw-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = PW_PRESETS[btn.dataset.pwPreset];
        if (!p) return;
        if ($('pw-mode-select')) $('pw-mode-select').value = p.mode;
        if ($('pw-algo-select') && p.algorithm) $('pw-algo-select').value = p.algorithm;
        if ($('pw-seq-a')) $('pw-seq-a').value = p.a;
        if ($('pw-seq-b')) $('pw-seq-b').value = p.b;
        renderPairwise();
      });
    });
    $('pw-load-bench-btn')?.addEventListener('click', () => {
      const ctx = getContext();
      const mode = $('pw-mode-select')?.value || 'dna';
      if (mode === 'protein') {
        const protCur = (ctx.currentAnalysis?.protein || []).map(p => p.aa).join('');
        const protWt = (ctx.wildAnalysis?.protein || []).map(p => p.aa).join('');
        if (protWt && $('pw-seq-a')) $('pw-seq-a').value = protWt;
        if (protCur && $('pw-seq-b')) $('pw-seq-b').value = protCur;
      } else {
        const wt = ctx.wildAnalysis?.complementDna || ctx.codingDna;
        const cur = ctx.currentAnalysis?.complementDna || ctx.codingDna;
        if (wt && $('pw-seq-a')) $('pw-seq-a').value = wt;
        if (cur && $('pw-seq-b')) $('pw-seq-b').value = cur;
      }
      renderPairwise();
    });
    $('pw-run-btn')?.addEventListener('click', renderPairwise);
    $('pw-mode-select')?.addEventListener('change', () => {
      const m = $('pw-mode-select')?.value;
      if ($('pw-gap-open')) $('pw-gap-open').value = m === 'protein' ? '10' : '5';
      renderPairwise();
    });
    ['pw-algo-select', 'pw-gap-open', 'pw-gap-extend'].forEach(id => $(id)?.addEventListener('change', renderPairwise));
    renderPairwise();
  };

  const mountCrisprLab = () => {
    if (mounted.has('crispr')) return;
    mounted.add('crispr');

    // 5. Extensão CRISPR: Base Editing (CBE/ABE) + Scanner de Off-Targets
    const runBaseEditor = (editor) => {
      const ctx = getContext();
      const target = getActiveCrisprTarget?.();
      const out = $('crispr-base-edit-out');
      if (!target || !ctx.codingDna) {
        if (out) out.textContent = 'Clique em "Buscar Sítios PAM" e selecione um alvo primeiro.';
        return;
      }
      const res = simulateBaseEditing(ctx.codingDna, target, editor);
      if (out) out.textContent = res.summary;
      if (res.edits.length && onApplyEditedDna) {
        const applyBtn = $('crispr-base-apply-btn');
        if (applyBtn) {
          applyBtn.hidden = false;
          applyBtn.onclick = () => onApplyEditedDna(ctx.isCodingInput ? res.edited : convertCodingToTemplate(res.edited));
        }
      }
    };
    $('crispr-cbe-btn')?.addEventListener('click', () => runBaseEditor('CBE'));
    $('crispr-abe-btn')?.addEventListener('click', () => runBaseEditor('ABE'));
    $('crispr-offtarget-btn')?.addEventListener('click', () => {
      const ctx = getContext();
      const target = getActiveCrisprTarget?.();
      const out = $('crispr-offtarget-out');
      if (!target || !ctx.codingDna || !out) return;
      const nuclease = target.nuclease || $('crispr-nuclease')?.value || 'cas9';
      const loci = [
        { label: 'Locus ativo', seq: ctx.codingDna },
        ...HBB_PARALOG_LOCI
      ];
      const hits = scanCrisprOffTargets(loci, target.protospacer, 4, { nuclease });
      out.textContent = hits.length
        ? hits.map((h, i) => `#${i + 1} [${h.locus}] (${h.strand}, PAM ${h.pam}): ${h.mismatches} mm (${h.seedMismatches} Seed) · CFD≈${h.riskPct}%`).join(' | ')
        : `Nenhum off-target com ≤4 mismatches detectado no locus ativo nem em HBD/HBG1 (${nuclease === 'cas12a' ? 'LbCas12a' : 'SpCas9'} ✓).`;
    });
  };

  const mountMendelLab = () => {
    if (mounted.has('mendel')) return;
    mounted.add('mendel');

    // 6. Extensão Mendel Ligação: 8 Classes Fenotípicas Brutas + LOD Score + Kosambi/Haldane
    const renderEightClass = () => {
      const res = analyzeThreePointEightClasses({
        ABC: safeNumInput($('tp8-ABC'), 0, { min: 0 }), abc: safeNumInput($('tp8-abc'), 0, { min: 0 }),
        ABc: safeNumInput($('tp8-ABc'), 0, { min: 0 }), abC: safeNumInput($('tp8-abC'), 0, { min: 0 }),
        AbC: safeNumInput($('tp8-AbC'), 0, { min: 0 }), aBc: safeNumInput($('tp8-aBc'), 0, { min: 0 }),
        Abc: safeNumInput($('tp8-Abc'), 0, { min: 0 }), aBC: safeNumInput($('tp8-aBC'), 0, { min: 0 })
      });
      if ($('tp8-out')) {
        if (!res.valid) {
          $('tp8-out').textContent = res.reason;
          return;
        }
        $('tp8-out').textContent =
          `Ordem deduzida: ${res.order} (gene central: ${res.midGene} · ${res.phase}) | Parentais: ${res.parentalPair} | DCO: ${res.dcoPair}\n` +
          `Distâncias: ${res.d1Cm} cM (Kosambi ${res.kosambi1Cm} / Haldane ${res.haldane1Cm}) & ${res.d2Cm} cM (Kosambi ${res.kosambi2Cm} / Haldane ${res.haldane2Cm}) | c = ${res.c} · I = ${res.I} | LOD₁ = ${res.lod1}, LOD₂ = ${res.lod2} (${res.significant ? 'Ligação Significativa Z ≥ 3 ✓' : 'Abaixo de Z = 3'})`;
      }
    };
    ['tp8-ABC', 'tp8-abc', 'tp8-ABc', 'tp8-abC', 'tp8-AbC', 'tp8-aBc', 'tp8-Abc', 'tp8-aBC'].forEach(id => $(id)?.addEventListener('change', renderEightClass));
    renderEightClass();
  };

  const mountPopgenLab = () => {
    if (mounted.has('popgen')) return;
    mounted.add('popgen');

    // 7. Extensão PopGen Melhoramento: Efeito Bulmer
    const renderBulmer = () => {
      const sim = simulateBulmerEffect({
        vA: safeNumInput($('breed-va'), 40, { min: 0 }),
        vD: safeNumInput($('breed-vd'), 15, { min: 0 }),
        vE: safeNumInput($('breed-ve'), 45, { min: 0 }),
        intensityI: safeNumInput($('breed-bulmer-i'), 1.4, { min: 0.1, max: 2.8 }),
        generations: 10
      });
      renderBulmerSvg($('breed-bulmer-svg'), sim);
      if ($('breed-bulmer-out')) {
        $('breed-bulmer-out').textContent = `Efeito Bulmer (k=${sim.k}): h² cai de ${sim.h2Init} → ${sim.h2Final} (Vₐ −${sim.pctReduction}%) | Média G10: ${sim.meanBulmerFinal} vs ${sim.meanNaiveFinal} sem Bulmer.`;
      }
    };
    ['breed-va', 'breed-vd', 'breed-ve', 'breed-bulmer-i'].forEach(id => $(id)?.addEventListener('change', renderBulmer));
    renderBulmer();

    // 10. Rodada F (5F): Desequilíbrio de Ligação (LD: D, D', r², χ² & Decaimento D_t)
    const renderLdDecaySvg = (host, ld) => {
      if (!host) return;
      host.textContent = '';
      const W = 560;
      const H = 152;
      const padL = 44;
      const padR = 16;
      const padT = 22;
      const padB = 26;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curva de decaimento do Desequilíbrio de Ligação D ao longo de 30 gerações' });
      svg.appendChild(elSvg('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: padL, y: 15, 'font-size': 8.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `DECAIMENTO DE LD: Dₜ = D₀(1 − r)ᵗ  (r = ${ld.r.toFixed(2)} · t½ = ${Number.isFinite(ld.halfLife) ? `${ld.halfLife} ger.` : '∞'})`));

      const maxAbsD = Math.max(0.25, Math.abs(ld.D));
      const dToY = (d) => padT + ((maxAbsD - d) / (2 * maxAbsD)) * plotH;
      const zeroY = dToY(0);
      svg.appendChild(elSvg('line', { x1: padL, y1: zeroY.toFixed(1), x2: W - padR, y2: zeroY.toFixed(1), stroke: 'var(--muted)', 'stroke-dasharray': '4 3', opacity: 0.6 }));
      [[maxAbsD, `+${maxAbsD.toFixed(2)}`], [0, '0.00'], [-maxAbsD, `−${maxAbsD.toFixed(2)}`]].forEach(([v, txt]) => {
        svg.appendChild(elSvg('text', { x: padL - 5, y: (dToY(v) + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, txt));
      });

      const pts = ld.trajectory.map((pt, i) => {
        const x = padL + (i / (ld.trajectory.length - 1)) * plotW;
        const y = dToY(pt.D);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.6, points: pts }));

      [0, 10, 20, 30].forEach((g) => {
        const x = padL + (g / 30) * plotW;
        svg.appendChild(elSvg('text', { x: x.toFixed(1), y: H - 8, 'text-anchor': 'middle', 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `G${g}`));
      });
      host.appendChild(svg);
    };

    const renderLd = () => {
      const ld = computeLinkageDisequilibrium({
        fAB: safeNumInput($('ld-fab-up'), 0.4, { min: 0, max: 1 }),
        fAb: safeNumInput($('ld-fAb'), 0.1, { min: 0, max: 1 }),
        faB: safeNumInput($('ld-faB'), 0.1, { min: 0, max: 1 }),
        fab: safeNumInput($('ld-fab-lo'), 0.4, { min: 0, max: 1 }),
        r: safeNumInput($('ld-r'), 0.1, { min: 0, max: 0.5 }),
        N: safeNumInput($('ld-n'), 500, { min: 10 }),
        generations: 30
      });
      renderLdDecaySvg($('ld-svg-host'), ld);
      if ($('ld-out')) {
        $('ld-out').textContent =
          `p(A)=${ld.pA} · p(B)=${ld.pB} | D = ${ld.D} (Dmax = ${ld.dMax}) | Lewontin D' = ${ld.dPrime} | r² = ${ld.r2} (GWAS) | χ²(2N=${ld.haplotypesN}) = ${ld.chi2} (${ld.significant ? 'LD Significativo p < 0,05 ✓' : 'Equilíbrio de Ligação NS'}) | t½ = ${Number.isFinite(ld.halfLife) ? `${ld.halfLife} ger.` : '∞'}`;
      }
    };
    document.querySelectorAll('[data-ld-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const map = {
          strong: [0.40, 0.10, 0.10, 0.40, 0.10],
          eq: [0.25, 0.25, 0.25, 0.25, 0.10],
          max: [0.50, 0.00, 0.00, 0.50, 0.05]
        };
        const v = map[btn.dataset.ldPreset];
        if (!v) return;
        if ($('ld-fab-up')) $('ld-fab-up').value = v[0];
        if ($('ld-fAb')) $('ld-fAb').value = v[1];
        if ($('ld-faB')) $('ld-faB').value = v[2];
        if ($('ld-fab-lo')) $('ld-fab-lo').value = v[3];
        if ($('ld-r')) $('ld-r').value = v[4];
        renderLd();
      });
    });
    ['ld-fab-up', 'ld-fAb', 'ld-faB', 'ld-fab-lo', 'ld-r', 'ld-n'].forEach(id => $(id)?.addEventListener('change', renderLd));
    renderLd();
  };

  const mountKaryoLab = () => {
    if (mounted.has('karyotype')) return;
    mounted.add('karyotype');

    // 9. Rodada F (5E): Citogenética Molecular (Bandas G ~5 Mb vs FISH ~100 kb vs aCGH ~10 kb)
    const renderMolecularCytoSvg = (host, data) => {
      if (!host) return;
      host.textContent = '';
      const W = 720;
      const H = 205;
      const svg = elSvg('svg', {
        viewBox: `0 0 ${W} ${H}`,
        role: 'img',
        'aria-label': `Comparativo Citogenética Molecular (${data.name}): Bandas G, FISH e aCGH`
      });

      // Painel 1: Bandas G (~5 Mb) — diferencia morfologia Acrocêntrica + NOR (13,14,15,21,22) vs Submetacêntrica
      svg.appendChild(elSvg('rect', { x: 6, y: 6, width: 176, height: 193, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 16, y: 22, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, '1. BANDAS G (~5 Mb)'));
      svg.appendChild(elSvg('text', { x: 16, y: 34, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `Locus ${data.locus}`));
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
          [56, 72, 108, 128, 146].forEach((by, bi) => {
            const isLocusBand = ci === 1 && bi === 2 && data.gBandVisible;
            svg.appendChild(elSvg('rect', {
              x: cx - 8.5, y: by, width: 17, height: isLocusBand ? 4 : 7,
              fill: isLocusBand ? 'var(--danger)' : (bi % 2 === 0 ? 'var(--fg)' : 'var(--muted)'),
              opacity: isLocusBand ? 0.85 : 0.45
            }));
          });
        }
      });
      const gBadgeClr = data.gBandVisible ? 'var(--base-t)' : 'var(--muted)';
      svg.appendChild(elSvg('text', { x: 94, y: 185, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: gBadgeClr },
        data.gBandVisible ? 'Limítrofe (~5 Mb)' : 'Invisível (< 5 Mb)'));

      // Painel 2: FISH Interfásico (~100 kb)
      svg.appendChild(elSvg('rect', { x: 192, y: 6, width: 186, height: 193, rx: 10, fill: '#0c162b', stroke: '#233554' }));
      svg.appendChild(elSvg('text', { x: 202, y: 22, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: '#e2e8f0' }, '2. FISH (~100 kb)'));
      svg.appendChild(elSvg('text', { x: 202, y: 34, 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: '#94a3b8' }, 'Núcleo DAPI (Interfase)'));
      svg.appendChild(elSvg('circle', { cx: 285, cy: 104, r: 54, fill: '#172d58', stroke: '#3b82f6', 'stroke-width': 1.8 }));
      [[262, 86], [308, 120]].forEach(([sx, sy]) => {
        svg.appendChild(elSvg('circle', { cx: sx, cy: sy, r: 7, fill: '#22c55e', opacity: 0.28 }));
        svg.appendChild(elSvg('circle', { cx: sx, cy: sy, r: 4, fill: '#4ade80' }));
      });
      const redCoords = data.fishProbeCount === 1
        ? [[272, 92]]
        : (data.fishProbeCount === 3 ? [[272, 92], [296, 114], [304, 104]] : [[272, 92], [298, 114]]);
      redCoords.forEach(([sx, sy]) => {
        svg.appendChild(elSvg('circle', { cx: sx, cy: sy, r: 7.5, fill: '#ef4444', opacity: 0.34 }));
        svg.appendChild(elSvg('circle', { cx: sx, cy: sy, r: 4.2, fill: '#f87171' }));
      });
      svg.appendChild(elSvg('text', { x: 285, y: 174, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: '#4ade80' }, `● Controle: ${data.fishControlCount} sinais`));
      svg.appendChild(elSvg('text', { x: 285, y: 188, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: '#fca5a5' }, `● Alvo: ${data.fishProbeCount} sinal(is)`));

      // Painel 3: aCGH / Array (~10 kb)
      const ax = 388;
      const aw = 326;
      svg.appendChild(elSvg('rect', { x: ax, y: 6, width: aw, height: 193, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: ax + 12, y: 22, 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, '3. aCGH / MICROARRAY (~10 kb)'));
      svg.appendChild(elSvg('text', { x: ax + aw - 10, y: 22, 'text-anchor': 'end', 'font-size': 7.3, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, data.coords));

      const plotL = ax + 36;
      const plotR = ax + aw - 14;
      const plotT = 38;
      const plotB = 166;
      const log2ToY = (v) => plotT + ((1.0 - v) / 2.5) * (plotB - plotT);

      if (data.type !== 'normal') {
        const rx1 = plotL + (11 / 35) * (plotR - plotL);
        const rx2 = plotL + (24 / 35) * (plotR - plotL);
        svg.appendChild(elSvg('rect', {
          x: rx1.toFixed(1), y: plotT, width: (rx2 - rx1).toFixed(1), height: plotB - plotT,
          fill: data.type === 'del' ? 'var(--danger-soft)' : 'var(--accent-soft)', opacity: 0.7
        }));
      }

      [[0.58, '+0.58', 'var(--accent)'], [0, '0.0', 'var(--muted)'], [-1.0, '−1.0', 'var(--danger)']].forEach(([val, lbl, clr]) => {
        const y = log2ToY(val);
        svg.appendChild(elSvg('line', { x1: plotL, y1: y.toFixed(1), x2: plotR, y2: y.toFixed(1), stroke: clr, 'stroke-width': val === 0 ? 1.2 : 1, 'stroke-dasharray': val === 0 ? '' : '4 3', opacity: 0.7 }));
        svg.appendChild(elSvg('text', { x: plotL - 4, y: (y + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: clr }, lbl));
      });

      data.probes.forEach((p, idx) => {
        const px = plotL + (idx / (data.probes.length - 1)) * (plotR - plotL);
        const py = log2ToY(p.log2);
        const clr = p.inCritical && data.type === 'del'
          ? 'var(--danger)'
          : (p.inCritical && data.type === 'dup' ? 'var(--accent)' : 'var(--strand-lead)');
        svg.appendChild(elSvg('circle', { cx: px.toFixed(1), cy: py.toFixed(1), r: p.inCritical && data.type !== 'normal' ? 3.2 : 2.3, fill: clr }));
      });
      svg.appendChild(elSvg('text', { x: (plotL + plotR) / 2, y: 186, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
        `Genes críticos: ${data.genes}`));

      host.appendChild(svg);
    };

    const renderMolCyto = () => {
      const id = $('molcyto-select')?.value || 'digeorge';
      const data = analyzeMolecularCytogenetics(id);
      renderMolecularCytoSvg($('molcyto-svg-host'), data);
      if ($('molcyto-summary')) {
        $('molcyto-summary').textContent =
          `${data.name} (${data.locus} · ${data.sizeMb ? `${data.sizeMb} Mb` : 'Euploide'})\n` +
          `• Bandas G: ${data.gBandNote}\n• FISH: ${data.fishNote}\n• aCGH: ${data.acghNote}`;
      }
    };
    $('molcyto-select')?.addEventListener('change', renderMolCyto);
    $('molcyto-png-btn')?.addEventListener('click', () => exportSvgAsPng($('molcyto-svg-host')?.querySelector('svg'), 'citogenetica-molecular-fish-acgh.png'));
    renderMolCyto();
  };

  const mountPedigreeLab = () => {
    if (mounted.has('pedigree')) return;
    mounted.add('pedigree');
    initNsgcBuilder({ exportSvgAsPng, serializeStandaloneSvg, downloadBlob });
  };

  return {
    mountLab: (labId) => {
      if (labId === 'research') mountResearchLab();
      else if (labId === 'pedigree') mountPedigreeLab();
      else if (labId === 'crispr') mountCrisprLab();
      else if (labId === 'mendel') mountMendelLab();
      else if (labId === 'popgen') mountPopgenLab();
      else if (labId === 'karyotype') mountKaryoLab();
    },
    refreshPcrAndSanger: () => {
      if (!mounted.has('research')) return;
      renderPcrAndGelFn?.();
      renderSangerFn?.();
    }
  };
}
