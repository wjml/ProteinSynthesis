/**
 * assets/js/beta/visuals_labs.js
 * Visualizações gráficas SVG para os laboratórios da Bancada (Bloco 3):
 * - Cariótipo (Denver): Ideogramas cromossômicos SVG com centrômero p/q, bandamento G e del(5p)
 * - Não-Disjunção Meiótica: Fluxograma SVG (2n → Meiose I → Meiose II → Gametas/Zigotos)
 * - CRISPR-Cas9: Mapa SVG do locus-alvo (Protospacer 20nt, região Seed, DSB 3pb e PAM)
 * - Genética Mendeliana: Barras visuais de proporção fenotípica
 * - Genética Populacional: Eixos, grade e linha de referência no gráfico Monte Carlo
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function elSvg(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

/* ═══════════════════════════════════════════════════════════════
 * 1. CARIÓTIPO: IDEOGRAMAS SVG (CENTRÔMERO p/q + BANDAMENTO G)
 * ═══════════════════════════════════════════════════════════════ */
export function renderChromosomeSvg({ h = 40, pRatio = 0.34, isAnomaly = false, isSex = false, isDeletedP = false }) {
  const w = 16;
  const totalH = Math.max(22, h);
  const svg = elSvg('svg', {
    viewBox: `0 0 ${w} ${totalH + 4}`,
    width: w,
    height: totalH + 4,
    class: 'chrom-svg',
    'aria-hidden': 'true'
  });

  const accent = isAnomaly ? 'var(--danger)' : (isSex ? 'var(--base-u)' : 'var(--accent)');
  const bodyFill = isAnomaly ? 'var(--danger-soft)' : (isSex ? 'rgba(137,87,229,0.16)' : 'var(--surface)');
  const bandFill = isAnomaly ? 'var(--danger)' : (isSex ? 'var(--base-u)' : 'var(--muted)');

  const centroY = 2 + Math.round(totalH * pRatio);
  const pTop = isDeletedP ? 2 + Math.round((centroY - 2) * 0.58) : 2;
  const pH = Math.max(4, centroY - pTop - 1.5);
  const qTop = centroY + 1.5;
  const qH = Math.max(8, 2 + totalH - qTop);

  // Braço curto (p)
  svg.appendChild(elSvg('rect', {
    x: 3, y: pTop, width: 10, height: pH, rx: 4,
    fill: bodyFill, stroke: accent, 'stroke-width': 1.4
  }));
  // Marcador de deleção terminal 5p- (Cri-du-Chat)
  if (isDeletedP) {
    svg.appendChild(elSvg('rect', {
      x: 3, y: 2, width: 10, height: Math.max(4, pTop - 2), rx: 3,
      fill: 'none', stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '2 2'
    }));
  }

  // Constrição centromérica
  svg.appendChild(elSvg('ellipse', {
    cx: 8, cy: centroY, rx: 3.2, ry: 1.8,
    fill: accent
  }));

  // Braço longo (q)
  svg.appendChild(elSvg('rect', {
    x: 3, y: qTop, width: 10, height: qH, rx: 4,
    fill: bodyFill, stroke: accent, 'stroke-width': 1.4
  }));

  // Bandas G estilizadas nos braços p e q
  if (pH >= 9) {
    svg.appendChild(elSvg('rect', { x: 4, y: pTop + pH * 0.35, width: 8, height: 2.2, fill: bandFill, opacity: 0.45 }));
  }
  const qBands = totalH >= 42 ? [0.22, 0.5, 0.76] : [0.3, 0.68];
  qBands.forEach((frac) => {
    svg.appendChild(elSvg('rect', {
      x: 4, y: qTop + qH * frac, width: 8, height: 2.4,
      fill: bandFill, opacity: 0.45
    }));
  });

  return svg;
}

/* ═══════════════════════════════════════════════════════════════
 * 2. CARIÓTIPO: DIAGRAMA SVG DE NÃO-DISJUNÇÃO MEIÓTICA
 * ═══════════════════════════════════════════════════════════════ */
export function renderMeiosisSvg(host, phase, origin, sim) {
  if (!host) return;
  host.textContent = '';

  const svg = elSvg('svg', {
    viewBox: '0 0 600 156',
    role: 'img',
    'aria-label': `Diagrama de não-disjunção na ${phase} de origem ${origin}`
  });

  const isM1 = phase === 'meiosis1';
  const originLabel = origin === 'paternal' ? 'Espermatogênese (XY)' : 'Ovogênese (XX)';

  // Célula 2n
  svg.appendChild(elSvg('circle', { cx: 64, cy: 74, r: 28, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('text', { x: 64, y: 71, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, '2n'));
  svg.appendChild(elSvg('text', { x: 64, y: 86, 'text-anchor': 'middle', 'font-size': 8.5, fill: 'var(--muted)' }, originLabel.split(' ')[0]));

  // Setas 2n -> Meiose I
  svg.appendChild(elSvg('line', { x1: 94, y1: 64, x2: 178, y2: 40, stroke: isM1 ? 'var(--danger)' : 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('line', { x1: 94, y1: 84, x2: 178, y2: 108, stroke: isM1 ? 'var(--danger)' : 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('text', { x: 136, y: 20, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: isM1 ? 'var(--danger)' : 'var(--muted)' },
    isM1 ? '✕ Não-Disjunção M-I' : 'Meiose I Normal'));

  // Células pós-Meiose I
  const m1Labels = isM1 ? ['n + 1', 'n - 1'] : ['n', 'n'];
  [40, 108].forEach((cy, idx) => {
    const anom = isM1;
    svg.appendChild(elSvg('circle', {
      cx: 204, cy, r: 22,
      fill: anom ? 'var(--danger-soft)' : 'var(--surface)',
      stroke: anom ? 'var(--danger)' : 'var(--accent)', 'stroke-width': 1.8
    }));
    svg.appendChild(elSvg('text', {
      x: 204, y: cy + 4, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700,
      'font-family': 'IBM Plex Mono, monospace', fill: anom ? 'var(--danger)' : 'currentColor'
    }, m1Labels[idx]));
  });

  // Setas -> Meiose II
  const gYs = [22, 56, 92, 126];
  svg.appendChild(elSvg('line', { x1: 228, y1: 36, x2: 312, y2: gYs[0], stroke: 'var(--muted)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('line', { x1: 228, y1: 44, x2: 312, y2: gYs[1], stroke: 'var(--muted)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('line', { x1: 228, y1: 104, x2: 312, y2: gYs[2], stroke: !isM1 ? 'var(--danger)' : 'var(--muted)', 'stroke-width': !isM1 ? 2 : 1.5 }));
  svg.appendChild(elSvg('line', { x1: 228, y1: 112, x2: 312, y2: gYs[3], stroke: !isM1 ? 'var(--danger)' : 'var(--muted)', 'stroke-width': !isM1 ? 2 : 1.5 }));
  svg.appendChild(elSvg('text', { x: 272, y: 146, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: !isM1 ? 'var(--danger)' : 'var(--muted)' },
    !isM1 ? '✕ Não-Disjunção M-II' : 'Meiose II Normal'));

  // 4 Gametas finais com bastões cromossômicos ilustrativos
  (sim.gametes || []).forEach((gText, idx) => {
    const cy = gYs[idx];
    const isPlus = gText.includes('+1');
    const isMinus = gText.includes('-1');
    const stroke = isPlus ? 'var(--base-t)' : (isMinus ? 'var(--danger)' : 'var(--success)');
    svg.appendChild(elSvg('rect', {
      x: 316, y: cy - 13, width: 142, height: 26, rx: 13,
      fill: 'var(--surface)', stroke, 'stroke-width': 1.7,
      'stroke-dasharray': isMinus ? '4 2' : ''
    }));
    if (isPlus) {
      svg.appendChild(elSvg('rect', { x: 325, y: cy - 6, width: 3.5, height: 12, rx: 1.5, fill: stroke }));
      svg.appendChild(elSvg('rect', { x: 330, y: cy - 6, width: 3.5, height: 12, rx: 1.5, fill: stroke }));
    } else if (!isMinus) {
      svg.appendChild(elSvg('rect', { x: 327, y: cy - 6, width: 3.5, height: 12, rx: 1.5, fill: stroke }));
    } else {
      svg.appendChild(elSvg('circle', { cx: 329, cy, r: 4, fill: 'none', stroke, 'stroke-dasharray': '2 2' }));
    }
    svg.appendChild(elSvg('text', {
      x: 394, y: cy + 4, 'text-anchor': 'middle', 'font-size': 9.2, 'font-weight': 700,
      'font-family': 'IBM Plex Mono, monospace', fill: stroke
    }, gText));
  });

  // Painel de zigotos resultantes
  svg.appendChild(elSvg('rect', { x: 472, y: 16, width: 120, height: 118, rx: 10, fill: 'var(--accent-soft)', stroke: 'var(--accent-border)' }));
  svg.appendChild(elSvg('text', { x: 532, y: 34, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: 'var(--accent)' }, 'FECUNDAÇÃO (+n)'));
  const parts = String(sim.zygotes || '').split('·').map(s => s.trim());
  parts.forEach((p, idx) => {
    svg.appendChild(elSvg('text', {
      x: 532, y: 58 + idx * 22, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 600,
      fill: 'currentColor'
    }, p));
  });

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CRISPR-Cas9: MAPA VISUAL DO LOCUS, SEED, CORTE & PAM
 * ═══════════════════════════════════════════════════════════════ */
export function renderCrisprMap(host, dna, target) {
  if (!host) return;
  host.textContent = '';
  if (!dna || !target) {
    host.hidden = true;
    return;
  }
  host.hidden = false;

  const svg = elSvg('svg', {
    viewBox: '0 0 640 108',
    role: 'img',
    'aria-label': `Mapa do alvo CRISPR-Cas9 com PAM ${target.pam}`
  });

  const protoStart = Math.max(0, target.index);
  const protoEnd = Math.min(dna.length, target.index + 20);
  const pamEnd = Math.min(dna.length, protoEnd + 3);
  const totalLen = Math.max(1, dna.length);
  const mapX = (pos) => 24 + (pos / totalLen) * 592;

  // Barra da fita completa de DNA (fita não-alvo 5'→3' com Protospacer + PAM NGG à direita)
  svg.appendChild(elSvg('rect', { x: 24, y: 42, width: 592, height: 16, rx: 4, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 14, y: 54, 'text-anchor': 'end', 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)', 'font-weight': 700 }, "5'"));
  svg.appendChild(elSvg('text', { x: 622, y: 54, 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)', 'font-weight': 700 }, "3'"));

  // Protospacer (20 nt)
  const px1 = mapX(protoStart);
  const px2 = mapX(protoEnd);
  svg.appendChild(elSvg('rect', { x: px1, y: 40, width: Math.max(8, px2 - px1), height: 20, rx: 3, fill: 'rgba(37,99,235,0.20)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));

  // Região Seed (8 nt proximais ao PAM)
  const seedStart = Math.max(protoStart, protoEnd - 8);
  const sx1 = mapX(seedStart);
  svg.appendChild(elSvg('rect', { x: sx1, y: 40, width: Math.max(6, px2 - sx1), height: 20, rx: 2, fill: 'rgba(15,118,110,0.32)', stroke: 'var(--accent)', 'stroke-width': 1.5 }));

  // PAM (3 nt)
  const pamX1 = mapX(protoEnd);
  const pamX2 = mapX(pamEnd);
  svg.appendChild(elSvg('rect', { x: pamX1, y: 38, width: Math.max(8, pamX2 - pamX1), height: 24, rx: 3, fill: 'var(--base-t)' }));
  svg.appendChild(elSvg('text', { x: (pamX1 + pamX2) / 2, y: 26, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)' }, `PAM ${target.pam}`));

  // Corte Cas9 (3 pb antes do PAM)
  const cutX = mapX(target.cutPos);
  svg.appendChild(elSvg('line', { x1: cutX, y1: 26, x2: cutX, y2: 72, stroke: 'var(--danger)', 'stroke-width': 2, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('text', { x: cutX, y: 20, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: 'var(--danger)' }, '✂ DSB'));

  // Legenda detalhada abaixo
  svg.appendChild(elSvg('text', { x: 24, y: 88, 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' },
    `gRNA 20nt: ${target.protospacer} | Corte: nt ${target.cutPos} | GC: ${target.gc}% (Seed: ${target.seedGc}%) | Score: ${target.score}%`));

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 4. MENDEL: BARRAS DE PROPORÇÃO FENOTÍPICA
 * ═══════════════════════════════════════════════════════════════ */
const PHENO_COLORS = ['var(--accent)', 'var(--base-a)', 'var(--base-t)', 'var(--base-u)', 'var(--base-c)'];

export function renderPhenotypeBars(host, items = []) {
  if (!host) return;
  host.textContent = '';
  const total = items.reduce((acc, it) => acc + it.count, 0) || 1;
  items.forEach((it, idx) => {
    const pct = (it.count / total) * 100;
    const row = document.createElement('div');
    row.className = 'pheno-bar-row mono';
    const lbl = document.createElement('span');
    lbl.className = 'pheno-bar-lbl';
    lbl.textContent = it.label;
    const track = document.createElement('div');
    track.className = 'pheno-bar-track';
    const fill = document.createElement('div');
    fill.className = 'pheno-bar-fill';
    fill.style.width = `${pct.toFixed(1)}%`;
    fill.style.background = PHENO_COLORS[idx % PHENO_COLORS.length];
    track.appendChild(fill);
    const val = document.createElement('span');
    val.className = 'pheno-bar-val';
    val.textContent = `${it.count}/${total} (${pct.toFixed(1)}%)`;
    row.append(lbl, track, val);
    host.appendChild(row);
  });
}

/* ═══════════════════════════════════════════════════════════════
 * 5. POPULAÇÕES (HW): GRÁFICO DE DERIVA COM EIXOS E REFERÊNCIA
 * ═══════════════════════════════════════════════════════════════ */
export function renderDriftSvg(host, trajectories, p0) {
  if (!host) return;
  host.textContent = '';

  const W = 600;
  const H = 176;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Trajetórias de deriva genética e seleção em 50 gerações' });

  // Grade horizontal (0.0, 0.5, 1.0)
  [0, 0.5, 1].forEach((val) => {
    const y = padT + (1 - val) * plotH;
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, val.toFixed(1)));
  });

  // Linha de referência p0 inicial
  const p0Y = padT + (1 - p0) * plotH;
  svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: p0Y, y2: p0Y, stroke: 'var(--muted)', 'stroke-width': 1.2, 'stroke-dasharray': '4 4' }));

  // 5 réplicas Monte Carlo (mantém exatamente 5 <polyline>)
  const colors = ['var(--accent)', 'var(--base-a)', 'var(--base-t)', 'var(--base-u)', 'var(--danger)'];
  trajectories.forEach((series, idx) => {
    const denom = Math.max(1, series.length - 1);
    const pts = series.map((v, i) => `${(padL + (i / denom) * plotW).toFixed(1)},${(padT + (1 - v) * plotH).toFixed(1)}`).join(' ');
    svg.appendChild(elSvg('polyline', {
      fill: 'none',
      stroke: colors[idx % colors.length],
      'stroke-width': idx === 0 ? 2.6 : 1.7,
      'stroke-opacity': idx === 0 ? 0.95 : 0.72,
      points: pts
    }));
  });

  // Legenda compacta colorida (R1..R5) e eixo Y
  svg.appendChild(elSvg('text', { x: padL + 4, y: 11, 'font-size': 8.6, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, `p₀=${p0.toFixed(2)} (pontilhado) · Réplicas:`));
  colors.forEach((clr, idx) => {
    const lx = 264 + idx * 44;
    svg.appendChild(elSvg('circle', { cx: lx, cy: 8.5, r: 3.2, fill: clr }));
    svg.appendChild(elSvg('text', { x: lx + 6, y: 11, 'font-size': 8.4, fill: clr, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace' }, `R${idx + 1}`));
  });

  // Rótulos eixo X
  [0, 10, 20, 30, 40, 50].forEach((g) => {
    const x = padL + (g / 50) * plotW;
    svg.appendChild(elSvg('text', { x, y: H - 6, 'text-anchor': 'middle', 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `G${g}`));
  });

  host.appendChild(svg);
}
