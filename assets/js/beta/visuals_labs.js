/**
 * assets/js/beta/visuals_labs.js
 * Visualizações gráficas SVG para os laboratórios da Bancada (Bloco 3):
 * - Cariótipo (Denver): Ideogramas cromossômicos SVG com centrômero p/q, bandamento G e del(5p)
 * - Não-Disjunção Meiótica: Fluxograma SVG (2n → Meiose I → Meiose II → Gametas/Zigotos)
 * - CRISPR-Cas9: Mapa SVG do locus-alvo (Protospacer 20nt, região Seed, DSB 3pb e PAM)
 * - Genética Mendeliana: Barras visuais de proporção fenotípica
 * - Genética Populacional: Eixos, grade e linha de referência no gráfico Monte Carlo
 */

import { build3dDefs, emit3dCapsule, emit3dEnzymeBlob, emit3dChromatid } from './svg_3d_defs.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
let chromClipSeq = 0;

import { elSvg } from './core/svg_export.js';

/* ═══════════════════════════════════════════════════════════════
 * 1. CARIÓTIPO: IDEOGRAMAS SVG (CENTRÔMERO p/q + BANDAMENTO G)
 * ═══════════════════════════════════════════════════════════════ */
// Padrões determinísticos de bandamento G (Giemsa) para TODOS os 24 cromossomos humanos (ISCN 400 bandas)
const CHROM_GBANDS = {
  1: { p: [[0.18, 0.14, 0.55], [0.48, 0.16, 0.72], [0.76, 0.12, 0.48]], q: [[0.14, 0.14, 0.65], [0.38, 0.15, 0.52], [0.62, 0.16, 0.76], [0.84, 0.1, 0.55]] },
  2: { p: [[0.24, 0.16, 0.62], [0.64, 0.14, 0.55]], q: [[0.16, 0.12, 0.58], [0.42, 0.16, 0.72], [0.68, 0.14, 0.62]] },
  3: { p: [[0.26, 0.18, 0.65], [0.66, 0.14, 0.52]], q: [[0.2, 0.16, 0.7], [0.54, 0.18, 0.6], [0.8, 0.1, 0.5]] },
  4: { p: [[0.35, 0.24, 0.6]], q: [[0.18, 0.14, 0.68], [0.46, 0.18, 0.75], [0.74, 0.14, 0.55]] },
  5: { p: [[0.32, 0.24, 0.62]], q: [[0.2, 0.15, 0.66], [0.5, 0.16, 0.72], [0.78, 0.12, 0.55]] },
  6: { p: [[0.22, 0.18, 0.6], [0.62, 0.16, 0.52]], q: [[0.18, 0.16, 0.7], [0.52, 0.18, 0.65], [0.8, 0.12, 0.55]] },
  7: { p: [[0.28, 0.2, 0.66], [0.66, 0.14, 0.5]], q: [[0.2, 0.16, 0.62], [0.5, 0.18, 0.74], [0.78, 0.12, 0.52]] },
  8: { p: [[0.3, 0.22, 0.58]], q: [[0.16, 0.16, 0.64], [0.48, 0.18, 0.72], [0.76, 0.14, 0.56]] },
  9: { p: [[0.34, 0.22, 0.58]], q: [[0.12, 0.18, 0.78], [0.48, 0.16, 0.6], [0.76, 0.12, 0.5]] },
  10: { p: [[0.32, 0.2, 0.6]], q: [[0.2, 0.16, 0.68], [0.54, 0.18, 0.64], [0.8, 0.1, 0.52]] },
  11: { p: [[0.26, 0.22, 0.68]], q: [[0.18, 0.18, 0.74], [0.52, 0.16, 0.58], [0.78, 0.12, 0.5]] },
  12: { p: [[0.34, 0.22, 0.56]], q: [[0.22, 0.16, 0.62], [0.56, 0.18, 0.72], [0.82, 0.1, 0.5]] },
  13: { p: [], q: [[0.18, 0.16, 0.72], [0.48, 0.18, 0.78], [0.78, 0.12, 0.55]] },
  14: { p: [], q: [[0.22, 0.16, 0.68], [0.54, 0.18, 0.74], [0.8, 0.1, 0.52]] },
  15: { p: [], q: [[0.2, 0.18, 0.7], [0.56, 0.16, 0.64]] },
  16: { p: [[0.36, 0.24, 0.58]], q: [[0.16, 0.22, 0.78], [0.64, 0.18, 0.58]] },
  17: { p: [[0.32, 0.24, 0.62]], q: [[0.24, 0.18, 0.64], [0.62, 0.2, 0.7]] },
  18: { p: [[0.36, 0.24, 0.55]], q: [[0.24, 0.18, 0.74], [0.62, 0.2, 0.68]] },
  19: { p: [[0.38, 0.22, 0.54]], q: [[0.3, 0.24, 0.62]] },
  20: { p: [[0.34, 0.24, 0.62]], q: [[0.34, 0.22, 0.58]] },
  21: { p: [], q: [[0.26, 0.24, 0.74], [0.68, 0.18, 0.55]] },
  22: { p: [], q: [[0.28, 0.22, 0.68], [0.66, 0.16, 0.52]] },
  X: { p: [[0.3, 0.24, 0.72]], q: [[0.22, 0.18, 0.74], [0.56, 0.16, 0.62], [0.8, 0.12, 0.55]] },
  Y: { p: [[0.35, 0.22, 0.5]], q: [[0.22, 0.18, 0.55], [0.54, 0.34, 0.82]] }
};

// Escala proporcional em Mb (garantindo chr 1 > chr 2 > chr 3 e chr 21 < chr 22)
const CHROM_MB_SCALE = {
  1: 1.0, 2: 0.96, 3: 0.88, 4: 0.98, 5: 0.94, 6: 1.04, 7: 0.98, 8: 0.93, 9: 0.90, 10: 0.88,
  11: 0.87, 12: 0.85, 13: 1.0, 14: 0.95, 15: 0.91, 16: 1.0, 17: 0.94, 18: 0.90, 19: 1.0, 20: 0.96,
  21: 0.90, 22: 1.02, X: 1.0, Y: 1.0
};

export function renderChromosomeSvg({
  h = 40,
  pRatio = 0.34,
  pairNum = null,
  isAnomaly = false,
  isSex = false,
  isDeletedP = false,
  isTranslocated = false,
  translocMode = '',
  isAcrocentric = false,
  isRobFusion = false
}) {
  const w = 16;
  const mbScale = (pairNum && CHROM_MB_SCALE[pairNum]) || 1;
  const baseH = Math.round(h * mbScale);
  const adjH = translocMode === 'longer' ? Math.round(baseH * 1.18) : (translocMode === 'shorter' ? Math.max(18, Math.round(baseH * 0.72)) : baseH);
  const totalH = Math.max(18, isRobFusion ? Math.max(46, Math.round(baseH * 1.38)) : adjH);
  const svg = elSvg('svg', {
    viewBox: `0 0 ${w} ${totalH + 6}`,
    width: w,
    height: totalH + 6,
    class: 'chrom-svg',
    'aria-hidden': 'true'
  });

  const accent = isAnomaly ? 'var(--danger)' : (isSex ? 'var(--base-u)' : 'var(--karyo-auto)');
  const bandFill = `color-mix(in srgb, ${accent} 48%, var(--karyo-band-dark))`;
  const clipUid = `chr${++chromClipSeq}`;
  const gradUid = `kch3d-cyl-${clipUid}`;

  const topPad = isAcrocentric && !isRobFusion ? 5 : 2;
  const gSpec = (pairNum && CHROM_GBANDS[pairNum]) || {
    p: totalH >= 28 ? [[0.35, 0.24, 0.58]] : [],
    q: totalH >= 42 ? [[0.2, 0.14, 0.62], [0.48, 0.16, 0.72], [0.76, 0.12, 0.52]] : [[0.26, 0.18, 0.65], [0.64, 0.16, 0.55]]
  };
  const bandsP = isRobFusion ? CHROM_GBANDS[21].q.map(([pos, sz, op]) => [1 - pos - sz, sz, op]) : gSpec.p;

  const parts = [
    `<defs><linearGradient id="${gradUid}" x1="0%" y1="0%" x2="100%" y2="0%">` +
    `<stop offset="0%" stop-color="color-mix(in srgb, ${accent} 44%, var(--karyo-body-mid))"/>` +
    `<stop offset="32%" stop-color="color-mix(in srgb, ${accent} 24%, var(--karyo-body-hi))"/>` +
    `<stop offset="100%" stop-color="color-mix(in srgb, ${accent} 58%, var(--karyo-body-lo))"/>` +
    `</linearGradient></defs>`
  ];
  if (isAcrocentric && !isRobFusion) {
    parts.push(
      `<line x1="8" y1="2.8" x2="8" y2="${topPad}" stroke="${accent}" stroke-width="1.2"/>`,
      `<circle cx="8" cy="2.1" r="1.6" fill="${accent}"/>`
    );
  }
  emit3dChromatid(parts, {
    x: 3,
    y: topPad,
    width: 10,
    height: totalH - topPad + 2,
    pRatio: isRobFusion ? 0.36 : pRatio,
    bodyFill: `url(#${gradUid})`,
    accent,
    bandFill,
    bandsP,
    bandsQ: gSpec.q,
    clipId: clipUid,
    isDeletedP,
    isRobFusion,
    isTranslocated,
    translocMode
  });
  svg.innerHTML = parts.join('');
  return svg;
}

export function renderKaryotypePreviewPairs(container, cond, denverGroups, scale = 0.78) {
  if (!container || !cond) return;
  const pairsToShow = cond.translocPairs
    ? (cond.robFusion ? [5, 14, 18, 21] : [5, ...cond.translocPairs, 21]).filter((v, idx, arr) => arr.indexOf(v) === idx)
    : [5, 13, 18, 21];

  pairsToShow.forEach((pairNum) => {
    const grp = denverGroups.find(g => g.pairs.includes(pairNum)) || denverGroups[2];
    const h = Math.round(grp.h * scale);
    const isAcro = grp.group === 'D' || grp.group === 'G';
    const isRob14 = Boolean(cond.robFusion && pairNum === cond.robFusion[0]);
    const isRob21 = Boolean(cond.robFusion && pairNum === cond.robFusion[1]);
    const isTrans = Boolean(!cond.robFusion && cond.translocPairs && cond.translocPairs.includes(pairNum));
    const isDel = cond.delPair === pairNum;
    const count = cond.extra === pairNum ? 3 : (isRob21 ? 1 : 2);

    const box = document.createElement('div');
    box.className = 'karyo-pair';
    const chroms = document.createElement('div');
    chroms.className = 'karyo-chroms';
    for (let c = 0; c < count; c++) {
      const robFusion = isRob14 && c === 1;
      const transFlag = isTrans && c === 1;
      chroms.appendChild(renderChromosomeSvg({
        h,
        pRatio: grp.pRatio,
        pairNum,
        isAcrocentric: isAcro,
        isAnomaly: count === 3 || isRob21 || robFusion || transFlag || (isDel && c === 1),
        isDeletedP: isDel && c === 1,
        isTranslocated: transFlag,
        translocMode: transFlag ? (pairNum === 9 ? 'longer' : 'shorter') : '',
        isRobFusion: robFusion
      }));
    }
    const lbl = document.createElement('span');
    lbl.className = 'mono';
    lbl.textContent = isRob14 ? 'Par 14 + der(14;21)' : (isTrans ? (pairNum === 9 ? 'Par 9 / der(9)' : 'Par 22 / der(22)') : `Par ${pairNum}`);
    box.append(chroms, lbl);
    container.appendChild(box);
  });

  const sexBox = document.createElement('div');
  sexBox.className = 'karyo-pair';
  const sexChroms = document.createElement('div');
  sexChroms.className = 'karyo-chroms';
  (cond.sex || ['X', 'Y']).forEach((s) => {
    sexChroms.appendChild(renderChromosomeSvg({
      h: Math.round((s === 'X' ? 42 : 22) * scale),
      pRatio: s === 'X' ? 0.36 : 0.22,
      pairNum: s,
      isSex: true,
      isAnomaly: (cond.sex || []).length !== 2
    }));
  });
  const sLbl = document.createElement('span');
  sLbl.className = 'mono';
  sLbl.textContent = (cond.sex || ['X', 'Y']).join('');
  sexBox.append(sexChroms, sLbl);
  container.appendChild(sexBox);
}

/* ═══════════════════════════════════════════════════════════════
 * 2. CARIÓTIPO: DIAGRAMA SVG DE NÃO-DISJUNÇÃO MEIÓTICA
 * ═══════════════════════════════════════════════════════════════ */
export function renderMeiosisSvg(host, phase, origin, sim) {
  if (!host) return;
  host.textContent = '';

  const svg = elSvg('svg', {
    viewBox: '0 0 656 184',
    role: 'img',
    'aria-label': `Diagrama de não-disjunção na ${phase} de origem ${origin}`
  });
  const meiDefs = elSvg('defs', {});
  meiDefs.innerHTML =
    '<radialGradient id="mei3d-rad-accent" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="color-mix(in srgb, var(--accent) 18%, var(--surface))"/><stop offset="100%" stop-color="color-mix(in srgb, var(--accent) 34%, var(--surface))"/></radialGradient>' +
    '<radialGradient id="mei3d-rad-danger" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="color-mix(in srgb, var(--danger) 16%, var(--surface))"/><stop offset="100%" stop-color="color-mix(in srgb, var(--danger) 32%, var(--surface))"/></radialGradient>' +
    '<filter id="mei3d-shadow" x="-15%" y="-15%" width="130%" height="130%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="var(--svg-shade-lo, #090d16)" flood-opacity="0.22"/></filter>';
  svg.appendChild(meiDefs);

  const isM1 = phase === 'meiosis1';
  const isOogenesis = origin === 'maternal';
  const originLabel = origin === 'paternal' ? 'Espermatogênese (XY)' : 'Ovogênese (XX)';

  svg.appendChild(elSvg('circle', { cx: 56, cy: 78, r: 30, fill: 'url(#mei3d-rad-accent)', stroke: 'var(--accent)', 'stroke-width': 2.2, filter: 'url(#mei3d-shadow)' }));
  svg.appendChild(elSvg('path', { d: 'M 36 66 A 22 22 0 0 1 66 53', fill: 'none', stroke: 'var(--svg-spec-hi, #ffffff)', 'stroke-width': 2.0, 'stroke-linecap': 'round', opacity: 0.34 }));
  svg.appendChild(elSvg('line', { x1: 45, y1: 62, x2: 51, y2: 74, stroke: 'var(--accent)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
  svg.appendChild(elSvg('line', { x1: 51, y1: 62, x2: 45, y2: 74, stroke: 'var(--accent)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
  svg.appendChild(elSvg('line', { x1: 61, y1: isOogenesis ? 62 : 66, x2: 67, y2: 74, stroke: 'var(--base-t)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
  svg.appendChild(elSvg('line', { x1: 67, y1: isOogenesis ? 62 : 66, x2: 61, y2: 74, stroke: 'var(--base-t)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
  svg.appendChild(elSvg('text', { x: 56, y: 92, 'text-anchor': 'middle', 'font-size': 9.4, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'currentColor' },
    isOogenesis ? '2n (XX)' : '2n (XY)'));
  svg.appendChild(elSvg('text', { x: 56, y: 121, 'text-anchor': 'middle', 'font-size': 8.0, fill: 'var(--muted)' }, originLabel.split(' ')[0]));

  svg.appendChild(elSvg('line', { x1: 88, y1: 68, x2: 168, y2: 44, stroke: isM1 ? 'var(--danger)' : 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('line', { x1: 88, y1: 88, x2: 168, y2: 112, stroke: isM1 ? 'var(--danger)' : 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('text', { x: 128, y: 20, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 700, fill: isM1 ? 'var(--danger)' : 'var(--muted)' },
    isM1 ? '✕ Não-Disjunção M-I' : 'Meiose I Normal'));

  const m1Labels = isM1 ? ['n + 1', 'n − 1'] : (isOogenesis ? ['n (Ov. II)', 'n (1º CP)'] : ['n (X)', 'n (Y)']);
  [44, 112].forEach((cy, idx) => {
    const anom = isM1;
    const strokeClr = anom ? 'var(--danger)' : (idx === 0 ? 'var(--accent)' : 'var(--base-t)');
    const rad = isOogenesis && idx === 1 ? 16 : 22;
    svg.appendChild(elSvg('circle', {
      cx: 194, cy, r: rad,
      fill: anom ? 'url(#mei3d-rad-danger)' : 'url(#mei3d-rad-accent)',
      stroke: strokeClr, 'stroke-width': 1.8, filter: 'url(#mei3d-shadow)'
    }));
    svg.appendChild(elSvg('path', { d: `M ${194 - rad * 0.58} ${cy - rad * 0.34} A ${rad * 0.72} ${rad * 0.72} 0 0 1 ${194 + rad * 0.28} ${cy - rad * 0.68}`, fill: 'none', stroke: 'var(--svg-spec-hi, #ffffff)', 'stroke-width': 1.5, 'stroke-linecap': 'round', opacity: 0.34 }));
    const dyads = isM1 ? (idx === 0 ? [-7, 7] : []) : [0];
    dyads.forEach((dx, dIdx) => {
      const dc = isM1 ? (dIdx === 0 ? 'var(--accent)' : 'var(--base-t)') : strokeClr;
      svg.appendChild(elSvg('line', { x1: 194 + dx - 3, y1: cy - 11, x2: 194 + dx + 3, y2: cy - 2, stroke: dc, 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
      svg.appendChild(elSvg('line', { x1: 194 + dx + 3, y1: cy - 11, x2: 194 + dx - 3, y2: cy - 2, stroke: dc, 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
    });
    svg.appendChild(elSvg('text', {
      x: 194, y: cy + 10, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700,
      'font-family': 'var(--font-mono)', fill: anom ? 'var(--danger)' : 'currentColor'
    }, m1Labels[idx]));
  });

  const errUpperM2 = !isM1 && isOogenesis;
  const gYs = [24, 60, 96, 132];
  svg.appendChild(elSvg('line', { x1: 218, y1: 40, x2: 294, y2: gYs[0], stroke: errUpperM2 ? 'var(--danger)' : 'var(--muted)', 'stroke-width': errUpperM2 ? 2 : 1.5 }));
  svg.appendChild(elSvg('line', { x1: 218, y1: 48, x2: 294, y2: gYs[1], stroke: errUpperM2 ? 'var(--danger)' : 'var(--muted)', 'stroke-width': errUpperM2 ? 2 : 1.5 }));
  svg.appendChild(elSvg('line', { x1: 218, y1: 108, x2: 294, y2: gYs[2], stroke: !isM1 && !isOogenesis ? 'var(--danger)' : 'var(--muted)', 'stroke-width': !isM1 && !isOogenesis ? 2 : 1.5 }));
  svg.appendChild(elSvg('line', { x1: 218, y1: 116, x2: 294, y2: gYs[3], stroke: !isM1 && !isOogenesis ? 'var(--danger)' : 'var(--muted)', 'stroke-width': !isM1 && !isOogenesis ? 2 : 1.5 }));
  svg.appendChild(elSvg('text', { x: 256, y: 156, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 700, fill: !isM1 ? 'var(--danger)' : 'var(--muted)' },
    !isM1 ? '✕ Não-Disjunção M-II' : 'Meiose II Normal'));

  const rawGametes = sim.gametes || [];
  const orderedGametes = errUpperM2 && rawGametes.length === 4
    ? [rawGametes[2], rawGametes[3], rawGametes[0], rawGametes[1]]
    : rawGametes;

  orderedGametes.forEach((gText, idx) => {
    const cy = gYs[idx];
    const isPlus = /\+\s*1/.test(gText);
    const isMinus = /[-−]\s*1/.test(gText);
    const stroke = isPlus ? 'var(--base-t)' : (isMinus ? 'var(--danger)' : 'var(--success)');
    const isPolar = isOogenesis && idx > 0;
    const boxH = isPolar ? 21 : 26;
    svg.appendChild(elSvg('rect', {
      x: 296, y: cy - boxH / 2, width: 174, height: boxH, rx: boxH / 2,
      fill: isMinus ? 'var(--danger-soft)' : 'var(--surface)', stroke, 'stroke-width': isMinus ? 2.0 : (isPolar ? 1.3 : 1.9),
      'stroke-dasharray': isMinus ? '4 2' : (isPolar ? '3 2' : ''),
      opacity: isPolar ? 0.85 : 1
    }));
    if (isPlus) {
      svg.appendChild(elSvg('rect', { x: 304, y: cy - 5.5, width: 3.5, height: 11, rx: 1.5, fill: stroke }));
      svg.appendChild(elSvg('rect', { x: 309, y: cy - 5.5, width: 3.5, height: 11, rx: 1.5, fill: stroke }));
    } else if (!isMinus) {
      svg.appendChild(elSvg('rect', { x: 306, y: cy - 5.5, width: 3.5, height: 11, rx: 1.5, fill: stroke }));
    } else {
      svg.appendChild(elSvg('circle', { cx: 308, cy, r: 4.2, fill: 'none', stroke, 'stroke-width': 1.4, 'stroke-dasharray': '2 2' }));
    }
    svg.appendChild(elSvg('text', {
      x: 318, y: cy + 3.0, 'text-anchor': 'start', 'font-size': 7.8, 'font-weight': 700,
      'font-family': 'var(--font-mono)', fill: 'var(--fg)'
    }, isOogenesis ? (idx === 0 ? `${gText} ★` : `${gText} (CP)`) : gText));
  });
  if (isOogenesis) {
    svg.appendChild(elSvg('text', { x: 382, y: 173, 'text-anchor': 'middle', 'font-size': 7.5, fill: 'var(--muted)' },
      '★ Ovócito maduro (citocinese assimétrica) · (CP) Corpúsculos polares menores'));
  }

  svg.appendChild(elSvg('rect', { x: 480, y: 14, width: 168, height: 144, rx: 10, fill: 'var(--accent-soft)', stroke: 'var(--accent-border)' }));
  svg.appendChild(elSvg('text', { x: 564, y: 31, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, 'FECUNDAÇÃO (+n)'));
  const rawParts = String(sim.zygotes || '').split('·').map(s => s.trim()).filter(Boolean);
  const wrappedLines = [];
  rawParts.forEach((seg) => {
    const words = seg.split(/\s+/);
    let cur = '';
    words.forEach((w) => {
      if ((cur + ' ' + w).trim().length > 26 && cur) {
        wrappedLines.push(cur);
        cur = w;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    });
    if (cur) wrappedLines.push(cur);
  });
  wrappedLines.slice(0, 8).forEach((line, idx) => {
    svg.appendChild(elSvg('text', {
      x: 564, y: 48 + idx * 13.5, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 600,
      fill: 'currentColor'
    }, line));
  });

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 3. CRISPR-Cas9: MAPA VISUAL DO LOCUS, SEED, CORTE & PAM
 * ═══════════════════════════════════════════════════════════════ */
export function renderCrisprMap(host, dna, target, opts = {}) {
  if (!host) return;
  host.textContent = '';
  if (!opts.keepHidden) host.hidden = false;
  if (!dna || !target) {
    const isC12 = opts.nuclease === 'cas12a';
    // Ilustração esquemática inicial 3D (SpCas9 bilobada ou LbCas12a) antes da varredura
    const svgEmpty = elSvg('svg', {
      viewBox: '0 0 640 132',
      role: 'img',
      'aria-label': isC12
        ? 'Esquema inicial CRISPR-LbCas12a: nuclease, crRNA 20 nt e sítio PAM TTTV'
        : 'Esquema inicial CRISPR-Cas9: complexo ribonucleoproteico SpCas9, gRNA 20 nt e sítio PAM NGG'
    });
    const parts = [`<defs>${build3dDefs('cr3d')}</defs>`];
    parts.push(`<rect x="4" y="4" width="632" height="124" rx="10" fill="var(--bg)" stroke="var(--border)"/>`);
    emit3dEnzymeBlob(parts, {
      cx: 320, cy: 64, rx: 168, ry: 46, bilobed: true,
      fill: isC12 ? 'url(#cr3d-rad-u)' : 'url(#cr3d-rad-accent)', stroke: isC12 ? 'var(--base-u)' : 'var(--accent)', strokeWidth: 1.6,
      shadowFilter: 'url(#cr3d-shadow)'
    });
    parts.push(
      `<rect x="28" y="52" width="584" height="9" rx="3" fill="var(--surface-alt)" stroke="var(--border)"/>`,
      `<rect x="28" y="68" width="584" height="9" rx="3" fill="var(--surface-alt)" stroke="var(--border)"/>`,
      `<path d="M 184 52 Q 290 36 396 52" fill="none" stroke="var(--base-u)" stroke-width="2.1" stroke-dasharray="4 2"/>`
    );
    emit3dCapsule(parts, {
      x: isC12 ? 248 : 184, y: 50, width: 212, height: 14, rx: 4,
      fill: 'url(#cr3d-cap-lead)', stroke: 'var(--base-a)', strokeWidth: 1.2,
      label: isC12 ? 'crRNA Protospacer (20 nt · Seed 5\')' : 'gRNA Protospacer (20 nt · Seed 8 nt)', ink: 'var(--on-base-a)', fontSize: 7.5
    });
    emit3dCapsule(parts, {
      x: isC12 ? 176 : 400, y: 49, width: 68, height: 16, rx: 4,
      fill: 'var(--base-t)', stroke: 'var(--surface)', strokeWidth: 1.1,
      label: isC12 ? 'PAM TTTV' : 'PAM NGG', ink: 'var(--on-base-t)', fontSize: 7.5
    });
    parts.push(
      `<line x1="${isC12 ? 430 : 364}" y1="30" x2="${isC12 ? 430 : 364}" y2="86" stroke="var(--danger)" stroke-width="2" stroke-dasharray="3 2"/>`,
      `<text x="${isC12 ? 430 : 364}" y="16" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)" stroke="var(--surface)" stroke-width="3" paint-order="stroke">${isC12 ? "5'-overhang (+18/+23)" : 'DSB (−3 pb)'}</text>`,
      `<text x="320" y="114" text-anchor="middle" font-size="8.4" font-family="var(--font-mono)" fill="var(--muted)">Carregue uma sequência (≥24 nt) e clique em "Buscar Sítios PAM" para mapear alvos reais SpCas9/Cas12a.</text>`
    );
    svgEmpty.innerHTML = parts.join('');
    host.appendChild(svgEmpty);
    return;
  }

  const svg = elSvg('svg', {
    viewBox: '0 0 640 202',
    role: 'img',
    'aria-label': `Mapa do alvo CRISPR-${target.nuclease === 'cas12a' ? 'Cas12a' : 'Cas9'} com PAM ${target.pam}`
  });
  const crDefs = elSvg('defs');
  crDefs.innerHTML = build3dDefs('cr3d');
  svg.appendChild(crDefs);

  const isCas12a = target.nuclease === 'cas12a';
  const isRev = target.strand === '-';
  const pamLen = (target.pam || '').length || 3;
  const protoStart = Math.max(0, target.index);
  const protoEnd = Math.min(dna.length, target.index + 20);
  const pamStart = isCas12a
    ? (isRev ? Math.min(dna.length, protoEnd) : Math.max(0, protoStart - pamLen))
    : (isRev ? Math.max(0, protoStart - pamLen) : Math.min(dna.length, protoEnd));
  const pamEnd = Math.min(dna.length, pamStart + pamLen);
  const totalLen = Math.max(1, dna.length);
  const mapX = (pos) => 24 + (pos / totalLen) * 592;

  // Silhueta 3D bilobada da nuclease (REC + NUC com domínios RuvC/HNH envolvendo o R-loop)
  const px1 = mapX(protoStart);
  const px2 = mapX(protoEnd);
  const pamX1 = mapX(pamStart);
  const pamX2 = mapX(pamEnd);
  const envL = Math.max(20, Math.min(px1, pamX1) - 18);
  const envR = Math.min(620, Math.max(px2, pamX2) + 18);
  const envMid = (envL + envR) / 2;
  const envW = Math.max(70, envR - envL);
  const blobG = elSvg('g');
  const blobParts = [];
  emit3dEnzymeBlob(blobParts, {
    cx: envMid, cy: 61, rx: envW / 2, ry: 31, bilobed: true,
    fill: isCas12a ? 'url(#cr3d-rad-u)' : 'url(#cr3d-rad-accent)',
    stroke: isCas12a ? 'var(--base-u)' : 'var(--accent)', strokeWidth: 1.5,
    shadowFilter: 'url(#cr3d-shadow)'
  });
  blobG.innerHTML = blobParts.join('');
  svg.appendChild(blobG);
  const nucLblX = Math.max(88, Math.min(552, envMid));
  svg.appendChild(elSvg('text', {
    x: nucLblX.toFixed(1), y: 106, 'text-anchor': 'middle',
    'font-size': 8, 'font-weight': 700, 'font-family': 'var(--font-mono)',
    fill: isCas12a ? 'var(--base-u)' : 'var(--accent)'
  }, isCas12a ? 'LbCas12a (REC · RuvC)' : 'SpCas9 (REC · RuvC / HNH)'));

  // Dupla fita de DNA (+ superior, - inferior)
  svg.appendChild(elSvg('rect', { x: 24, y: 49, width: 592, height: 11, rx: 3, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('rect', { x: 24, y: 64, width: 592, height: 11, rx: 3, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 14, y: 58, 'text-anchor': 'end', 'font-size': 8.8, 'font-family': 'var(--font-mono)', fill: 'var(--accent)', 'font-weight': 700 }, "+5'"));
  svg.appendChild(elSvg('text', { x: 622, y: 58, 'font-size': 8.8, 'font-family': 'var(--font-mono)', fill: 'var(--accent)', 'font-weight': 700 }, "3'+"));
  svg.appendChild(elSvg('text', { x: 14, y: 73, 'text-anchor': 'end', 'font-size': 8.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)', 'font-weight': 700 }, "-3'"));
  svg.appendChild(elSvg('text', { x: 622, y: 73, 'font-size': 8.8, 'font-family': 'var(--font-mono)', fill: 'var(--muted)', 'font-weight': 700 }, "5'-"));

  const strandY = isRev ? 63 : 48;
  const targetY = isRev ? 48 : 63;
  svg.appendChild(elSvg('rect', { x: px1, y: strandY, width: Math.max(8, px2 - px1), height: 13, rx: 3, fill: 'color-mix(in srgb, var(--base-a) 22%, transparent)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('path', {
    d: `M ${px1.toFixed(1)} ${isRev ? 48 : 76} Q ${((px1 + px2) / 2).toFixed(1)} ${isRev ? 38 : 86} ${px2.toFixed(1)} ${isRev ? 48 : 76}`,
    fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.9, 'stroke-dasharray': '3 2'
  }));

  const seedStart = (isCas12a !== isRev) ? protoStart : Math.max(protoStart, protoEnd - 8);
  const seedEnd = (isCas12a !== isRev) ? Math.min(protoEnd, protoStart + 8) : protoEnd;
  const sx1 = mapX(seedStart);
  const sx2 = mapX(seedEnd);
  svg.appendChild(elSvg('rect', { x: sx1, y: targetY, width: Math.max(6, sx2 - sx1), height: 13, rx: 2, fill: 'color-mix(in srgb, var(--accent) 30%, transparent)', stroke: 'var(--accent)', 'stroke-width': 1.5 }));

  // PAM (NGG/NAG ou TTTV) com anti-colisão horizontal contra o rótulo do corte
  svg.appendChild(elSvg('rect', { x: pamX1, y: strandY - 1, width: Math.max(8, pamX2 - pamX1), height: 15, rx: 3, fill: 'var(--base-t)' }));
  const cutX = mapX(target.cutPos);
  const cutCenterX = (isCas12a && target.cutPosBottom !== undefined) ? (cutX + mapX(target.cutPosBottom)) / 2 : cutX;
  const pamCenterX = Math.max(60, Math.min(580, (pamX1 + pamX2) / 2));
  const pamY = Math.abs(pamCenterX - cutCenterX) < 118 ? 29 : 16;
  svg.appendChild(elSvg('text', {
    x: pamCenterX.toFixed(1), y: pamY, 'text-anchor': 'middle',
    'font-size': 9, 'font-weight': 700, 'font-family': 'var(--font-mono)',
    fill: 'var(--base-t)', stroke: 'var(--bg)', 'stroke-width': 3, 'paint-order': 'stroke'
  }, `PAM ${target.pam} (${target.strand})`));

  // Corte DSB (cego para Cas9 ou escalonado 5'-overhang para Cas12a)
  const clampedCutLblX = Math.max(66, Math.min(574, cutCenterX));
  if (isCas12a && target.cutPosBottom !== undefined) {
    const cutX2 = mapX(target.cutPosBottom);
    svg.appendChild(elSvg('path', {
      d: `M ${cutX.toFixed(1)} 34 V 62 H ${cutX2.toFixed(1)} V 84`,
      fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.1, 'stroke-dasharray': '3 2'
    }));
    svg.appendChild(elSvg('text', {
      x: clampedCutLblX.toFixed(1), y: 15, 'text-anchor': 'middle',
      'font-size': 9.4, 'font-weight': 700, fill: 'var(--danger)',
      stroke: 'var(--bg)', 'stroke-width': 3, 'paint-order': 'stroke'
    }, "5'-overhang"));
  } else {
    svg.appendChild(elSvg('line', { x1: cutX, y1: 32, x2: cutX, y2: 84, stroke: 'var(--danger)', 'stroke-width': 2, 'stroke-dasharray': '3 2' }));
    svg.appendChild(elSvg('text', {
      x: clampedCutLblX.toFixed(1), y: 15, 'text-anchor': 'middle',
      'font-size': 9.4, 'font-weight': 700, fill: 'var(--danger)',
      stroke: 'var(--bg)', 'stroke-width': 3, 'paint-order': 'stroke'
    }, 'DSB (RuvC/HNH)'));
  }

  // Inset ampliado base-a-base (Protospacer 20 nt + Janela Base Editing nt 4–8 + Seed 8 nt + PAM) com Click-to-Mismatch
  const protoSeq = String(target.protospacer || '').slice(0, 20);
  const pamSeq = String(target.pam || '').slice(0, 4);
  const compMap = { A: 'T', T: 'A', C: 'G', G: 'C' };
  const mismatchSet = opts?.mismatches instanceof Set
    ? opts.mismatches
    : new Set(Array.isArray(opts?.mismatches) ? opts.mismatches : []);
  svg.appendChild(elSvg('rect', { x: 16, y: 118, width: 608, height: 64, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 26, y: 131, 'font-size': 7.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' },
    'INSET R-LOOP BASE-A-BASE (clique p/ mismatch) · BE (nt 4–8) · Seed · PAM'));
  const cellW = 22;
  const insetX0 = 46;
  const fullBases = isCas12a ? `${pamSeq}${protoSeq}` : `${protoSeq}${pamSeq}`;
  const protoOff = isCas12a ? pamSeq.length : 0;
  svg.appendChild(elSvg('rect', {
    x: insetX0 + (protoOff + 3) * cellW - 2, y: 136, width: 5 * cellW + 4, height: 38, rx: 4,
    fill: 'color-mix(in srgb, var(--base-u) 16%, transparent)', stroke: 'var(--base-u)', 'stroke-width': 1, 'stroke-dasharray': '3 2'
  }));
  let seedMismatchCount = 0;
  let distalMismatchCount = 0;
  for (let i = 0; i < Math.min(24, fullBases.length); i++) {
    const bx = insetX0 + i * cellW + cellW / 2;
    const nt = fullBases[i];
    const isPamIdx = isCas12a ? i < pamSeq.length : i >= protoSeq.length;
    const pIdx = i - protoOff;
    const isSeed = !isPamIdx && (isCas12a ? pIdx < 8 : pIdx >= protoSeq.length - 8);
    const isMismatch = !isPamIdx && mismatchSet.has(pIdx);
    if (isMismatch) {
      if (isSeed) seedMismatchCount++;
      else distalMismatchCount++;
    }
    const clr = isMismatch ? 'var(--danger)' : (isPamIdx ? 'var(--base-t)' : (isSeed ? 'var(--accent)' : 'var(--fg)'));
    const parentG = !isPamIdx
      ? elSvg('g', {
        class: 'crispr-rloop-base',
        'data-proto-idx': String(pIdx),
        tabindex: '0',
        role: 'button',
        'aria-label': `Protospacer nt ${pIdx + 1} (${nt})`
      })
      : elSvg('g');
    if (isMismatch) {
      parentG.appendChild(elSvg('rect', { x: bx - 9.5, y: 137, width: 19, height: 37, rx: 4, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1 }));
    } else if (!isPamIdx) {
      parentG.appendChild(elSvg('rect', { x: bx - 9.5, y: 137, width: 19, height: 37, rx: 4, fill: 'transparent' }));
    }
    parentG.appendChild(elSvg('text', { x: bx, y: 149, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': isPamIdx || isSeed || isMismatch ? 800 : 700, 'font-family': 'var(--font-mono)', fill: clr }, nt));
    parentG.appendChild(elSvg('text', { x: bx, y: 161, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: isMismatch ? 'var(--danger)' : 'var(--base-u)' }, isPamIdx ? '·' : (isMismatch ? '✕' : '|')));
    parentG.appendChild(elSvg('text', { x: bx, y: 171, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'var(--font-mono)', fill: isMismatch ? 'var(--danger)' : 'var(--muted)' }, compMap[nt] || 'N'));
    svg.appendChild(parentG);
  }
  const totalMm = seedMismatchCount + distalMismatchCount;
  const effCleavage = seedMismatchCount >= 2 ? 0 : Math.max(0, Math.round(target.score - seedMismatchCount * 38 - distalMismatchCount * 10));
  const mmSuffix = totalMm > 0 ? ` · R-loop: ${totalMm} mismatch → Clivagem ~${effCleavage}%` : '';
  svg.appendChild(elSvg('text', { x: 24, y: 195, 'font-size': 8.4, 'font-family': 'var(--font-mono)', fill: totalMm > 0 && effCleavage <= 20 ? 'var(--danger)' : 'currentColor' },
    `${isCas12a ? 'Cas12a' : 'SpCas9'} (${target.strand}) · Corte: nt ${target.cutPos} · GC ${target.gc}% (Seed ${target.seedGc}%) · Score ${target.score}%${mmSuffix}`));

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
    val.textContent = total === 1000
      ? `${pct.toFixed(1)}% (${(it.count / total).toFixed(3)})`
      : `${it.count}/${total} (${pct.toFixed(1)}%)`;
    row.append(lbl, track, val);
    host.appendChild(row);
  });
}

/* ═══════════════════════════════════════════════════════════════
 * 5. POPULAÇÕES (HW): GRÁFICO DE DERIVA COM EIXOS E REFERÊNCIA
 * ═══════════════════════════════════════════════════════════════ */
export function renderDriftSvg(host, trajectories, p0, options = {}) {
  if (!host) return;
  host.textContent = '';
  const { detSeries = null, bottleneck = false } = options;

  const W = 600;
  const H = 204;
  const padL = 46;
  const padR = 14;
  const padT = 28;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Trajetórias de deriva genética e seleção em 50 gerações' });

  if (bottleneck) {
    const bx1 = padL + (15 / 50) * plotW;
    const bx2 = padL + (22 / 50) * plotW;
    svg.appendChild(elSvg('rect', { x: bx1, y: padT, width: bx2 - bx1, height: plotH, fill: 'var(--danger-soft)' }));
    svg.appendChild(elSvg('text', { x: (bx1 + bx2) / 2, y: padT + 12, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'Gargalo'));
  }

  // Grade horizontal (0.0, 0.5, 1.0)
  [0, 0.5, 1].forEach((val) => {
    const y = padT + (1 - val) * plotH;
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 9.2, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, val.toFixed(1)));
  });

  // Título do eixo Y
  svg.appendChild(elSvg('text', {
    x: 12, y: padT + plotH / 2, 'text-anchor': 'middle',
    'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)',
    transform: `rotate(-90 12 ${(padT + plotH / 2).toFixed(1)})`
  }, 'Frequência alélica (p)'));

  // Linha de referência p0 inicial (pontilhado fino 2 4)
  const p0Y = padT + (1 - p0) * plotH;
  svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: p0Y, y2: p0Y, stroke: 'var(--muted)', 'stroke-width': 1.2, 'stroke-dasharray': '2 4' }));

  // 5 réplicas Monte Carlo (mantém exatamente 5 <polyline>, cada uma com dash distinto p/ daltonismo)
  const colors = ['var(--accent)', 'var(--base-a)', 'var(--base-t)', 'var(--base-u)', 'var(--danger)'];
  const dashes = ['', '6 2.5', '3 2.5', '8 2 2 2', '1.8 2.2'];
  trajectories.forEach((series, idx) => {
    const denom = Math.max(1, series.length - 1);
    const pts = series.map((v, i) => `${(padL + (i / denom) * plotW).toFixed(1)},${(padT + (1 - v) * plotH).toFixed(1)}`).join(' ');
    const attrs = {
      fill: 'none',
      stroke: colors[idx % colors.length],
      'stroke-width': idx === 0 ? 2.4 : 1.7,
      'stroke-opacity': idx === 0 ? 0.94 : 0.74,
      points: pts
    };
    if (dashes[idx % dashes.length]) attrs['stroke-dasharray'] = dashes[idx % dashes.length];
    svg.appendChild(elSvg('polyline', attrs));
  });

  // Curva determinística esperada (N -> ∞) como <path> tracejado longo 7 3
  if (Array.isArray(detSeries) && detSeries.length > 1) {
    const denom = detSeries.length - 1;
    const d = detSeries.map((v, i) => `${i === 0 ? 'M' : 'L'} ${(padL + (i / denom) * plotW).toFixed(1)} ${(padT + (1 - v) * plotH).toFixed(1)}`).join(' ');
    svg.appendChild(elSvg('path', {
      class: 'hw-det-curve',
      d,
      fill: 'none',
      stroke: 'var(--text)',
      'stroke-width': 2.2,
      'stroke-dasharray': '7 3'
    }));
  }

  const fixedN = trajectories.filter((s) => s[s.length - 1] >= 0.999).length;
  const lostN = trajectories.filter((s) => s[s.length - 1] <= 0.001).length;
  svg.appendChild(elSvg('text', { x: padL + 2, y: 14, 'font-size': 8.0, fill: 'var(--muted)', 'font-family': 'var(--font-mono)' }, `⋯ p₀=${p0.toFixed(2)}`));
  svg.appendChild(elSvg('line', { x1: 112, y1: 11.2, x2: 128, y2: 11.2, stroke: 'var(--text)', 'stroke-width': 2.1, 'stroke-dasharray': '5 2.5' }));
  svg.appendChild(elSvg('text', { x: 132, y: 14, 'font-size': 8.0, fill: 'var(--text)', 'font-weight': 700, 'font-family': 'var(--font-mono)' }, 'E[p]'));
  colors.forEach((clr, idx) => {
    const lx = 176 + idx * 54;
    const lineAttrs = { x1: lx, y1: 11.2, x2: lx + 14, y2: 11.2, stroke: clr, 'stroke-width': 2.1 };
    if (dashes[idx % dashes.length]) lineAttrs['stroke-dasharray'] = dashes[idx % dashes.length];
    svg.appendChild(elSvg('line', lineAttrs));
    svg.appendChild(elSvg('text', { x: lx + 18, y: 14, 'font-size': 8.0, fill: clr, 'font-weight': 700, 'font-family': 'var(--font-mono)' }, `R${idx + 1}`));
  });
  svg.appendChild(elSvg('text', { x: W - padR, y: 14, 'text-anchor': 'end', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    `Fix:${fixedN}/5 · Perd:${lostN}/5`));

  // Rótulos e título do eixo X
  [0, 10, 20, 30, 40, 50].forEach((g) => {
    const x = padL + (g / 50) * plotW;
    svg.appendChild(elSvg('text', { x, y: H - 18, 'text-anchor': 'middle', 'font-size': 9.2, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `G${g}`));
  });
  svg.appendChild(elSvg('text', { x: padL + plotW / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Geração (t)'));

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 6. LIGAÇÃO GÊNICA: SVG VIVO DE CROSSING-OVER (QUIASMA NA PRÓFASE I)
 * ═══════════════════════════════════════════════════════════════ */
export function renderCrossingOverSvg(host, r = 0.2, phase = 'coupling') {
  if (!host) return;
  host.textContent = '';

  const rSafe = Math.max(0, Math.min(0.5, Number(r) || 0));
  const t = rSafe / 0.5;
  const isCis = phase === 'coupling';
  const par1 = isCis ? ['A', 'B'] : ['A', 'b'];
  const par2 = isCis ? ['a', 'b'] : ['a', 'B'];
  const rec1 = [par1[0], par2[1]];
  const rec2 = [par2[0], par1[1]];
  const pPct = (((1 - rSafe) / 2) * 100).toFixed(0);
  const rPct = ((rSafe / 2) * 100).toFixed(0);
  const locusAX = 78;
  const locusBX = 138 + Math.round(t * 86);
  const chiasmaX = Math.round((locusAX + locusBX) / 2);
  const splitFrac = (chiasmaX - 28) / (246 - 28);
  const splitX = Math.round(320 + splitFrac * 120);

  const svg = elSvg('svg', {
    viewBox: '0 0 640 150',
    role: 'img',
    'aria-label': `Crossing-over em fase ${isCis ? 'Cis' : 'Trans'} com taxa de recombinação ${(rSafe * 100).toFixed(0)}%`
  });
  const coDefs = elSvg('defs');
  coDefs.innerHTML = build3dDefs('co3d');
  svg.appendChild(coDefs);

  svg.appendChild(elSvg('rect', { x: 6, y: 6, width: 258, height: 138, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 16, y: 21, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    `BIVALENTE 3D (PRÓFASE I · ${isCis ? 'CIS AB/ab' : 'TRANS Ab/aB'})`));

  svg.appendChild(elSvg('line', { x1: 28, y1: 43, x2: 246, y2: 43, stroke: 'var(--accent)', 'stroke-width': 6.4, 'stroke-linecap': 'round', filter: 'url(#co3d-shadow)' }));
  svg.appendChild(elSvg('line', { x1: 28, y1: 109, x2: 246, y2: 109, stroke: 'var(--base-t)', 'stroke-width': 6.4, 'stroke-linecap': 'round', filter: 'url(#co3d-shadow)' }));

  if (rSafe > 0.005) {
    svg.appendChild(elSvg('path', {
      d: `M 28 60 H ${chiasmaX - 16} C ${chiasmaX} 60, ${chiasmaX} 92, ${chiasmaX + 16} 92 H 246`,
      fill: 'none', stroke: 'var(--accent)', 'stroke-width': 5.6, 'stroke-linecap': 'round'
    }));
    svg.appendChild(elSvg('path', {
      d: `M 28 92 H ${chiasmaX - 16} C ${chiasmaX} 92, ${chiasmaX} 60, ${chiasmaX + 16} 60 H 246`,
      fill: 'none', stroke: 'var(--base-t)', 'stroke-width': 5.6, 'stroke-linecap': 'round'
    }));
    svg.appendChild(elSvg('circle', { cx: chiasmaX, cy: 76, r: 8, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1.6, 'stroke-dasharray': '3 2' }));
    const chiasmaLabel = rSafe >= 0.499
      ? 'Segreg. Indep. (r=50% · 100% meioses c/ troca)'
      : `Meioses c/ quiasma A–B: ${(2 * rSafe * 100).toFixed(0)}% (r=${(rSafe * 100).toFixed(0)}%)`;
    svg.appendChild(elSvg('text', { x: 135, y: 133, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' },
      chiasmaLabel));
  } else {
    svg.appendChild(elSvg('line', { x1: 28, y1: 60, x2: 246, y2: 60, stroke: 'var(--accent)', 'stroke-width': 5.6, 'stroke-linecap': 'round' }));
    svg.appendChild(elSvg('line', { x1: 28, y1: 92, x2: 246, y2: 92, stroke: 'var(--base-t)', 'stroke-width': 5.6, 'stroke-linecap': 'round' }));
    svg.appendChild(elSvg('text', { x: 135, y: 133, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
      'Ligação Completa (r = 0 · Distância A–B = 0 cM)'));
  }

  [51, 100].forEach((cy, i) => {
    svg.appendChild(elSvg('circle', { cx: 44, cy, r: 5.5, fill: 'var(--surface)', stroke: i === 0 ? 'var(--accent)' : 'var(--base-t)', 'stroke-width': 2 }));
  });
  const drawLocus = (parent, x, y, txt, clr) => {
    parent.appendChild(elSvg('rect', { x: x - 8, y: y - 7, width: 16, height: 14, rx: 4, fill: 'var(--surface)', stroke: clr, 'stroke-width': 1.4 }));
    parent.appendChild(elSvg('text', { x, y: y + 3.2, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: clr }, txt));
  };
  drawLocus(svg, locusAX, 43, par1[0], 'var(--accent)');
  drawLocus(svg, locusAX, 60, par1[0], 'var(--accent)');
  drawLocus(svg, locusAX, 92, par2[0], 'var(--base-t)');
  drawLocus(svg, locusAX, 109, par2[0], 'var(--base-t)');

  // Alça interativa arrastável no Lócus B para ajustar taxa de recombinação r diretamente no bivalente
  const locusBHandle = elSvg('g', {
    class: 'svg-drag-handle',
    'data-co-handle': 'locusB',
    tabindex: '0',
    role: 'slider',
    'aria-label': `Arrastar Lócus B para variar recombinação (${(rSafe * 100).toFixed(0)}%)`,
    'aria-valuemin': '0',
    'aria-valuemax': '50',
    'aria-valuenow': String(Math.round(rSafe * 100))
  });
  locusBHandle.appendChild(elSvg('rect', { x: locusBX - 13, y: 24, width: 26, height: 96, rx: 6, fill: 'transparent' }));
  locusBHandle.appendChild(elSvg('text', { x: locusBX, y: 33, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, '↔'));
  drawLocus(locusBHandle, locusBX, 43, par1[1], 'var(--accent)');
  drawLocus(locusBHandle, locusBX, 60, rSafe > 0.005 ? par2[1] : par1[1], rSafe > 0.005 ? 'var(--base-t)' : 'var(--accent)');
  drawLocus(locusBHandle, locusBX, 92, rSafe > 0.005 ? par1[1] : par2[1], rSafe > 0.005 ? 'var(--accent)' : 'var(--base-t)');
  drawLocus(locusBHandle, locusBX, 109, par2[1], 'var(--base-t)');
  svg.appendChild(locusBHandle);

  // Seta Meiose I + II
  svg.appendChild(elSvg('text', { x: 286, y: 63, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Meiose'));
  svg.appendChild(elSvg('path', { d: 'M 270 72 H 298', stroke: 'var(--muted)', 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('polygon', { points: '295,67 304,72 295,77', fill: 'var(--muted)' }));

  // Painel direito: 4 Cromátides Haploides (com ponto de troca dinâmico) + Barras de Frequência proporcionais a r
  svg.appendChild(elSvg('rect', { x: 308, y: 6, width: 326, height: 132, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 320, y: 21, 'font-size': 8.4, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    '4 GAMETAS HAPLOIDES RESULTANTES'));
  svg.appendChild(elSvg('text', { x: 626, y: 21, 'text-anchor': 'end', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    'FREQUÊNCIA (r)'));

  const drawGamLocus = (parent, x, y, txt, clr) => {
    parent.appendChild(elSvg('rect', { x: x - 6.5, y: y - 6, width: 13, height: 12, rx: 3, fill: 'var(--surface)', stroke: clr, 'stroke-width': 1.2 }));
    parent.appendChild(elSvg('text', { x, y: y + 2.7, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: clr }, txt));
  };

  const gamRows = [
    { y: 43, c1: 'var(--accent)', c2: 'var(--accent)', a: par1[0], b: par1[1], g: par1.join(''), pct: pPct, freq: (1 - rSafe) / 2, kind: 'Par.', isRec: false },
    { y: 68, c1: 'var(--accent)', c2: 'var(--base-t)', a: rec1[0], b: rec1[1], g: rec1.join(''), pct: rPct, freq: rSafe / 2, kind: 'Rec.', isRec: true },
    { y: 93, c1: 'var(--base-t)', c2: 'var(--accent)', a: rec2[0], b: rec2[1], g: rec2.join(''), pct: rPct, freq: rSafe / 2, kind: 'Rec.', isRec: true },
    { y: 118, c1: 'var(--base-t)', c2: 'var(--base-t)', a: par2[0], b: par2[1], g: par2.join(''), pct: pPct, freq: (1 - rSafe) / 2, kind: 'Par.', isRec: false }
  ];
  gamRows.forEach((row) => {
    const dim = row.isRec && rSafe <= 0.005 ? 0.32 : 1;
    const gEl = elSvg('g', { opacity: dim });
    const dashAttr = row.isRec && rSafe <= 0.005 ? { 'stroke-dasharray': '3 2' } : {};
    const segSplit = row.isRec ? splitX : 380;

    // Cromátide haploide (comprimento físico constante 120px; troca de cor sincronizada com chiasmaX)
    gEl.appendChild(elSvg('line', { x1: 320, y1: row.y, x2: segSplit, y2: row.y, stroke: row.c1, 'stroke-width': 5.2, 'stroke-linecap': 'round', ...dashAttr }));
    gEl.appendChild(elSvg('line', { x1: segSplit, y1: row.y, x2: 440, y2: row.y, stroke: row.c2, 'stroke-width': 5.2, 'stroke-linecap': 'round', ...dashAttr }));
    if (row.isRec && rSafe > 0.005) {
      gEl.appendChild(elSvg('circle', { cx: splitX, cy: row.y, r: 3.1, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1.2 }));
    }
    // Centrômero + marcadores de alelos A/a e B/b
    gEl.appendChild(elSvg('circle', { cx: 330, cy: row.y, r: 3.6, fill: 'var(--surface)', stroke: row.c1, 'stroke-width': 1.5 }));
    drawGamLocus(gEl, 348, row.y, row.a, row.c1);
    drawGamLocus(gEl, 424, row.y, row.b, row.c2);

    // Genótipo do gameta
    gEl.appendChild(elSvg('text', { x: 450, y: row.y + 3.2, 'font-size': 8.8, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: row.isRec ? 'var(--danger)' : row.c1 },
      row.g));

    // Barra de frequência dinâmica proporcional a r (largura máx 92px = 50%)
    const barW = Math.round((row.freq / 0.5) * 92);
    gEl.appendChild(elSvg('rect', { x: 472, y: row.y - 6, width: 92, height: 12, rx: 4, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
    if (barW > 0) {
      gEl.appendChild(elSvg('rect', {
        x: 472, y: row.y - 6, width: barW, height: 12, rx: 4,
        fill: row.isRec ? 'var(--danger)' : row.c1,
        'data-gamete-bar': row.g,
        'data-split-x': String(segSplit)
      }));
    }

    // Percentual + classe (Par. / Rec.)
    gEl.appendChild(elSvg('text', { x: 598, y: row.y + 3.2, 'text-anchor': 'end', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: row.isRec ? 'var(--danger)' : 'var(--fg)' },
      `${row.pct}%`));
    gEl.appendChild(elSvg('text', { x: 626, y: row.y + 3.0, 'text-anchor': 'end', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: row.isRec ? 'var(--danger)' : 'var(--muted)' },
      row.kind));
    svg.appendChild(gEl);
  });

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 7. MAPA GENÉTICO LINEAR 3 PONTOS (A — B — C · INTERFERÊNCIA I)
 * ═══════════════════════════════════════════════════════════════ */
export function renderThreePointMapSvg(host, res) {
  if (!host || !res) return;
  host.textContent = '';
  const dAB = Math.max(0, Number(res.dAB) || 0);
  const dBC = Math.max(0, Number(res.dBC) || 0);
  const totCm = Math.max(1, dAB + dBC);
  const interf = Number(res.interference) || 0;

  const svg = elSvg('svg', { viewBox: '0 0 600 92', role: 'img', 'aria-label': `Mapa genético 3 pontos: A–B ${dAB} cM, B–C ${dBC} cM` });
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 592, height: 84, rx: 9, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 16, y: 20, 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' },
    `MAPA GENÉTICO 3 PONTOS (A — B — C · Total ${totCm.toFixed(1)} cM)`));

  const xA = 44;
  const span = 356;
  const xB = xA + Math.round((dAB / totCm) * span);
  const xC = xA + span;

  svg.appendChild(elSvg('line', { x1: xA, y1: 48, x2: xC, y2: 48, stroke: 'var(--accent)', 'stroke-width': 5.5, 'stroke-linecap': 'round' }));
  [
    { x: xA, lbl: 'Lócus A', clr: 'var(--accent)' },
    { x: xB, lbl: 'Lócus B', clr: 'var(--base-u)' },
    { x: xC, lbl: 'Lócus C', clr: 'var(--base-t)' }
  ].forEach((m) => {
    svg.appendChild(elSvg('circle', { cx: m.x, cy: 48, r: 7, fill: 'var(--surface)', stroke: m.clr, 'stroke-width': 2.2 }));
    svg.appendChild(elSvg('text', { x: m.x, y: 72, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: m.clr }, m.lbl));
  });
  svg.appendChild(elSvg('text', { x: (xA + xB) / 2, y: 36, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'currentColor' }, `${dAB.toFixed(1)} cM`));
  svg.appendChild(elSvg('text', { x: (xB + xC) / 2, y: 36, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'currentColor' }, `${dBC.toFixed(1)} cM`));

  svg.appendChild(elSvg('rect', { x: 424, y: 18, width: 160, height: 56, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 504, y: 33, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, `INTERFERÊNCIA I = ${interf.toFixed(2)}`));
  const barFrac = Math.max(0, Math.min(1, (interf + 0.5) / 1.5));
  svg.appendChild(elSvg('rect', { x: 438, y: 42, width: 132, height: 10, rx: 5, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('rect', { x: 438, y: 42, width: Math.max(6, Math.round(barFrac * 132)), height: 10, rx: 5, fill: interf > 0 ? 'var(--accent)' : 'var(--warn)' }));
  svg.appendChild(elSvg('text', { x: 504, y: 66, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
    interf > 0.05 ? 'Positiva (inibe DCO)' : (interf < -0.05 ? 'Negativa (excesso DCO)' : 'Nula (c ≈ 1,0)')));

  host.appendChild(svg);
}
