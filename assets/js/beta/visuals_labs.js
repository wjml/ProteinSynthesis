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
// Padrões determinísticos de bandamento G (Giemsa) característicos por par cromossômico humano (ISCN 400 bandas simplificado)
const CHROM_GBANDS = {
  1: { p: [[0.18, 0.14, 0.55], [0.48, 0.16, 0.72], [0.76, 0.12, 0.48]], q: [[0.14, 0.14, 0.65], [0.38, 0.15, 0.52], [0.62, 0.16, 0.76], [0.84, 0.1, 0.55]] },
  2: { p: [[0.24, 0.16, 0.62], [0.64, 0.14, 0.55]], q: [[0.16, 0.12, 0.58], [0.42, 0.16, 0.72], [0.68, 0.14, 0.62]] },
  3: { p: [[0.26, 0.18, 0.65], [0.66, 0.14, 0.52]], q: [[0.2, 0.16, 0.7], [0.54, 0.18, 0.6], [0.8, 0.1, 0.5]] },
  4: { p: [[0.35, 0.24, 0.6]], q: [[0.18, 0.14, 0.68], [0.46, 0.18, 0.75], [0.74, 0.14, 0.55]] },
  5: { p: [[0.32, 0.24, 0.62]], q: [[0.2, 0.15, 0.66], [0.5, 0.16, 0.72], [0.78, 0.12, 0.55]] },
  9: { p: [[0.34, 0.22, 0.58]], q: [[0.12, 0.18, 0.78], [0.48, 0.16, 0.6], [0.76, 0.12, 0.5]] },
  13: { p: [], q: [[0.18, 0.16, 0.72], [0.48, 0.18, 0.78], [0.78, 0.12, 0.55]] },
  14: { p: [], q: [[0.22, 0.16, 0.68], [0.54, 0.18, 0.74], [0.8, 0.1, 0.52]] },
  15: { p: [], q: [[0.2, 0.18, 0.7], [0.56, 0.16, 0.64]] },
  18: { p: [[0.36, 0.24, 0.55]], q: [[0.24, 0.18, 0.74], [0.62, 0.2, 0.68]] },
  21: { p: [], q: [[0.26, 0.24, 0.74], [0.68, 0.18, 0.55]] },
  22: { p: [], q: [[0.28, 0.22, 0.68], [0.66, 0.16, 0.52]] },
  X: { p: [[0.3, 0.24, 0.72]], q: [[0.22, 0.18, 0.74], [0.56, 0.16, 0.62], [0.8, 0.12, 0.55]] },
  Y: { p: [[0.35, 0.22, 0.5]], q: [[0.22, 0.18, 0.55], [0.54, 0.34, 0.82]] }
};

function ensureSharedChrom3dDefs() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('karyo-shared-3d-defs')) return;
  const defsSvg = elSvg('svg', {
    id: 'karyo-shared-3d-defs',
    class: 'sr-only',
    'aria-hidden': 'true',
    focusable: 'false'
  });
  const cyl = (id, col) =>
    `<linearGradient id="kch3d-cyl-${id}" x1="0%" y1="0%" x2="100%" y2="0%">`
    + `<stop offset="0%" stop-color="color-mix(in srgb, ${col} 38%, var(--surface))"/>`
    + `<stop offset="32%" stop-color="color-mix(in srgb, ${col} 18%, #ffffff)"/>`
    + `<stop offset="100%" stop-color="color-mix(in srgb, ${col} 46%, var(--surface-alt))"/>`
    + `</linearGradient>`;
  defsSvg.innerHTML = `<defs>${cyl('accent', 'var(--accent)')}${cyl('danger', 'var(--danger)')}${cyl('u', 'var(--base-u)')}</defs>`;
  document.body?.appendChild(defsSvg);
}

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
  ensureSharedChrom3dDefs();
  const w = 16;
  const adjH = translocMode === 'longer' ? Math.round(h * 1.18) : (translocMode === 'shorter' ? Math.max(18, Math.round(h * 0.72)) : h);
  const totalH = Math.max(20, isRobFusion ? Math.max(46, Math.round(h * 1.38)) : adjH);
  const svg = elSvg('svg', {
    viewBox: `0 0 ${w} ${totalH + 6}`,
    width: w,
    height: totalH + 6,
    class: 'chrom-svg',
    'aria-hidden': 'true'
  });

  const accent = isAnomaly ? 'var(--danger)' : (isSex ? 'var(--base-u)' : 'var(--accent)');
  const cylKey = isAnomaly ? 'danger' : (isSex ? 'u' : 'accent');
  const bandFill = isAnomaly ? 'var(--danger)' : (isSex ? 'var(--base-u)' : 'var(--tpl-top)');
  const clipUid = `chr${++chromClipSeq}`;

  const topPad = isAcrocentric && !isRobFusion ? 5 : 2;
  const gSpec = (pairNum && CHROM_GBANDS[pairNum]) || {
    p: totalH >= 28 ? [[0.35, 0.24, 0.58]] : [],
    q: totalH >= 42 ? [[0.2, 0.14, 0.62], [0.48, 0.16, 0.72], [0.76, 0.12, 0.52]] : [[0.26, 0.18, 0.65], [0.64, 0.16, 0.55]]
  };

  const parts = [];
  // Satélites / regiões NOR características nos acrocêntricos (grupos D e G: pares 13, 14, 15, 21, 22)
  if (isAcrocentric && !isRobFusion) {
    parts.push(
      `<line x1="6" y1="3" x2="6" y2="${topPad}" stroke="${accent}" stroke-width="1"/>`,
      `<line x1="10" y1="3" x2="10" y2="${topPad}" stroke="${accent}" stroke-width="1"/>`,
      `<circle cx="6" cy="2.2" r="1.5" fill="${accent}"/>`,
      `<circle cx="10" cy="2.2" r="1.5" fill="${accent}"/>`
    );
  }
  emit3dChromatid(parts, {
    x: 3,
    y: topPad,
    width: 10,
    height: totalH - topPad + 2,
    pRatio,
    bodyFill: `url(#kch3d-cyl-${cylKey})`,
    accent,
    bandFill,
    bandsP: gSpec.p,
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
    viewBox: '0 0 626 166',
    role: 'img',
    'aria-label': `Diagrama de não-disjunção na ${phase} de origem ${origin}`
  });

  const isM1 = phase === 'meiosis1';
  const originLabel = origin === 'paternal' ? 'Espermatogênese (XY)' : 'Ovogênese (XX)';

  // Célula 2n com citoplasma translúcido 3D + brilho especular
  svg.appendChild(elSvg('circle', { cx: 64, cy: 74, r: 29, fill: 'color-mix(in srgb, var(--accent) 10%, var(--surface))', stroke: 'var(--accent)', 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('path', { d: 'M 44 62 A 22 22 0 0 1 74 49', fill: 'none', stroke: 'var(--surface)', 'stroke-width': 2.4, 'stroke-linecap': 'round', opacity: 0.72 }));
  svg.appendChild(elSvg('text', { x: 64, y: 71, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, '2n'));
  svg.appendChild(elSvg('text', { x: 64, y: 86, 'text-anchor': 'middle', 'font-size': 8.5, fill: 'var(--muted)' }, originLabel.split(' ')[0]));

  // Setas 2n -> Meiose I
  svg.appendChild(elSvg('line', { x1: 94, y1: 64, x2: 178, y2: 40, stroke: isM1 ? 'var(--danger)' : 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('line', { x1: 94, y1: 84, x2: 178, y2: 108, stroke: isM1 ? 'var(--danger)' : 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('text', { x: 136, y: 20, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: isM1 ? 'var(--danger)' : 'var(--muted)' },
    isM1 ? '✕ Não-Disjunção M-I' : 'Meiose I Normal'));

  // Células pós-Meiose I com citoplasma translúcido e fibras de fuso sutis
  const m1Labels = isM1 ? ['n + 1', 'n - 1'] : ['n', 'n'];
  [40, 108].forEach((cy, idx) => {
    const anom = isM1;
    const strokeClr = anom ? 'var(--danger)' : 'var(--accent)';
    svg.appendChild(elSvg('circle', {
      cx: 204, cy, r: 22,
      fill: anom ? 'var(--danger-soft)' : 'color-mix(in srgb, var(--accent) 9%, var(--surface))',
      stroke: strokeClr, 'stroke-width': 1.9
    }));
    svg.appendChild(elSvg('line', { x1: 185, y1: cy, x2: 223, y2: cy, stroke: strokeClr, 'stroke-width': 0.9, 'stroke-dasharray': '2.5 2.5', opacity: 0.4 }));
    // Ilustra díades em X (2 díades em n+1, 1 díade em n, 0 em n-1)
    const dyads = isM1 ? (idx === 0 ? [-7, 7] : []) : [0];
    dyads.forEach((dx) => {
      svg.appendChild(elSvg('line', { x1: 204 + dx - 3, y1: cy - 12, x2: 204 + dx + 3, y2: cy - 2, stroke: strokeClr, 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
      svg.appendChild(elSvg('line', { x1: 204 + dx + 3, y1: cy - 12, x2: 204 + dx - 3, y2: cy - 2, stroke: strokeClr, 'stroke-width': 1.8, 'stroke-linecap': 'round' }));
    });
    svg.appendChild(elSvg('text', {
      x: 204, y: cy + 12, 'text-anchor': 'middle', 'font-size': 9.4, 'font-weight': 700,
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

  // 4 Gametas finais com bastões cromossômicos ilustrativos e espaçamento amplo anti-colisão
  const isOogenesis = origin === 'maternal';
  (sim.gametes || []).forEach((gText, idx) => {
    const cy = gYs[idx];
    const isPlus = /\+\s*1/.test(gText);
    const isMinus = /[-−]\s*1/.test(gText);
    const stroke = isPlus ? 'var(--base-t)' : (isMinus ? 'var(--danger)' : 'var(--success)');
    const isPolar = isOogenesis && idx > 0;
    svg.appendChild(elSvg('rect', {
      x: 314, y: cy - 13, width: 174, height: 26, rx: 13,
      fill: isMinus ? 'var(--danger-soft)' : 'var(--surface)', stroke, 'stroke-width': isMinus ? 2.1 : (isPolar ? 1.4 : 1.8),
      'stroke-dasharray': isMinus ? '4 2' : (isPolar ? '3 2' : ''),
      opacity: isMinus ? 1 : (isPolar ? 0.9 : 1)
    }));
    if (isPlus) {
      svg.appendChild(elSvg('rect', { x: 322, y: cy - 6, width: 3.5, height: 12, rx: 1.5, fill: stroke }));
      svg.appendChild(elSvg('rect', { x: 327, y: cy - 6, width: 3.5, height: 12, rx: 1.5, fill: stroke }));
    } else if (!isMinus) {
      svg.appendChild(elSvg('rect', { x: 324, y: cy - 6, width: 3.5, height: 12, rx: 1.5, fill: stroke }));
    } else {
      svg.appendChild(elSvg('circle', { cx: 326, cy, r: 4.5, fill: 'none', stroke, 'stroke-width': 1.4, 'stroke-dasharray': '2 2' }));
    }
    svg.appendChild(elSvg('text', {
      x: 337, y: cy + 3.4, 'text-anchor': 'start', 'font-size': 8.0, 'font-weight': 700,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)'
    }, isOogenesis ? (idx === 0 ? `${gText} ★` : `${gText} (CP)`) : gText));
  });
  if (isOogenesis) {
    svg.appendChild(elSvg('text', { x: 401, y: 159, 'text-anchor': 'middle', 'font-size': 7.5, fill: 'var(--muted)' },
      '★ Ovócito maduro · (CP) Corpúsculo polar (mesmo perfil de risco)'));
  }

  // Painel de zigotos resultantes
  svg.appendChild(elSvg('rect', { x: 498, y: 16, width: 120, height: 118, rx: 10, fill: 'var(--accent-soft)', stroke: 'var(--accent-border)' }));
  svg.appendChild(elSvg('text', { x: 558, y: 34, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: 'var(--accent)' }, 'FECUNDAÇÃO (+n)'));
  const parts = String(sim.zygotes || '').split('·').map(s => s.trim());
  parts.forEach((p, idx) => {
    svg.appendChild(elSvg('text', {
      x: 558, y: 58 + idx * 22, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 600,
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
  host.hidden = false;
  if (!dna || !target) {
    // Ilustração esquemática inicial 3D (SpCas9 bilobada + gRNA + PAM NGG) antes da varredura
    const svgEmpty = elSvg('svg', {
      viewBox: '0 0 640 132',
      role: 'img',
      'aria-label': 'Esquema inicial CRISPR-Cas9: complexo ribonucleoproteico SpCas9, gRNA 20 nt e sítio PAM NGG'
    });
    const parts = [`<defs>${build3dDefs('cr3d')}</defs>`];
    parts.push(`<rect x="4" y="4" width="632" height="124" rx="10" fill="var(--bg)" stroke="var(--border)"/>`);
    emit3dEnzymeBlob(parts, {
      cx: 320, cy: 64, rx: 168, ry: 46, bilobed: true,
      fill: 'url(#cr3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 1.6,
      shadowFilter: 'url(#cr3d-shadow)'
    });
    parts.push(
      `<rect x="28" y="52" width="584" height="9" rx="3" fill="var(--surface-alt)" stroke="var(--border)"/>`,
      `<rect x="28" y="68" width="584" height="9" rx="3" fill="var(--surface-alt)" stroke="var(--border)"/>`,
      `<path d="M 184 52 Q 290 36 396 52" fill="none" stroke="var(--base-u)" stroke-width="2.1" stroke-dasharray="4 2"/>`
    );
    emit3dCapsule(parts, {
      x: 184, y: 50, width: 212, height: 14, rx: 4,
      fill: 'url(#cr3d-cap-lead)', stroke: 'var(--base-a)', strokeWidth: 1.2,
      label: 'gRNA Protospacer (20 nt · Seed 8 nt)', ink: '#ffffff', fontSize: 7.4
    });
    emit3dCapsule(parts, {
      x: 400, y: 49, width: 64, height: 16, rx: 4,
      fill: 'var(--base-t)', stroke: 'var(--surface)', strokeWidth: 1.1,
      label: 'PAM NGG', ink: '#ffffff', fontSize: 7.5
    });
    parts.push(
      `<line x1="364" y1="30" x2="364" y2="86" stroke="var(--danger)" stroke-width="2" stroke-dasharray="3 2"/>`,
      `<text x="364" y="16" text-anchor="middle" font-size="8.0" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--danger)" stroke="var(--surface)" stroke-width="3" paint-order="stroke">DSB (−3 pb)</text>`,
      `<text x="320" y="114" text-anchor="middle" font-size="8.4" font-family="IBM Plex Mono, monospace" fill="var(--muted)">Carregue uma sequência (≥24 nt) e clique em "Buscar Sítios PAM" para mapear alvos reais SpCas9/Cas12a.</text>`
    );
    svgEmpty.innerHTML = parts.join('');
    host.appendChild(svgEmpty);
    return;
  }

  const svg = elSvg('svg', {
    viewBox: '0 0 640 138',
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
    'font-size': 8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace',
    fill: isCas12a ? 'var(--base-u)' : 'var(--accent)'
  }, isCas12a ? 'LbCas12a (REC · RuvC)' : 'SpCas9 (REC · RuvC / HNH)'));

  // Dupla fita de DNA (+ superior, - inferior)
  svg.appendChild(elSvg('rect', { x: 24, y: 49, width: 592, height: 11, rx: 3, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('rect', { x: 24, y: 64, width: 592, height: 11, rx: 3, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 14, y: 58, 'text-anchor': 'end', 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)', 'font-weight': 700 }, "+5'"));
  svg.appendChild(elSvg('text', { x: 622, y: 58, 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)', 'font-weight': 700 }, "3'+"));
  svg.appendChild(elSvg('text', { x: 14, y: 73, 'text-anchor': 'end', 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)', 'font-weight': 700 }, "-3'"));
  svg.appendChild(elSvg('text', { x: 622, y: 73, 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)', 'font-weight': 700 }, "5'-"));

  // Protospacer + R-loop (20 nt)
  const strandY = isRev ? 63 : 48;
  svg.appendChild(elSvg('rect', { x: px1, y: strandY, width: Math.max(8, px2 - px1), height: 13, rx: 3, fill: 'rgba(37,99,235,0.22)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('path', {
    d: `M ${px1.toFixed(1)} ${isRev ? 76 : 48} Q ${((px1 + px2) / 2).toFixed(1)} ${isRev ? 86 : 38} ${px2.toFixed(1)} ${isRev ? 76 : 48}`,
    fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.8, 'stroke-dasharray': '3 2'
  }));

  // Região Seed (8 nt proximais ao PAM)
  const seedStart = (isCas12a !== isRev) ? protoStart : Math.max(protoStart, protoEnd - 8);
  const seedEnd = (isCas12a !== isRev) ? Math.min(protoEnd, protoStart + 8) : protoEnd;
  const sx1 = mapX(seedStart);
  const sx2 = mapX(seedEnd);
  svg.appendChild(elSvg('rect', { x: sx1, y: strandY, width: Math.max(6, sx2 - sx1), height: 13, rx: 2, fill: 'rgba(15,118,110,0.34)', stroke: 'var(--accent)', 'stroke-width': 1.5 }));

  // PAM (NGG/NAG ou TTTV) com anti-colisão horizontal contra o rótulo do corte
  svg.appendChild(elSvg('rect', { x: pamX1, y: strandY - 1, width: Math.max(8, pamX2 - pamX1), height: 15, rx: 3, fill: 'var(--base-t)' }));
  const cutX = mapX(target.cutPos);
  const cutCenterX = (isCas12a && target.cutPosBottom !== undefined) ? (cutX + mapX(target.cutPosBottom)) / 2 : cutX;
  const pamCenterX = Math.max(60, Math.min(580, (pamX1 + pamX2) / 2));
  const pamY = Math.abs(pamCenterX - cutCenterX) < 118 ? 29 : 16;
  svg.appendChild(elSvg('text', {
    x: pamCenterX.toFixed(1), y: pamY, 'text-anchor': 'middle',
    'font-size': 9, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace',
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

  // Legenda detalhada abaixo
  svg.appendChild(elSvg('text', { x: 24, y: 126, 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' },
    `${isCas12a ? 'Cas12a' : 'SpCas9'} (${target.strand}) · gRNA: ${target.protospacer} · Corte: nt ${target.cutPos} · GC ${target.gc}% (Seed ${target.seedGc}%) · Score ${target.score}%`));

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

  // Janela sombreada de Gargalo Populacional (G15..G22)
  if (bottleneck) {
    const bx1 = padL + (15 / 50) * plotW;
    const bx2 = padL + (22 / 50) * plotW;
    svg.appendChild(elSvg('rect', { x: bx1, y: padT, width: bx2 - bx1, height: plotH, fill: 'rgba(220,38,38,0.12)' }));
    svg.appendChild(elSvg('text', { x: (bx1 + bx2) / 2, y: padT + 12, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'Gargalo'));
  }

  // Grade horizontal (0.0, 0.5, 1.0)
  [0, 0.5, 1].forEach((val) => {
    const y = padT + (1 - val) * plotH;
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 9.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, val.toFixed(1)));
  });

  // Título do eixo Y
  svg.appendChild(elSvg('text', {
    x: 12, y: padT + plotH / 2, 'text-anchor': 'middle',
    'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)',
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

  // Legenda compacta colorida + traço (p₀, E[p], R1..R5) isolada acima do eixo 1.0 (padT=28)
  svg.appendChild(elSvg('text', { x: padL + 2, y: 14, 'font-size': 8.2, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, `⋯ p₀=${p0.toFixed(2)} · ━ E[p] determ. ·`));
  colors.forEach((clr, idx) => {
    const lx = 278 + idx * 58;
    const lineAttrs = { x1: lx, y1: 11.2, x2: lx + 14, y2: 11.2, stroke: clr, 'stroke-width': 2.1 };
    if (dashes[idx % dashes.length]) lineAttrs['stroke-dasharray'] = dashes[idx % dashes.length];
    svg.appendChild(elSvg('line', lineAttrs));
    svg.appendChild(elSvg('text', { x: lx + 18, y: 14, 'font-size': 8.2, fill: clr, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace' }, `R${idx + 1}`));
  });

  // Rótulos e título do eixo X
  [0, 10, 20, 30, 40, 50].forEach((g) => {
    const x = padL + (g / 50) * plotW;
    svg.appendChild(elSvg('text', { x, y: H - 18, 'text-anchor': 'middle', 'font-size': 9.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `G${g}`));
  });
  svg.appendChild(elSvg('text', { x: padL + plotW / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Geração (t)'));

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
  const chiasmaX = 114 + Math.round(t * 68);
  const splitFrac = (chiasmaX - 28) / (246 - 28);
  const splitX = Math.round(320 + splitFrac * 120);

  const svg = elSvg('svg', {
    viewBox: '0 0 640 144',
    role: 'img',
    'aria-label': `Crossing-over em fase ${isCis ? 'Cis' : 'Trans'} com taxa de recombinação ${(rSafe * 100).toFixed(0)}%`
  });

  // Painel esquerdo: Bivalente na Prófase I com Quiasma dinâmico
  svg.appendChild(elSvg('rect', { x: 6, y: 6, width: 258, height: 132, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 16, y: 21, 'font-size': 8.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
    `BIVALENTE (PRÓFASE I · ${isCis ? 'CIS AB/ab' : 'TRANS Ab/aB'})`));

  // Cromátide 1 (parental superior, accent)
  svg.appendChild(elSvg('line', { x1: 28, y1: 43, x2: 246, y2: 43, stroke: 'var(--accent)', 'stroke-width': 6, 'stroke-linecap': 'round' }));
  // Cromátide 4 (parental inferior, base-t)
  svg.appendChild(elSvg('line', { x1: 28, y1: 109, x2: 246, y2: 109, stroke: 'var(--base-t)', 'stroke-width': 6, 'stroke-linecap': 'round' }));

  // Cromátides internas 2 e 3: cruzam formando Quiasma se r > 0
  if (rSafe > 0.005) {
    svg.appendChild(elSvg('path', {
      d: `M 28 60 H ${chiasmaX - 18} C ${chiasmaX} 60, ${chiasmaX} 92, ${chiasmaX + 18} 92 H 246`,
      fill: 'none', stroke: 'var(--accent)', 'stroke-width': 5.5, 'stroke-linecap': 'round'
    }));
    svg.appendChild(elSvg('path', {
      d: `M 28 92 H ${chiasmaX - 18} C ${chiasmaX} 92, ${chiasmaX} 60, ${chiasmaX + 18} 60 H 246`,
      fill: 'none', stroke: 'var(--base-t)', 'stroke-width': 5.5, 'stroke-linecap': 'round'
    }));
    svg.appendChild(elSvg('circle', { cx: chiasmaX, cy: 76, r: 8, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1.6, 'stroke-dasharray': '3 2' }));
    const chiasmaLabel = rSafe >= 0.499
      ? 'Segregação Indep. (r = 0,50 · d → ∞)'
      : `Quiasma · r = ${(rSafe * 100).toFixed(0)}% (${(rSafe * 100).toFixed(0)} cM)`;
    svg.appendChild(elSvg('text', { x: 135, y: 129, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' },
      chiasmaLabel));
  } else {
    svg.appendChild(elSvg('line', { x1: 28, y1: 60, x2: 246, y2: 60, stroke: 'var(--accent)', 'stroke-width': 5.5, 'stroke-linecap': 'round' }));
    svg.appendChild(elSvg('line', { x1: 28, y1: 92, x2: 246, y2: 92, stroke: 'var(--base-t)', 'stroke-width': 5.5, 'stroke-linecap': 'round' }));
    svg.appendChild(elSvg('text', { x: 135, y: 129, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
      'Ligação Completa (r = 0 · Sem Quiasma)'));
  }

  // Centrômeros e marcadores dos loci A e B
  [51, 100].forEach((cy, i) => {
    svg.appendChild(elSvg('circle', { cx: 46, cy, r: 5.5, fill: 'var(--surface)', stroke: i === 0 ? 'var(--accent)' : 'var(--base-t)', 'stroke-width': 2 }));
  });
  const drawLocus = (x, y, txt, clr) => {
    svg.appendChild(elSvg('rect', { x: x - 8, y: y - 7, width: 16, height: 14, rx: 4, fill: 'var(--surface)', stroke: clr, 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x, y: y + 3.2, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: clr }, txt));
  };
  drawLocus(82, 43, par1[0], 'var(--accent)');
  drawLocus(82, 60, par1[0], 'var(--accent)');
  drawLocus(82, 92, par2[0], 'var(--base-t)');
  drawLocus(82, 109, par2[0], 'var(--base-t)');
  drawLocus(218, 43, par1[1], 'var(--accent)');
  drawLocus(218, 60, rSafe > 0.005 ? par2[1] : par1[1], rSafe > 0.005 ? 'var(--base-t)' : 'var(--accent)');
  drawLocus(218, 92, rSafe > 0.005 ? par1[1] : par2[1], rSafe > 0.005 ? 'var(--accent)' : 'var(--base-t)');
  drawLocus(218, 109, par2[1], 'var(--base-t)');

  // Seta Meiose I + II
  svg.appendChild(elSvg('text', { x: 286, y: 63, 'text-anchor': 'middle', 'font-size': 7.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Meiose'));
  svg.appendChild(elSvg('path', { d: 'M 270 72 H 298', stroke: 'var(--muted)', 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('polygon', { points: '295,67 304,72 295,77', fill: 'var(--muted)' }));

  // Painel direito: 4 Cromátides Haploides (com ponto de troca dinâmico) + Barras de Frequência proporcionais a r
  svg.appendChild(elSvg('rect', { x: 308, y: 6, width: 326, height: 132, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 320, y: 21, 'font-size': 8.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
    '4 GAMETAS HAPLOIDES RESULTANTES'));
  svg.appendChild(elSvg('text', { x: 626, y: 21, 'text-anchor': 'end', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
    'FREQUÊNCIA (r)'));

  const drawGamLocus = (parent, x, y, txt, clr) => {
    parent.appendChild(elSvg('rect', { x: x - 6.5, y: y - 6, width: 13, height: 12, rx: 3, fill: 'var(--surface)', stroke: clr, 'stroke-width': 1.2 }));
    parent.appendChild(elSvg('text', { x, y: y + 2.7, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: clr }, txt));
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
    gEl.appendChild(elSvg('text', { x: 450, y: row.y + 3.2, 'font-size': 8.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: row.isRec ? 'var(--danger)' : row.c1 },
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
    gEl.appendChild(elSvg('text', { x: 598, y: row.y + 3.2, 'text-anchor': 'end', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: row.isRec ? 'var(--danger)' : 'var(--fg)' },
      `${row.pct}%`));
    gEl.appendChild(elSvg('text', { x: 626, y: row.y + 3.0, 'text-anchor': 'end', 'font-size': 7.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: row.isRec ? 'var(--danger)' : 'var(--muted)' },
      row.kind));
    svg.appendChild(gEl);
  });

  host.appendChild(svg);
}
