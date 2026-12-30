/**
 * assets/js/beta/visuals_atlas_cytogen.js
 * Ilustrações SVG interativas do Capítulo 9 do Atlas Vivo:
 * Citogenética Dinâmica (Mitose, Meiose I & Meiose II) e Heredogramas clicáveis.
 */

import { renderPedigreeSvg, PEDIGREE_PATTERNS } from './labs_extra.js';
import { build3dDefs } from './svg_3d_defs.js';
import { isReducedMotion } from './core/dom_utils.js';
import { elSvg } from './core/svg_export.js';

function getAtlasLayer() {
  return (typeof document !== 'undefined' && document.body?.getAttribute('data-layer')) || 'intermediate';
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 9: CITOGENÉTICA DINÂMICA (MITOSE, MEIOSE I & MEIOSE II)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasCytogenSvg(host, mode = 'normal', { phase = 'meiosis2', playing = false, onPhaseChange = null, captionHost = null } = {}) {
  if (!host) return;
  host._rafCancel?.();
  host._rafCancel = null;
  host.textContent = '';

  const isBasic = getAtlasLayer() === 'basic';
  const modes = {
    mitosis: {
      title: isBasic ? 'MITOSE (1 CÉLULA → 2 CÉLULAS IDÊNTICAS 2n)' : 'MITOSE EQUACIONAL (2n → 2 Células 2n Idênticas)',
      gametes: ['2n', '2n'],
      color: 'var(--strand-lead)',
      caption: isBasic
        ? 'Na Mitose, os cromossomos duplicados se alinham no centro da célula e se dividem igualmente, formando duas células-filhas idênticas (2n).'
        : 'Na Mitose, cromossomos duplicados se alinham individualmente na placa metafásica com fibras bipolares anfitélicas e suas cromátides-irmãs separam-se igualmente para gerar duas células somáticas 2n.'
    },
    normal: {
      title: isBasic ? 'MEIOSE NORMAL (4 GAMETAS SAUDÁVEIS n)' : 'MEIOSE NORMAL (DISJUNÇÃO CORRETA · Crossing-over)',
      gametes: ['n', 'n', 'n', 'n'],
      color: 'var(--success)',
      caption: isBasic
        ? 'Na Meiose normal, os cromossomos trocam pedaços (crossing-over) e passam por duas divisões, formando 4 gametas saudáveis com metade dos cromossomos (n).'
        : 'Homólogos recombinam no paquíteno da Prófase I (crossing-over), separam-se na Meiose I em 2 células-filhas e as cromátides-irmãs segregam na Meiose II → 4 gametas euploides (n).'
    },
    m1: {
      title: isBasic ? 'ERRO NA MEIOSE I (CROMOSSOMOS NÃO SEPARAM)' : 'NÃO-DISJUNÇÃO NA MEIOSE I (PAR HOMÓLOGO JUNTO)',
      gametes: ['n+1', 'n+1', 'n−1', 'n−1'],
      color: 'var(--danger)',
      caption: isBasic
        ? 'Erro na 1ª divisão da Meiose: o par de cromossomos vai junto para o mesmo lado, deixando todos os 4 gametas com cromossomo sobrando (n+1) ou faltando (n−1).'
        : 'Erro em Meiose I: o par de homólogos não se separa na Anáfase I e migra para o mesmo polo → 100% gametas aneuploides (2 dissômicos heterodissômicos + 2 nulissômicos).'
    },
    m2: {
      title: isBasic ? 'ERRO NA MEIOSE II (METADE DOS GAMETAS ALTERADA)' : 'NÃO-DISJUNÇÃO NA MEIOSE II (CROMÁTIDES IRMÃS)',
      gametes: ['n', 'n', 'n+1', 'n−1'],
      color: 'var(--base-t)',
      caption: isBasic
        ? 'A 1ª divisão ocorre bem, mas na 2ª divisão um par de cópias não se separa → metade dos gametas sai normal (n) e metade sai alterada (n+1 e n−1).'
        : 'Meiose I normal (2 células-filhas), mas falha na separação das cromátides-irmãs em uma célula na Meiose II → 50% gametas normais (n) + 25% (n+1 isodissomia) + 25% (n−1).'
    }
  };
  const cfg = modes[mode] || modes.normal;
  const PHASE_KEYS = ['prophase', 'metaphase', 'anaphase', 'telophase', 'meiosis2'];
  const phaseTitles = {
    prophase: mode === 'mitosis' ? 'Prófase Mitótica' : 'Prófase I (Sinapse & Crossing-over)',
    metaphase: mode === 'mitosis' ? 'Metáfase (Fibras Bipolares)' : 'Metáfase I (Tétrades)',
    anaphase: mode === 'm1' ? 'Anáfase I (Não-Disjunção!)' : (mode === 'mitosis' ? 'Anáfase (Cromátides Irmãs)' : 'Anáfase I (Homólogos)'),
    telophase: mode === 'mitosis' ? 'Telófase & Citocinese (2n)' : 'Telófase I (2 Células-Filhas)',
    meiosis2: mode === 'mitosis' ? 'Células-Filhas Finais (2n)' : 'Meiose II (2 Células → 4 Gametas)'
  };

  const svg = elSvg('svg', { viewBox: '0 0 660 226', role: 'img', 'aria-label': `Simulação ${cfg.title}` });
  const mitDefs = elSvg('defs');
  mitDefs.innerHTML = build3dDefs('mit3d') +
    `<radialGradient id="mit3d-cent" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="var(--surface)"/><stop offset="100%" stop-color="var(--border)"/></radialGradient>`;
  const gStatic = elSvg('g');
  const gCell = elSvg('g');
  svg.append(mitDefs, gStatic, gCell);

  gStatic.appendChild(elSvg('rect', { x: 8, y: 6, width: 644, height: 214, rx: 12, fill: 'var(--bg)', stroke: 'var(--border)' }));
  gStatic.appendChild(elSvg('text', { x: 22, y: 24, 'font-size': 10, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: cfg.color }, cfg.title));

  gStatic.appendChild(elSvg('rect', { x: 406, y: 34, width: 234, height: 152, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', filter: 'url(#mit3d-shadow)' }));
  gStatic.appendChild(elSvg('text', { x: 523, y: 50, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' },
    mode === 'mitosis' ? 'RESULTADO: 2 CÉLULAS SOMÁTICAS' : 'RESULTADO: 4 GAMETAS HAPLOIDES'));

  cfg.gametes.forEach((g, idx) => {
    const gx = cfg.gametes.length === 2 ? (468 + idx * 110) : (464 + (idx % 2) * 116);
    const gy = cfg.gametes.length === 2 ? 114 : (84 + Math.floor(idx / 2) * 62);
    const isAnom = mode !== 'mitosis' && g !== 'n';
    const isZero = g.includes('−');
    const stroke = isAnom ? cfg.color : (mode === 'mitosis' ? 'var(--strand-lead)' : 'var(--success)');
    gStatic.appendChild(elSvg('circle', {
      cx: gx, cy: gy, r: 23, fill: 'var(--bg)', stroke, 'stroke-width': 1.9,
      'stroke-dasharray': isZero ? '4 3' : '',
      filter: 'url(#mit3d-shadow)'
    }));
    if (g === '2n') {
      gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--accent)' }));
      gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
    } else if (g === 'n') {
      const clr = idx < 2 ? 'var(--accent)' : 'var(--base-t)';
      const tipClr = idx === 1 ? 'var(--base-t)' : (idx === 2 ? 'var(--accent)' : null);
      gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 14, width: 5, height: 13, rx: 2, fill: clr }));
      if (tipClr) {
        gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 5.5, width: 5, height: 4.5, rx: 1.5, fill: tipClr }));
      }
    } else if (g.includes('+')) {
      if (mode === 'm2') {
        gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 5.5, width: 5, height: 4.5, rx: 1.5, fill: 'var(--accent)' }));
      } else {
        gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--accent)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
      }
    } else {
      gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'none', stroke: 'var(--muted)', 'stroke-dasharray': '2 2' }));
    }
    gStatic.appendChild(elSvg('text', { x: gx, y: gy + 14, 'text-anchor': 'middle', 'font-size': 9.6, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: stroke }, g));
  });

  const drawChrom = (parent, x, y, color, isX = true, chiasmaTipColor = null, scale = 1) => {
    const g = elSvg('g', { transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${scale})`, filter: 'url(#mit3d-shadow)' });
    if (isX) {
      g.appendChild(elSvg('line', { x1: -6, y1: -12, x2: 6, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: 6, y1: -12, x2: -6, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: -6.5, y1: -11.5, x2: 5.5, y2: 11.5, stroke: 'var(--surface)', 'stroke-opacity': 0.34, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: 5.5, y1: -11.5, x2: -6.5, y2: 11.5, stroke: 'var(--surface)', 'stroke-opacity': 0.34, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      if (chiasmaTipColor) {
        g.appendChild(elSvg('line', { x1: 2, y1: 4, x2: 6, y2: 12, stroke: chiasmaTipColor, 'stroke-width': 5.4, 'stroke-linecap': 'round' }));
      }
    } else {
      g.appendChild(elSvg('line', { x1: 0, y1: -12, x2: 0, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: -0.7, y1: -11.5, x2: -0.7, y2: 11.5, stroke: 'var(--surface)', 'stroke-opacity': 0.36, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      if (chiasmaTipColor) {
        g.appendChild(elSvg('line', { x1: 0, y1: 5, x2: 0, y2: 12, stroke: chiasmaTipColor, 'stroke-width': 5.4, 'stroke-linecap': 'round' }));
      }
    }
    g.appendChild(elSvg('circle', { cx: 0, cy: 0, r: 3.1, fill: 'url(#mit3d-cent)', stroke: color, 'stroke-width': 1.4 }));
    parent.appendChild(g);
  };

  const lerp = (a, b, f) => a + (b - a) * Math.max(0, Math.min(1, f));

  const renderPhaseFrame = (pFloat) => {
    gCell.textContent = '';
    const pIdx = Math.min(4, Math.floor(pFloat));
    const t = pFloat - pIdx;
    const phaseName = PHASE_KEYS[Math.min(4, Math.round(pFloat))];
    const showChiasma = mode !== 'mitosis' && pFloat >= 0.45;

    if (mode !== 'mitosis' && pFloat >= 3.05) {
      const m2t = Math.min(1, (pFloat - 3.05) / 0.85);
      const cellFill = 'color-mix(in srgb, var(--accent) 11%, var(--surface))';
      [118, 294].forEach((cx, cellIdx) => {
        if (m2t < 0.72) {
          gCell.appendChild(elSvg('ellipse', { cx, cy: 111, rx: 74, ry: 58, fill: cellFill, stroke: cfg.color, 'stroke-width': 1.9, filter: 'url(#mit3d-shadow)' }));
          gCell.appendChild(elSvg('line', { x1: cx - 54, y1: 111, x2: cx + 54, y2: 111, stroke: 'var(--border)', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }));
          [56, 166].forEach((py) => gCell.appendChild(elSvg('circle', { cx, cy: py, r: 3.6, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 1 })));
        } else {
          gCell.appendChild(elSvg('ellipse', { cx, cy: 76, rx: 66, ry: 27, fill: cellFill, stroke: cfg.color, 'stroke-width': 1.7, filter: 'url(#mit3d-shadow)' }));
          gCell.appendChild(elSvg('ellipse', { cx, cy: 146, rx: 66, ry: 27, fill: cellFill, stroke: cfg.color, 'stroke-width': 1.7, filter: 'url(#mit3d-shadow)' }));
        }
        const dy = lerp(0, 35, m2t);
        if (mode === 'normal') {
          const baseClr = cellIdx === 0 ? 'var(--accent)' : 'var(--base-t)';
          const recClr = cellIdx === 0 ? 'var(--base-t)' : 'var(--accent)';
          if (m2t < 0.2) {
            drawChrom(gCell, cx, 111, baseClr, true, recClr, 0.92);
          } else {
            drawChrom(gCell, cx, 111 - dy, baseClr, false, cellIdx === 0 ? null : recClr, 0.85);
            drawChrom(gCell, cx, 111 + dy, baseClr, false, cellIdx === 0 ? recClr : null, 0.85);
          }
        } else if (mode === 'm1') {
          if (cellIdx === 0) {
            if (m2t < 0.2) {
              drawChrom(gCell, cx - 14, 111, 'var(--accent)', true, 'var(--base-t)', 0.86);
              drawChrom(gCell, cx + 14, 111, 'var(--base-t)', true, 'var(--accent)', 0.86);
            } else {
              drawChrom(gCell, cx - 12, 111 - dy, 'var(--accent)', false, null, 0.82);
              drawChrom(gCell, cx + 12, 111 - dy, 'var(--base-t)', false, 'var(--accent)', 0.82);
              drawChrom(gCell, cx - 12, 111 + dy, 'var(--accent)', false, 'var(--base-t)', 0.82);
              drawChrom(gCell, cx + 12, 111 + dy, 'var(--base-t)', false, null, 0.82);
            }
          } else {
            gCell.appendChild(elSvg('text', { x: cx, y: 79, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'n−1 (vazio)'));
            gCell.appendChild(elSvg('text', { x: cx, y: 149, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'n−1 (vazio)'));
          }
        } else if (mode === 'm2') {
          if (cellIdx === 0) {
            if (m2t < 0.2) {
              drawChrom(gCell, cx, 111, 'var(--accent)', true, 'var(--base-t)', 0.9);
            } else {
              drawChrom(gCell, cx, 111 - dy, 'var(--accent)', false, null, 0.85);
              drawChrom(gCell, cx, 111 + dy, 'var(--accent)', false, 'var(--base-t)', 0.85);
            }
          } else {
            const uy = 111 - dy;
            drawChrom(gCell, cx - 10, uy, 'var(--base-t)', false, null, 0.84);
            drawChrom(gCell, cx + 10, uy, 'var(--base-t)', false, 'var(--accent)', 0.84);
            if (m2t >= 0.45) {
              gCell.appendChild(elSvg('text', { x: cx, y: 149, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, 'n−1 (vazio)'));
            }
          }
        }
      });

      gCell.appendChild(elSvg('rect', { x: 22, y: 176, width: 266, height: 22, rx: 11, fill: 'var(--accent-soft)', stroke: cfg.color, 'stroke-width': 1.2 }));
      gCell.appendChild(elSvg('text', { x: 155, y: 190.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: cfg.color },
        phaseTitles[phaseName] || phaseTitles.meiosis2));
      return;
    }

    const pinch = pFloat >= 2.6 ? Math.min(26, (pFloat - 2.6) * 26) : 0;
    const cellPath = pinch > 1
      ? `M 64 52 C 146 52, 186 ${68 + pinch}, 206 ${96 + pinch * 0.4} C 226 ${68 + pinch}, 266 52, 348 52 C 384 52, 392 170, 348 170 C 266 170, 226 ${154 - pinch}, 206 ${126 - pinch * 0.4} C 186 ${154 - pinch}, 146 170, 64 170 C 20 170, 28 52, 64 52 Z`
      : 'M 64 50 H 348 C 384 50, 392 172, 348 172 H 64 C 20 172, 28 50, 64 50 Z';
    gCell.appendChild(elSvg('path', { d: cellPath, fill: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', stroke: cfg.color, 'stroke-width': 2, filter: 'url(#mit3d-shadow)' }));
    if (pFloat >= 2.8) {
      gCell.appendChild(elSvg('line', { x1: 206, y1: 94, x2: 206, y2: 128, stroke: cfg.color, 'stroke-width': 2.2, 'stroke-dasharray': '3 2', opacity: 0.72 }));
    }

    [48, 364].forEach((px) => {
      for (let a = 0; a < 8; a++) {
        const rad = (a * Math.PI) / 4;
        gCell.appendChild(elSvg('line', {
          x1: (px + Math.cos(rad) * 5).toFixed(1),
          y1: (111 + Math.sin(rad) * 5).toFixed(1),
          x2: (px + Math.cos(rad) * 12).toFixed(1),
          y2: (111 + Math.sin(rad) * 12).toFixed(1),
          stroke: 'var(--accent)', 'stroke-width': 1.1, opacity: 0.45
        }));
      }
      gCell.appendChild(elSvg('circle', { cx: px, cy: 111, r: 4.8, fill: 'var(--accent)', stroke: 'var(--surface)', 'stroke-width': 1.2 }));
    });
    if (pFloat >= 0.4 && pFloat <= 3.6) {
      [78, 111, 144].forEach((my) => {
        gCell.appendChild(elSvg('path', {
          d: `M 53 111 Q 206 ${my} 359 111`,
          fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.34
        }));
      });
    }
    if (pFloat >= 0.7 && pFloat <= 1.9) {
      gCell.appendChild(elSvg('line', { x1: 206, y1: 56, x2: 206, y2: 166, stroke: 'var(--border)', 'stroke-width': 1.4, 'stroke-dasharray': '4 3' }));
    }

    if (mode === 'mitosis') {
      const yA = 88;
      const yB = 134;
      if (pFloat < 1.2) {
        const xOff = pFloat < 1 ? lerp(18, 0, t) : 0;
        const x1 = 206 - xOff;
        const x2 = 206 + xOff;
        if (pFloat >= 0.4) {
          [[x1, yA], [x2, yB]].forEach(([cx, cy]) => {
            gCell.appendChild(elSvg('line', { x1: 48, y1: 111, x2: cx, y2: cy, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.72 }));
            gCell.appendChild(elSvg('line', { x1: 364, y1: 111, x2: cx, y2: cy, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.72 }));
          });
        }
        drawChrom(gCell, x1, yA, 'var(--accent)', true, null);
        drawChrom(gCell, x2, yB, 'var(--base-t)', true, null);
      } else {
        const sep = pFloat < 2.2 ? lerp(0, 94, (pFloat - 1.2) / 1.0) : 94;
        const xL = 206 - sep;
        const xR = 206 + sep;
        if (pFloat <= 3.1) {
          [[xL, yA, 48], [xR, yA, 364], [xL, yB, 48], [xR, yB, 364]].forEach(([cx, cy, px]) => {
            gCell.appendChild(elSvg('line', { x1: px, y1: 111, x2: cx, y2: cy, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.72 }));
          });
        }
        drawChrom(gCell, xL, yA, 'var(--accent)', false, null);
        drawChrom(gCell, xR, yA, 'var(--accent)', false, null);
        drawChrom(gCell, xL, yB, 'var(--base-t)', false, null);
        drawChrom(gCell, xR, yB, 'var(--base-t)', false, null);
      }
    } else {
      let xA = 206;
      let yA = 92;
      let xB = 206;
      let yB = 130;
      if (pFloat < 1) {
        xA = lerp(188, 206, t);
        xB = lerp(224, 206, t);
        yA = lerp(102, 92, t);
        yB = lerp(122, 130, t);
      } else if (pFloat < 2) {
        if (mode === 'm1') {
          xA = lerp(206, 108, t);
          xB = lerp(206, 126, t);
        } else {
          xA = lerp(206, 118, t);
          xB = lerp(206, 294, t);
        }
      } else {
        if (mode === 'm1') {
          xA = 108; xB = 126; yA = 94; yB = 128;
        } else {
          xA = 118; xB = 294;
        }
      }
      if (pFloat >= 0.4) {
        gCell.appendChild(elSvg('line', { x1: 48, y1: 111, x2: xA, y2: yA, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.7 }));
        gCell.appendChild(elSvg('line', { x1: mode === 'm1' && pFloat >= 1.2 ? 48 : 364, y1: 111, x2: xB, y2: yB, stroke: mode === 'm1' && pFloat >= 1.2 ? 'var(--danger)' : 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.75 }));
      }
      drawChrom(gCell, xA, yA, 'var(--accent)', true, showChiasma ? 'var(--base-t)' : null);
      drawChrom(gCell, xB, yB, 'var(--base-t)', true, showChiasma ? 'var(--accent)' : null);
    }

    gCell.appendChild(elSvg('rect', { x: 22, y: 176, width: 266, height: 22, rx: 11, fill: 'var(--accent-soft)', stroke: cfg.color, 'stroke-width': 1.2 }));
    gCell.appendChild(elSvg('text', { x: 155, y: 190.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: cfg.color },
      phaseTitles[phaseName] || phaseTitles.prophase));
  };

  svg.appendChild(elSvg('text', { x: 330, y: 210, 'text-anchor': 'middle', 'font-size': 8.6, fill: 'var(--muted)' },
    mode === 'mitosis'
      ? 'Mitose: 2 células-filhas diploides (2n) geneticamente idênticas (sem crossing-over)'
      : (mode === 'm2'
        ? 'Não-Disjunção M-II: gameta (n+1) recebe 2 cromátides-irmãs da mesma origem (isodissomia)'
        : 'Cromátides azul (materna) e âmbar (paterna) · Pontas trocadas indicam recombinação por crossing-over')));

  host.appendChild(svg);
  if (captionHost) captionHost.textContent = cfg.caption;

  const startIdx = Math.max(0, PHASE_KEYS.indexOf(phase));
  let curFloat = startIdx;
  renderPhaseFrame(curFloat);

  const reduced = isReducedMotion();
  if (playing && !reduced) {
    let rafId = 0;
    let lastTs = 0;
    let lastDiscrete = startIdx;
    const stopLoop = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    };
    const step = (ts) => {
      if (!host.isConnected || document.hidden) {
        stopLoop();
        return;
      }
      const chEl = host.closest?.('.atlas-chapter');
      const isVisible = host.offsetParent !== null || (chEl && !chEl.hidden);
      if (isVisible) {
        const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
        curFloat = (curFloat + dt * 0.62) % 4.6;
        const discrete = Math.min(4, Math.round(curFloat));
        if (discrete !== lastDiscrete) {
          lastDiscrete = discrete;
          onPhaseChange?.(PHASE_KEYS[discrete]);
        }
        renderPhaseFrame(curFloat);
      }
      lastTs = ts;
      rafId = requestAnimationFrame(step);
    };
    const startLoop = () => {
      if (rafId || document.hidden || !host.isConnected) return;
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    };
    const onVisibilityChange = () => {
      if (!host.isConnected) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
        stopLoop();
        return;
      }
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();
    host._rafCancel = () => {
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }
}

export function renderAtlasPedigreeSvg(host, descHost, patternKey = 'AR', { showGenotypes = true, consang = false } = {}) {
  if (!host) return;
  host.textContent = '';
  const pat = PEDIGREE_PATTERNS[patternKey] || PEDIGREE_PATTERNS.AR;
  const svg = renderPedigreeSvg(patternKey, { showGenotypes, showCarriers: true, showProband: true, consang });
  host.appendChild(svg);
  if (descHost) descHost.textContent = `${pat.name}: ${pat.desc}`;

  const shapes = [...svg.querySelectorAll('rect[width="32"][height="32"], circle[r="16"]')];
  const nodeIds = Object.keys(pat.genotypes || {});
  shapes.forEach((sh, idx) => {
    const id = nodeIds[idx];
    if (!id) return;
    sh.setAttribute('data-ped-node', id);
    sh.setAttribute('role', 'button');
    sh.setAttribute('tabindex', '0');
    sh.setAttribute('aria-label', `Inspecionar indivíduo ${id}`);
    const inspect = () => {
      const isAff = pat.affected?.has(id);
      const isCar = pat.carriers?.has(id);
      const geno = pat.genotypes?.[id] || '—';
      const status = isAff ? 'Afetado(a)' : (isCar ? 'Portador(a) assintomático(a)' : 'Não afetado(a)');
      shapes.forEach((s) => s.setAttribute('stroke-width', s === sh ? '3.4' : '2'));
      if (descHost) {
        descHost.textContent = `Indivíduo ${id} (${status} · Genótipo: ${geno}) — ${pat.name}. ${pat.recurrence || pat.desc}`;
      }
    };
    sh.addEventListener('click', inspect);
    sh.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        inspect();
      }
    });
  });
}
