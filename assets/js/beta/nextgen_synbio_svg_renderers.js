/**
 * assets/js/beta/nextgen_synbio_svg_renderers.js
 * Renderizadores SVG puros (zero-CDN, tokens CSS, font-size >= 7.5, exportáveis em PNG/SVG)
 * para Biologia Sintética (CAI + Plasmídeo Golden Gate) e Dobramento de RNA (Arc Plot Nussinov).
 */

import { elSvg } from './core/svg_export.js';
import { build3dDefs } from './svg_3d_defs.js';

const FONT_MONO = 'var(--font-mono)';

function makeSvg(w, h, ariaLabel) {
  return elSvg('svg', {
    viewBox: `0 0 ${w} ${h}`,
    class: 'stage-svg-responsive',
    role: 'img',
    'aria-label': ariaLabel
  });
}

/**
 * 1. Arc Plot semicircular de Dobramento Secundário de RNA (Nussinov)
 */
export function renderRnaFoldingSvg(hostEl, foldRes, opts = {}) {
  if (!hostEl) return null;
  hostEl.innerHTML = '';
  const W = 640;
  const H = 248;
  const svg = makeSvg(W, H, 'Diagrama de arcos de dobramento secundário de RNA');
  svg.appendChild(elSvg('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1 }));

  if (!foldRes || !foldRes.valid || !foldRes.rna) {
    svg.appendChild(elSvg('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, 'Insira ao menos 6 nucleotídeos (A, U, C, G) para dobrar o RNA.'));
    hostEl.appendChild(svg);
    return svg;
  }

  const { rna, dotBracket, pairs, gcPairs = 0, auPairs = 0, guPairs = 0, hairpinCount = 0, pairedPct = 0, deltaG = 0, truncated = false, originalLen = rna.length } = foldRes;
  const n = rna.length;
  const tempC = Number.isFinite(Number(opts?.tempC)) ? Math.max(20, Math.min(95, Number(opts.tempC))) : 37;
  const prefixLen = opts?.prefixLen !== null && opts?.prefixLen !== undefined ? Math.max(1, Math.min(n, Math.round(Number(opts.prefixLen)))) : null;

  const padL = 26;
  const padR = 26;
  const trackW = W - padL - padR;
  const step = n > 1 ? trackW / (n - 1) : 0;
  const baseY = 172;
  const maxArcH = 132;
  const xAt = (idx) => Number((padL + idx * step).toFixed(2));

  // Arcos semicirculares (zero cruzamentos garantido por Nussinov) + desnaturação térmica por tipo de par
  let survivingPairs = 0;
  for (const [i, j] of pairs) {
    if (prefixLen !== null && j >= prefixLen) continue;
    const a = rna[i];
    const b = rna[j];
    const isGc = (a === 'G' && b === 'C') || (a === 'C' && b === 'G');
    const isGu = (a === 'G' && b === 'U') || (a === 'U' && b === 'G');
    const meltMax = isGc ? 82 : (isGu ? 50 : 62);
    const meltStart = meltMax - 10;
    if (tempC > meltMax) continue;
    survivingPairs++;
    const thermalOp = tempC <= meltStart ? 0.9 : Math.max(0.2, 0.9 * (1 - (tempC - meltStart) / 10));
    const x1 = xAt(i);
    const x2 = xAt(j);
    const rx = Math.max(4, (x2 - x1) / 2);
    const ry = Math.min(maxArcH, rx * 0.85);
    const stroke = isGc ? 'var(--accent)' : (isGu ? 'var(--warn)' : 'var(--base-a)');
    const attrs = {
      d: `M ${x1} ${baseY - 8} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${x2} ${baseY - 8}`,
      fill: 'none',
      stroke,
      'stroke-width': isGc ? 2.1 : (isGu ? 1.5 : 1.7),
      opacity: thermalOp.toFixed(2)
    };
    if (isGu || tempC > meltStart) attrs['stroke-dasharray'] = '3 2';
    const pathEl = elSvg('path', attrs);
    pathEl.appendChild(elSvg('title', {}, `Par ${a}${i + 1}${isGc ? '≡' : (isGu ? '·' : '=')}${b}${j + 1}`));
    svg.appendChild(pathEl);
  }

  // Cabeçalho KPI (incluindo temperatura quando diferente de 37 °C)
  const tempSuffix = tempC !== 37 ? ` · ${tempC} °C (${survivingPairs}/${pairs.length})` : '';
  const kpi = `ΔG estim.: ${deltaG} kcal/mol · Pareado: ${pairedPct}% · G≡C: ${gcPairs} · A=U: ${auPairs} · G·U: ${guPairs} · Grampos: ${hairpinCount}${tempSuffix}`;
  svg.appendChild(elSvg('text', { x: 14, y: 20, 'font-size': 9.2, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, kpi));
  if (truncated) {
    svg.appendChild(elSvg('text', { x: W - 14, y: 20, 'text-anchor': 'end', 'font-size': 8, 'font-family': FONT_MONO, fill: 'var(--warn)' }, `truncado (${originalLen}→${n} nt)`));
  }

  // Cursor co-transcricional 5' -> 3' (RNA Polimerase emergindo)
  if (prefixLen !== null && prefixLen < n) {
    const px = xAt(prefixLen - 1);
    svg.appendChild(elSvg('line', { x1: px, y1: 32, x2: px, y2: baseY + 26, stroke: 'var(--enz-topo)', 'stroke-width': 1.6, 'stroke-dasharray': '3 2' }));
    svg.appendChild(elSvg('text', { x: Math.min(W - 44, px + 4), y: 42, 'font-size': 7.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--enz-topo)' }, `RNA Pol (${prefixLen} nt)`));
  }

  // Fita 5' -> 3' e dot-bracket
  svg.appendChild(elSvg('line', { x1: padL - 6, y1: baseY, x2: W - padR + 6, y2: baseY, stroke: 'var(--border)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: 10, y: baseY + 3, 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--muted)' }, "5'"));
  svg.appendChild(elSvg('text', { x: W - 18, y: baseY + 3, 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--muted)' }, "3'"));

  const showLetters = n <= 48;
  for (let i = 0; i < n; i++) {
    const x = xAt(i);
    const base = rna[i];
    const db = dotBracket[i] || '.';
    const isActive = prefixLen === null || i < prefixLen;
    const color = base === 'G' ? 'var(--base-g)' : (base === 'C' ? 'var(--base-c)' : (base === 'A' ? 'var(--base-a)' : 'var(--base-u)'));
    if (showLetters) {
      const gNt = elSvg('g', {
        class: 'rna-nt-hit',
        'data-rna-nt-idx': String(i),
        tabindex: '0',
        role: 'button',
        'aria-label': `Mutar base ${base}${i + 1}`,
        opacity: isActive ? '1' : '0.32'
      });
      gNt.appendChild(elSvg('rect', { x: Number((x - 6).toFixed(1)), y: baseY + 1, width: 12, height: 26, rx: 3, fill: 'transparent' }));
      gNt.appendChild(elSvg('text', { x, y: baseY + 12, 'text-anchor': 'middle', 'font-size': 8, 'font-family': FONT_MONO, 'font-weight': 700, fill: color }, base));
      gNt.appendChild(elSvg('text', { x, y: baseY + 24, 'text-anchor': 'middle', 'font-size': 8, 'font-family': FONT_MONO, fill: db === '.' ? 'var(--muted)' : 'var(--fg)' }, db));
      svg.appendChild(gNt);
    } else {
      svg.appendChild(elSvg('rect', { x: Number((x - 2).toFixed(1)), y: baseY + 4, width: 4, height: 6, rx: 1, fill: color, opacity: isActive ? '1' : '0.32' }));
      if (i % 10 === 0 || i === n - 1) {
        svg.appendChild(elSvg('text', { x, y: baseY + 22, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, String(i + 1)));
      }
    }
  }

  // Legenda com micro-swatches SVG (independente de nomes fixos de cor nos 12 temas + cb-safe)
  const legY = H - 14;
  svg.appendChild(elSvg('line', { x1: 14, y1: legY - 3, x2: 26, y2: legY - 3, stroke: 'var(--accent)', 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('text', { x: 30, y: legY, 'font-size': 7.8, 'font-family': FONT_MONO, fill: 'var(--muted)' }, 'G≡C'));
  svg.appendChild(elSvg('line', { x1: 56, y1: legY - 3, x2: 68, y2: legY - 3, stroke: 'var(--base-a)', 'stroke-width': 1.8 }));
  svg.appendChild(elSvg('text', { x: 72, y: legY, 'font-size': 7.8, 'font-family': FONT_MONO, fill: 'var(--muted)' }, 'A=U'));
  svg.appendChild(elSvg('line', { x1: 98, y1: legY - 3, x2: 110, y2: legY - 3, stroke: 'var(--warn)', 'stroke-width': 1.6, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('text', { x: 114, y: legY, 'font-size': 7.8, 'font-family': FONT_MONO, fill: 'var(--muted)' }, 'G·U wobble · Modelo didático Nussinov (sem empilhamento Turner)'));
  hostEl.appendChild(svg);
  return svg;
}

/**
 * 2. Perfil de Adaptabilidade de Códons (CAI) Original vs Otimizado
 */
export function renderCaiProfileSvg(hostEl, optRes, weightsBefore = [], weightsAfter = []) {
  if (!hostEl) return null;
  hostEl.innerHTML = '';
  const W = 640;
  const H = 208;
  const svg = makeSvg(W, H, 'Perfil de adaptabilidade de códons CAI antes e depois da otimização');
  svg.appendChild(elSvg('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1 }));

  if (!optRes || !weightsBefore.length) {
    svg.appendChild(elSvg('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, 'Insira uma sequência codificante (CDS) para otimizar códons.'));
    hostEl.appendChild(svg);
    return svg;
  }

  const head = `CAI (${optRes.organism}): ${optRes.caiBefore.toFixed(3)} → ${optRes.caiAfter.toFixed(3)} · GC: ${optRes.gcBefore}% → ${optRes.gcAfter}% · Sítios removidos: ${optRes.sitesRemoved}`;
  svg.appendChild(elSvg('text', { x: 14, y: 20, 'font-size': 9.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, head));
  svg.appendChild(elSvg('text', { x: W - 14, y: 20, 'text-anchor': 'end', 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: optRes.proteinPreserved ? 'var(--success)' : 'var(--danger)' }, optRes.proteinPreserved ? 'Proteína 100% preservada ✓' : 'Divergência!'));

  const px0 = 42;
  const py0 = 36;
  const pw = W - 60;
  const ph = 128;
  svg.appendChild(elSvg('rect', { x: px0, y: py0, width: pw, height: ph, fill: 'var(--surface-alt)', stroke: 'var(--border)', 'stroke-width': 1 }));

  // Linhas horizontais de referência (w = 1.0, 0.5, 0.25)
  for (const [val, label] of [[1.0, '1.0'], [0.5, '0.5'], [0.25, '0.25']]) {
    const y = Number((py0 + (1 - val) * ph).toFixed(1));
    svg.appendChild(elSvg('line', { x1: px0, y1: y, x2: px0 + pw, y2: y, stroke: val === 0.25 ? 'var(--danger)' : 'var(--border)', 'stroke-dasharray': '3 3', opacity: val === 0.25 ? 0.55 : 0.7 }));
    svg.appendChild(elSvg('text', { x: px0 - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, label));
  }

  const n = weightsBefore.length;
  const xAt = (i) => Number((px0 + (n > 1 ? (i / (n - 1)) * pw : pw / 2)).toFixed(1));
  const yAt = (w) => Number((py0 + (1 - Math.max(0, Math.min(1, w))) * ph).toFixed(1));

  const ptsBefore = weightsBefore.map((w, i) => `${xAt(i)},${yAt(w)}`).join(' ');
  const ptsAfter = weightsAfter.map((w, i) => `${xAt(i)},${yAt(w)}`).join(' ');
  const defsCai = elSvg('defs', {});
  const gradCai = elSvg('linearGradient', { id: 'cai-area-grad', x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
  gradCai.appendChild(elSvg('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.26' }));
  gradCai.appendChild(elSvg('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0.02' }));
  defsCai.appendChild(gradCai);
  svg.appendChild(defsCai);
  if (n >= 2) {
    const areaPts = `${xAt(0)},${(py0 + ph).toFixed(1)} ${ptsAfter} ${xAt(n - 1)},${(py0 + ph).toFixed(1)}`;
    svg.appendChild(elSvg('polygon', { points: areaPts, fill: 'url(#cai-area-grad)' }));
  }
  svg.appendChild(elSvg('polyline', { points: ptsBefore, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }));
  svg.appendChild(elSvg('polyline', { points: ptsAfter, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.4 }));

  // Destaca códons raros originais (w < 0.25)
  weightsBefore.forEach((w, i) => {
    if (w < 0.25) {
      const c = elSvg('circle', { cx: xAt(i), cy: yAt(w), r: 3.4, fill: 'var(--danger)' });
      c.appendChild(elSvg('title', {}, `Códon raro #${i + 1}: w = ${w}`));
      svg.appendChild(c);
    }
  });

  const warnTxt = optRes.gcWarning ? ' · ⚠ GC extremo (<35% ou >65%)' : '';
  svg.appendChild(elSvg('text', { x: 14, y: H - 14, 'font-size': 8, 'font-family': FONT_MONO, fill: 'var(--muted)' }, `Tracejado: Original (pontos vermelhos = códons raros w<0.25) · Sólido: Otimizado${warnTxt}`));
  hostEl.appendChild(svg);
  return svg;
}

/**
 * 3. Mapa Circular de Plasmídeo Golden Gate (Type IIS)
 */
export function renderGoldenGatePlasmidSvg(hostEl, ggRes, parts = []) {
  if (!hostEl) return null;
  hostEl.innerHTML = '';
  const W = 640;
  const H = 248;
  const svg = makeSvg(W, H, 'Mapa circular de montagem Golden Gate Type IIS');
  svg.appendChild(elSvg('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1 }));

  if (!ggRes || !parts.length) {
    svg.appendChild(elSvg('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, 'Selecione um preset MoClo para simular montagem Golden Gate.'));
    hostEl.appendChild(svg);
    return svg;
  }

  const cx = 180;
  const cy = 128;
  const R = 74;
  const colors = ['var(--accent)', 'var(--base-u)', 'var(--strand-lead)', 'var(--warn)', 'var(--base-a)'];

  // Defs editoriais SnapGene/BioRender + régua interna de 4 ticks de pb
  const defsGg = elSvg('defs', {});
  defsGg.innerHTML = build3dDefs('gg3d');
  svg.appendChild(defsGg);
  svg.appendChild(elSvg('circle', { cx, cy, r: R, fill: 'none', stroke: 'var(--border)', 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('circle', { cx, cy, r: R - 14, fill: 'none', stroke: 'var(--border)', 'stroke-width': 0.8, 'stroke-dasharray': '2 3', opacity: 0.7 }));
  for (let t = 0; t < 4; t++) {
    const ta = -Math.PI / 2 + (t * Math.PI) / 2;
    const tx1 = Number((cx + (R - 18) * Math.cos(ta)).toFixed(1));
    const ty1 = Number((cy + (R - 18) * Math.sin(ta)).toFixed(1));
    const tx2 = Number((cx + (R - 12) * Math.cos(ta)).toFixed(1));
    const ty2 = Number((cy + (R - 12) * Math.sin(ta)).toFixed(1));
    svg.appendChild(elSvg('line', { x1: tx1, y1: ty1, x2: tx2, y2: ty2, stroke: 'var(--muted)', 'stroke-width': 1.1 }));
  }

  const totalLen = Math.max(1, parts.reduce((acc, p) => acc + (p.sequence?.length || 20), 0));
  let angle = -Math.PI / 2;

  parts.forEach((p, idx) => {
    const frac = (p.sequence?.length || 20) / totalLen;
    const sweep = Math.max(0.25, frac * Math.PI * 2);
    const a1 = angle + 0.06;
    const a2 = angle + sweep - 0.14;
    const aTip = angle + sweep - 0.04;
    const x1 = Number((cx + R * Math.cos(a1)).toFixed(1));
    const y1 = Number((cy + R * Math.sin(a1)).toFixed(1));
    const x2 = Number((cx + R * Math.cos(a2)).toFixed(1));
    const y2 = Number((cy + R * Math.sin(a2)).toFixed(1));
    const largeArc = (a2 - a1) > Math.PI ? 1 : 0;
    const col = colors[idx % colors.length];
    const arc = elSvg('path', {
      d: `M ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2}`,
      fill: 'none',
      stroke: col,
      'stroke-width': 11,
      'stroke-linecap': 'butt',
      filter: 'url(#gg3d-shadow)'
    });
    arc.appendChild(elSvg('title', {}, `${p.name} (${p.sequence?.length || 0} pb) · ${p.overhang5}→${p.overhang3}`));
    svg.appendChild(arc);

    // Ponta de seta direcional 5'→3' estilo SnapGene no sentido horário
    const tipX = Number((cx + R * Math.cos(aTip)).toFixed(1));
    const tipY = Number((cy + R * Math.sin(aTip)).toFixed(1));
    const outX = Number((cx + (R + 8.5) * Math.cos(a2)).toFixed(1));
    const outY = Number((cy + (R + 8.5) * Math.sin(a2)).toFixed(1));
    const inX = Number((cx + (R - 8.5) * Math.cos(a2)).toFixed(1));
    const inY = Number((cy + (R - 8.5) * Math.sin(a2)).toFixed(1));
    svg.appendChild(elSvg('polygon', { points: `${outX},${outY} ${tipX},${tipY} ${inX},${inY}`, fill: col }));

    // Símbolo dobrado de promotor na primeira peça (Promotor)
    if (idx === 0) {
      const pA = a1 + 0.04;
      const pBaseX = Number((cx + (R + 7) * Math.cos(pA)).toFixed(1));
      const pBaseY = Number((cy + (R + 7) * Math.sin(pA)).toFixed(1));
      const pTopX = Number((cx + (R + 16) * Math.cos(pA)).toFixed(1));
      const pTopY = Number((cy + (R + 16) * Math.sin(pA)).toFixed(1));
      const pEndX = Number((cx + (R + 16) * Math.cos(pA + 0.16)).toFixed(1));
      const pEndY = Number((cy + (R + 16) * Math.sin(pA + 0.16)).toFixed(1));
      svg.appendChild(elSvg('polyline', { points: `${pBaseX},${pBaseY} ${pTopX},${pTopY} ${pEndX},${pEndY}`, fill: 'none', stroke: col, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    }

    // Junção de overhang no fim da peça
    const j = ggRes.junctions?.[idx];
    const jx = Number((cx + (R + 22) * Math.cos(angle + sweep)).toFixed(1));
    const jy = Number((cy + (R + 22) * Math.sin(angle + sweep)).toFixed(1));
    const ok = j ? j.compatible : false;
    svg.appendChild(elSvg('rect', { x: jx - 17, y: jy - 8, width: 34, height: 15, rx: 4, fill: ok ? 'var(--surface-alt)' : 'var(--danger)', stroke: ok ? 'var(--success)' : 'var(--danger)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: jx, y: jy + 2.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: ok ? 'var(--fg)' : 'var(--on-danger)' }, p.overhang3 || '----'));
    angle += sweep;
  });

  // Centro do plasmídeo
  svg.appendChild(elSvg('text', { x: cx, y: cy - 6, 'text-anchor': 'middle', 'font-size': 10, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, `${ggRes.lengthBp} pb`));
  svg.appendChild(elSvg('text', { x: cx, y: cy + 9, 'text-anchor': 'middle', 'font-size': 8.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, `${ggRes.enzyme} · ${ggRes.partCount} peças`));
  svg.appendChild(elSvg('text', { x: cx, y: cy + 23, 'text-anchor': 'middle', 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: ggRes.valid ? 'var(--success)' : 'var(--danger)' }, ggRes.valid ? 'Circular ✓' : 'Falha ✕'));

  // Painel lateral de peças e diagnóstico
  const lx = 345;
  svg.appendChild(elSvg('text', { x: lx, y: 26, 'font-size': 10, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, 'Montagem Golden Gate (Type IIS)'));
  parts.slice(0, 5).forEach((p, idx) => {
    const y = 48 + idx * 24;
    svg.appendChild(elSvg('circle', { cx: lx + 5, cy: y - 3, r: 4.5, fill: colors[idx % colors.length] }));
    svg.appendChild(elSvg('text', { x: lx + 16, y, 'font-size': 8.5, 'font-family': FONT_MONO, fill: 'var(--fg)' }, `${p.name.slice(0, 22)} (${p.overhang5}→${p.overhang3})`));
  });

  const diagY = 182;
  const statusText = ggRes.valid
    ? 'Montagem circular cicatriz-livre válida!'
    : (ggRes.errors[0] || 'Erro na compatibilidade de overhangs ou sítio interno.').slice(0, 56);
  svg.appendChild(elSvg('rect', { x: lx, y: diagY - 14, width: W - lx - 16, height: 48, rx: 6, fill: 'var(--surface-alt)', stroke: ggRes.valid ? 'var(--success)' : 'var(--danger)', 'stroke-width': 1 }));
  svg.appendChild(elSvg('text', { x: lx + 8, y: diagY + 4, 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: ggRes.valid ? 'var(--success)' : 'var(--danger)' }, ggRes.valid ? 'Status: Aprovado ✓' : 'Status: Bloqueado ✕'));
  svg.appendChild(elSvg('text', { x: lx + 8, y: diagY + 20, 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--fg)' }, statusText));

  hostEl.appendChild(svg);
  return svg;
}

/**
 * 4. Trilha Espelhada WT × Mutante de Splicing por PWM (5'SS / 3'SS)
 */
export function renderSplicingTrackSvg(hostEl, spRes, seqLen = 40) {
  if (!hostEl) return null;
  hostEl.innerHTML = '';
  const W = 640;
  const H = 236;
  const svg = makeSvg(W, H, 'Trilha espelhada WT vs Mutante de sítios de splicing PWM');
  svg.appendChild(elSvg('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1 }));

  if (!spRes) {
    svg.appendChild(elSvg('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, 'Insira janelas WT e Mutante para analisar sítios de splicing.'));
    hostEl.appendChild(svg);
    return svg;
  }

  const L = Math.max(12, Number(seqLen) || 40);
  const x0 = 46;
  const x1 = W - 26;
  const midY = 118;
  const maxH = 72;
  const xAt = (pos) => Number((x0 + (Math.max(0, Math.min(L, pos)) / L) * (x1 - x0)).toFixed(1));

  // Cabeçalho
  const clsColor = spRes.classification === 'canonico_intacto' ? 'var(--success)'
    : (spRes.classification === 'sitio_criptico' ? 'var(--warn)' : 'var(--danger)');
  const deltaTxt = spRes.compared ? `ΔScore: ${spRes.deltaScore > 0 ? '+' : ''}${spRes.deltaScore}` : 'WT';
  svg.appendChild(elSvg('text', { x: 14, y: 20, 'font-size': 9.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, `Splicing PWM (5'SS / 3'SS) · ${deltaTxt}`));
  svg.appendChild(elSvg('text', { x: W - 14, y: 20, 'text-anchor': 'end', 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: clsColor }, spRes.classification));

  // Eixo central e limiar 60/78
  svg.appendChild(elSvg('line', { x1: x0, y1: midY, x2: x1, y2: midY, stroke: 'var(--fg)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: 14, y: midY - 30, 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--accent)' }, 'WT'));
  svg.appendChild(elSvg('text', { x: 14, y: midY + 38, 'font-size': 8.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--danger)' }, 'Mut'));

  const yThreshWt = Number((midY - (60 / 100) * maxH).toFixed(1));
  const yThreshMut = Number((midY + (60 / 100) * maxH).toFixed(1));
  svg.appendChild(elSvg('line', { x1: x0, y1: yThreshWt, x2: x1, y2: yThreshWt, stroke: 'var(--border)', 'stroke-dasharray': '3 3' }));
  svg.appendChild(elSvg('line', { x1: x0, y1: yThreshMut, x2: x1, y2: yThreshMut, stroke: 'var(--border)', 'stroke-dasharray': '3 3' }));

  // Pirulitos WT (para cima) / Mut (para baixo) com de-colisão horizontal gulosa (mín. 18 px)
  const placedTop = [];
  const placedBot = [];
  const drawLollipops = (list, kind, dir) => {
    const col = kind === '5ss' ? 'var(--accent)' : 'var(--strand-lead)';
    const placed = dir < 0 ? placedTop : placedBot;
    const sorted = (list || []).slice(0, 8).sort((a, b) => a.pos - b.pos);
    for (const item of sorted) {
      const x = xAt(item.pos);
      const h = (Math.max(5, Math.min(100, item.score)) / 100) * maxH;
      const yTip = Number((midY + dir * h).toFixed(1));
      svg.appendChild(elSvg('line', { x1: x, y1: midY, x2: x, y2: yTip, stroke: col, 'stroke-width': 2 }));
      const dot = elSvg('circle', { cx: x, cy: yTip, r: 4.5, fill: col });
      dot.appendChild(elSvg('title', {}, `${kind.toUpperCase()} pos ${item.pos}: ${item.score} (${item.seq})`));
      svg.appendChild(dot);
      let lblX = x;
      for (const prevX of placed) {
        if (Math.abs(lblX - prevX) < 18) lblX = prevX + 18;
      }
      lblX = Math.min(x1 - 8, Math.max(x0 + 8, lblX));
      placed.push(lblX);
      svg.appendChild(elSvg('text', { x: Number(lblX.toFixed(1)), y: dir < 0 ? yTip - 7 : yTip + 12, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': FONT_MONO, fill: col }, String(item.score)));
    }
  };
  drawLollipops(spRes.donors, '5ss', -1);
  drawLollipops(spRes.acceptors, '3ss', -1);

  if (spRes.compared) {
    drawLollipops(spRes.mutDonors, '5ss', 1);
    drawLollipops(spRes.mutAcceptors, '3ss', 1);
    // Destaca o principal evento pareado (perda ou ganho críptico)
    const topEv = spRes.pairedEvents?.[0];
    if (topEv && Math.abs(topEv.delta) >= 15) {
      const ex = xAt(topEv.pos);
      const badgeCol = topEv.delta < 0 ? 'var(--danger)' : 'var(--warn)';
      svg.appendChild(elSvg('line', { x1: ex, y1: midY - maxH - 4, x2: ex, y2: midY + maxH + 4, stroke: badgeCol, 'stroke-width': 1.4, 'stroke-dasharray': '4 2' }));
      svg.appendChild(elSvg('text', { x: Math.min(x1 - 24, Math.max(x0 + 24, ex)), y: midY + 4, 'text-anchor': 'middle', 'font-size': 8, 'font-family': FONT_MONO, 'font-weight': 700, fill: badgeCol }, `Δ${topEv.delta > 0 ? '+' : ''}${topEv.delta}`));
    }
  }

  // Branchpoints
  for (const bp of (spRes.branchpoints || []).slice(0, 4)) {
    const bx = xAt(bp.pos);
    svg.appendChild(elSvg('polygon', { points: `${bx},${midY - 5} ${bx + 4},${midY} ${bx},${midY + 5} ${bx - 4},${midY}`, fill: 'var(--base-u)' }));
  }

  const spLegY = H - 12;
  svg.appendChild(elSvg('circle', { cx: 18, cy: spLegY - 2.5, r: 3.5, fill: 'var(--accent)' }));
  svg.appendChild(elSvg('text', { x: 25, y: spLegY, 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, "5'SS"));
  svg.appendChild(elSvg('circle', { cx: 58, cy: spLegY - 2.5, r: 3.5, fill: 'var(--strand-lead)' }));
  svg.appendChild(elSvg('text', { x: 65, y: spLegY, 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, "3'SS"));
  svg.appendChild(elSvg('polygon', { points: `98,${spLegY - 6} 102,${spLegY - 2.5} 98,${spLegY + 1} 94,${spLegY - 2.5}`, fill: 'var(--base-u)' }));
  svg.appendChild(elSvg('text', { x: 106, y: spLegY, 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, 'Branchpoint · Modelo didático PWM U2 (não substitui SpliceAI/MaxEntScan)'));
  hostEl.appendChild(svg);
  return svg;
}

/**
 * 5. Conservação MSA (Entropia Shannon ponderada) + Termômetro ω = dN/dS (Nei-Gojobori)
 */
export function renderEvolutionMsaSvg(hostEl, { msa, dnds } = {}) {
  if (!hostEl) return null;
  hostEl.innerHTML = '';
  const W = 640;
  const H = 256;
  const svg = makeSvg(W, H, 'Conservação evolutiva MSA Shannon e seleção molecular dN/dS');
  svg.appendChild(elSvg('rect', { x: 0, y: 0, width: W, height: H, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1 }));

  // Faixa superior: Termômetro ω = dN/dS
  if (dnds) {
    const omegaTxt = dnds.omegaInfinite ? '∞ (dS = 0)' : dnds.omega.toFixed(3);
    svg.appendChild(elSvg('text', { x: 14, y: 20, 'font-size': 9.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, `dN/dS (Nei–Gojobori): ω = ${omegaTxt} · dN=${dnds.dN} · dS=${dnds.dS} (${dnds.selectionClass})`));
    const bx = 14;
    const by = 30;
    const bw = W - 28;
    const bh = 12;
    svg.appendChild(elSvg('rect', { x: bx, y: by, width: bw * 0.4, height: bh, rx: 3, fill: 'var(--accent)', opacity: 0.35 }));
    svg.appendChild(elSvg('rect', { x: bx + bw * 0.4, y: by, width: bw * 0.2, height: bh, fill: 'var(--muted)', opacity: 0.25 }));
    svg.appendChild(elSvg('rect', { x: bx + bw * 0.6, y: by, width: bw * 0.4, height: bh, rx: 3, fill: 'var(--danger)', opacity: 0.35 }));
    const clampedOmega = dnds.omegaInfinite ? 2.0 : Math.max(0, Math.min(2.0, dnds.omega));
    const mx = Number((bx + (clampedOmega / 2.0) * bw).toFixed(1));
    svg.appendChild(elSvg('polygon', { points: `${mx},${by - 3} ${mx - 5},${by + bh + 3} ${mx + 5},${by + bh + 3}`, fill: 'var(--fg)' }));
    svg.appendChild(elSvg('text', { x: bx, y: by + 24, 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--accent)' }, 'Purificadora (ω < 0,8)'));
    svg.appendChild(elSvg('text', { x: bx + bw * 0.5, y: by + 24, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, 'Neutra (≈1,0)'));
    svg.appendChild(elSvg('text', { x: bx + bw, y: by + 24, 'text-anchor': 'end', 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--danger)' }, 'Positiva (ω > 1,2)'));
  }

  // Faixa inferior: Conservação Shannon (bits) + Grade MSA compacta
  if (msa && msa.aligned?.length) {
    const maxCols = Math.min(54, msa.length);
    const lx = 96;
    const cw = (W - lx - 16) / Math.max(1, maxCols);
    const barBaseY = 114;
    const barMaxH = 38;
    const maxBits = Math.max(2, ...msa.bits.slice(0, maxCols));

    svg.appendChild(elSvg('text', { x: 14, y: 86, 'font-size': 8, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, 'Bits (Shannon)'));
    for (let c = 0; c < maxCols; c++) {
      const b = msa.bits[c] || 0;
      const h = Number(((b / maxBits) * barMaxH).toFixed(1));
      const col = b >= maxBits * 0.75 ? 'var(--accent)' : 'var(--warn)';
      svg.appendChild(elSvg('rect', { x: Number((lx + c * cw).toFixed(1)), y: Number((barBaseY - h).toFixed(1)), width: Math.max(2, Number((cw - 1.2).toFixed(1))), height: h, fill: col, opacity: 0.85 }));
    }

    const maxRows = Math.min(6, msa.aligned.length);
    for (let r = 0; r < maxRows; r++) {
      const ry = 132 + r * 17;
      svg.appendChild(elSvg('text', { x: 14, y: ry + 8, 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--fg)' }, String(msa.names[r] || '').slice(0, 12)));
      for (let c = 0; c < maxCols; c++) {
        const ch = msa.aligned[r][c] || '-';
        const cons = msa.consensus[c] || '-';
        const isDiff = ch !== cons;
        const rx = Number((lx + c * cw).toFixed(1));
        if (isDiff) {
          svg.appendChild(elSvg('rect', { x: rx, y: ry - 1, width: Math.max(3, Number((cw - 0.5).toFixed(1))), height: 12, rx: 1.5, fill: ch === '-' ? 'var(--muted)' : 'var(--danger)', opacity: 0.25 }));
        }
        if (cw >= 7.5) {
          svg.appendChild(elSvg('text', { x: Number((rx + cw / 2).toFixed(1)), y: ry + 8, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': FONT_MONO, 'font-weight': isDiff ? 700 : 400, fill: isDiff ? 'var(--danger)' : 'var(--fg)' }, ch));
        }
      }
    }
    svg.appendChild(elSvg('rect', { x: 14, y: H - 17, width: 8, height: 8, rx: 1.5, fill: 'var(--danger)', opacity: 0.72 }));
    svg.appendChild(elSvg('text', { x: 26, y: H - 10, 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, `Polimorfismos · MSA (${msa.names.length} seqs · ${msa.length} cols · Identidade média: ${msa.meanIdentityPct}%)`));
  }

  hostEl.appendChild(svg);
  return svg;
}
