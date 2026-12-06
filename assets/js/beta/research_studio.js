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
  designPrimerPair,
  GEL_ENZYMES,
  simulateVirtualDigest,
  simulateBaseEditing,
  scanCrisprOffTargets,
  analyzeThreePointEightClasses,
  simulateBulmerEffect,
  ACMG_CRITERIA,
  classifyAcmg2015,
  computeQpcrDdct,
  inferCustomPedigreePatterns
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
 * 1. GEL DE AGAROSE VIRTUAL (SVG UV + ESCALA LOGARÍTMICA + LADDER)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAgaroseGelSvg(host, { ladder = [1000, 500, 300, 200, 100, 50, 20], lanes = [] } = {}) {
  if (!host) return;
  host.textContent = '';

  const W = 580;
  const H = 228;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Simulador de gel de eletroforese em agarose com ladder e fragmentos de restrição' });

  // Fundo escuro UV (transiluminador SYBR Safe / EtBr)
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: W - 8, height: H - 8, rx: 12, fill: '#0b1220', stroke: '#334155', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: 16, y: 20, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#94a3b8' }, 'GEL DE AGAROSE 2,5% · UV 302 nm (− → +)'));
  svg.appendChild(elSvg('text', { x: W - 16, y: 20, 'text-anchor': 'end', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#38bdf8' }, 'Polo (−) topo → Polo (+) base'));

  // Mapeamento logarítmico realista: fragmentos menores migram mais rápido para baixo
  const minLog = Math.log10(10);
  const maxLog = Math.log10(1500);
  const bpToY = (bp) => {
    const clamped = Math.max(10, Math.min(1500, bp));
    const frac = (maxLog - Math.log10(clamped)) / (maxLog - minLog);
    return 52 + frac * (H - 72);
  };

  const allLanes = [{ label: 'Ladder', frags: ladder, isLadder: true }, ...lanes];
  const colW = (W - 60) / Math.max(1, allLanes.length);

  allLanes.forEach((lane, idx) => {
    const cx = 46 + idx * colW + colW * 0.42;
    const bw = Math.min(54, colW * 0.52);
    // Poço (well) no topo
    svg.appendChild(elSvg('rect', { x: cx - bw / 2, y: 30, width: bw, height: 10, rx: 2, fill: '#1e293b', stroke: '#64748b', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: cx, y: H - 10, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#e2e8f0' }, lane.label));

    (lane.frags || []).forEach((bp) => {
      const y = bpToY(bp);
      const glow = lane.isLadder ? '#38bdf8' : '#34d399';
      // Halo fluorescente + banda nítida
      svg.appendChild(elSvg('rect', { x: cx - bw / 2 - 2, y: y - 3.5, width: bw + 4, height: 7, rx: 3.5, fill: glow, opacity: 0.25 }));
      svg.appendChild(elSvg('rect', { x: cx - bw / 2, y: y - 1.8, width: bw, height: 3.6, rx: 1.8, fill: lane.isLadder ? '#7dd3fc' : '#6ee7b7' }));
      const lblX = lane.isLadder ? cx - bw / 2 - 4 : cx + bw / 2 + 4;
      const anchor = lane.isLadder ? 'end' : 'start';
      svg.appendChild(elSvg('text', { x: lblX, y: y + 2.8, 'text-anchor': anchor, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: lane.isLadder ? '#94a3b8' : '#a7f3d0' }, `${bp}pb`));
    });
  });

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 2. ELETROFEROGRAMA SANGER 4-CANAIS (WT / HETEROZIGOTO / MUT)
 * ═══════════════════════════════════════════════════════════════ */
export function renderSangerSvg(host, wtSeq = '', mutSeq = '', zygosity = 'het') {
  if (!host) return;
  host.textContent = '';

  const sWt = String(wtSeq || 'ATGGTGCACCTGACTCCTGAG').toUpperCase().replace(/[^ATCG]/g, '').slice(0, 24);
  const sMut = String(mutSeq || sWt).toUpperCase().replace(/[^ATCG]/g, '').slice(0, 24);
  const n = Math.max(1, Math.min(24, Math.max(sWt.length, sMut.length)));

  const W = 620;
  const H = 156;
  const padL = 22;
  const step = (W - padL * 2) / n;
  const baseY = 122;
  const peakH = 74;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Eletroferograma Sanger capilar modo ${zygosity}` });
  svg.appendChild(elSvg('rect', { x: 2, y: 2, width: W - 4, height: H - 4, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));

  // Cores padrão de eletroforese capilar Sanger (ABI Prism)
  const clrMap = { A: '#16a34a', T: '#dc2626', C: '#2563eb', G: '#b45309' };

  // Constrói 4 canais gaussianos contínuos (A, T, C, G)
  const samples = 260;
  const channels = { A: new Float32Array(samples), T: new Float32Array(samples), C: new Float32Array(samples), G: new Float32Array(samples) };
  const sigma = step * 0.25;

  for (let i = 0; i < n; i++) {
    const cx = padL + (i + 0.5) * step;
    const b1 = sWt[i] || sMut[i];
    const b2 = sMut[i] || sWt[i];
    const isDiff = b1 && b2 && b1 !== b2;

    if (isDiff && zygosity === 'het') {
      svg.appendChild(elSvg('rect', { x: cx - step * 0.45, y: 12, width: step * 0.9, height: baseY - 10, rx: 4, fill: 'var(--danger-soft)', opacity: 0.7 }));
    }

    for (let s = 0; s < samples; s++) {
      const x = padL + (s / (samples - 1)) * (W - padL * 2);
      const g = Math.exp(-0.5 * ((x - cx) / sigma) ** 2);
      if (zygosity === 'wt' && b1) {
        channels[b1][s] += g * 1.0;
      } else if (zygosity === 'mut' && b2) {
        channels[b2][s] += g * 1.0;
      } else {
        if (isDiff) {
          channels[b1][s] += g * 0.54;
          channels[b2][s] += g * 0.54;
        } else if (b1) {
          channels[b1][s] += g * 1.0;
        }
      }
    }

    // Chamada de base IUPAC acima do pico (ex.: A/T ou W em heterozigoto)
    const callTxt = (zygosity === 'het' && isDiff) ? `${b1}/${b2}` : (zygosity === 'mut' ? (b2 || '—') : (b1 || '—'));
    const callClr = (zygosity === 'het' && isDiff) ? 'var(--danger)' : (clrMap[zygosity === 'mut' ? b2 : b1] || 'var(--fg)');
    svg.appendChild(elSvg('text', {
      x: cx.toFixed(1), y: 26, 'text-anchor': 'middle',
      'font-size': isDiff && zygosity === 'het' ? 8.2 : 9.5, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: callClr
    }, callTxt));
    if ((i + 1) % 3 === 1 || (isDiff && zygosity === 'het')) {
      svg.appendChild(elSvg('text', {
        x: cx.toFixed(1), y: 142, 'text-anchor': 'middle',
        'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: isDiff ? 'var(--danger)' : 'var(--muted)'
      }, String(i + 1)));
    }
  }

  // Linha de base e curvas dos 4 fluoróforos
  svg.appendChild(elSvg('line', { x1: padL, x2: W - padL, y1: baseY, y2: baseY, stroke: 'var(--border)', 'stroke-width': 1 }));
  ['A', 'T', 'C', 'G'].forEach((b) => {
    const arr = channels[b];
    const pts = [];
    for (let s = 0; s < samples; s++) {
      const x = padL + (s / (samples - 1)) * (W - padL * 2);
      const y = baseY - Math.min(1.05, arr[s]) * peakH;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: clrMap[b], 'stroke-width': 1.85, points: pts.join(' ') }));
  });

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CURVAS DE AMPLIFICAÇÃO RT-qPCR (FLUORESCÊNCIA × CICLOS 1–40)
 * ═══════════════════════════════════════════════════════════════ */
export function renderQpcrSvg(host, params) {
  if (!host) return;
  host.textContent = '';

  const W = 580;
  const H = 178;
  const padL = 38;
  const padR = 16;
  const padT = 26;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curvas sigmoidais de amplificação RT-qPCR em 40 ciclos' });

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
    { label: 'Ref (GAPDH)', ct: (params.ctRefCtrl + params.ctRefTreat) / 2, clr: 'var(--base-t)', dash: '5 3' }
  ];

  // Logística centrada de forma que f(Ct) = 0.15 (ln(0.15/0.85) ≈ -1.735)
  const k = 0.55;
  curves.forEach((cv, idx) => {
    const mid = cv.ct + 1.735 / k;
    const pts = [];
    for (let cyc = 0; cyc <= 40; cyc += 0.5) {
      const f = 1 / (1 + Math.exp(-k * (cyc - mid)));
      const x = padL + (cyc / 40) * plotW;
      const y = padT + (1 - f) * plotH;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: cv.clr, 'stroke-width': 2.2, 'stroke-dasharray': cv.dash, points: pts.join(' ') }));
    const ctX = padL + (Math.max(0, Math.min(40, cv.ct)) / 40) * plotW;
    svg.appendChild(elSvg('circle', { cx: ctX.toFixed(1), cy: thY.toFixed(1), r: 3.4, fill: cv.clr }));
    // Legenda no topo
    const lx = padL + 8 + idx * 175;
    svg.appendChild(elSvg('circle', { cx: lx, cy: 12, r: 3.4, fill: cv.clr }));
    svg.appendChild(elSvg('text', { x: lx + 7, y: 15, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: cv.clr }, `${cv.label} (Ct ${cv.ct.toFixed(1)})`));
  });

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
        if (shiftKey) {
          m.sex = m.sex === 'M' ? 'F' : 'M';
        } else if (altKey) {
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
  // Sub-abas do Laboratório Pesquisa & Pós
  document.querySelectorAll('#research-mode-tabs [data-res-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.resTab;
      document.querySelectorAll('#research-mode-tabs [data-res-tab]').forEach(b => b.classList.toggle('active', b === btn));
      ['pcr', 'sanger', 'acmg', 'nsgc'].forEach((id) => {
        const p = $(`research-sub-${id}`);
        if (p) p.hidden = id !== tab;
      });
    });
  });

  // 1. Designer de Primers (SantaLucia NN) + Gel de Agarose Virtual (PCR-RFLP)
  const enzSel = $('gel-enzyme-select');
  if (enzSel && !enzSel.options.length) {
    GEL_ENZYMES.forEach((e) => {
      const opt = document.createElement('option');
      opt.value = e.name;
      opt.textContent = `${e.name} (${e.site})`;
      enzSel.appendChild(opt);
    });
  }

  const renderPcrAndGel = () => {
    const ctx = getContext();
    const curCoding = ctx.currentAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGTGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG';
    const wtCoding = ctx.wildAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTG';
    const pLen = Number($('pcr-primer-len')?.value || 18);
    const naMm = Number($('pcr-na-mm')?.value || 50);

    const pair = designPrimerPair(curCoding, { targetLen: pLen, naMm });
    const out = $('pcr-primers-out');
    if (out) {
      if (!pair.valid) {
        out.textContent = pair.reason;
      } else {
        out.textContent =
          `Amplicon: ${pair.ampliconBp} pb · Ta ótima ≈ ${pair.taOpt} °C · ΔTm = ${pair.deltaTm} °C · ${pair.qualityNote}\n` +
          `Fwd (5'→3', ${pair.fwd.len} nt): ${pair.fwd.seq} · Tm ${pair.fwd.tm} °C · GC ${pair.fwd.gcPct}% · Clamp ${pair.fwd.gcClamp ? '✓' : '—'}\n` +
          `Rev (5'→3', ${pair.rev.len} nt): ${pair.rev.seq} · Tm ${pair.rev.tm} °C · GC ${pair.rev.gcPct}% · Clamp ${pair.rev.gcClamp ? '✓' : '—'}`;
      }
    }

    const enzName = $('gel-enzyme-select')?.value || GEL_ENZYMES[0].name;
    const topo = $('gel-topology-select')?.value || 'linear';
    const digWt = simulateVirtualDigest(wtCoding, enzName, topo);
    const digCur = simulateVirtualDigest(curCoding, enzName, topo);
    renderAgaroseGelSvg($('gel-svg-host'), {
      lanes: [
        { label: 'WT Dig.', frags: digWt.fragments },
        { label: 'Atual Dig.', frags: digCur.fragments },
        { label: 'Sem Corte', frags: [curCoding.length] }
      ]
    });
    if ($('gel-summary-out')) {
      $('gel-summary-out').textContent =
        `${digCur.enzyme} (${topo}): WT → [${digWt.fragments.join(' + ')} pb] (${digWt.cuts.length} corte(s)) | Atual → [${digCur.fragments.join(' + ')} pb] (${digCur.cuts.length} corte(s)) · ${digCur.note || ''}`;
    }
  };
  ['pcr-primer-len', 'pcr-na-mm', 'gel-enzyme-select', 'gel-topology-select'].forEach(id => $(id)?.addEventListener('change', renderPcrAndGel));
  $('pcr-run-btn')?.addEventListener('click', renderPcrAndGel);
  $('gel-png-btn')?.addEventListener('click', () => exportSvgAsPng($('gel-svg-host')?.querySelector('svg'), 'gel-agarose-rflp.png'));
  renderPcrAndGel();

  // 2. Sanger 4-canais + RT-qPCR (ΔΔCt)
  const renderSanger = () => {
    const ctx = getContext();
    const curCoding = ctx.currentAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGTGGAG';
    const wtCoding = ctx.wildAnalysis?.complementDna || 'ATGGTGCACCTGACTCCTGAGGAG';
    const zyg = $('sanger-zygosity')?.value || 'het';
    renderSangerSvg($('sanger-svg-host'), wtCoding, curCoding, zyg);
  };
  $('sanger-zygosity')?.addEventListener('change', renderSanger);
  $('sanger-png-btn')?.addEventListener('click', () => exportSvgAsPng($('sanger-svg-host')?.querySelector('svg'), 'eletroferograma-sanger.png'));
  renderSanger();

  const renderQpcr = () => {
    const params = {
      ctTargetCtrl: Number($('qpcr-t-ctrl')?.value ?? 24.0),
      ctRefCtrl: Number($('qpcr-r-ctrl')?.value ?? 18.5),
      ctTargetTreat: Number($('qpcr-t-treat')?.value ?? 21.0),
      ctRefTreat: Number($('qpcr-r-treat')?.value ?? 18.6),
      efficiencyPct: Number($('qpcr-eff')?.value ?? 100)
    };
    const res = computeQpcrDdct(params);
    renderQpcrSvg($('qpcr-svg-host'), params);
    if ($('qpcr-out')) {
      $('qpcr-out').textContent = `ΔCt(Ctrl) = ${res.dCtCtrl} | ΔCt(Trat) = ${res.dCtTreat} | ΔΔCt = ${res.ddCt} | Fold Change (E=${res.eff}%) = ${res.foldChange}× → ${res.direction}`;
    }
  };
  ['qpcr-t-ctrl', 'qpcr-r-ctrl', 'qpcr-t-treat', 'qpcr-r-treat', 'qpcr-eff'].forEach(id => $(id)?.addEventListener('change', renderQpcr));
  renderQpcr();

  // 3. Classificador Clínico ACMG/AMP 2015
  const acmgGrid = $('acmg-criteria-grid');
  const acmgSelected = new Set(['PS3', 'PM2', 'PP3', 'PP4']); // Default didático: HbS (Pathogenic)
  const renderAcmgResult = () => {
    const res = classifyAcmg2015([...acmgSelected]);
    const badge = $('acmg-tier-badge');
    if (badge) {
      badge.textContent = `${res.tier} · ${res.label}`;
      badge.className = `mutation-badge${res.tone === 'danger' ? ' is-mut' : ''}`;
    }
    if ($('acmg-rule-out')) $('acmg-rule-out').textContent = res.rule;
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
  $('acmg-clear-btn')?.addEventListener('click', () => {
    acmgSelected.clear();
    acmgGrid?.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
    renderAcmgResult();
  });

  // 4. Construtor Editável NSGC
  initNsgcBuilder({ exportSvgAsPng, serializeStandaloneSvg, downloadBlob });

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
    // Analisa o próprio locus + um mini-painel de referências homólogas para demonstração realista
    const panel = `${ctx.codingDna}NNN${ctx.codingDna.slice(0, 12)}A${ctx.codingDna.slice(13)}`;
    const hits = scanCrisprOffTargets(panel, target.protospacer, 4);
    out.textContent = hits.length
      ? hits.map((h, i) => `#${i + 1} (${h.strand}, PAM ${h.pam}): ${h.mismatches} mm (${h.seedMismatches} na Seed) · Risco CFD≈${h.riskPct}%`).join(' | ')
      : 'Nenhum off-target com ≤4 mismatches detectado no painel analisado (alta especificidade ✓).';
  });

  // 6. Extensão Mendel Ligação: 8 Classes Fenotípicas Brutas + LOD Score
  const renderEightClass = () => {
    const res = analyzeThreePointEightClasses({
      ABC: $('tp8-ABC')?.value, abc: $('tp8-abc')?.value,
      ABc: $('tp8-ABc')?.value, abC: $('tp8-abC')?.value,
      AbC: $('tp8-AbC')?.value, aBc: $('tp8-aBc')?.value,
      Abc: $('tp8-Abc')?.value, aBC: $('tp8-aBC')?.value
    });
    if ($('tp8-out')) {
      $('tp8-out').textContent =
        `Ordem deduzida: ${res.order} (gene central: ${res.midGene}) | Parentais: ${res.parentalPair} | DCO: ${res.dcoPair}\n` +
        `Distâncias: ${res.d1Cm} cM & ${res.d2Cm} cM | Coincidência c = ${res.c} · Interferência I = ${res.I} | LOD₁ = ${res.lod1}, LOD₂ = ${res.lod2} (${res.significant ? 'Ligação Significativa Z ≥ 3 ✓' : 'Abaixo de Z = 3'})`;
    }
  };
  ['tp8-ABC', 'tp8-abc', 'tp8-ABc', 'tp8-abC', 'tp8-AbC', 'tp8-aBc', 'tp8-Abc', 'tp8-aBC'].forEach(id => $(id)?.addEventListener('change', renderEightClass));
  renderEightClass();

  // 7. Extensão PopGen Melhoramento: Efeito Bulmer
  const renderBulmer = () => {
    const sim = simulateBulmerEffect({
      vA: Number($('breed-va')?.value ?? 40),
      vD: Number($('breed-vd')?.value ?? 15),
      vE: Number($('breed-ve')?.value ?? 45),
      intensityI: Number($('breed-bulmer-i')?.value ?? 1.4),
      generations: 10
    });
    renderBulmerSvg($('breed-bulmer-svg'), sim);
    if ($('breed-bulmer-out')) {
      $('breed-bulmer-out').textContent = `Efeito Bulmer (k=${sim.k}): h² cai de ${sim.h2Init} → ${sim.h2Final} (Vₐ −${sim.pctReduction}%) | Média G10: ${sim.meanBulmerFinal} vs ${sim.meanNaiveFinal} sem Bulmer.`;
    }
  };
  ['breed-va', 'breed-vd', 'breed-ve', 'breed-bulmer-i'].forEach(id => $(id)?.addEventListener('change', renderBulmer));
  renderBulmer();

  return { refreshPcrAndSanger: () => { renderPcrAndGel(); renderSanger(); } };
}
