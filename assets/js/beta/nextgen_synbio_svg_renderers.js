/**
 * assets/js/beta/nextgen_synbio_svg_renderers.js
 * Renderizadores SVG puros (zero-CDN, tokens CSS, font-size >= 7.5, exportáveis em PNG/SVG)
 * para Biologia Sintética (CAI + Plasmídeo Golden Gate) e Dobramento de RNA (Arc Plot Nussinov).
 */

import { elSvg } from './core/svg_export.js';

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
export function renderRnaFoldingSvg(hostEl, foldRes) {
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

  // Cabeçalho KPI
  const kpi = `ΔG estim.: ${deltaG} kcal/mol · Pareado: ${pairedPct}% · G≡C: ${gcPairs} · A=U: ${auPairs} · G·U: ${guPairs} · Grampos: ${hairpinCount}`;
  svg.appendChild(elSvg('text', { x: 14, y: 20, 'font-size': 9.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: 'var(--fg)' }, kpi));
  if (truncated) {
    svg.appendChild(elSvg('text', { x: W - 14, y: 20, 'text-anchor': 'end', 'font-size': 8, 'font-family': FONT_MONO, fill: 'var(--warn)' }, `truncado (${originalLen}→${n} nt)`));
  }

  const padL = 26;
  const padR = 26;
  const trackW = W - padL - padR;
  const step = n > 1 ? trackW / (n - 1) : 0;
  const baseY = 172;
  const maxArcH = 132;
  const xAt = (idx) => Number((padL + idx * step).toFixed(2));

  // Arcos semicirculares (zero cruzamentos garantido por Nussinov)
  for (const [i, j] of pairs) {
    const x1 = xAt(i);
    const x2 = xAt(j);
    const rx = Math.max(4, (x2 - x1) / 2);
    const ry = Math.min(maxArcH, rx * 0.85);
    const a = rna[i];
    const b = rna[j];
    const isGc = (a === 'G' && b === 'C') || (a === 'C' && b === 'G');
    const isGu = (a === 'G' && b === 'U') || (a === 'U' && b === 'G');
    const stroke = isGc ? 'var(--accent)' : (isGu ? 'var(--warn)' : 'var(--base-a)');
    const attrs = {
      d: `M ${x1} ${baseY - 8} A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${x2} ${baseY - 8}`,
      fill: 'none',
      stroke,
      'stroke-width': isGc ? 2.1 : (isGu ? 1.5 : 1.7),
      opacity: 0.9
    };
    if (isGu) attrs['stroke-dasharray'] = '3 2';
    const pathEl = elSvg('path', attrs);
    pathEl.appendChild(elSvg('title', {}, `Par ${a}${i + 1}${isGc ? '≡' : (isGu ? '·' : '=')}${b}${j + 1}`));
    svg.appendChild(pathEl);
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
    const color = base === 'G' ? 'var(--base-g)' : (base === 'C' ? 'var(--base-c)' : (base === 'A' ? 'var(--base-a)' : 'var(--base-u)'));
    if (showLetters) {
      svg.appendChild(elSvg('text', { x, y: baseY + 12, 'text-anchor': 'middle', 'font-size': 8, 'font-family': FONT_MONO, 'font-weight': 700, fill: color }, base));
      svg.appendChild(elSvg('text', { x, y: baseY + 24, 'text-anchor': 'middle', 'font-size': 8, 'font-family': FONT_MONO, fill: db === '.' ? 'var(--muted)' : 'var(--fg)' }, db));
    } else {
      svg.appendChild(elSvg('rect', { x: Number((x - 2).toFixed(1)), y: baseY + 4, width: 4, height: 6, rx: 1, fill: color }));
      if (i % 10 === 0 || i === n - 1) {
        svg.appendChild(elSvg('text', { x, y: baseY + 22, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': FONT_MONO, fill: 'var(--muted)' }, String(i + 1)));
      }
    }
  }

  // Legenda e nota didática
  svg.appendChild(elSvg('text', { x: 14, y: H - 14, 'font-size': 8, 'font-family': FONT_MONO, fill: 'var(--muted)' }, 'G≡C (sólido) · A=U (azul) · G·U wobble (tracejado) · Modelo didático Nussinov (sem empilhamento Turner completo)'));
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

  // Anel base
  svg.appendChild(elSvg('circle', { cx, cy, r: R, fill: 'none', stroke: 'var(--border)', 'stroke-width': 2 }));
  const totalLen = Math.max(1, parts.reduce((acc, p) => acc + (p.sequence?.length || 20), 0));
  let angle = -Math.PI / 2;

  parts.forEach((p, idx) => {
    const frac = (p.sequence?.length || 20) / totalLen;
    const sweep = Math.max(0.25, frac * Math.PI * 2);
    const a1 = angle + 0.05;
    const a2 = angle + sweep - 0.05;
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
      'stroke-linecap': 'round'
    });
    arc.appendChild(elSvg('title', {}, `${p.name} (${p.sequence?.length || 0} pb) · ${p.overhang5}→${p.overhang3}`));
    svg.appendChild(arc);

    // Junção de overhang no fim da peça
    const j = ggRes.junctions?.[idx];
    const jx = Number((cx + (R + 22) * Math.cos(angle + sweep)).toFixed(1));
    const jy = Number((cy + (R + 22) * Math.sin(angle + sweep)).toFixed(1));
    const ok = j ? j.compatible : false;
    svg.appendChild(elSvg('rect', { x: jx - 17, y: jy - 8, width: 34, height: 15, rx: 4, fill: ok ? 'var(--surface-alt)' : 'var(--danger)', stroke: ok ? 'var(--success)' : 'var(--danger)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: jx, y: jy + 2.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': FONT_MONO, 'font-weight': 700, fill: ok ? 'var(--fg)' : '#ffffff' }, p.overhang3 || '----'));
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
