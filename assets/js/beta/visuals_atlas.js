/**
 * assets/js/beta/visuals_atlas.js
 * Elementos visuais e gráficos interativos do Modo 1: Atlas Vivo (Bloco 2):
 * - Cap. 4: Ilustração SVG comparativa Normal vs Mutante (HbS, Beta-Talassemia, CFTR)
 * - Cap. 1: Barra proporcional de Chargaff + Dupla-Hélice SVG antiparalela + Tm/Pontes H
 * - Cap. 2: Diagrama SVG de Pré-RNAm, Lariat de Íntrons e Splicing Alternativo
 * - Cap. 3: Roda de Códons SVG Circular (3 anéis interativos) + Preview 2D sincronizado
 */

import { CODONS } from './bio.js';
import { renderPedigreeSvg, PEDIGREE_PATTERNS } from './labs_extra.js';
import { GROOVE_OFFSET, emitHelixRibbon } from './dna_glyphs.js';
import { build3dDefs, emit3dSphere, emit3dCapsule, emit3dEnzymeBlob } from './svg_3d_defs.js';
import { renderAminoAcidSvg } from './aa_svg_structures.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function appendMarkupGroup(svg, markup = '') {
  if (!markup) return null;
  const g = elSvg('g');
  g.innerHTML = markup;
  svg.appendChild(g);
  return g;
}

function elSvg(tag, attrs = {}, text = '') {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 4: PATOLOGIA MOLECULAR (SVG COMPARATIVO WT vs MUT)
 * ═══════════════════════════════════════════════════════════════ */
export function renderDiseaseSvg(host, diseaseKey = 'sickle', isMut = false) {
  if (!host) return;
  host.textContent = '';

  const svg = elSvg('svg', {
    viewBox: '0 0 420 124',
    role: 'img',
    'aria-label': `Esquema molecular ${isMut ? 'mutante' : 'normal'} para ${diseaseKey}`
  });

  if (diseaseKey === 'sickle') {
    const d5Defs = elSvg('defs');
    d5Defs.innerHTML = build3dDefs('a5d');
    svg.appendChild(d5Defs);
    // Lado esquerdo: Tetrâmero α₂β₂ real com esferas 3D (emit3dSphere), grupos Heme e bolso hidrofóbico Val6
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 198, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 18, y: 22, 'font-size': 9.4, 'font-weight': 700, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'HbS (α₂β₂ˢ · Val6 Hidrofóbico)' : 'HbA (α₂β₂ · Glu6 Solúvel)'));

    const drawTetramer = (cx, cy, sc = 1, mut = false, tIdx = 0) => {
      const g = elSvg('g', { transform: `translate(${cx},${cy}) scale(${sc})` });
      const flip = tIdx % 2 === 1;
      const subs = flip
        ? [
            { x: 12.5, y: -11, lbl: 'α₁', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)' },
            { x: -12.5, y: -11, lbl: 'β₂', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)' },
            { x: 12.5, y: 11, lbl: 'β₁', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)' },
            { x: -12.5, y: 11, lbl: 'α₂', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)' }
          ]
        : [
            { x: -12.5, y: -11, lbl: 'α₁', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)' },
            { x: 12.5, y: -11, lbl: 'β₁', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)' },
            { x: -12.5, y: 11, lbl: 'β₂', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)' },
            { x: 12.5, y: 11, lbl: 'α₂', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)' }
          ];
      const parts = [];
      subs.forEach((s) => {
        emit3dSphere(parts, {
          cx: s.x, cy: s.y, r: 12.2,
          fill: s.fill, stroke: s.stroke, strokeWidth: 1.2,
          label: '', shadowFilter: 'url(#a5d-shadow)'
        });
        parts.push(
          `<text x="${s.x}" y="${(s.y - 1.6).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="800" fill="#ffffff">${s.lbl}</text>`,
          `<circle cx="${s.x}" cy="${(s.y + 5.6).toFixed(1)}" r="2.9" fill="url(#a5d-bead-gold)" stroke="#fde68a" stroke-width="0.7"/>`
        );
      });
      g.innerHTML = parts.join('');
      if (mut) {
        if (!flip) {
          g.appendChild(elSvg('polygon', { points: '23.5,-15 30.5,-11 23.5,-7', fill: 'var(--danger)' }));
        } else {
          g.appendChild(elSvg('path', { d: 'M-24.5,-15 L-19,-11 L-24.5,-7', fill: 'var(--bg)', stroke: 'var(--danger)', 'stroke-width': 1.3 }));
        }
      }
      svg.appendChild(g);
    };

    if (isMut) {
      // Dois tetrâmeros acoplados via contato estrito β₁ (Val6) -> bolso Phe85/Leu88 (β₂ vizinha)
      svg.appendChild(elSvg('line', { x1: 68, y1: 50, x2: 146, y2: 50, stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '3 2', opacity: 0.72 }));
      drawTetramer(62, 60, 0.92, true, 0);
      drawTetramer(152, 60, 0.92, true, 1);
      svg.appendChild(elSvg('text', { x: 107, y: 99, 'text-anchor': 'middle', 'font-size': 8.0, fill: 'var(--danger)', 'font-weight': 700 }, 'Val6 (β₁) → Bolso Phe85/Leu88 (β₂)'));
      svg.appendChild(elSvg('text', { x: 107, y: 111, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--muted)' }, 'Polimerização em fibras desoxi-HbS'));
    } else {
      drawTetramer(58, 59, 0.9, false);
      drawTetramer(148, 63, 0.9, false);
      svg.appendChild(elSvg('text', { x: 107, y: 101, 'text-anchor': 'middle', 'font-size': 8.6, fill: 'var(--accent)', 'font-weight': 700 }, 'Tetrâmeros α₂β₂ livres e solúveis'));
      svg.appendChild(elSvg('text', { x: 107, y: 112, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--muted)' }, 'Glu6 polar repele agregação'));
    }

    // Lado direito: Morfologia da Hemácia com profundidade bicôncava suave (sem borda interna ou furo)
    const defs = elSvg('defs');
    const rbcGrad = elSvg('radialGradient', { id: 'atlas-rbc-biconcave', cx: '45%', cy: '42%', r: '58%' });
    rbcGrad.appendChild(elSvg('stop', { offset: '0%', 'stop-color': '#f87171', 'stop-opacity': 0.96 }));
    rbcGrad.appendChild(elSvg('stop', { offset: '55%', 'stop-color': '#ef4444', 'stop-opacity': 0.96 }));
    rbcGrad.appendChild(elSvg('stop', { offset: '84%', 'stop-color': '#dc2626', 'stop-opacity': 0.98 }));
    rbcGrad.appendChild(elSvg('stop', { offset: '100%', 'stop-color': '#991b1b', 'stop-opacity': 1 }));
    const rbcDimple = elSvg('radialGradient', { id: 'atlas-rbc-dimple', cx: '50%', cy: '50%', r: '52%' });
    rbcDimple.appendChild(elSvg('stop', { offset: '0%', 'stop-color': '#7f1d1d', 'stop-opacity': 0.56 }));
    rbcDimple.appendChild(elSvg('stop', { offset: '62%', 'stop-color': '#b91c1c', 'stop-opacity': 0.24 }));
    rbcDimple.appendChild(elSvg('stop', { offset: '100%', 'stop-color': '#ef4444', 'stop-opacity': 0 }));
    defs.append(rbcGrad, rbcDimple);
    svg.appendChild(defs);

    svg.appendChild(elSvg('rect', { x: 214, y: 6, width: 198, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 224, y: 22, 'font-size': 9.4, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, 'ERITRÓCITO'));
    if (isMut) {
      svg.appendChild(elSvg('path', {
        d: 'M284 36 C268 58, 278 88, 316 92 C344 94, 360 80, 360 68 C344 76, 314 74, 304 54 C300 45, 294 38, 284 36 Z',
        fill: 'url(#atlas-rbc-biconcave)', stroke: '#991b1b', 'stroke-width': 1.8
      }));
      // Fibras internas de HbS distorcendo a membrana
      svg.appendChild(elSvg('path', { d: 'M284 54 Q306 78 346 80', fill: 'none', stroke: '#fee2e2', 'stroke-width': 1.3, 'stroke-dasharray': '4 2', opacity: 0.78 }));
      svg.appendChild(elSvg('path', { d: 'M288 64 Q310 84 342 84', fill: 'none', stroke: '#fecaca', 'stroke-width': 1.1, 'stroke-dasharray': '3 2', opacity: 0.72 }));
      svg.appendChild(elSvg('text', { x: 313, y: 109, 'text-anchor': 'middle', 'font-size': 8.8, fill: 'var(--danger)', 'font-weight': 700 }, 'Foice rígida (vaso-oclusão)'));
    } else {
      // Sombra projetada suave + disco bicôncavo volumétrico + concavidade central sombreada (sem furo) + brilho especular
      svg.appendChild(elSvg('ellipse', { cx: 315, cy: 87, rx: 32, ry: 5, fill: 'rgba(15,23,42,0.12)' }));
      svg.appendChild(elSvg('ellipse', { cx: 313, cy: 61, rx: 39, ry: 23, fill: 'url(#atlas-rbc-biconcave)', stroke: '#b91c1c', 'stroke-width': 1.4 }));
      svg.appendChild(elSvg('ellipse', { cx: 313, cy: 61, rx: 22, ry: 11.5, fill: 'url(#atlas-rbc-dimple)' }));
      svg.appendChild(elSvg('path', { d: 'M286 48 Q304 39 330 43', fill: 'none', stroke: '#ffffff', 'stroke-width': 2.3, 'stroke-linecap': 'round', opacity: 0.52 }));
      svg.appendChild(elSvg('path', { d: 'M298 69 Q313 73 328 69', fill: 'none', stroke: '#fecaca', 'stroke-width': 1.2, 'stroke-linecap': 'round', opacity: 0.42 }));
      svg.appendChild(elSvg('text', { x: 313, y: 109, 'text-anchor': 'middle', 'font-size': 8.8, fill: 'var(--accent)', 'font-weight': 700 }, 'Disco bicôncavo flexível'));
    }
  } else if (diseaseKey === 'thalassemia') {
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 404, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 20, y: 22, 'font-size': 9.1, 'font-weight': 700, fill: isMut ? 'var(--danger)' : 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'HBB c.47G>A · CÓDON 16 UAG (p.Trp16* · NMD)' : 'HBB ÉXON 1 · CÓDON 16 UGG (Trp16 ÍNTEGRO + HEME)'));

    const codons = isMut ? ['...', 'GCC', 'CUG', 'UAG'] : ['...', 'GCC', 'CUG', 'UGG', 'GGC', 'AAG'];
    codons.forEach((c, idx) => {
      const x = 20 + idx * 46;
      const isStop = c === 'UAG';
      const isCtx = c === '...';
      svg.appendChild(elSvg('rect', {
        x, y: 34, width: 40, height: 20, rx: 5,
        fill: isStop ? 'rgba(126,34,206,0.20)' : 'var(--surface)',
        stroke: isStop ? 'var(--base-u)' : (isCtx ? 'var(--border)' : 'var(--accent)'),
        'stroke-width': isStop ? 2 : 1.3
      }));
      svg.appendChild(elSvg('text', {
        x: x + 20, y: 48, 'text-anchor': 'middle', 'font-size': 9.2, 'font-weight': 700,
        'font-family': 'IBM Plex Mono, monospace', fill: isStop ? 'var(--base-u)' : (isCtx ? 'var(--muted)' : 'currentColor')
      }, c));

      if (!isStop) {
        if (idx > 0) svg.appendChild(elSvg('line', { x1: x - 26, y1: 75, x2: x + 20, y2: 75, stroke: 'var(--accent)', 'stroke-width': 2.2 }));
        svg.appendChild(elSvg('circle', { cx: x + 20, cy: 75, r: 6.5, fill: isCtx ? 'var(--muted)' : 'var(--accent)' }));
      } else {
        svg.appendChild(elSvg('text', { x: x + 20, y: 78, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 700, fill: 'var(--danger)' }, '✕ eRF1'));
      }
    });

    // Domínio globina dobrado à direita (íntegro com Heme vs ausente/degradado)
    if (isMut) {
      svg.appendChild(elSvg('path', {
        d: 'M304 62 Q326 42 352 62 Q376 82 394 58',
        fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.5, 'stroke-dasharray': '4 3', opacity: 0.65
      }));
      svg.appendChild(elSvg('rect', { x: 320, y: 66, width: 76, height: 22, rx: 6, fill: 'rgba(220,38,38,0.14)', stroke: 'var(--danger)', 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('text', { x: 358, y: 80, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 700, fill: 'var(--danger)' }, 'Sem Heme · NMD'));
    } else {
      svg.appendChild(elSvg('path', {
        d: 'M348 75 C354 44, 396 44, 396 66 C396 86, 362 88, 362 66',
        fill: 'rgba(15,118,110,0.16)', stroke: 'var(--accent)', 'stroke-width': 2.4
      }));
      svg.appendChild(elSvg('circle', { cx: 378, cy: 65, r: 6, fill: '#b45309', stroke: '#fff', 'stroke-width': 1.2 }));
      svg.appendChild(elSvg('text', { x: 378, y: 67.5, 'text-anchor': 'middle', 'font-size': 6.2, 'font-weight': 700, fill: '#fff' }, 'Fe'));
    }

    svg.appendChild(elSvg('text', { x: 210, y: 108, 'text-anchor': 'middle', 'font-size': 8.8, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-weight': 600 },
      isMut ? 'Cadeia truncada (NMD) perde domínio heme → anemia microcítica por déficit de β-globina' : 'Cadeia íntegra dobra-se em torno do grupo Heme (Fe²⁺) para transportar O₂'));
  } else {
    // Fibrose Cística (CFTR): Bicamada fosfolipídica real (cabeças polares + caudas) + canal transmembrana Cl⁻
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 404, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 20, y: 21, 'font-size': 9.4, 'font-weight': 700, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'CANAL CFTR ΔF508 (RETIDO NO RE · MUCO ESPESSO)' : 'CANAL CFTR NA MEMBRANA APICAL (TRANSPORTE DE Cl⁻)'));

    // Desenha fosfolipídios nas 2 monocamadas (deixando o poro aberto em x=178..242 quando normal)
    for (let px = 26; px <= 394; px += 12) {
      if (!isMut && px >= 176 && px <= 244) continue;
      if (isMut && px >= 188 && px <= 232) continue;
      // Folheto apical (topo)
      svg.appendChild(elSvg('circle', { cx: px, cy: 46, r: 4.2, fill: 'var(--base-t)', opacity: 0.72 }));
      svg.appendChild(elSvg('line', { x1: px - 1.5, y1: 50, x2: px - 2, y2: 60, stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.65 }));
      svg.appendChild(elSvg('line', { x1: px + 1.5, y1: 50, x2: px + 2, y2: 60, stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.65 }));
      // Folheto citosólico (base)
      svg.appendChild(elSvg('circle', { cx: px, cy: 76, r: 4.2, fill: 'var(--base-t)', opacity: 0.72 }));
      svg.appendChild(elSvg('line', { x1: px - 1.5, y1: 72, x2: px - 2, y2: 62, stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.65 }));
      svg.appendChild(elSvg('line', { x1: px + 1.5, y1: 72, x2: px + 2, y2: 62, stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.65 }));
    }

    if (isMut) {
      // Muco espesso no lúmen apical + canal mal dobrado retido abaixo (citosol/RE)
      svg.appendChild(elSvg('path', { d: 'M156 34 Q182 26 210 34 T264 34', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.35 }));
      svg.appendChild(elSvg('rect', { x: 186, y: 40, width: 48, height: 42, rx: 10, fill: 'rgba(220,38,38,0.16)', stroke: 'var(--danger)', 'stroke-width': 1.9, 'stroke-dasharray': '4 3' }));
      svg.appendChild(elSvg('text', { x: 210, y: 64, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: 'var(--danger)' }, '✕ Cl⁻'));
      svg.appendChild(elSvg('text', { x: 312, y: 35, 'font-size': 7.8, 'font-weight': 700, fill: 'var(--danger)' }, 'Muco desidratado'));
      svg.appendChild(elSvg('text', { x: 210, y: 106, 'text-anchor': 'middle', 'font-size': 8.8, fill: 'var(--danger)', 'font-weight': 600 }, 'Perda de Phe508 → dobramento falho e degradação no proteassomo (RE)'));
    } else {
      // 2 Domínios transmembrana (TMD1/TMD2) + 2 Domínios NBD1/NBD2 citosólicos + fluxo Cl⁻
      svg.appendChild(elSvg('rect', { x: 178, y: 36, width: 18, height: 48, rx: 7, fill: 'var(--accent)', stroke: '#0f766e', 'stroke-width': 1.2 }));
      svg.appendChild(elSvg('rect', { x: 224, y: 36, width: 18, height: 48, rx: 7, fill: 'var(--accent)', stroke: '#0f766e', 'stroke-width': 1.2 }));
      svg.appendChild(elSvg('ellipse', { cx: 187, cy: 89, rx: 11, ry: 6, fill: 'rgba(15,118,110,0.22)', stroke: 'var(--accent)', 'stroke-width': 1.2 }));
      svg.appendChild(elSvg('ellipse', { cx: 233, cy: 89, rx: 11, ry: 6, fill: 'rgba(15,118,110,0.22)', stroke: 'var(--accent)', 'stroke-width': 1.2 }));
      svg.appendChild(elSvg('line', { x1: 210, y1: 90, x2: 210, y2: 28, stroke: 'var(--base-a)', 'stroke-width': 2.4, 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('polygon', { points: '205,34 215,34 210,25', fill: 'var(--base-a)' }));
      [38, 60, 82].forEach((iy) => {
        svg.appendChild(elSvg('circle', { cx: 210, cy: iy, r: 6.5, fill: 'var(--base-a)', opacity: 0.92 }));
        svg.appendChild(elSvg('text', { x: 210, y: iy + 2.5, 'text-anchor': 'middle', 'font-size': 6.4, 'font-weight': 700, fill: '#fff' }, 'Cl⁻'));
      });
      svg.appendChild(elSvg('text', { x: 306, y: 35, 'font-size': 7.8, 'font-weight': 700, fill: 'var(--base-a)' }, 'H₂O + Muco fluido'));
      svg.appendChild(elSvg('text', { x: 210, y: 109, 'text-anchor': 'middle', 'font-size': 8.8, fill: 'var(--accent)', 'font-weight': 600 }, 'Canal TMD1/TMD2 + NBD ativo exporta Cl⁻ e hidrata o epitélio'));
    }
  }

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 2: REGRA DE CHARGAFF + DUPLA HÉLICE B-DNA 3D ANIMADA
 * ═══════════════════════════════════════════════════════════════ */
export function renderChargaffVisual(barHost, helixHost, aPct = 28, { animated = true } = {}) {
  const a = aPct;
  const t = aPct;
  const g = (100 - 2 * aPct) / 2;
  const c = g;
  const gcTotal = g + c;
  const avgHbonds = (2 + gcTotal / 100).toFixed(2);

  if (barHost) {
    barHost.textContent = '';
    const stack = document.createElement('div');
    stack.className = 'chargaff-bar-track mono';
    [
      { base: 'A', pct: a, cls: 'bg-A', bonds: '2H' },
      { base: 'T', pct: t, cls: 'bg-T', bonds: '2H' },
      { base: 'C', pct: c, cls: 'bg-C', bonds: '3H' },
      { base: 'G', pct: g, cls: 'bg-G', bonds: '3H' }
    ].forEach((seg) => {
      const part = document.createElement('div');
      part.className = `chargaff-seg ${seg.cls}`;
      part.style.width = `${seg.pct}%`;
      part.title = `${seg.base}: ${seg.pct}% (${seg.bonds})`;
      part.textContent = seg.pct >= 12 ? `${seg.base} ${seg.pct}%` : seg.base;
      stack.appendChild(part);
    });

    const meta = document.createElement('div');
    meta.className = 'chargaff-meta mono';
    const tmRel = (64.9 + 0.41 * gcTotal).toFixed(1);
    meta.textContent = `A=T (${a}%) · G=C (${g}%) · Purinas (A+G)=50% = Pirimidinas (T+C) · GC=${gcTotal}% · ${avgHbonds} H/pb · Tm~${tmRel}°C`;
    barHost.append(stack, meta);
  }

  if (helixHost) {
    helixHost._rafCancel?.();
    helixHost._rafCancel = null;
    helixHost.textContent = '';

    const svg = elSvg('svg', { viewBox: '0 0 300 134', role: 'img', 'aria-label': 'Dupla hélice B-DNA 3D antiparalela animada' });
    const gRungs = elSvg('g');
    const gStrands = elSvg('g');
    const gHud = elSvg('g');
    svg.append(gRungs, gStrands, gHud);

    // Polaridades e legenda estática
    gHud.appendChild(elSvg('text', { x: 12, y: 46, 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'"));
    gHud.appendChild(elSvg('text', { x: 12, y: 80, 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "3'"));
    gHud.appendChild(elSvg('text', { x: 288, y: 46, 'text-anchor': 'end', 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "5'"));
    gHud.appendChild(elSvg('text', { x: 288, y: 80, 'text-anchor': 'end', 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "3'"));
    gHud.appendChild(elSvg('text', { x: 150, y: 112, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
      `Passo B-DNA: 10,5 pb/volta · Diâmetro 2,0 nm · ${avgHbonds} H/pb`));
    gHud.appendChild(elSvg('text', { x: 150, y: 125, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--accent)', 'font-weight': 700 },
      'Sulco Maior / Menor · Purina (2 anéis) ↔ Pirimidina (1 anel)'));

    const numRungs = 13;
    const atTarget = Math.max(1, Math.min(numRungs - 1, Math.round((2 * a / 100) * numRungs)));
    const pairTypes = Array.from({ length: numRungs }, (_, i) => ((i * 7 + 3) % numRungs) < atTarget);
    const GROOVE_OFFSET = 2.38;
    const samples = 44;

    const drawFrame = (spinPhase) => {
      gRungs.textContent = '';
      gStrands.textContent = '';

      const items = [];
      for (let idx = 0; idx < numRungs; idx++) {
        const frac = (idx + 0.5) / numRungs;
        const x = 32 + frac * 236;
        const ang = frac * Math.PI * 2.5 + spinPhase;
        const y1 = 56 - Math.cos(ang) * 28;
        const y2 = 56 - Math.cos(ang + GROOVE_OFFSET) * 28;
        const z = Math.sin(ang);
        const isAt = pairTypes[idx];
        const bTop = isAt ? (idx % 2 === 0 ? 'A' : 'T') : (idx % 2 === 0 ? 'G' : 'C');
        const bBot = { A: 'T', T: 'A', G: 'C', C: 'G' }[bTop];
        const colMap = { A: 'var(--base-a)', T: 'var(--base-t)', G: 'var(--base-g)', C: 'var(--base-c)' };
        items.push({ x, y1, y2, z, isAt, bTop, bBot, cTop: colMap[bTop], cBot: colMap[bBot] });
      }

      // Desenha os degraus ordenados por profundidade
      items.sort((u, v) => u.z - v.z).forEach((it) => {
        const op = (0.58 + (it.z + 1) * 0.21).toFixed(2);
        const topPur = it.bTop === 'A' || it.bTop === 'G';
        const splitFrac = topPur ? 0.57 : 0.43;
        const jm = it.y1 + (it.y2 - it.y1) * splitFrac;
        const hCount = it.isAt ? 2 : 3;

        gRungs.appendChild(elSvg('line', {
          x1: it.x.toFixed(1), y1: it.y1.toFixed(1),
          x2: it.x.toFixed(1), y2: jm.toFixed(1),
          stroke: it.cTop, 'stroke-width': 4.4, 'stroke-linecap': 'round', opacity: op
        }));
        gRungs.appendChild(elSvg('line', {
          x1: it.x.toFixed(1), y1: jm.toFixed(1),
          x2: it.x.toFixed(1), y2: it.y2.toFixed(1),
          stroke: it.cBot, 'stroke-width': 4.4, 'stroke-linecap': 'round', opacity: op
        }));

        // Pontos de ponte de hidrogênio na junção
        for (let hi = 0; hi < hCount; hi++) {
          const hy = jm + (hi - (hCount - 1) / 2) * 2.5;
          gRungs.appendChild(elSvg('circle', { cx: it.x.toFixed(1), cy: hy.toFixed(1), r: 1.05, fill: 'var(--surface)' }));
        }

        if (Math.abs(it.y2 - it.y1) > 22) {
          gRungs.appendChild(elSvg('text', {
            x: it.x.toFixed(1), y: (it.y1 + (jm - it.y1) * 0.45 + 2.4).toFixed(1),
            'text-anchor': 'middle', 'font-size': 6.4, 'font-weight': 800,
            'font-family': 'IBM Plex Mono, monospace', fill: '#fff', 'pointer-events': 'none'
          }, it.bTop));
          gRungs.appendChild(elSvg('text', {
            x: it.x.toFixed(1), y: (jm + (it.y2 - jm) * 0.65 + 2.4).toFixed(1),
            'text-anchor': 'middle', 'font-size': 6.4, 'font-weight': 800,
            'font-family': 'IBM Plex Mono, monospace', fill: '#fff', 'pointer-events': 'none'
          }, it.bBot));
        }
      });

      // Duas fitas açúcar-fosfato com oclusão em cruzamentos
      for (let i = 0; i < samples; i++) {
        const f0 = i / samples;
        const f1 = (i + 1) / samples;
        const x0 = 26 + f0 * 248;
        const x1 = 26 + f1 * 248;
        const a0 = f0 * Math.PI * 2.5 + spinPhase;
        const a1 = f1 * Math.PI * 2.5 + spinPhase;

        const y1a = 56 - Math.cos(a0) * 28;
        const y1b = 56 - Math.cos(a1) * 28;
        const z1 = Math.sin((a0 + a1) / 2);

        const y2a = 56 - Math.cos(a0 + GROOVE_OFFSET) * 28;
        const y2b = 56 - Math.cos(a1 + GROOVE_OFFSET) * 28;
        const z2 = Math.sin((a0 + a1) / 2 + GROOVE_OFFSET);

        const segs = [
          { yA: y1a, yB: y1b, z: z1, stroke: 'var(--tpl-top)' },
          { yA: y2a, yB: y2b, z: z2, stroke: 'var(--tpl-bot)' }
        ].sort((u, v) => u.z - v.z);

        segs.forEach((seg) => {
          if (seg.z > 0.05) {
            gStrands.appendChild(elSvg('line', {
              x1: x0.toFixed(1), y1: seg.yA.toFixed(1), x2: x1.toFixed(1), y2: seg.yB.toFixed(1),
              stroke: 'var(--surface)', 'stroke-width': 6.5, 'stroke-linecap': 'round'
            }));
          }
          gStrands.appendChild(elSvg('line', {
            x1: x0.toFixed(1), y1: seg.yA.toFixed(1), x2: x1.toFixed(1), y2: seg.yB.toFixed(1),
            stroke: seg.stroke, 'stroke-width': seg.z > 0 ? 3.8 : 3.0,
            opacity: seg.z > 0 ? 0.98 : 0.62, 'stroke-linecap': 'round'
          }));
        });
      }
    };

    helixHost.appendChild(svg);
    let spinPhase = 0;
    let paused = !animated;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    drawFrame(spinPhase);

    if (!reduced) {
      let rafId = 0;
      let lastTs = 0;
      const tick = (ts) => {
        if (!helixHost.isConnected) return;
        if (!paused && !document.hidden && helixHost.offsetParent !== null) {
          const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
          spinPhase = (spinPhase + dt * 1.15) % (Math.PI * 2);
          drawFrame(spinPhase);
        }
        lastTs = ts;
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      helixHost._rafCancel = () => cancelAnimationFrame(rafId);
      helixHost._setPaused = (nextPaused) => { paused = Boolean(nextPaused); };
    } else {
      helixHost._setPaused = () => {};
    }
  }
}

export function renderPurinePyrimidineSvg(host, pairMode = 'AT', captionHost = null) {
  if (!host) return;
  host.textContent = '';

  const configs = {
    AT: {
      left: { name: 'Adenina (A)', kind: 'Purina (2 anéis · ~1,1 nm)', rings: 2, color: 'var(--base-a)' },
      right: { name: 'Timina (T)', kind: 'Pirimidina (1 anel · ~0,9 nm)', rings: 1, color: 'var(--base-t)' },
      bonds: 2, widthLabel: 'Diâmetro estável: 2,0 nm (B-DNA íntegro)', ok: true, span: 230,
      caption: 'Pareamento fisiológico Purina (A, bicíclica) + Pirimidina (T, monocíclica): exatamente 3 anéis transversais mantêm a hélice uniforme em 2,0 nm com 2 pontes de hidrogênio.'
    },
    GC: {
      left: { name: 'Guanina (G)', kind: 'Purina (2 anéis · ~1,1 nm)', rings: 2, color: 'var(--base-g)' },
      right: { name: 'Citosina (C)', kind: 'Pirimidina (1 anel · ~0,9 nm)', rings: 1, color: 'var(--base-c)' },
      bonds: 3, widthLabel: 'Diâmetro estável: 2,0 nm (Maior Tm · 3H)', ok: true, span: 230,
      caption: 'Pareamento fisiológico G≡C: Purina (G) + Pirimidina (C) formam 3 pontes de hidrogênio, mantendo 2,0 nm de diâmetro e elevando a estabilidade térmica (Tm).'
    },
    PURPUR: {
      left: { name: 'Adenina (A)', kind: 'Purina (2 anéis)', rings: 2, color: 'var(--base-a)' },
      right: { name: 'Guanina (G)', kind: 'Purina (2 anéis)', rings: 2, color: 'var(--base-g)' },
      bonds: 0, widthLabel: 'Abaulamento estérico: >2,3 nm (Erro MMR!)', ok: false, span: 266,
      caption: 'Incompatível! Duas purinas frente a frente somam 4 anéis (~2,35 nm), abaulando o esqueleto açúcar-fosfato — distorção reconhecida pela revisão 3\'→5\' e sistema Mismatch Repair (MutS).'
    },
    PYRPYR: {
      left: { name: 'Timina (T)', kind: 'Pirimidina (1 anel)', rings: 1, color: 'var(--base-t)' },
      right: { name: 'Citosina (C)', kind: 'Pirimidina (1 anel)', rings: 1, color: 'var(--base-c)' },
      bonds: 0, widthLabel: 'Estrangulamento: <1,7 nm (Instável!)', ok: false, span: 186,
      caption: 'Incompatível! Duas pirimidinas somam apenas 2 anéis (~1,65 nm): as fitas colapsam para dentro e as pontes H não alcançam a distância ideal.'
    }
  };
  const cfg = configs[pairMode] || configs.AT;
  const cx = 300;
  const xL = cx - cfg.span / 2;
  const xR = cx + cfg.span / 2;
  const svg = elSvg('svg', { viewBox: '0 0 600 132', role: 'img', 'aria-label': `Comparação Purina vs Pirimidina: ${cfg.left.name} e ${cfg.right.name}` });
  const p2Defs = elSvg('defs');
  p2Defs.innerHTML = build3dDefs('a2p');
  svg.appendChild(p2Defs);

  svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 584, height: 120, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  // Caliper de diâmetro no topo
  svg.appendChild(elSvg('line', { x1: xL, y1: 22, x2: xR, y2: 22, stroke: cfg.ok ? 'var(--accent)' : 'var(--danger)', 'stroke-width': 1.8 }));
  svg.appendChild(elSvg('line', { x1: xL, y1: 16, x2: xL, y2: 28, stroke: cfg.ok ? 'var(--accent)' : 'var(--danger)', 'stroke-width': 1.8 }));
  svg.appendChild(elSvg('line', { x1: xR, y1: 16, x2: xR, y2: 28, stroke: cfg.ok ? 'var(--accent)' : 'var(--danger)', 'stroke-width': 1.8 }));
  svg.appendChild(elSvg('rect', { x: cx - 128, y: 12, width: 256, height: 18, rx: 9, fill: cfg.ok ? 'var(--accent-soft)' : 'var(--danger-soft)', stroke: cfg.ok ? 'var(--accent)' : 'var(--danger)', 'stroke-width': 1.2, filter: 'url(#a2p-shadow)' }));
  svg.appendChild(elSvg('text', { x: cx, y: 24, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.ok ? 'var(--accent)' : 'var(--danger)' }, cfg.widthLabel));

  // Esqueletos açúcar-fosfato esquerdo e direito com relevo cilíndrico 2.5D
  const skelParts = [];
  emit3dCapsule(skelParts, { x: xL - 10, y: 34, width: 20, height: 64, rx: 6, fill: 'var(--tpl-top)', stroke: 'var(--surface)', strokeWidth: 1.1, label: 'P·dR', ink: '#ffffff', fontSize: 7.2, shadowFilter: 'url(#a2p-shadow)' });
  emit3dCapsule(skelParts, { x: xR - 10, y: 34, width: 20, height: 64, rx: 6, fill: 'var(--tpl-bot)', stroke: 'var(--surface)', strokeWidth: 1.1, label: 'P·dR', ink: '#ffffff', fontSize: 7.2, shadowFilter: 'url(#a2p-shadow)' });
  appendMarkupGroup(svg, skelParts.join(''));

  const drawBaseRings = (anchorX, side, info) => {
    const dir = side === 'left' ? 1 : -1;
    const midY = 66;
    const hex = (cx0, cy0, r = 15) => {
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3;
        pts.push(`${(cx0 + Math.cos(ang) * r).toFixed(1)},${(cy0 + Math.sin(ang) * r).toFixed(1)}`);
      }
      return pts.join(' ');
    };
    const pent = (cx0, cy0, r = 13) => {
      const pts = [];
      for (let k = 0; k < 5; k++) {
        const ang = (k * Math.PI * 2) / 5 - Math.PI / 2;
        pts.push(`${(cx0 + Math.cos(ang) * r).toFixed(1)},${(cy0 + Math.sin(ang) * r).toFixed(1)}`);
      }
      return pts.join(' ');
    };
    svg.appendChild(elSvg('line', { x1: anchorX + dir * 10, y1: midY, x2: anchorX + dir * 24, y2: midY, stroke: info.color, 'stroke-width': 2.6 }));
    if (info.rings === 2) {
      svg.appendChild(elSvg('polygon', { points: pent(anchorX + dir * 35, midY, 13), fill: `color-mix(in srgb, ${info.color} 22%, var(--surface))`, stroke: info.color, 'stroke-width': 2 }));
      svg.appendChild(elSvg('polygon', { points: hex(anchorX + dir * 58, midY, 16), fill: `color-mix(in srgb, ${info.color} 30%, var(--surface))`, stroke: info.color, 'stroke-width': 2 }));
      return anchorX + dir * 75;
    }
    svg.appendChild(elSvg('polygon', { points: hex(anchorX + dir * 40, midY, 16), fill: `color-mix(in srgb, ${info.color} 28%, var(--surface))`, stroke: info.color, 'stroke-width': 2 }));
    return anchorX + dir * 57;
  };

  const tipL = drawBaseRings(xL, 'left', cfg.left);
  const tipR = drawBaseRings(xR, 'right', cfg.right);

  if (cfg.bonds > 0) {
    const gapYs = cfg.bonds === 2 ? [59, 73] : [55, 66, 77];
    gapYs.forEach((by) => {
      svg.appendChild(elSvg('line', { x1: tipL + 4, y1: by, x2: tipR - 4, y2: by, stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
    });
    svg.appendChild(elSvg('text', { x: cx, y: 92, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, `${cfg.bonds} pontes H`));
  } else {
    svg.appendChild(elSvg('text', { x: cx, y: 70, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' },
      pairMode === 'PURPUR' ? '✕ Choque estérico' : '✕ Distância excessiva'));
  }

  // Rótulos externos
  svg.appendChild(elSvg('text', { x: 22, y: 112, 'font-size': 8.6, 'font-weight': 700, fill: cfg.left.color }, `${cfg.left.name} · ${cfg.left.kind}`));
  svg.appendChild(elSvg('text', { x: 578, y: 112, 'text-anchor': 'end', 'font-size': 8.6, 'font-weight': 700, fill: cfg.right.color }, `${cfg.right.name} · ${cfg.right.kind}`));

  host.appendChild(svg);
  if (captionHost) captionHost.textContent = cfg.caption;
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 2: RNA & SPLICING ALTERNATIVO (SVG INTERATIVO)
 * ═══════════════════════════════════════════════════════════════ */
export function renderSplicingDiagram(host, { spliced = true, skipExon2 = false } = {}) {
  if (!host) return;
  host.textContent = '';

  const svg = elSvg('svg', {
    viewBox: '0 0 640 138',
    role: 'img',
    'aria-label': 'Diagrama de processamento do pré-RNAm por splicing'
  });
  const s3Defs = elSvg('defs');
  s3Defs.innerHTML = build3dDefs('a3s');
  svg.appendChild(s3Defs);

  // Cap 5' em esfera 3D
  const capParts = [];
  emit3dSphere(capParts, { cx: 28, cy: 66, r: 14, fill: 'url(#a3s-bead-apolar)', stroke: 'var(--surface)', strokeWidth: 1.4, label: 'm⁷G', ink: '#ffffff', fontSize: 8.6, shadowFilter: 'url(#a3s-shadow)' });
  appendMarkupGroup(svg, capParts.join(''));

  const drawExon = (x, w, label, codons, color, faded = false) => {
    const parts = [];
    emit3dCapsule(parts, {
      x, y: 46, width: w, height: 40, rx: 9,
      fill: color, stroke: 'var(--surface)', strokeWidth: 1.3,
      label, sublabel: codons, ink: '#ffffff', fontSize: 10.2,
      opacity: faded ? 0.35 : 1, shadowFilter: 'url(#a3s-shadow)'
    });
    appendMarkupGroup(svg, parts.join(''));
  };

  if (!spliced) {
    // Pré-RNAm linear com íntrons visíveis, sítios GU..AG, snRNPs U1/U2 e branch point A
    svg.appendChild(elSvg('line', { x1: 42, y1: 66, x2: 560, y2: 66, stroke: 'var(--muted)', 'stroke-width': 3 }));
    drawExon(52, 92, 'Éxon 1', 'AUG GUG', 'var(--accent)');
    // Íntron 1 + snRNPs U1 / U2
    svg.appendChild(elSvg('rect', { x: 152, y: 54, width: 92, height: 24, rx: 5, fill: 'var(--surface-alt)', stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
    svg.appendChild(elSvg('text', { x: 198, y: 70, 'text-anchor': 'middle', 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Íntron 1 GU·A·AG'));
    svg.appendChild(elSvg('path', { d: 'M152 50 Q198 16 244 50', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.6, 'stroke-dasharray': '3 3' }));
    svg.appendChild(elSvg('circle', { cx: 162, cy: 48, r: 7.5, fill: 'var(--surface)', stroke: 'var(--enz-topo)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 162, y: 50.5, 'text-anchor': 'middle', 'font-size': 6.6, 'font-weight': 800, fill: 'var(--enz-topo)' }, 'U1'));
    svg.appendChild(elSvg('circle', { cx: 212, cy: 33, r: 7.5, fill: 'var(--surface)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
    svg.appendChild(elSvg('text', { x: 212, y: 35.5, 'text-anchor': 'middle', 'font-size': 6.6, 'font-weight': 800, fill: 'var(--base-a)' }, 'U2·A'));

    drawExon(252, 92, 'Éxon 2', 'CAC CUG', 'var(--base-a)');
    // Íntron 2
    svg.appendChild(elSvg('rect', { x: 352, y: 54, width: 92, height: 24, rx: 5, fill: 'var(--surface-alt)', stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
    svg.appendChild(elSvg('text', { x: 398, y: 70, 'text-anchor': 'middle', 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Íntron 2 GU·A·AG'));
    svg.appendChild(elSvg('path', { d: 'M352 50 Q398 16 444 50', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.6, 'stroke-dasharray': '3 3' }));
    svg.appendChild(elSvg('circle', { cx: 362, cy: 48, r: 7.5, fill: 'var(--surface)', stroke: 'var(--enz-topo)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 362, y: 50.5, 'text-anchor': 'middle', 'font-size': 6.6, 'font-weight': 800, fill: 'var(--enz-topo)' }, 'U1'));
    svg.appendChild(elSvg('circle', { cx: 412, cy: 33, r: 7.5, fill: 'var(--surface)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
    svg.appendChild(elSvg('text', { x: 412, y: 35.5, 'text-anchor': 'middle', 'font-size': 6.6, 'font-weight': 800, fill: 'var(--base-a)' }, 'U2·A'));

    drawExon(452, 92, 'Éxon 3', 'GAG UAA', 'var(--base-c)');
    svg.appendChild(elSvg('text', { x: 584, y: 70, 'font-size': 10, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'AAAA...'));
    svg.appendChild(elSvg('text', { x: 320, y: 106, 'text-anchor': 'middle', 'font-size': 9.4, fill: 'var(--muted)' }, 'Pré-RNAm: spliceossomo (U1 em GU, U2 no ponto de ramificação A) reconhece e excisa íntrons'));
    svg.appendChild(elSvg('text', { x: 320, y: 124, 'text-anchor': 'middle', 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)', 'font-weight': 700 }, 'Não traduzido intacto: íntrons precisam ser removidos no núcleo antes da exportação'));
  } else {
    // RNAm Maduro com íntrons excisados em laço acima
    const endX = skipExon2 ? 320 : 416;
    svg.appendChild(elSvg('line', { x1: 42, y1: 66, x2: endX, y2: 66, stroke: 'var(--accent)', 'stroke-width': 3 }));

    svg.appendChild(elSvg('path', { d: 'M144 44 C144 14, 186 14, 186 31 C186 41, 166 41, 166 28', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.8, 'stroke-dasharray': '3 2', opacity: 0.8 }));
    if (!skipExon2) {
      svg.appendChild(elSvg('path', { d: 'M252 44 C252 14, 294 14, 294 31 C294 41, 274 41, 274 28', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.8, 'stroke-dasharray': '3 2', opacity: 0.8 }));
    }
    svg.appendChild(elSvg('circle', { cx: 165, cy: 20, r: 5.5, fill: 'var(--surface)', stroke: 'var(--base-a)', 'stroke-width': 1.3 }));
    svg.appendChild(elSvg('text', { x: 165, y: 22.5, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, fill: 'var(--base-a)' }, 'A'));
    svg.appendChild(elSvg('text', { x: skipExon2 ? 200 : 228, y: 11, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'var(--base-u)' }, skipExon2 ? 'Íntrons + Éxon 2 (spliceossomo · ponto A)' : 'Íntrons 1 & 2 excisados (laços no ponto A)'));

    drawExon(64, 102, 'Éxon 1', 'AUG GUG', 'var(--accent)');
    if (skipExon2) {
      drawExon(172, 102, 'Éxon 3', 'GAG UAA', 'var(--base-c)');
    } else {
      drawExon(172, 102, 'Éxon 2', 'CAC CUG', 'var(--base-a)');
      drawExon(280, 102, 'Éxon 3', 'GAG UAA', 'var(--base-c)');
    }

    const tailX = skipExon2 ? 286 : 394;
    svg.appendChild(elSvg('rect', { x: tailX, y: 54, width: 122, height: 24, rx: 12, fill: 'var(--surface-alt)', stroke: 'var(--accent)' }));
    [0, 1, 2, 3].forEach((b) => {
      svg.appendChild(elSvg('circle', { cx: tailX + 16 + b * 14, cy: 66, r: 5.5, fill: 'var(--base-a)' }));
      svg.appendChild(elSvg('text', { x: tailX + 16 + b * 14, y: 68.5, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, fill: '#fff' }, 'A'));
    });
    svg.appendChild(elSvg('text', { x: tailX + 94, y: 69.5, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Poli-A'));
    svg.appendChild(elSvg('text', { x: 320, y: 106, 'text-anchor': 'middle', 'font-size': 9.4, fill: 'var(--accent)', 'font-weight': 600 },
      skipExon2 ? 'Isoforma Alternativa (ΔÉxon 2: perde domínio interno His–Leu)' : 'RNAm Maduro (Éxons 1 + 2 + 3) com Cap 5\' e Cauda Poli-A'));
    svg.appendChild(elSvg('text', { x: 320, y: 124, 'text-anchor': 'middle', 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)', 'font-weight': 700 },
      skipExon2 ? 'Peptídeo traduzido: N–Met–Val–Glu–C (3 aa · Domínio 2 ausente)' : 'Peptídeo traduzido: N–Met–Val–His–Leu–Glu–C (5 aa · Completo)'));
  }

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 3: RODA DE CÓDONS SVG INTERATIVA (3 ANÉIS)
 * ═══════════════════════════════════════════════════════════════ */
const WHEEL_BASES = ['U', 'C', 'A', 'G'];
const BASE_FILL = {
  U: 'var(--base-u)',
  C: 'var(--base-c)',
  A: 'var(--base-a)',
  G: 'var(--base-g)'
};

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcSectorPath(cx, cy, rIn, rOut, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOut, startDeg);
  const p2 = polarToCartesian(cx, cy, rOut, endDeg);
  const p3 = polarToCartesian(cx, cy, rIn, endDeg);
  const p4 = polarToCartesian(cx, cy, rIn, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z'
  ].join(' ');
}

function aaColor(info) {
  if (!info) return 'var(--muted)';
  if (info.abbr === 'STOP') return 'var(--base-u)';
  if (info.type.includes('Apolar')) return 'var(--base-t)';
  if (info.type.includes('Polar')) return 'var(--accent)';
  if (info.type.includes('Ácido')) return 'var(--base-g)';
  if (info.type.includes('Básico')) return 'var(--base-a)';
  return 'var(--accent)';
}

export function renderCodonWheel(svgHost, detailHost, onSendCodon, onActiveChange) {
  if (!svgHost) return;
  svgHost.textContent = '';

  const size = 430;
  const cx = size / 2;
  const cy = size / 2;
  const svg = elSvg('svg', {
    viewBox: `0 0 ${size} ${size}`,
    class: 'codon-wheel-svg',
    role: 'group',
    'aria-label': 'Roda interativa do código genético (5\' para 3\')'
  });

  let activeCodon = 'AUG';

  // Constrói o painel lateral UMA ÚNICA VEZ com altura fixa (evita piscar e saltos na tabela 64 códons!)
  const ui = {};
  if (detailHost) {
    detailHost.textContent = '';
    const head = document.createElement('div');
    head.className = 'wheel-detail-head';
    ui.tag = document.createElement('span');
    ui.tag.className = 'orf-frame-badge mono';
    ui.cls = document.createElement('span');
    ui.cls.className = 'aa-card-type';
    head.append(ui.tag, ui.cls);

    ui.title = document.createElement('h3');
    ui.title.className = 'wheel-detail-title';

    ui.degBadge = document.createElement('div');
    ui.degBadge.className = 'muted-text mono wheel-detail-deg';

    // Área de mídia com altura fixa para AA (SVG vetorial zwitteriônico pH 7,4) ou STOP
    ui.mediaBox = document.createElement('div');
    ui.mediaBox.className = 'wheel-detail-img';
    ui.svgHost = document.createElement('div');
    ui.svgHost.className = 'wheel-detail-svg';
    ui.stopPill = document.createElement('div');
    ui.stopPill.className = 'wheel-stop-card mono';
    ui.stopPill.hidden = true;
    ui.mediaBox.append(ui.svgHost, ui.stopPill);

    const meta = document.createElement('div');
    meta.className = 'biochem-metrics';
    ui.metrics = [];
    ['DNA Molde', 'Anticódon tRNA', 'Massa Molar', 'Hidropatia KD'].forEach((k) => {
      const tile = document.createElement('div');
      tile.className = 'metric-tile';
      const sp = document.createElement('span');
      sp.textContent = k;
      const st = document.createElement('strong');
      st.className = 'mono';
      tile.append(sp, st);
      meta.appendChild(tile);
      ui.metrics.push(st);
    });

    ui.btn = document.createElement('button');
    ui.btn.type = 'button';
    ui.btn.className = 'beta-btn-primary full-width';
    ui.btn.addEventListener('click', () => onSendCodon?.(activeCodon));

    ui.hintNote = document.createElement('p');
    ui.hintNote.className = 'muted-text wheel-detail-hint';

    detailHost.append(head, ui.title, ui.degBadge, ui.mediaBox, meta, ui.btn, ui.hintNote);
  }

  const STOP_NAMES = { UAA: 'Ocre (UAA)', UAG: 'Âmbar (UAG)', UGA: 'Opala (UGA)' };
  const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };
  const rnaComp = { A: 'U', U: 'A', C: 'G', G: 'C' };

  const updateInspector = (codon) => {
    const info = CODONS[codon];
    if (!info) return;
    activeCodon = codon;

    if (detailHost && ui.tag) {
      const dna = codon.split('').map(b => rnaToDna[b]).join('');
      const anti = codon.split('').map(b => rnaComp[b]).join('');
      const clr = aaColor(info);
      const isStop = info.abbr === 'STOP';
      const synCount = Object.values(CODONS).filter(v => v.abbr === info.abbr).length;

      ui.tag.textContent = `5'-${codon}-3'`;
      ui.cls.style.borderColor = clr;
      ui.cls.style.color = clr;
      ui.cls.textContent = info.type;
      ui.title.textContent = isStop
        ? `Códon de Parada · ${STOP_NAMES[codon] || info.name}`
        : `${info.name} (${info.abbr} · ${info.aa})`;
      ui.degBadge.textContent = isStop
        ? `Degenerescência: ${synCount} códons de terminação (Ocre/Âmbar/Opala)`
        : `Degenerescência: ${synCount} ${synCount === 1 ? 'códon único' : 'códons sinônimos'} para ${info.abbr}`;

      if (isStop) {
        ui.svgHost.hidden = true;
        ui.stopPill.hidden = false;
        ui.stopPill.textContent = `■ STOP (${STOP_NAMES[codon] || codon}) · Fator RF1/RF2 / eRF1`;
      } else {
        ui.svgHost.innerHTML = renderAminoAcidSvg(info.abbr, info.type);
        ui.svgHost.hidden = false;
        ui.stopPill.hidden = true;
      }

      ui.metrics[0].textContent = `3'-${dna}-5'`;
      ui.metrics[1].textContent = `3'-${anti}-5'`;
      ui.metrics[2].textContent = isStop ? 'Sinal' : `${info.mw} Da`;
      ui.metrics[3].textContent = isStop ? 'Parada' : `${info.kd > 0 ? '+' : ''}${info.kd}`;
      ui.btn.disabled = false;
      ui.btn.textContent = `Enviar ${codon} para a Bancada →`;
      ui.hintNote.textContent = codon === 'AUG'
        ? 'Será enviada uma fita iniciadora (AUG) pronta para traduzir na Bancada.'
        : `Ao enviar à Bancada, um códon iniciador AUG é anteposto (TAC + trinca) para que o ribossomo traduza ${info.abbr}.`;
    }

    const b1Cur = codon[0];
    const b12Cur = codon.slice(0, 2);
    svg.querySelectorAll('.wheel-r1').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b1 === b1Cur);
      s.classList.remove('is-dimmed');
    });
    svg.querySelectorAll('.wheel-r2').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b12 === b12Cur);
      s.classList.remove('is-dimmed');
    });
    svg.querySelectorAll('.wheel-sector').forEach((s) => {
      s.classList.toggle('is-active', s.dataset.codon === codon);
      s.classList.remove('is-dimmed');
    });
    onActiveChange?.(codon, info);
  };

  const selectBase1 = (b1) => {
    if (detailHost && ui.tag) {
      ui.tag.textContent = `5'-${b1}__-3'`;
      ui.cls.style.borderColor = BASE_FILL[b1];
      ui.cls.style.color = BASE_FILL[b1];
      ui.cls.textContent = 'Passo 1 de 3';
      ui.title.textContent = `1ª Base Selecionada: ${b1}`;
      ui.degBadge.textContent = `16 códons possíveis começam com ${b1} — escolha a 2ª base no anel médio`;
      ui.svgHost.hidden = true;
      ui.stopPill.hidden = false;
      ui.stopPill.textContent = `2ª Base: clique em ${b1}U · ${b1}C · ${b1}A · ${b1}G no anel intermediário`;
      ui.metrics[0].textContent = `3'-${rnaToDna[b1]}__-5'`;
      ui.metrics[1].textContent = `3'-${rnaComp[b1]}__-5'`;
      ui.metrics[2].textContent = '4 famílias';
      ui.metrics[3].textContent = '16 trincas';
      ui.btn.disabled = true;
      ui.btn.textContent = 'Escolha a 2ª e 3ª bases na Roda →';
      ui.hintNote.textContent = 'Seleção progressiva ativa: navegue do centro (5\') para a borda (3\').';
    }
    svg.querySelectorAll('.wheel-r1').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b1 === b1);
      s.classList.toggle('is-dimmed', s.dataset.b1 !== b1);
    });
    svg.querySelectorAll('.wheel-r2').forEach((s) => {
      s.classList.remove('is-path-active');
      s.classList.toggle('is-dimmed', !s.dataset.b12?.startsWith(b1));
    });
    svg.querySelectorAll('.wheel-sector').forEach((s) => {
      s.classList.remove('is-active');
      s.classList.toggle('is-dimmed', !s.dataset.codon?.startsWith(b1));
    });
    onActiveChange?.(null, { prefix: b1 });
  };

  const selectBase2 = (b1, b2) => {
    const b12 = `${b1}${b2}`;
    if (detailHost && ui.tag) {
      const boxList = WHEEL_BASES.map((b3) => `${b12}${b3}→${CODONS[`${b12}${b3}`]?.abbr || '?'}`).join(' · ');
      ui.tag.textContent = `5'-${b12}_-3'`;
      ui.cls.style.borderColor = BASE_FILL[b2];
      ui.cls.style.color = BASE_FILL[b2];
      ui.cls.textContent = 'Passo 2 de 3';
      ui.title.textContent = `Prefixo ${b12}_ (4 códons na caixa)`;
      ui.degBadge.textContent = 'Escolha a 3ª base (posição wobble) no anel externo para fechar o aminoácido';
      ui.svgHost.hidden = true;
      ui.stopPill.hidden = false;
      ui.stopPill.textContent = boxList;
      ui.metrics[0].textContent = `3'-${b12.split('').map(x => rnaToDna[x]).join('')}_-5'`;
      ui.metrics[1].textContent = `3'-${b12.split('').map(x => rnaComp[x]).join('')}_-5'`;
      ui.metrics[2].textContent = '1 caixa';
      ui.metrics[3].textContent = '4 trincas';
      ui.btn.disabled = true;
      ui.btn.textContent = `Escolha a 3ª base (${b12}U/C/A/G) →`;
      ui.hintNote.textContent = 'Quase lá! A 3ª base define se há degenerescência sinônima ou troca química.';
    }
    svg.querySelectorAll('.wheel-r1').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b1 === b1);
      s.classList.toggle('is-dimmed', s.dataset.b1 !== b1);
    });
    svg.querySelectorAll('.wheel-r2').forEach((s) => {
      s.classList.toggle('is-path-active', s.dataset.b12 === b12);
      s.classList.toggle('is-dimmed', s.dataset.b12 !== b12);
    });
    svg.querySelectorAll('.wheel-sector').forEach((s) => {
      s.classList.remove('is-active');
      s.classList.toggle('is-dimmed', !s.dataset.codon?.startsWith(b12));
    });
    onActiveChange?.(null, { prefix: b12 });
  };

  // Anel 1 (Centro -> 1ª Base 5') — seleção progressiva passo 1
  WHEEL_BASES.forEach((b1, i1) => {
    const a1Start = i1 * 90;
    const a1End = a1Start + 90;
    const p1 = elSvg('path', {
      d: arcSectorPath(cx, cy, 34, 78, a1Start, a1End),
      class: 'wheel-ring-btn wheel-r1',
      'data-b1': b1,
      tabindex: '0',
      role: 'button',
      'aria-label': `1ª base ${b1}`,
      fill: BASE_FILL[b1],
      'fill-opacity': 0.36,
      stroke: 'var(--surface)',
      'stroke-width': 2
    });
    p1.addEventListener('click', () => selectBase1(b1));
    p1.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectBase1(b1); } });
    svg.appendChild(p1);
    const l1Pos = polarToCartesian(cx, cy, 56, a1Start + 45);
    svg.appendChild(elSvg('text', {
      x: l1Pos.x.toFixed(1), y: (l1Pos.y + 5).toFixed(1),
      'text-anchor': 'middle', 'font-size': 16, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)', 'pointer-events': 'none'
    }, b1));

    // Anel 2 (2ª Base) — seleção progressiva passo 2
    WHEEL_BASES.forEach((b2, i2) => {
      const a2Start = a1Start + i2 * 22.5;
      const a2End = a2Start + 22.5;
      const p2 = elSvg('path', {
        d: arcSectorPath(cx, cy, 80, 122, a2Start, a2End),
        class: 'wheel-ring-btn wheel-r2',
        'data-b12': `${b1}${b2}`,
        tabindex: '0',
        role: 'button',
        'aria-label': `1ª e 2ª bases ${b1}${b2}`,
        fill: BASE_FILL[b2],
        'fill-opacity': 0.28,
        stroke: 'var(--surface)',
        'stroke-width': 1.5
      });
      p2.addEventListener('click', () => selectBase2(b1, b2));
      p2.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectBase2(b1, b2); } });
      svg.appendChild(p2);
      const l2Pos = polarToCartesian(cx, cy, 101, a2Start + 11.25);
      svg.appendChild(elSvg('text', {
        x: l2Pos.x.toFixed(1), y: (l2Pos.y + 3.5).toFixed(1),
        'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800,
        'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)', 'pointer-events': 'none'
      }, b2));

      // Anel 3 (3ª Base 3' + Aminoácido)
      WHEEL_BASES.forEach((b3, i3) => {
        const codon = `${b1}${b2}${b3}`;
        const info = CODONS[codon];
        const a3Start = a2Start + i3 * 5.625;
        const a3End = a3Start + 5.625;
        const midAngle = a3Start + 2.8125;

        const sec = elSvg('path', {
          d: arcSectorPath(cx, cy, 124, 174, a3Start, a3End),
          class: 'wheel-sector',
          'data-codon': codon,
          tabindex: '0',
          role: 'button',
          'aria-label': `Códon ${codon}, codifica ${info.name}`,
          fill: aaColor(info),
          'fill-opacity': 0.22,
          stroke: 'var(--surface)',
          'stroke-width': 1
        });
        const ttl = document.createElementNS(SVG_NS, 'title');
        ttl.textContent = `${codon} → ${info.name} (${info.abbr})`;
        sec.appendChild(ttl);
        sec.addEventListener('click', () => updateInspector(codon));
        sec.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            updateInspector(codon);
          }
        });
        svg.appendChild(sec);

        // Letra da 3ª base
        const b3Pos = polarToCartesian(cx, cy, 136, midAngle);
        svg.appendChild(elSvg('text', {
          x: b3Pos.x.toFixed(1), y: (b3Pos.y + 2.8).toFixed(1),
          'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700,
          'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor', 'pointer-events': 'none'
        }, b3));
      });
    });
  });

  // Anel externo agrupado por aminoácidos sinônimos adjacentes (arcos fundidos — 0 colisões!)
  const orderedCodons = [];
  WHEEL_BASES.forEach((b1, i1) => {
    WHEEL_BASES.forEach((b2, i2) => {
      WHEEL_BASES.forEach((b3, i3) => {
        const start = i1 * 90 + i2 * 22.5 + i3 * 5.625;
        orderedCodons.push({ start, end: start + 5.625, info: CODONS[`${b1}${b2}${b3}`] });
      });
    });
  });
  const mergedRuns = [];
  for (const c of orderedCodons) {
    const prev = mergedRuns[mergedRuns.length - 1];
    if (prev && prev.info.abbr === c.info.abbr) {
      prev.end = c.end;
    } else {
      mergedRuns.push({ start: c.start, end: c.end, info: c.info });
    }
  }
  mergedRuns.forEach((run) => {
    const pad = 1.0;
    const sAng = run.start + pad;
    const eAng = run.end - pad;
    const midAngle = (run.start + run.end) / 2;
    const clr = aaColor(run.info);
    if (eAng > sAng) {
      const pStart = polarToCartesian(cx, cy, 179, sAng);
      const pEnd = polarToCartesian(cx, cy, 179, eAng);
      const largeArc = eAng - sAng > 180 ? 1 : 0;
      svg.appendChild(elSvg('path', {
        d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A 179 179 0 ${largeArc} 1 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
        fill: 'none', stroke: clr, 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.72, 'pointer-events': 'none'
      }));
    }
    const aaPos = polarToCartesian(cx, cy, 195, midAngle);
    const rot = midAngle > 180 ? midAngle + 90 : midAngle - 90;
    svg.appendChild(elSvg('text', {
      x: aaPos.x.toFixed(1), y: (aaPos.y + 2.6).toFixed(1),
      'text-anchor': 'middle',
      transform: `rotate(${rot.toFixed(1)} ${aaPos.x.toFixed(1)} ${aaPos.y.toFixed(1)})`,
      'font-size': (run.end - run.start) >= 11 ? 8.6 : 7.4,
      'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace',
      fill: clr,
      'pointer-events': 'none'
    }, run.info.abbr === 'STOP' ? 'STOP' : run.info.abbr));
  });

  // Miolo central (5'→3')
  svg.appendChild(elSvg('circle', { cx, cy, r: 32, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: cx, y: cy - 2, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'→3'"));
  svg.appendChild(elSvg('text', { x: cx, y: cy + 11, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--muted)' }, 'Códons'));

  svgHost.appendChild(svg);
  updateInspector(activeCodon);

  return { selectCodon: updateInspector, selectBase1, selectBase2 };
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 6: EDIÇÃO GÊNICA CRISPR-Cas9 / Cas12a / BASE EDITOR
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasCrisprSvg(host, repairMode = 'nhej', { stage = 4, editor = 'cas9', captionHost = null } = {}) {
  if (!host) return;
  host.textContent = '';

  const isHdr = repairMode === 'hdr';
  const stg = Math.max(1, Math.min(4, Number(stage) || 4));
  const ed = editor === 'cas12a' || editor === 'base' ? editor : 'cas9';

  const svg = elSvg('svg', {
    viewBox: '0 0 660 212',
    role: 'img',
    'aria-label': `Esquema ${ed} (Estágio ${stg}/4) com reparo ${isHdr ? 'HDR' : 'NHEJ'}`
  });
  const c6Defs = elSvg('defs');
  c6Defs.innerHTML = build3dDefs('a6c');
  svg.appendChild(c6Defs);

  // Faixa de progresso das 4 etapas moleculares no topo
  const stageLabels = ['1. Busca PAM', '2. R-loop (20 nt)', '3. Clivagem', '4. Reparo'];
  stageLabels.forEach((lbl, idx) => {
    const sIdx = idx + 1;
    const bx = 18 + idx * 158;
    const isActive = sIdx === stg;
    const isDone = sIdx < stg;
    svg.appendChild(elSvg('rect', {
      x: bx, y: 8, width: 148, height: 22, rx: 11,
      fill: isActive ? 'var(--accent)' : (isDone ? 'var(--accent-soft)' : 'var(--bg)'),
      stroke: isActive || isDone ? 'var(--accent)' : 'var(--border)',
      'stroke-width': isActive ? 1.6 : 1
    }));
    svg.appendChild(elSvg('text', {
      x: bx + 74, y: 22.5, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace',
      fill: isActive ? 'var(--on-accent)' : (isDone ? 'var(--accent)' : 'var(--muted)')
    }, lbl));
    if (idx < 3) {
      svg.appendChild(elSvg('path', { d: `M ${bx + 149} 19 H ${bx + 157}`, stroke: isDone ? 'var(--accent)' : 'var(--border)', 'stroke-width': 1.6 }));
    }
  });

  const edMeta = {
    cas9: {
      title: 'SpCas9 · PAM 3\' (5\'-NGG-3\')',
      pam: 'PAM NGG',
      pamAt5: false,
      rnpStroke: 'var(--accent)',
      cutLabel: 'Corte Cego (-3 pb)',
      cutDesc: 'RuvC (não-alvo) + HNH (alvo)',
      outcome: isHdr ? 'HDR · Molde → Correção exata' : 'NHEJ · Indel / Frameshift'
    },
    cas12a: {
      title: 'LbCas12a · PAM 5\' (5\'-TTTV-3\')',
      pam: 'PAM TTTV',
      pamAt5: true,
      rnpStroke: 'var(--base-a)',
      cutLabel: 'Corte Escalonado (+18/+23)',
      cutDesc: 'Domínio RuvC (5\' overhang 5 nt)',
      outcome: isHdr ? 'HDR favorecida por extremidades coesivas' : 'NHEJ · Deleções maiores'
    },
    base: {
      title: 'Base Editor (nCas9 D10A + Desaminase)',
      pam: 'PAM NGG',
      pamAt5: false,
      rnpStroke: 'var(--base-u)',
      cutLabel: 'Sem DSB! Edição C→T / A→G',
      cutDesc: 'Nick em 1 fita + janela de desaminação',
      outcome: 'Conversão pontual limpa (mínimo indel)'
    }
  }[ed];

  // Carcaça RNP bilobada 3D (REC + NUC) + braços B-DNA flanqueadores (emitHelixRibbon)
  const rnpParts = [];
  const rnpFill = ed === 'base' ? 'url(#a6c-rad-u)' : (ed === 'cas12a' ? 'url(#a6c-rad-lead)' : 'url(#a6c-rad-accent)');
  emit3dEnzymeBlob(rnpParts, {
    cx: 216, cy: 106, rx: 198, ry: 64,
    fill: rnpFill, stroke: edMeta.rnpStroke, strokeWidth: 1.7,
    bilobed: true, shadowFilter: 'url(#a6c-shadow)'
  });
  const helixLeft = [];
  const helixRight = [];
  for (let hx = 28; hx <= 92; hx += 8) {
    const ph = ((hx - 28) / 64) * Math.PI * 2;
    helixLeft.push({ x: hx, yTop: 109 + Math.sin(ph) * 9, yBot: 109 + Math.sin(ph + GROOVE_OFFSET) * 9, zTop: Math.cos(ph), zBot: Math.cos(ph + GROOVE_OFFSET) });
  }
  for (let hx = 340; hx <= 404; hx += 8) {
    const ph = ((hx - 340) / 64) * Math.PI * 2;
    helixRight.push({ x: hx, yTop: 109 + Math.sin(ph) * 9, yBot: 109 + Math.sin(ph + GROOVE_OFFSET) * 9, zTop: Math.cos(ph), zBot: Math.cos(ph + GROOVE_OFFSET) });
  }
  const hBack = [];
  const hHalo = [];
  const hFront = [];
  emitHelixRibbon(helixLeft, true, 'var(--tpl-top)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  emitHelixRibbon(helixLeft, false, 'var(--tpl-bot)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  emitHelixRibbon(helixRight, true, 'var(--tpl-top)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  emitHelixRibbon(helixRight, false, 'var(--tpl-bot)', hBack, hHalo, hFront, { widths: [2.2, 2.6, 3.0, 3.4] });
  rnpParts.push(...hBack, ...hHalo, ...hFront);
  appendMarkupGroup(svg, rnpParts.join(''));
  svg.appendChild(elSvg('text', { x: 40, y: 42, 'font-size': 8.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: edMeta.rnpStroke }, edMeta.title));
  svg.appendChild(elSvg('text', { x: 132, y: 162, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)', opacity: 0.85 }, 'Lóbulo REC'));
  svg.appendChild(elSvg('text', { x: 300, y: 162, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)', opacity: 0.85 }, 'Lóbulo NUC'));

  // Fitas de DNA: no Estágio 1 estão fechadas em dupla fita; a partir do Estágio 2 abrem R-loop
  const bubbleOpen = stg >= 2;
  const topD = bubbleOpen
    ? 'M 28 96 H 96 Q 118 72 152 72 H 284 Q 302 72 316 96 H 404'
    : 'M 28 96 H 404';
  const botD = bubbleOpen
    ? 'M 28 122 H 96 Q 118 142 152 142 H 284 Q 302 142 316 122 H 404'
    : 'M 28 112 H 404';

  svg.appendChild(elSvg('path', { d: topD, fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 2.6 }));
  svg.appendChild(elSvg('path', { d: botD, fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 2.6 }));
  svg.appendChild(elSvg('text', { x: 20, y: 99, 'text-anchor': 'end', 'font-size': 8.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'"));
  svg.appendChild(elSvg('text', { x: 408, y: 99, 'font-size': 8.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "3'"));
  svg.appendChild(elSvg('text', { x: 20, y: 124, 'text-anchor': 'end', 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "3'"));
  svg.appendChild(elSvg('text', { x: 408, y: 124, 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "5'"));

  // Destaque PAM (5' no Cas12a, 3' no Cas9 / Base Editor)
  const pamX = edMeta.pamAt5 ? 38 : 322;
  svg.appendChild(elSvg('rect', {
    x: pamX, y: 84, width: 64, height: 24, rx: 6,
    fill: stg === 1 ? 'var(--base-t)' : 'color-mix(in srgb, var(--base-t) 85%, var(--surface))',
    stroke: stg === 1 ? 'var(--fg)' : 'none', 'stroke-width': stg === 1 ? 1.8 : 0
  }));
  svg.appendChild(elSvg('text', { x: pamX + 32, y: 99.5, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: '#fff' }, edMeta.pam));

  if (stg === 1) {
    svg.appendChild(elSvg('text', { x: 214, y: 146, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 700, fill: 'var(--base-t)' },
      `Escaneamento PAM: sem ${edMeta.pam}, o complexo não abre a dupla-hélice!`));
  }

  // Estágio >= 2: R-loop com sgRNA + região Seed (8 nt adjacente ao PAM) + pontes de H
  if (stg >= 2) {
    for (let hx = 138; hx <= 290; hx += 12) {
      svg.appendChild(elSvg('line', {
        x1: hx, y1: 124, x2: hx, y2: 141,
        stroke: 'var(--base-a)', 'stroke-width': 1.4, 'stroke-dasharray': '2 2'
      }));
    }
    svg.appendChild(elSvg('rect', { x: 132, y: 108, width: 164, height: 19, rx: 5, fill: 'rgba(37,99,235,0.20)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
    const seedX = edMeta.pamAt5 ? 134 : 236;
    svg.appendChild(elSvg('rect', { x: seedX, y: 109, width: 58, height: 17, rx: 4, fill: 'color-mix(in srgb, var(--base-a) 28%, var(--surface))' }));
    svg.appendChild(elSvg('text', { x: seedX + 29, y: 120.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-a)' }, 'Seed 8nt'));
    svg.appendChild(elSvg('text', { x: edMeta.pamAt5 ? 232 : 184, y: 120.5, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)' }, "sgRNA 5'→3'"));
  }

  // Estágio >= 3: Clivagem (RuvC/HNH, escalonada Cas12a, ou Desaminase Base Editor)
  if (stg >= 3) {
    if (ed === 'base') {
      svg.appendChild(elSvg('ellipse', { cx: 184, cy: 74, rx: 32, ry: 12, fill: 'color-mix(in srgb, var(--base-u) 24%, var(--surface))', stroke: 'var(--base-u)', 'stroke-width': 1.6 }));
      svg.appendChild(elSvg('text', { x: 184, y: 77, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, fill: 'var(--base-u)' }, 'Desaminase'));
      svg.appendChild(elSvg('text', { x: 266, y: 74, 'font-size': 8.2, 'font-weight': 800, fill: 'var(--base-u)' }, 'Nick nCas9 (sem DSB)'));
    } else if (ed === 'cas12a') {
      svg.appendChild(elSvg('path', { d: 'M 276 66 V 98 H 298 V 150', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '4 2' }));
      svg.appendChild(elSvg('rect', { x: 244, y: 150, width: 88, height: 14, rx: 4, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 1 }));
      svg.appendChild(elSvg('text', { x: 288, y: 160, 'text-anchor': 'middle', 'font-size': 7.2, 'font-weight': 800, fill: 'var(--danger)' }, 'RuvC 5\' overhang'));
    } else {
      svg.appendChild(elSvg('line', { x1: 306, y1: 60, x2: 306, y2: 154, stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('rect', { x: 286, y: 50, width: 40, height: 14, rx: 4, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 1 }));
      svg.appendChild(elSvg('text', { x: 306, y: 60, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, 'RuvC'));
      svg.appendChild(elSvg('rect', { x: 286, y: 150, width: 40, height: 14, rx: 4, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 1 }));
      svg.appendChild(elSvg('text', { x: 306, y: 160, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, 'HNH'));
    }
    svg.appendChild(elSvg('text', { x: 214, y: 185, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 700, fill: 'var(--danger)' }, `${edMeta.cutLabel} · ${edMeta.cutDesc}`));
  }

  // Seta e Caixa de Desfecho NHEJ / HDR / Base Editor
  const outOpacity = stg === 4 ? 1 : 0.42;
  svg.appendChild(elSvg('line', { x1: 420, y1: 106, x2: 454, y2: 106, stroke: 'var(--accent)', 'stroke-width': 2.4, opacity: outOpacity }));
  svg.appendChild(elSvg('polygon', { points: '452,100 464,106 452,112', fill: 'var(--accent)', opacity: outOpacity }));

  const outStroke = ed === 'base' ? 'var(--base-u)' : (isHdr ? 'var(--success)' : 'var(--danger)');
  const outFill = ed === 'base' ? 'color-mix(in srgb, var(--base-u) 12%, var(--surface))' : (isHdr ? 'var(--success-soft)' : 'var(--danger-soft)');
  const gOut = elSvg('g', { opacity: outOpacity });
  gOut.appendChild(elSvg('rect', { x: 468, y: 48, width: 176, height: 116, rx: 12, fill: outFill, stroke: outStroke, 'stroke-width': 1.8 }));
  gOut.appendChild(elSvg('text', { x: 556, y: 72, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: outStroke },
    ed === 'base' ? 'BASE EDITING' : (isHdr ? 'VIA HDR (PRECISA)' : 'VIA NHEJ (INDEL)')));
  gOut.appendChild(elSvg('text', { x: 556, y: 95, 'text-anchor': 'middle', 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' },
    ed === 'base' ? 'C→T (CBE) ou A→G (ABE)' : (isHdr ? 'Molde doador → GAG (HbA)' : 'Deleção/Inserção aleatória')));
  gOut.appendChild(elSvg('text', { x: 556, y: 116, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'var(--muted)' },
    ed === 'base' ? 'Sem quebra dupla (DSB = 0)' : (isHdr ? 'Fase S/G2 · sem frameshift' : 'Frameshift → Knockout')));
  gOut.appendChild(elSvg('text', { x: 556, y: 146, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, fill: outStroke },
    stg === 4 ? 'Desfecho celular ativo' : 'Avance p/ Etapa 4 (Reparo)'));
  svg.appendChild(gOut);

  svg.appendChild(elSvg('text', { x: 330, y: 204, 'text-anchor': 'middle', 'font-size': 8.6, fill: 'var(--muted)' },
    `${edMeta.title} · ${edMeta.outcome}`));

  host.appendChild(svg);
  if (captionHost) {
    const stepNotes = {
      1: `Etapa 1 (Busca PAM): ${ed === 'cas12a' ? 'LbCas12a reconhece 5\'-TTTV-3\' a montante (5\')' : 'o complexo reconhece o motivo PAM 5\'-NGG-3\''} antes de abrir o DNA.`,
      2: `Etapa 2 (Formação de R-loop): o sgRNA invade a dupla-hélice e pareia 20 nt; pareamento perfeito na região Seed (8 nt) valida o alvo e evita off-targets.`,
      3: `Etapa 3 (Clivagem / Catálise): ${edMeta.cutLabel} via ${edMeta.cutDesc}.`,
      4: `Etapa 4 (Reparo Celular): ${ed === 'base' ? 'reparo de excisão/replicação consolida a troca pontual sem DSB.' : (isHdr ? 'na presença de molde doador em S/G2, a recombinação homóloga corrige exatamente o códon.' : 'a via NHEJ religa rapidamente as pontas gerando indels e knockout gênico.')}`
    };
    captionHost.textContent = stepNotes[stg];
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 6: GENÉTICA MENDELIANA & EPISTASIA (VISUAL F2)
 * ═══════════════════════════════════════════════════════════════ */
const ATLAS_MENDEL_SCENARIOS = {
  complete: {
    cross: 'Aa × Aa (Dominância Completa)',
    items: [
      { label: 'Dominante (A_)', ratio: '3/4 (75%)', color: 'var(--accent)', count: 3 },
      { label: 'Recessivo (aa)', ratio: '1/4 (25%)', color: 'var(--base-t)', count: 1 }
    ]
  },
  incomplete: {
    cross: 'Rr × Rr (Dominância Incompleta · Flores)',
    items: [
      { label: 'Vermelha (RR)', ratio: '1/4 (25%)', color: 'var(--base-g)', count: 1 },
      { label: 'Rosa Interm. (Rr)', ratio: '2/4 (50%)', color: 'var(--base-u)', count: 2 },
      { label: 'Branca (rr)', ratio: '1/4 (25%)', color: 'var(--muted)', count: 1 }
    ]
  },
  abo: {
    cross: 'Iᴬi × Iᴮi (Alelos Múltiplos + Codominância)',
    items: [
      { label: 'Tipo AB (IᴬIᴮ)', ratio: '1/4 (25%)', color: 'var(--base-u)', count: 1 },
      { label: 'Tipo A (Iᴬi)', ratio: '1/4 (25%)', color: 'var(--accent)', count: 1 },
      { label: 'Tipo B (Iᴮi)', ratio: '1/4 (25%)', color: 'var(--base-a)', count: 1 },
      { label: 'Tipo O (ii)', ratio: '1/4 (25%)', color: 'var(--base-t)', count: 1 }
    ]
  },
  epistasis: {
    cross: 'BbEe × BbEe (Epistasia Recessiva 9:3:4)',
    items: [
      { label: 'Preto (B_E_)', ratio: '9/16 (56,3%)', color: '#27272a', count: 9 },
      { label: 'Chocolate (bbE_)', ratio: '3/16 (18,8%)', color: '#92400e', count: 3 },
      { label: 'Amarelo (__ee)', ratio: '4/16 (25,0%)', color: '#eab308', count: 4 }
    ]
  }
};

export function renderAtlasMendelSvg(host, mode = 'complete') {
  if (!host) return;
  host.textContent = '';

  const sc = ATLAS_MENDEL_SCENARIOS[mode] || ATLAS_MENDEL_SCENARIOS.complete;
  const hasBlank = mode === 'complete' || mode === 'epistasis';
  const svg = elSvg('svg', { viewBox: `0 0 600 ${hasBlank ? 138 : 124}`, role: 'img', 'aria-label': sc.cross });

  svg.appendChild(elSvg('text', { x: 16, y: 22, 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, sc.cross));

  const colW = Math.floor(428 / sc.items.length);

  sc.items.forEach((it, idx) => {
    const cx = 14 + idx * colW + colW / 2;
    svg.appendChild(elSvg('rect', { x: 16 + idx * colW, y: 34, width: colW - 6, height: 78, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    const cy = 57;
    if (mode === 'incomplete') {
      // Flor Mirabilis jalapa com 5 pétalas e miolo dourado
      const petalFill = idx === 0 ? '#dc2626' : (idx === 1 ? '#f472b6' : '#f8fafc');
      const petalStroke = idx === 2 ? 'var(--muted)' : petalFill;
      for (let p = 0; p < 5; p++) {
        const ang = (p * Math.PI * 2) / 5 - Math.PI / 2;
        svg.appendChild(elSvg('circle', {
          cx: (cx + Math.cos(ang) * 7.5).toFixed(1),
          cy: (cy + Math.sin(ang) * 7.5).toFixed(1),
          r: 6, fill: petalFill, stroke: petalStroke, 'stroke-width': 1, opacity: 0.92
        }));
      }
      svg.appendChild(elSvg('circle', { cx, cy, r: 4, fill: '#f59e0b', stroke: '#b45309', 'stroke-width': 0.9 }));
    } else if (mode === 'abo') {
      // Hemácia bicôncava com antígenos glicoproteicos de superfície (A=triângulo, B=esfera)
      svg.appendChild(elSvg('circle', { cx, cy, r: 10.5, fill: 'rgba(220,38,38,0.22)', stroke: '#dc2626', 'stroke-width': 1.6 }));
      svg.appendChild(elSvg('circle', { cx, cy, r: 4.5, fill: 'rgba(220,38,38,0.12)' }));
      const hasA = idx === 0 || idx === 1;
      const hasB = idx === 0 || idx === 2;
      const angles = [0, 60, 120, 180, 240, 300];
      angles.forEach((deg, k) => {
        const rad = (deg * Math.PI) / 180;
        const ax = cx + Math.cos(rad) * 14.5;
        const ay = cy + Math.sin(rad) * 14.5;
        if (hasA && (!hasB || k % 2 === 0)) {
          svg.appendChild(elSvg('polygon', {
            points: `${ax.toFixed(1)},${(ay - 3.2).toFixed(1)} ${(ax - 2.8).toFixed(1)},${(ay + 2.4).toFixed(1)} ${(ax + 2.8).toFixed(1)},${(ay + 2.4).toFixed(1)}`,
            fill: 'var(--accent)'
          }));
        } else if (hasB) {
          svg.appendChild(elSvg('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: 2.6, fill: 'var(--base-a)' }));
        }
      });
    } else if (mode === 'epistasis') {
      // Silhueta editorial de Labrador (orelhas caídas + focinho + olhos)
      const coat = it.color;
      svg.appendChild(elSvg('ellipse', { cx: cx - 10, cy: cy + 1, rx: 4.5, ry: 8.5, fill: coat, stroke: 'var(--border)', 'stroke-width': 0.8 }));
      svg.appendChild(elSvg('ellipse', { cx: cx + 10, cy: cy + 1, rx: 4.5, ry: 8.5, fill: coat, stroke: 'var(--border)', 'stroke-width': 0.8 }));
      svg.appendChild(elSvg('circle', { cx, cy: cy - 1, r: 10.5, fill: coat, stroke: 'var(--border)', 'stroke-width': 0.9 }));
      svg.appendChild(elSvg('ellipse', { cx, cy: cy + 4, rx: 5.5, ry: 4, fill: idx === 2 ? '#fef08a' : 'rgba(255,255,255,0.22)' }));
      svg.appendChild(elSvg('circle', { cx: cx - 3.6, cy: cy - 2.5, r: 1.4, fill: idx === 0 ? '#f8fafc' : '#18181b' }));
      svg.appendChild(elSvg('circle', { cx: cx + 3.6, cy: cy - 2.5, r: 1.4, fill: idx === 0 ? '#f8fafc' : '#18181b' }));
      svg.appendChild(elSvg('ellipse', { cx, cy: cy + 2.6, rx: 2.4, ry: 1.6, fill: '#18181b' }));
    } else {
      // Ervilhas de Mendel (lisa/dominante vs rugosa/recessiva)
      if (idx === 0) {
        svg.appendChild(elSvg('circle', { cx, cy, r: 12, fill: '#eab308', stroke: '#a16207', 'stroke-width': 1.5 }));
        svg.appendChild(elSvg('ellipse', { cx: cx - 4, cy: cy - 4, rx: 3.5, ry: 2, fill: 'rgba(255,255,255,0.45)' }));
      } else {
        svg.appendChild(elSvg('path', {
          d: `M${cx - 10} ${cy - 4} Q${cx - 12} ${cy - 12} ${cx - 2} ${cy - 11} Q${cx + 8} ${cy - 13} ${cx + 11} ${cy - 3} Q${cx + 12} ${cy + 9} ${cx + 2} ${cy + 11} Q${cx - 11} ${cy + 11} ${cx - 10} ${cy - 4} Z`,
          fill: '#16a34a', stroke: '#15803d', 'stroke-width': 1.5
        }));
        svg.appendChild(elSvg('path', { d: `M${cx - 5} ${cy - 2} Q${cx} ${cy + 4} ${cx + 5} ${cy - 3}`, fill: 'none', stroke: 'rgba(255,255,255,0.5)', 'stroke-width': 1.2 }));
      }
    }
    svg.appendChild(elSvg('text', { x: cx, y: 88, 'text-anchor': 'middle', 'font-size': 9.6, 'font-weight': 700, fill: 'currentColor' }, it.label));
    svg.appendChild(elSvg('text', { x: cx, y: 102, 'text-anchor': 'middle', 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, it.ratio));
  });

  // Mini Quadro de Punnett 2x2 (ou rota epistática) à direita para ligar genótipo → fenótipo
  svg.appendChild(elSvg('rect', { x: 448, y: 34, width: 138, height: 78, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  if (mode === 'epistasis') {
    svg.appendChild(elSvg('text', { x: 517, y: 48, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'ROTA EPISTÁTICA'));
    svg.appendChild(elSvg('text', { x: 517, y: 65, 'text-anchor': 'middle', 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, 'B/b → Melanina (Preto/Choc.)'));
    svg.appendChild(elSvg('text', { x: 517, y: 80, 'text-anchor': 'middle', 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'ee → Bloqueia depósito (Amarelo)'));
    svg.appendChild(elSvg('text', { x: 517, y: 98, 'text-anchor': 'middle', 'font-size': 7.5, fill: 'var(--muted)' }, '9 B_E_ : 3 bbE_ : 4 __ee'));
  } else {
    const pCells = mode === 'incomplete'
      ? [['R', 'r'], ['R', 'r'], ['RR', 'Rr', 'Rr', 'rr']]
      : (mode === 'abo'
        ? [['Iᴬ', 'i'], ['Iᴮ', 'i'], ['IᴬIᴮ', 'Iᴬi', 'Iᴮi', 'ii']]
        : [['A', 'a'], ['A', 'a'], ['AA', 'Aa', 'Aa', 'aa']]);
    svg.appendChild(elSvg('text', { x: 517, y: 47, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'PUNNETT 2×2'));
    [0, 1].forEach((c) => svg.appendChild(elSvg('text', { x: 492 + c * 42, y: 60, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, pCells[0][c])));
    [0, 1].forEach((r) => svg.appendChild(elSvg('text', { x: 464, y: 76 + r * 20, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, pCells[1][r])));
    [0, 1, 2, 3].forEach((k) => {
      const rx = 474 + (k % 2) * 42;
      const ry = 64 + Math.floor(k / 2) * 20;
      svg.appendChild(elSvg('rect', { x: rx, y: ry, width: 38, height: 17, rx: 4, fill: 'var(--surface)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: rx + 19, y: ry + 11.5, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, pCells[2][k]));
    });
  }

  if (hasBlank) {
    svg.appendChild(elSvg('text', { x: 300, y: 129, 'text-anchor': 'middle', 'font-size': 9.2, fill: 'var(--muted)' },
      'Notação "_" = qualquer segundo alelo (ex.: B_ equivale a BB ou Bb)'));
  }

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 7: EQUILÍBRIO DE HARDY-WEINBERG (PARÁBOLA CLÁSSICA)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasPopgenSvg(host, p = 0.5, s = 0, summaryHost = null) {
  if (!host) return;
  host.textContent = '';

  const q = Number((1 - p).toFixed(2));
  const p2 = p * p;
  const pq2 = 2 * p * q;
  const q2 = q * q;
  const wBar = p2 + pq2 + q2 * (1 - s);
  const pNext = s > 0 && wBar > 0 ? (p2 + 0.5 * pq2) / wBar : p;
  const deltaP = pNext - p;

  const W = 580;
  const H = 172;
  const padL = 38;
  const padR = 16;
  const padT = 28;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const toX = (val) => padL + val * plotW;
  const toY = (val) => padT + (1 - val) * plotH;

  const svg = elSvg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Curvas de equilíbrio genotípico de Hardy-Weinberg' });

  [0, 0.5, 1].forEach((yVal) => {
    const y = toY(yVal);
    svg.appendChild(elSvg('line', { x1: padL, x2: W - padR, y1: y, y2: y, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: padL - 6, y: y + 3, 'text-anchor': 'end', 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `${Math.round(yVal * 100)}%`));
  });

  const buildCurve = (fn, color) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const pv = i / 40;
      pts.push(`${toX(pv).toFixed(1)},${toY(fn(pv)).toFixed(1)}`);
    }
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: color, 'stroke-width': 2.5, points: pts.join(' ') }));
  };

  buildCurve((x) => x * x, 'var(--accent)');
  const pqPts = [`${toX(0).toFixed(1)},${toY(0).toFixed(1)}`];
  for (let i = 0; i <= 40; i++) {
    const pv = i / 40;
    pqPts.push(`${toX(pv).toFixed(1)},${toY(2 * pv * (1 - pv)).toFixed(1)}`);
  }
  pqPts.push(`${toX(1).toFixed(1)},${toY(0).toFixed(1)}`);
  svg.appendChild(elSvg('polygon', { points: pqPts.join(' '), fill: 'var(--base-a)', 'fill-opacity': 0.11 }));
  buildCurve((x) => 2 * x * (1 - x), 'var(--base-a)');
  buildCurve((x) => (1 - x) * (1 - x), 'var(--base-t)');

  // Cursor vertical em p
  const cx = toX(p);
  svg.appendChild(elSvg('line', { x1: cx, x2: cx, y1: padT, y2: H - padB, stroke: 'var(--fg)', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));

  // Seta discreta mostrando direção de seleção se s > 0
  if (s > 0 && Math.abs(deltaP) > 0.001) {
    const nx = toX(Math.min(0.98, pNext));
    svg.appendChild(elSvg('line', { x1: cx, y1: padT + 8, x2: nx, y2: padT + 8, stroke: 'var(--danger)', 'stroke-width': 2.4 }));
    svg.appendChild(elSvg('circle', { cx: nx, cy: padT + 8, r: 3.5, fill: 'var(--danger)' }));
  }

  [
    { y: p2, color: 'var(--accent)' },
    { y: pq2, color: 'var(--base-a)' },
    { y: q2, color: 'var(--base-t)' }
  ].forEach((pt) => {
    svg.appendChild(elSvg('circle', { cx, cy: toY(pt.y), r: 4.8, fill: pt.color, stroke: 'var(--surface)', 'stroke-width': 1.5 }));
  });

  [0, 0.25, 0.5, 0.75, 1].forEach((pv) => {
    svg.appendChild(elSvg('text', { x: toX(pv), y: H - 7, 'text-anchor': 'middle', 'font-size': 9.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `p=${pv.toFixed(2)}`));
  });

  svg.appendChild(elSvg('text', { x: padL, y: 14, 'font-size': 9.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `p=${p.toFixed(2)} · q=${q.toFixed(2)}`));
  [
    { x: 158, color: 'var(--accent)', txt: `AA (p²): ${(p2 * 100).toFixed(1)}%` },
    { x: 295, color: 'var(--base-a)', txt: `Aa (2pq): ${(pq2 * 100).toFixed(1)}%` },
    { x: 438, color: 'var(--base-t)', txt: `aa (q²): ${(q2 * 100).toFixed(1)}%` }
  ].forEach((leg) => {
    svg.appendChild(elSvg('circle', { cx: leg.x, cy: 11, r: 4, fill: leg.color }));
    svg.appendChild(elSvg('text', { x: leg.x + 8, y: 14, 'font-size': 9.2, 'font-family': 'IBM Plex Mono, monospace', fill: leg.color, 'font-weight': 700 }, leg.txt));
  });

  host.appendChild(svg);

  if (summaryHost) {
    const nAA = Math.round(p2 * 1000);
    const nAa = Math.round(pq2 * 1000);
    const naa = Math.max(0, 1000 - nAA - nAa);
    const ratio = q2 > 0 ? (pq2 / q2).toFixed(1) : '∞';
    const selTxt = s > 0 ? ` · Com seleção s=${s.toFixed(2)} vs aa: Δp = +${(deltaP * 100).toFixed(2)}%/geração (p'=${pNext.toFixed(3)})` : '';
    summaryHost.textContent = `Em 1.000 indivíduos (ex.: cardume ou população): ${nAA} AA · ${nAa} Aa portadores · ${naa} aa afetados (portadores superam afetados em ${ratio}×)${selTxt}.`;
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 9: CITOGENÉTICA DINÂMICA (MITOSE VS MEIOSE + NÃO-DISJUNÇÃO)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasCytogenSvg(host, mode = 'normal', { phase = 'meiosis2', playing = false, onPhaseChange = null, captionHost = null } = {}) {
  if (!host) return;
  host._rafCancel?.();
  host._rafCancel = null;
  host.textContent = '';

  const modes = {
    mitosis: {
      title: 'MITOSE EQUACIONAL (2n → 2 Células 2n Idênticas)',
      gametes: ['2n', '2n'],
      color: 'var(--strand-lead)',
      caption: 'Na Mitose, cromossomos duplicados se alinham individualmente na placa metafásica e suas cromátides-irmãs separam-se igualmente para gerar duas células somáticas 2n.'
    },
    normal: {
      title: 'MEIOSE NORMAL (DISJUNÇÃO CORRETA · Crossing-over)',
      gametes: ['n', 'n', 'n', 'n'],
      color: 'var(--success)',
      caption: 'Homólogos recombinam na Prófase I (crossing-over), separam-se em Meiose I e cromátides-irmãs segregam em Meiose II → 100% gametas euploides (n).'
    },
    m1: {
      title: 'NÃO-DISJUNÇÃO NA MEIOSE I (PAR HOMÓLOGO JUNTO)',
      gametes: ['n+1', 'n+1', 'n−1', 'n−1'],
      color: 'var(--danger)',
      caption: 'Erro em Meiose I: o par de homólogos não se separa na Anáfase I e migra para o mesmo polo → 100% gametas aneuploides (2 dissômicos + 2 nulissômicos).'
    },
    m2: {
      title: 'NÃO-DISJUNÇÃO NA MEIOSE II (CROMÁTIDES IRMÃS)',
      gametes: ['n', 'n', 'n+1', 'n−1'],
      color: 'var(--base-t)',
      caption: 'Meiose I normal, mas falha na separação das cromátides-irmãs em uma célula na Anáfase II → 50% gametas normais (n) + 25% (n+1) + 25% (n−1).'
    }
  };
  const cfg = modes[mode] || modes.normal;
  const PHASE_KEYS = ['prophase', 'metaphase', 'anaphase', 'telophase', 'meiosis2'];
  const phaseTitles = {
    prophase: mode === 'mitosis' ? 'Prófase Mitótica' : 'Prófase I (Sinapse & Crossing-over)',
    metaphase: mode === 'mitosis' ? 'Metáfase (Placa Equatorial)' : 'Metáfase I (Tétrades)',
    anaphase: mode === 'm1' ? 'Anáfase I (Não-Disjunção!)' : (mode === 'mitosis' ? 'Anáfase (Cromátides)' : 'Anáfase I/II'),
    telophase: mode === 'mitosis' ? 'Telófase & Citocinese (2n)' : 'Telófase & Citocinese',
    meiosis2: mode === 'mitosis' ? 'Células-Filhas Finais (2n)' : 'Gametas Finais (Meiose II)'
  };

  const svg = elSvg('svg', { viewBox: '0 0 660 226', role: 'img', 'aria-label': `Simulação ${cfg.title}` });
  const mitDefs = elSvg('defs');
  mitDefs.innerHTML = build3dDefs('mit3d') +
    `<radialGradient id="mit3d-cent" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="var(--border)"/></radialGradient>`;
  const gStatic = elSvg('g');
  const gCell = elSvg('g');
  svg.append(mitDefs, gStatic, gCell);

  gStatic.appendChild(elSvg('rect', { x: 8, y: 6, width: 644, height: 214, rx: 12, fill: 'var(--bg)', stroke: 'var(--border)' }));
  gStatic.appendChild(elSvg('text', { x: 22, y: 24, 'font-size': 10, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.color }, cfg.title));

  gStatic.appendChild(elSvg('rect', { x: 406, y: 34, width: 234, height: 152, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)', filter: 'url(#mit3d-shadow)' }));
  gStatic.appendChild(elSvg('text', { x: 523, y: 50, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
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
      // Meiose normal pós-crossing-over: 1 parental materna, 1 recombinante azul/âmbar, 1 recombinante âmbar/azul, 1 parental paterna
      const clr = idx < 2 ? 'var(--accent)' : 'var(--base-t)';
      const tipClr = idx === 1 ? 'var(--base-t)' : (idx === 2 ? 'var(--accent)' : null);
      gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 14, width: 5, height: 13, rx: 2, fill: clr }));
      if (tipClr) {
        gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 5.5, width: 5, height: 4.5, rx: 1.5, fill: tipClr }));
      }
    } else if (g.includes('+')) {
      if (mode === 'm2') {
        // Não-Disjunção na Meiose II: ISODISSOMIA (duas cromátides-irmãs da mesma origem parental, sendo 1 recombinante)
        gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 5.5, width: 5, height: 4.5, rx: 1.5, fill: 'var(--accent)' }));
      } else {
        // Não-Disjunção na Meiose I: HETERODISSOMIA (1 cromátide materna + 1 paterna)
        gStatic.appendChild(elSvg('rect', { x: gx - 8, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--accent)' }));
        gStatic.appendChild(elSvg('rect', { x: gx + 3, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'var(--base-t)' }));
      }
    } else {
      gStatic.appendChild(elSvg('rect', { x: gx - 2.5, y: gy - 14, width: 5, height: 13, rx: 2, fill: 'none', stroke: 'var(--muted)', 'stroke-dasharray': '2 2' }));
    }
    gStatic.appendChild(elSvg('text', { x: gx, y: gy + 14, 'text-anchor': 'middle', 'font-size': 9.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: stroke }, g));
  });

  const drawChrom = (parent, x, y, color, isX = true, chiasmaTipColor = null) => {
    const g = elSvg('g', { transform: `translate(${x.toFixed(1)},${y.toFixed(1)})`, filter: 'url(#mit3d-shadow)' });
    if (isX) {
      g.appendChild(elSvg('line', { x1: -6, y1: -12, x2: 6, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: 6, y1: -12, x2: -6, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: -6.5, y1: -11.5, x2: 5.5, y2: 11.5, stroke: '#ffffff', 'stroke-opacity': 0.34, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: 5.5, y1: -11.5, x2: -6.5, y2: 11.5, stroke: '#ffffff', 'stroke-opacity': 0.34, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      if (chiasmaTipColor) {
        g.appendChild(elSvg('line', { x1: 2, y1: 4, x2: 6, y2: 12, stroke: chiasmaTipColor, 'stroke-width': 5.4, 'stroke-linecap': 'round' }));
      }
    } else {
      g.appendChild(elSvg('line', { x1: 0, y1: -12, x2: 0, y2: 12, stroke: color, 'stroke-width': 5.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: -0.7, y1: -11.5, x2: -0.7, y2: 11.5, stroke: '#ffffff', 'stroke-opacity': 0.36, 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
      if (chiasmaTipColor) {
        g.appendChild(elSvg('line', { x1: 0, y1: 5, x2: 0, y2: 12, stroke: chiasmaTipColor, 'stroke-width': 5.4, 'stroke-linecap': 'round' }));
      }
    }
    g.appendChild(elSvg('circle', { cx: 0, cy: 0, r: 3.1, fill: 'url(#mit3d-cent)', stroke: color, 'stroke-width': 1.4 }));
    parent.appendChild(g);
  };

  const renderPhaseFrame = (pFloat) => {
    gCell.textContent = '';
    const pIdx = Math.min(4, Math.floor(pFloat));
    const t = pFloat - pIdx;
    const phaseName = PHASE_KEYS[Math.min(4, Math.round(pFloat))];

    const pinch = pFloat >= 2.8 ? Math.min(24, (pFloat - 2.8) * 18) : 0;
    const cellPath = pinch > 1
      ? `M 64 52 C 146 52, 186 ${68 + pinch}, 206 ${96 + pinch * 0.4} C 226 ${68 + pinch}, 266 52, 348 52 C 384 52, 392 170, 348 170 C 266 170, 226 ${154 - pinch}, 206 ${126 - pinch * 0.4} C 186 ${154 - pinch}, 146 170, 64 170 C 20 170, 28 52, 64 52 Z`
      : 'M 64 50 H 348 C 384 50, 392 172, 348 172 H 64 C 20 172, 28 50, 64 50 Z';
    gCell.appendChild(elSvg('path', { d: cellPath, fill: 'color-mix(in srgb, var(--accent) 12%, var(--surface))', stroke: cfg.color, 'stroke-width': 2, filter: 'url(#mit3d-shadow)' }));
    if (pFloat >= 3.2) {
      // Anel contrátil de citocinese (actina-miosina) no sulco de clivagem
      gCell.appendChild(elSvg('line', { x1: 206, y1: 96, x2: 206, y2: 126, stroke: cfg.color, 'stroke-width': 2.2, 'stroke-dasharray': '3 2', opacity: 0.72 }));
    }

    // Ásteres nos centrossomos e fibras do fuso mitótico/meiótico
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

    const lerp = (a, b, f) => a + (b - a) * Math.max(0, Math.min(1, f));
    let xA = 206;
    let yA = 92;
    let xB = 206;
    let yB = 130;
    let isXA = true;
    let isXB = true;
    const chiasma = mode !== 'mitosis';

    if (pFloat < 1) {
      xA = lerp(188, 206, t);
      xB = lerp(224, 206, t);
      yA = mode === 'mitosis' ? 86 : lerp(102, 92, t);
      yB = mode === 'mitosis' ? 136 : lerp(122, 130, t);
    } else if (pFloat < 2) {
      if (mode === 'm1') {
        xA = lerp(206, 108, t);
        xB = lerp(206, 122, t);
      } else if (mode === 'mitosis') {
        isXA = t < 0.25;
        isXB = t < 0.25;
        xA = lerp(206, 112, t);
        xB = lerp(206, 300, t);
      } else {
        xA = lerp(206, 112, t);
        xB = lerp(206, 300, t);
      }
    } else if (pFloat < 3) {
      if (mode === 'm1') {
        xA = 108; xB = 122; yA = 94; yB = 128;
      } else {
        xA = 112; xB = 300;
        isXA = mode !== 'mitosis';
        isXB = mode !== 'mitosis';
      }
    } else {
      if (mode === 'm1') {
        xA = 104; xB = 126; yA = 94; yB = 128;
      } else if (mode === 'm2') {
        xA = 112; xB = 294;
        isXA = false; isXB = true;
      } else {
        xA = 112; xB = 300;
        isXA = false; isXB = false;
      }
    }

    if (pFloat >= 0.4 && pFloat <= 3.6) {
      gCell.appendChild(elSvg('line', { x1: 48, y1: 111, x2: xA, y2: yA, stroke: 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.7 }));
      gCell.appendChild(elSvg('line', { x1: mode === 'm1' && pFloat >= 1.2 ? 48 : 364, y1: 111, x2: xB, y2: yB, stroke: mode === 'm1' && pFloat >= 1.2 ? 'var(--danger)' : 'var(--muted)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.75 }));
    }

    drawChrom(gCell, xA, yA, 'var(--accent)', isXA, chiasma ? 'var(--base-t)' : null);
    drawChrom(gCell, xB, yB, 'var(--base-t)', isXB, chiasma ? 'var(--accent)' : null);
    if (mode === 'mitosis' && pFloat >= 1.25) {
      drawChrom(gCell, 412 - xA, yB, 'var(--accent)', false);
      drawChrom(gCell, 412 - xB, yA, 'var(--base-t)', false);
    }

    gCell.appendChild(elSvg('rect', { x: 22, y: 176, width: 248, height: 22, rx: 11, fill: 'var(--accent-soft)', stroke: cfg.color, 'stroke-width': 1.2 }));
    gCell.appendChild(elSvg('text', { x: 146, y: 190.5, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.color },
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

  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (playing && !reduced) {
    let rafId = 0;
    let lastTs = 0;
    let lastDiscrete = startIdx;
    const step = (ts) => {
      if (!host.isConnected) return;
      if (!document.hidden && host.offsetParent !== null) {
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
    rafId = requestAnimationFrame(step);
    host._rafCancel = () => cancelAnimationFrame(rafId);
  }
}

export function renderAtlasPedigreeSvg(host, descHost, patternKey = 'AR') {
  if (!host) return;
  host.textContent = '';
  const pat = PEDIGREE_PATTERNS[patternKey] || PEDIGREE_PATTERNS.AR;
  host.appendChild(renderPedigreeSvg(patternKey, { showGenotypes: false, showCarriers: true, showProband: true }));
  if (descHost) descHost.textContent = `${pat.name}: ${pat.desc}`;
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 1: DOGMA CENTRAL DA BIOLOGIA MOLECULAR (FLUXO & CÉLULA)
 * ═══════════════════════════════════════════════════════════════ */
const DOGMA_STAGES = {
  replication: {
    id: 'replication',
    title: '1. Replicação Semiconservativa (DNA ↻ DNA)',
    dir: "Síntese 5'→3' · Núcleo (Fase S)",
    enzymes: 'Helicase (CMG / DnaB) · Topoisomerase · Primase · DNA Polimerases · DNA Ligase',
    summary: 'Cada fita parental da dupla-hélice serve de molde para sintetizar uma fita complementar nova, garantindo cópia fiel do genoma antes da divisão celular.',
    ctaLabel: 'Abrir Simulador de Replicação →'
  },
  transcription: {
    id: 'transcription',
    title: '2. Transcrição & Processamento (DNA → RNAm)',
    dir: "Molde 3'→5' → RNA 5'→3'",
    enzymes: "RNA Polimerase II (ou σ⁷⁰) · Cap 5' (m⁷G) · Spliceossomo (GU–A–AG) · Poli-A Polimerase",
    summary: 'Um segmento gênico é aberto localmente em bolha de transcrição (~12 pb) para sintetizar pré-RNAm complementar (U no lugar de T). Em eucariotos, íntrons são excisados em laço Lariat.',
    ctaLabel: 'Abrir Transcrição & Splicing →'
  },
  translation: {
    id: 'translation',
    title: '3. Tradução Ribossomal (RNAm → Proteína)',
    dir: "Leitura 5'→3' → Cadeia N→C",
    enzymes: 'Ribossomo 80S/70S (ribozima 28S/23S rRNA) · Aminoacil-tRNAs · eEF1A/eEF2 · eRF1',
    summary: 'No citoplasma, o ribossomo decodifica cada trinca (códon) do RNAm via anticódon antiparalelo do tRNA e catalisa ligações peptídicas formando a cadeia nascente.',
    ctaLabel: 'Abrir Simulador de Tradução →'
  },
  folding: {
    id: 'folding',
    title: '4. Dobramento Polipeptídico (1ª → 4ª Ordem)',
    dir: 'Sequência N→C → Forma 3D Funcional',
    enzymes: 'Ligações Peptídicas (1ª) · Pontes H α/β (2ª) · Núcleo Hidrofóbico & S–S (3ª) · Subunidades (4ª)',
    summary: 'Seguindo o Princípio de Anfinsen, a cadeia dobra-se espontaneamente em α-hélices/folhas-β, glóbulo 3D funcional e complexos oligoméricos (como HbA α₂β₂) sem quebrar ligações peptídicas.',
    ctaLabel: 'Abrir Estrutura Proteica (1ª–4ª) →'
  },
  reverse: {
    id: 'reverse',
    title: 'Fluxo Especial · Transcrição Reversa (RNA → DNA)',
    dir: "Molde RNA 3'→5' → cDNA 5'→3'",
    enzymes: 'Transcriptase Reversa (Retrovírus) · Telomerase (TERT + molde interno TERC)',
    summary: 'Exceção prevista por Francis Crick (1970): enzimas RNA-dependentes sintetizam DNA a partir de RNA — essencial em retrovírus e na extensão dos telômeros humanos.',
    ctaLabel: 'Ver Telomerase na Replicação →'
  }
};

export function renderCentralDogmaVisual(host, detailHost, { view = 'flow', activeStage = 'replication', onSelectStage, onOpenSim } = {}) {
  if (!host) return;
  host.textContent = '';

  const isCell = view === 'cell';
  const svg = elSvg('svg', {
    viewBox: '0 0 880 310',
    class: 'dogma-atlas-svg',
    role: 'group',
    'aria-label': isCell
      ? 'Esquema celular 3D do Dogma Central: Núcleo, Poro Nuclear, Citoplasma e Dobramento Proteico'
      : 'Esquema 3D do Dogma Central da Biologia Molecular: Replicação, Transcrição, Tradução e Dobramento 1ª–4ª'
  });

  const drawMiniHelix = (x0, y0, len, amp, cycles) => {
    const g = elSvg('g');
    const step = 3.5;
    const pts = [];
    for (let dx = 0; dx <= len; dx += step) {
      const ang = (dx / len) * Math.PI * 2 * cycles + 0.35;
      pts.push({
        x: x0 + dx,
        yTop: y0 - amp * Math.cos(ang),
        yBot: y0 - amp * Math.cos(ang + GROOVE_OFFSET),
        dTop: Math.sin(ang),
        dBot: Math.sin(ang + GROOVE_OFFSET),
        bubEnv: 0
      });
    }
    const back = [];
    const halo = [];
    const front = [];
    const rungs = [];
    emitHelixRibbon(pts, true, 'var(--tpl-top)', back, halo, front, { widths: [2.2, 2.7, 3.3, 3.7] });
    emitHelixRibbon(pts, false, 'var(--tpl-bot)', back, halo, front, { widths: [2.2, 2.7, 3.3, 3.7] });

    const pairColors = [
      ['var(--base-a)', 'var(--base-t)'],
      ['var(--base-c)', 'var(--base-g)'],
      ['var(--base-g)', 'var(--base-c)'],
      ['var(--base-t)', 'var(--base-a)']
    ];
    for (let i = 3; i < pts.length - 3; i += 4) {
      const pt = pts[i];
      const gap = pt.yBot - pt.yTop;
      if (Math.abs(gap) < 10) continue;
      const [c1, c2] = pairColors[Math.floor(i / 4) % pairColors.length];
      const ym = (pt.yTop + pt.yBot) * 0.5;
      rungs.push(`<line x1="${pt.x.toFixed(1)}" y1="${pt.yTop.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${ym.toFixed(1)}" stroke="${c1}" stroke-width="2.4" stroke-linecap="round"/>`);
      rungs.push(`<line x1="${pt.x.toFixed(1)}" y1="${ym.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${pt.yBot.toFixed(1)}" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>`);
    }
    g.innerHTML = back.join('') + rungs.join('') + halo.join('') + front.join('');
    return g;
  };

  // Orientação biológica estrita: baseSide = -1 aponta SEMPRE para CIMA (ny <= 0); +1 aponta SEMPRE para BAIXO (ny >= 0)
  const drawRnaWave = (x1, y1, x2, y2, amp = 3.8, cycles = 3, withBases = true, baseSide = -1) => {
    const g = elSvg('g');
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    let nx = -uy;
    let ny = ux;
    if ((baseSide < 0 && ny > 0) || (baseSide > 0 && ny < 0)) {
      nx = -nx;
      ny = -ny;
    }
    const steps = 28;
    const rnaSeq = ['A', 'U', 'G', 'C', 'G', 'A'];
    const baseClrMap = { A: 'var(--base-a)', U: 'var(--base-u)', G: 'var(--base-g)', C: 'var(--base-c)' };
    let d = '';
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const off = Math.sin(f * Math.PI * 2 * cycles) * amp;
      const px = x1 + (x2 - x1) * f + nx * off;
      const py = y1 + (y2 - y1) * f + ny * off;
      d += `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)} `;
      if (withBases && i > 1 && i < steps - 1 && i % 4 === 0) {
        const b = rnaSeq[Math.floor(i / 4) % rnaSeq.length];
        const clr = baseClrMap[b];
        const tx = px + nx * 6.5;
        const ty = py + ny * 6.5;
        g.appendChild(elSvg('line', {
          x1: px.toFixed(1), y1: py.toFixed(1),
          x2: tx.toFixed(1), y2: ty.toFixed(1),
          stroke: clr, 'stroke-width': 2.2, 'stroke-linecap': 'round'
        }));
        g.appendChild(elSvg('circle', {
          cx: tx.toFixed(1), cy: ty.toFixed(1), r: 1.7, fill: clr,
          'data-atlas-rna-tip': baseSide < 0 ? 'up' : 'down'
        }));
        if (i % 8 === 0) {
          g.appendChild(elSvg('text', {
            x: (px + nx * 13).toFixed(1), y: (py + ny * 13 + 2).toFixed(1),
            'text-anchor': 'middle', 'font-size': 5.8, 'font-weight': 800,
            'font-family': 'IBM Plex Mono, monospace', fill: clr
          }, b));
        }
      }
    }
    g.appendChild(elSvg('path', { d, fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.2, 'stroke-linecap': 'round' }));
    return g;
  };

  // Bolha de Transcrição com pareamento RNA:DNA real (bases opostas voltadas umas para as outras!)
  const drawTxBubbleUnit = (cx, cy, halfW = 68, polRx = 42) => {
    const g = elSvg('g');
    const xL = cx - halfW;
    const xR = cx + halfW;
    // Fita codificante (superior) e Fita molde 3'→5' (inferior)
    g.appendChild(elSvg('path', {
      d: `M ${xL} ${cy - 4} H ${cx - 42} C ${cx - 24} ${cy - 30}, ${cx + 24} ${cy - 30}, ${cx + 42} ${cy - 4} H ${xR}`,
      fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.2
    }));
    g.appendChild(elSvg('path', {
      d: `M ${xL} ${cy + 5} H ${cx - 42} C ${cx - 24} ${cy + 31}, ${cx + 24} ${cy + 31}, ${cx + 42} ${cy + 5} H ${xR}`,
      fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.2
    }));
    // RNA Pol II unificada em teal (--accent)
    g.appendChild(elSvg('path', {
      d: `M ${cx - polRx} ${cy} C ${cx - polRx} ${cy - 31}, ${cx - 16} ${cy - 37}, ${cx} ${cy - 28} C ${cx + 16} ${cy - 37}, ${cx + polRx} ${cy - 31}, ${cx + polRx} ${cy} C ${cx + polRx} ${cy + 31}, ${cx + 16} ${cy + 36}, ${cx} ${cy + 27} C ${cx - 16} ${cy + 36}, ${cx - polRx} ${cy + 31}, ${cx - polRx} ${cy} Z`,
      fill: 'url(#at3d-vol-accent)', stroke: 'var(--accent)', 'stroke-width': 2.0, filter: 'url(#at3d-shadow)'
    }));
    g.appendChild(elSvg('text', {
      x: cx, y: cy - 13, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)'
    }, 'RNA Pol II'));
    // Pares híbridos RNA:DNA na bolha (Molde embaixo aponta P/ CIMA; RNA nascente acima aponta P/ BAIXO!)
    const hyPairs = [
      { bx: cx - 18, tB: 'T', tClr: 'var(--base-t)', rB: 'A', rClr: 'var(--base-a)' },
      { bx: cx,      tB: 'A', tClr: 'var(--base-a)', rB: 'U', rClr: 'var(--base-u)' },
      { bx: cx + 18, tB: 'C', tClr: 'var(--base-c)', rB: 'G', rClr: 'var(--base-g)' }
    ];
    const yTpl = cy + 25;
    const yRna = cy + 3;
    g.appendChild(elSvg('path', {
      d: `M ${cx + 26} ${yRna} H ${cx - 24} C ${cx - 42} ${yRna + 4}, ${cx - 46} ${cy + 32}, ${xL + 4} ${cy + 46}`,
      fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.2, 'stroke-linecap': 'round'
    }));
    hyPairs.forEach(({ bx, tClr, rClr }) => {
      g.appendChild(elSvg('line', { x1: bx, y1: yTpl, x2: bx, y2: yTpl - 7.5, stroke: tClr, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('line', { x1: bx, y1: yRna, x2: bx, y2: yRna + 7.5, stroke: rClr, 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('circle', { cx: bx, cy: (yTpl + yRna) * 0.5, r: 1.2, fill: 'var(--muted)' }));
    });
    // Bases da cauda 5' emergente apontando para fora sem inverter contra o DNA
    [
      [cx - 46, cy + 28, 'var(--base-c)', 'C'],
      [cx - 60, cy + 41, 'var(--base-g)', 'G']
    ].forEach(([tx, ty, clr, lbl]) => {
      g.appendChild(elSvg('line', { x1: tx, y1: ty, x2: tx, y2: ty + 6, stroke: clr, 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
      g.appendChild(elSvg('text', { x: tx, y: ty + 14, 'text-anchor': 'middle', 'font-size': 5.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: clr }, lbl));
    });
    return g;
  };

  // Ribossomo 3D + RNAm com bases PARA CIMA pareando exatamente no anticódon do tRNA abaixo dele!
  const drawRibosomeUnit = (parent, cx, mrnaY, subLabel, trnaLabelX) => {
    parent.appendChild(elSvg('path', {
      d: `M ${cx - 60} ${mrnaY - 11} C ${cx - 64} ${mrnaY - 62}, ${cx - 24} ${mrnaY - 78}, ${cx} ${mrnaY - 78} C ${cx + 24} ${mrnaY - 78}, ${cx + 64} ${mrnaY - 62}, ${cx + 60} ${mrnaY - 11} Z`,
      fill: 'url(#at3d-vol-accent)', stroke: 'var(--accent)', 'stroke-width': 2, filter: 'url(#at3d-shadow)'
    }));
    parent.appendChild(elSvg('rect', {
      x: cx - 56, y: mrnaY + 8, width: 112, height: 24, rx: 12,
      fill: 'url(#at3d-vol-lead)', stroke: 'var(--strand-lead)', 'stroke-width': 1.8, filter: 'url(#at3d-shadow)'
    }));
    // Fita de RNAm com baseSide = -1 -> bases SEMPRE para cima (em direção ao anticódon do tRNA)
    parent.appendChild(drawRnaWave(cx - 82, mrnaY, cx + 82, mrnaY, 2.2, 3, true, -1));
    parent.appendChild(elSvg('text', {
      x: cx, y: mrnaY + 23, 'text-anchor': 'middle', 'font-size': 7.2, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)'
    }, subLabel));

    // Códon ativo no Sítio P alinhado ao tRNA (A-U-G no RNAm apontando PARA CIMA; anticódon U-A-C do tRNA apontando PARA BAIXO)
    const tx = cx + 10;
    const footY = mrnaY - 12;
    const armY = mrnaY - 36;
    const topY = mrnaY - 52;
    parent.appendChild(elSvg('path', {
      d: `M ${tx - 3} ${topY + 5} L ${tx - 3} ${armY - 4} C ${tx - 12} ${armY - 8}, ${tx - 13} ${armY + 6}, ${tx - 4.2} ${armY + 3} L ${tx - 4.2} ${footY - 3} C ${tx - 7} ${footY + 2}, ${tx + 7} ${footY + 2}, ${tx + 4.2} ${footY - 3} L ${tx + 4.2} ${armY + 3} C ${tx + 13} ${armY + 6}, ${tx + 12} ${armY - 8}, ${tx + 3} ${armY - 4} L ${tx + 3} ${topY + 5} Z`,
      fill: 'color-mix(in srgb, var(--base-t) 24%, var(--surface))', stroke: 'var(--base-t)', 'stroke-width': 1.5, 'stroke-linejoin': 'round'
    }));
    const pairs = [
      { dx: -5, mClr: 'var(--base-a)', aClr: 'var(--base-u)' }, // Códon A ↔ Anticódon U
      { dx: 0,  mClr: 'var(--base-u)', aClr: 'var(--base-a)' }, // Códon U ↔ Anticódon A
      { dx: 5,  mClr: 'var(--base-g)', aClr: 'var(--base-c)' }  // Códon G ↔ Anticódon C
    ];
    pairs.forEach(({ dx, mClr, aClr }) => {
      // Base do RNAm voltada PARA CIMA (mrnaY -> mrnaY - 6)
      parent.appendChild(elSvg('rect', {
        x: (tx + dx - 1.4).toFixed(1), y: (mrnaY - 6.5).toFixed(1),
        width: 2.8, height: 5.5, rx: 1, fill: mClr, 'data-atlas-mrna-base': '1'
      }));
      // Base do anticódon do tRNA voltada PARA BAIXO (footY -> footY + 3.5)
      parent.appendChild(elSvg('rect', {
        x: (tx + dx - 1.4).toFixed(1), y: (footY - 1.2).toFixed(1),
        width: 2.8, height: 4.5, rx: 1, fill: aClr
      }));
      // H-bond no meio do encaixe códon–anticódon
      parent.appendChild(elSvg('circle', {
        cx: (tx + dx).toFixed(1), cy: (mrnaY - 8.0).toFixed(1), r: 0.95, fill: 'var(--muted)'
      }));
    });
    const tBead = elSvg('g');
    const bParts = [];
    emit3dSphere(bParts, { cx: tx, cy: topY, r: 5.8, fill: 'url(#at3d-bead-t)', label: 'M', ink: '#fff', fontSize: 5.4, shadowFilter: 'url(#at3d-shadow)' });
    tBead.innerHTML = bParts.join('');
    parent.appendChild(tBead);
    parent.appendChild(elSvg('text', {
      x: trnaLabelX, y: topY + 2, 'font-size': 7.4, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)'
    }, 'tRNA'));
  };

  // Mini-ilustração 3D do Bloco 4 (Dobramento 1ª → 4ª Ordem)
  const drawFoldingShowcase = (parent, xMid, topY) => {
    const g = elSvg('g');
    const parts = [];
    // 2ª Ordem: Mini α-hélice 3D ribbon
    parts.push(`<text x="${xMid}" y="${topY + 6}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--accent)">2ª α-Hélice / Folha-β</text>`);
    parts.push(`<path d="M ${xMid - 42} ${topY + 24} C ${xMid - 28} ${topY + 12}, ${xMid - 14} ${topY + 34}, ${xMid} ${topY + 22} C ${xMid + 14} ${topY + 10}, ${xMid + 28} ${topY + 34}, ${xMid + 42} ${topY + 22}" fill="none" stroke="var(--accent)" stroke-width="5.2" stroke-linecap="round"/>`);
    parts.push(`<path d="M ${xMid - 42} ${topY + 22.8} C ${xMid - 28} ${topY + 10.8}, ${xMid - 14} ${topY + 32.8}, ${xMid} ${topY + 20.8} C ${xMid + 14} ${topY + 8.8}, ${xMid + 28} ${topY + 32.8}, ${xMid + 42} ${topY + 20.8}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" stroke-linecap="round"/>`);
    // 3ª Ordem: Glóbulo 3D + S–S dourada
    parts.push(`<text x="${xMid}" y="${topY + 52}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-c)">3ª Glóbulo 3D + S–S</text>`);
    parts.push(`<ellipse cx="${xMid}" cy="${topY + 79}" rx="42" ry="20" fill="url(#at3d-vol-globule)" stroke="var(--base-c)" stroke-width="1.8" filter="url(#at3d-shadow)"/>`);
    parts.push(`<path d="M ${xMid - 24} ${topY + 76} C ${xMid - 10} ${topY + 64}, ${xMid + 10} ${topY + 92}, ${xMid + 24} ${topY + 76}" fill="none" stroke="var(--accent)" stroke-width="3.0" stroke-linecap="round"/>`);
    parts.push(`<line x1="${xMid - 8}" y1="${topY + 68}" x2="${xMid + 10}" y2="${topY + 85}" stroke="url(#at3d-bead-gold)" stroke-width="3.2" stroke-linecap="round"/>`);
    // 4ª Ordem: Tetrâmero α₂β₂ volumétrico
    parts.push(`<text x="${xMid}" y="${topY + 114}" text-anchor="middle" font-size="6.8" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--fg)">4ª Complexo α₂β₂</text>`);
    emit3dSphere(parts, { cx: xMid - 13, cy: topY + 132, r: 9.5, fill: 'url(#at3d-bead-polar)', label: 'α₁', ink: 'var(--on-chem-polar)', fontSize: 6.2, shadowFilter: 'url(#at3d-shadow)' });
    emit3dSphere(parts, { cx: xMid + 13, cy: topY + 132, r: 9.5, fill: 'url(#at3d-bead-acid)', label: 'β₁', ink: 'var(--on-chem-acid)', fontSize: 6.2, shadowFilter: 'url(#at3d-shadow)' });
    emit3dSphere(parts, { cx: xMid - 13, cy: topY + 152, r: 9.5, fill: 'url(#at3d-bead-acid)', label: 'β₂', ink: 'var(--on-chem-acid)', fontSize: 6.2, shadowFilter: 'url(#at3d-shadow)' });
    emit3dSphere(parts, { cx: xMid + 13, cy: topY + 152, r: 9.5, fill: 'url(#at3d-bead-polar)', label: 'α₂', ink: 'var(--on-chem-polar)', fontSize: 6.2, shadowFilter: 'url(#at3d-shadow)' });
    g.innerHTML = parts.join('');
    parent.appendChild(g);
  };

  const makeHitCard = (stageId, x, y, w, h, title, accent) => {
    const isSel = activeStage === stageId;
    const g = elSvg('g', {
      class: `dogma-svg-hit dogma-stage-card${isSel ? ' is-selected' : ''}`,
      'data-dogma-stage': stageId,
      tabindex: '0',
      role: 'button',
      'aria-label': title
    });
    g.appendChild(elSvg('rect', {
      x, y, width: w, height: h, rx: 12,
      fill: isSel ? `color-mix(in srgb, ${accent} 12%, var(--surface))` : 'var(--surface)',
      stroke: isSel ? accent : 'var(--border)',
      'stroke-width': isSel ? 2.4 : 1.4,
      filter: isSel ? 'url(#at3d-shadow)' : ''
    }));
    g.appendChild(elSvg('text', {
      x: x + w / 2, y: y + 18, 'text-anchor': 'middle',
      'font-size': 8.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace',
      fill: accent
    }, title));
    g.addEventListener('click', () => onSelectStage?.(stageId));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectStage?.(stageId);
      }
    });
    return g;
  };

  // Gradientes 3D unificados aos estúdios + sombras
  const dogmaDefs = elSvg('defs');
  dogmaDefs.innerHTML = build3dDefs('at3d') +
    `<linearGradient id="at3d-vol-accent" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0.09"/></linearGradient>` +
    `<linearGradient id="at3d-vol-lead" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--strand-lead)" stop-opacity="0.24"/><stop offset="100%" stop-color="var(--strand-lead)" stop-opacity="0.08"/></linearGradient>` +
    `<radialGradient id="at3d-bead-t" cx="32%" cy="28%" r="72%"><stop offset="0%" stop-color="#fde68a"/><stop offset="55%" stop-color="var(--base-t)"/><stop offset="100%" stop-color="#92400e"/></radialGradient>`;
  svg.appendChild(dogmaDefs);

  if (!isCell) {
    // 1. Replicação B-DNA 3D (DNA ↻ DNA)
    const gRepl = makeHitCard('replication', 12, 14, 194, 274, '1. REPLICAÇÃO (DNA ↻ DNA)', 'var(--strand-lead)');
    gRepl.appendChild(elSvg('path', {
      d: 'M 60 62 C 60 44, 158 44, 158 62',
      fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 2.2, 'stroke-dasharray': '5 3',
      class: 'dogma-flow-dash'
    }));
    gRepl.appendChild(elSvg('polygon', { points: '153,59 163,59 158,67', fill: 'var(--strand-lead)' }));
    gRepl.appendChild(elSvg('text', { x: 109, y: 40, 'text-anchor': 'middle', 'font-size': 7.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Duplicação Semiconservativa'));
    gRepl.appendChild(drawMiniHelix(28, 92, 160, 15, 2.5));
    gRepl.appendChild(elSvg('path', { d: 'M 24 186 H 58 C 76 156, 140 156, 158 186 H 194', fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.2 }));
    gRepl.appendChild(elSvg('path', { d: 'M 24 196 H 58 C 76 226, 140 226, 158 196 H 194', fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.2 }));
    gRepl.appendChild(elSvg('path', { d: 'M 70 174 C 88 164, 126 164, 144 174', fill: 'none', stroke: 'var(--strand-lag)', 'stroke-width': 3.0, 'stroke-dasharray': '7 3' }));
    gRepl.appendChild(elSvg('path', { d: 'M 70 208 C 88 218, 126 218, 144 208', fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 3.0 }));
    gRepl.appendChild(elSvg('rect', { x: 89, y: 158, width: 38, height: 18, rx: 6, fill: 'color-mix(in srgb, var(--strand-lag) 24%, var(--surface))', stroke: 'var(--strand-lag)', 'stroke-width': 1.5 }));
    gRepl.appendChild(elSvg('rect', { x: 89, y: 206, width: 38, height: 18, rx: 6, fill: 'color-mix(in srgb, var(--strand-lead) 24%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
    gRepl.appendChild(elSvg('text', { x: 108, y: 170, 'text-anchor': 'middle', 'font-size': 7.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lag)' }, 'Pol δ/III'));
    gRepl.appendChild(elSvg('text', { x: 108, y: 218, 'text-anchor': 'middle', 'font-size': 7.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Pol ε/III'));
    gRepl.appendChild(elSvg('text', { x: 109, y: 254, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, '2 Duplas-Hélices Filhas'));
    gRepl.appendChild(elSvg('text', { x: 109, y: 270, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Síntese 5\'→3\' · Ligase'));
    svg.appendChild(gRepl);

    // Seta 1 -> 2
    svg.appendChild(elSvg('path', { d: 'M 208 128 H 226', stroke: 'var(--accent)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '223,122 232,128 223,134', fill: 'var(--accent)' }));

    // 2. Transcrição & Splicing (RNA Pol II em teal + pareamento RNA:DNA correto na bolha)
    const gTx = makeHitCard('transcription', 234, 14, 198, 224, '2. TRANSCRIÇÃO (DNA → RNA)', 'var(--base-u)');
    gTx.appendChild(drawTxBubbleUnit(333, 98, 86, 44));
    gTx.appendChild(elSvg('text', { x: 252, y: 172, 'font-size': 7.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, "5' Cap · pré-RNAm"));
    gTx.appendChild(elSvg('rect', { x: 248, y: 186, width: 46, height: 18, rx: 5, fill: 'color-mix(in srgb, var(--strand-lead) 22%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('rect', { x: 300, y: 186, width: 46, height: 18, rx: 5, fill: 'color-mix(in srgb, var(--strand-lead) 22%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('rect', { x: 352, y: 186, width: 66, height: 18, rx: 9, fill: 'color-mix(in srgb, var(--enz-lig) 22%, var(--surface))', stroke: 'var(--enz-lig)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('text', { x: 271, y: 198, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Éxon 1'));
    gTx.appendChild(elSvg('text', { x: 323, y: 198, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Éxon 2'));
    gTx.appendChild(elSvg('text', { x: 385, y: 198, 'text-anchor': 'middle', 'font-size': 6.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)' }, "Poli-A 3'"));
    gTx.appendChild(elSvg('text', { x: 333, y: 224, 'text-anchor': 'middle', 'font-size': 7.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Splicing (GU·A·AG) → Maduro'));
    svg.appendChild(gTx);

    const gRev = makeHitCard('reverse', 234, 246, 198, 42, '↺ TRANSCRIÇÃO REVERSA', 'var(--enz-hel)');
    gRev.appendChild(elSvg('text', { x: 333, y: 277, 'text-anchor': 'middle', 'font-size': 7.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'RT Retroviral · Telomerase (TERT)'));
    svg.appendChild(gRev);
    svg.appendChild(elSvg('path', {
      d: 'M 234 268 C 214 268, 210 250, 206 232',
      fill: 'none', stroke: 'var(--enz-hel)', 'stroke-width': 2.4, 'stroke-dasharray': '5 3',
      class: 'dogma-flow-dash'
    }));
    svg.appendChild(elSvg('polygon', { points: '201,236 205,224 211,233', fill: 'var(--enz-hel)' }));
    svg.appendChild(elSvg('text', { x: 218, y: 282, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'cDNA'));

    // Seta 2 -> 3
    svg.appendChild(elSvg('path', { d: 'M 434 128 H 452', stroke: 'var(--accent)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '449,122 458,128 449,134', fill: 'var(--accent)' }));

    // 3. Tradução 3D (RNAm com bases PARA CIMA pareando exatamente ao anticódon do tRNA)
    const gTr = makeHitCard('translation', 458, 14, 196, 274, '3. TRADUÇÃO (RNA → PROT)', 'var(--accent)');
    drawRibosomeUnit(gTr, 556, 190, 'Ribossomo 80S/70S', 622);
    const aaPts = [[546, 114, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [532, 97, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [518, 84, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [505, 70, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'L'], [522, 54, 'at3d-bead-polar', 'var(--on-chem-polar)', 'S'], [542, 50, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'V']];
    const pWrap = elSvg('g');
    const pParts = [];
    pParts.push(`<path d="M ${aaPts.map(([ax, ay]) => `${ax} ${ay}`).join(' L ')}" fill="none" stroke="var(--fg)" stroke-width="2.1"/>`);
    aaPts.forEach(([ax, ay, gradId, ink, lbl]) => {
      emit3dSphere(pParts, { cx: ax, cy: ay, r: 7.0, fill: `url(#${gradId})`, label: lbl, ink, fontSize: 5.8, shadowFilter: 'url(#at3d-shadow)' });
    });
    pWrap.innerHTML = pParts.join('');
    gTr.appendChild(pWrap);
    gTr.appendChild(elSvg('text', { x: 598, y: 60, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Proteína'));
    gTr.appendChild(elSvg('text', { x: 556, y: 254, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Códons → Aminoácidos'));
    gTr.appendChild(elSvg('text', { x: 556, y: 270, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'N-terminal → C-terminal'));
    svg.appendChild(gTr);

    // Seta 3 -> 4
    svg.appendChild(elSvg('path', { d: 'M 656 128 H 674', stroke: 'var(--accent)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '671,122 680,128 671,134', fill: 'var(--accent)' }));

    // 4. Dobramento Polipeptídico (1ª -> 4ª Ordem)
    const gFold = makeHitCard('folding', 682, 14, 186, 274, '4. DOBRAMENTO (1ª–4ª)', 'var(--base-c)');
    drawFoldingShowcase(gFold, 775, 50);
    gFold.appendChild(elSvg('text', { x: 775, y: 254, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Anfinsen · Forma 3D Funcional'));
    gFold.appendChild(elSvg('text', { x: 775, y: 270, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-c)' }, '1ª → 2ª → 3ª → 4ª Ordem'));
    svg.appendChild(gFold);
  } else {
    // Visão Celular Compartimentada 3D: Núcleo -> Poro Nuclear -> Citoplasma (Tradução + Dobramento 1ª–4ª)
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 864, height: 294, rx: 16, fill: 'color-mix(in srgb, var(--accent) 5%, var(--bg))', stroke: 'var(--border)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 854, y: 28, 'text-anchor': 'end', 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'CITOPLASMA'));

    svg.appendChild(elSvg('path', {
      d: 'M 16 28 H 274 C 324 28, 344 84, 344 130 V 184 C 344 226, 324 282, 274 282 H 16 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 6%, var(--surface))'
    }));
    svg.appendChild(elSvg('path', {
      d: 'M 14 14 H 280 C 336 14, 358 78, 358 130 H 344 C 344 84, 324 28, 274 28 H 14 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 14%, var(--surface))', stroke: 'var(--enz-hel)', 'stroke-width': 2
    }));
    svg.appendChild(elSvg('path', {
      d: 'M 14 296 H 280 C 336 296, 358 232, 358 184 H 344 C 344 226, 324 282, 274 282 H 14 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 14%, var(--surface))', stroke: 'var(--enz-hel)', 'stroke-width': 2
    }));
    svg.appendChild(elSvg('rect', { x: 340, y: 125, width: 22, height: 8, rx: 4, fill: 'var(--enz-hel)', stroke: 'var(--surface)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('rect', { x: 340, y: 181, width: 22, height: 8, rx: 4, fill: 'var(--enz-hel)', stroke: 'var(--surface)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: 28, y: 46, 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'NÚCLEO CELULAR'));
    svg.appendChild(elSvg('text', { x: 386, y: 126, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'Poro Nuclear'));

    const gNucRepl = makeHitCard('replication', 26, 56, 286, 84, 'REPLICAÇÃO (DNA ↻ DNA)', 'var(--strand-lead)');
    gNucRepl.appendChild(drawMiniHelix(42, 106, 250, 15, 3.5));
    svg.appendChild(gNucRepl);

    const gNucTx = makeHitCard('transcription', 26, 152, 286, 120, "TRANSCRIÇÃO & SPLICING (Cap 5' · Poli-A)", 'var(--base-u)');
    gNucTx.appendChild(drawTxBubbleUnit(170, 204, 118, 42));
    gNucTx.appendChild(elSvg('text', { x: 220, y: 263, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'pré-RNAm → RNAm maduro'));
    svg.appendChild(gNucTx);

    svg.appendChild(elSvg('path', {
      d: 'M 316 206 C 344 190, 362 158, 418 158',
      fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.4, 'stroke-dasharray': '7 3',
      class: 'dogma-flow-dash'
    }));
    svg.appendChild(elSvg('polygon', { points: '414,152 426,158 414,164', fill: 'var(--base-u)' }));
    svg.appendChild(elSvg('text', { x: 386, y: 146, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'RNAm maduro'));

    const gCytTr = makeHitCard('translation', 428, 52, 238, 224, 'TRADUÇÃO NO RIBOSSOMO 80S', 'var(--accent)');
    drawRibosomeUnit(gCytTr, 546, 198, 'Subunidades 60S + 40S', 618);
    const pBeads = [[536, 124, 'at3d-bead-polar', 'var(--on-chem-polar)', 'T'], [520, 108, 'at3d-bead-acid', 'var(--on-chem-acid)', 'E'], [504, 96, 'at3d-bead-basic', 'var(--on-chem-basic)', 'H'], [522, 84, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'L'], [542, 84, 'at3d-bead-polar', 'var(--on-chem-polar)', 'S'], [562, 88, 'at3d-bead-apolar', 'var(--on-chem-apolar)', 'V']];
    const cpWrap = elSvg('g');
    const cpParts = [`<path d="M ${pBeads.map(([bx, by]) => `${bx} ${by}`).join(' L ')}" fill="none" stroke="var(--fg)" stroke-width="2.1"/>`];
    pBeads.forEach(([bx, by, gradId, ink, lbl]) => {
      emit3dSphere(cpParts, { cx: bx, cy: by, r: 6.8, fill: `url(#${gradId})`, label: lbl, ink, fontSize: 5.6, shadowFilter: 'url(#at3d-shadow)' });
    });
    cpWrap.innerHTML = cpParts.join('');
    gCytTr.appendChild(cpWrap);
    gCytTr.appendChild(elSvg('text', { x: 604, y: 92, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Proteína'));
    gCytTr.appendChild(elSvg('text', { x: 546, y: 262, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Códons 5\'→3\' ↔ Anticódons 3\'←5\''));
    svg.appendChild(gCytTr);

    svg.appendChild(elSvg('path', { d: 'M 668 158 H 684', stroke: 'var(--base-c)', 'stroke-width': 2.8, class: 'dogma-flow-dash', 'stroke-dasharray': '5 3' }));
    svg.appendChild(elSvg('polygon', { points: '681,152 690,158 681,164', fill: 'var(--base-c)' }));

    const gCytFold = makeHitCard('folding', 692, 52, 168, 224, 'DOBRAMENTO 1ª–4ª', 'var(--base-c)');
    drawFoldingShowcase(gCytFold, 776, 82);
    gCytFold.appendChild(elSvg('text', { x: 776, y: 262, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-c)' }, 'Forma 3D → Função'));
    svg.appendChild(gCytFold);
  }

  host.appendChild(svg);

  const st = DOGMA_STAGES[activeStage] || DOGMA_STAGES.replication;
  if (detailHost) {
    detailHost.textContent = '';
    const head = document.createElement('div');
    head.className = 'wb-section-head';
    head.style.marginBottom = '6px';
    const h3 = document.createElement('strong');
    h3.textContent = st.title;
    const dir = document.createElement('span');
    dir.className = 'orf-frame-badge mono';
    dir.textContent = st.dir;
    head.append(h3, dir);

    const enz = document.createElement('div');
    enz.className = 'mono muted-text';
    enz.style.cssText = 'font-size:0.78rem; margin-bottom:6px;';
    enz.textContent = `Complexos moleculares: ${st.enzymes}`;

    const desc = document.createElement('p');
    desc.className = 'muted-text';
    desc.style.margin = '0 0 10px';
    desc.textContent = st.summary;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'beta-btn-primary';
    btn.textContent = st.ctaLabel;
    btn.addEventListener('click', () => onOpenSim?.(st.id));

    detailHost.append(head, enz, desc, btn);
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 10: REGULAÇÃO GÊNICA (OPERON lac + CROMATINA & NMD)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasRegulationSvg(host, {
  tab = 'lac',
  lactose = true,
  glucose = false,
  acetylated = true,
  ptcBeforeEjc = true,
  captionHost = null
} = {}) {
  if (!host) return;
  host.textContent = '';

  const svg = elSvg('svg', { viewBox: '0 0 640 190', role: 'img', 'aria-label': 'Esquema interativo de Regulação Gênica e NMD' });
  const r10Defs = elSvg('defs');
  r10Defs.innerHTML = build3dDefs('a10r');
  svg.appendChild(r10Defs);
  svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 624, height: 178, rx: 12, fill: 'var(--bg)', stroke: 'var(--border)' }));

  if (tab === 'lac') {
    const capActive = !glucose;
    const repBound = !lactose;
    const level = repBound ? 1 : (capActive ? 100 : 15);
    const levelTxt = repBound ? 'BLOQUEADO (~1%)' : (capActive ? 'EXPRESSÃO MÁXIMA (100%)' : 'TRANSCRIÇÃO BASAL (~15%)');
    const levelClr = repBound ? 'var(--danger)' : (capActive ? 'var(--success)' : 'var(--base-t)');

    svg.appendChild(elSvg('text', { x: 22, y: 26, 'font-size': 9.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'OPERON lac (E. coli) · CONTROLE DUPLO (− LacI & + CAP-cAMP)'));
    svg.appendChild(elSvg('rect', { x: 454, y: 12, width: 164, height: 22, rx: 11, fill: `color-mix(in srgb, ${levelClr} 16%, var(--surface))`, stroke: levelClr, 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 536, y: 26.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: levelClr }, levelTxt));

    svg.appendChild(elSvg('line', { x1: 24, y1: 112, x2: 616, y2: 112, stroke: 'var(--muted)', 'stroke-width': 3.4 }));
    const lacParts = [];
    [
      { x: 32, w: 68, lbl: 'Sítio CAP', c: 'var(--base-a)' },
      { x: 106, w: 68, lbl: 'Promotor P', c: 'var(--accent)' },
      { x: 180, w: 64, lbl: 'Operador O', c: 'var(--danger)' },
      { x: 256, w: 110, lbl: 'lacZ (β-gal)', c: 'var(--strand-lead)' },
      { x: 372, w: 110, lbl: 'lacY (Permease)', c: 'var(--strand-lead)' },
      { x: 488, w: 118, lbl: 'lacA (Transacet.)', c: 'var(--strand-lead)' }
    ].forEach((b) => {
      emit3dCapsule(lacParts, {
        x: b.x, y: 98, width: b.w, height: 28, rx: 7,
        fill: `color-mix(in srgb, ${b.c} 18%, var(--surface))`, stroke: b.c, strokeWidth: 1.5,
        label: b.lbl, ink: b.c, fontSize: 8.1, shadowFilter: 'url(#a10r-shadow)'
      });
    });

    if (capActive) {
      emit3dEnzymeBlob(lacParts, {
        cx: 66, cy: 74, rx: 33, ry: 16,
        fill: 'url(#a10r-rad-lead)', stroke: 'var(--base-a)', strokeWidth: 1.7,
        label: 'CAP·cAMP ↑', ink: 'var(--base-a)', fontSize: 7.8, shadowFilter: 'url(#a10r-shadow)'
      });
    } else {
      lacParts.push(`<text x="66" y="76" text-anchor="middle" font-size="7.8" font-family="IBM Plex Mono, monospace" fill="var(--muted)">Glicose ↑ (↓cAMP)</text>`);
    }

    const polX = repBound ? 132 : 254;
    emit3dEnzymeBlob(lacParts, {
      cx: polX, cy: 76, rx: 36, ry: 17, bilobed: true,
      fill: 'url(#a10r-rad-topo)', stroke: 'var(--enz-topo)', strokeWidth: 1.7,
      label: 'RNA Pol', ink: 'var(--enz-topo)', fontSize: 8.0, shadowFilter: 'url(#a10r-shadow)'
    });

    if (repBound) {
      emit3dEnzymeBlob(lacParts, {
        cx: 212, cy: 82, rx: 29, ry: 17, bilobed: true,
        fill: 'url(#a10r-rad-danger)', stroke: 'var(--danger)', strokeWidth: 1.8,
        label: 'LacI ativo', ink: 'var(--danger)', fontSize: 7.8, shadowFilter: 'url(#a10r-shadow)'
      });
      lacParts.push(`<text x="246" y="78" font-size="12" font-weight="800" fill="var(--danger)">✕</text>`);
    } else {
      emit3dCapsule(lacParts, {
        x: 184, y: 42, width: 62, height: 22, rx: 9,
        fill: 'var(--surface)', stroke: 'var(--muted)', strokeWidth: 1.2,
        label: 'LacI+Alolact.', ink: 'var(--muted)', fontSize: 7.2, opacity: 0.78
      });
      lacParts.push(
        `<path d="M 294 74 Q 420 50, 586 74" fill="none" stroke="${levelClr}" stroke-width="${capActive ? 3.2 : 1.8}" stroke-dasharray="6 3" class="dogma-flow-dash"/>`,
        `<polygon points="584,68 596,75 582,80" fill="${levelClr}"/>`
      );
    }
    appendMarkupGroup(svg, lacParts.join(''));

    svg.appendChild(elSvg('rect', { x: 24, y: 148, width: 592, height: 14, rx: 7, fill: 'var(--surface)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('rect', { x: 24, y: 148, width: Math.max(12, Math.round(592 * (level / 100))), height: 14, rx: 7, fill: levelClr }));
    svg.appendChild(elSvg('text', { x: 320, y: 176, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--muted)' },
      'Só ocorre indução máxima sem glicose (CAP-cAMP abre o promotor) e com lactose (alolactose remove LacI).'));

    host.appendChild(svg);
    if (captionHost) {
      captionHost.textContent = repBound
        ? 'Operon reprimido (~1%): sem lactose, o repressor LacI ocupa o Operador O e impede mecanicamente a passagem da RNA Polimerase.'
        : (capActive
          ? 'Expressão máxima (100%): lactose inativa LacI e ausência de glicose eleva cAMP, permitindo CAP-cAMP recrutar intensamente a RNA Polimerase.'
          : 'Expressão basal (~15%): lactose solta LacI, mas glicose reduz cAMP e impede ligação de CAP ao promotor.');
    }
    return;
  }

  svg.appendChild(elSvg('text', { x: 22, y: 24, 'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
    acetylated ? '1. CROMATINA ABERTA (HAT · H3K27ac · Transcrição ON)' : '1. CROMATINA COMPACTADA (HDAC · H3K9me3 · Silenciada)'));
  const gap = acetylated ? 128 : 68;
  const startN = acetylated ? 68 : 186;
  for (let i = 0; i < 4; i++) {
    const nx = startN + i * gap;
    svg.appendChild(elSvg('ellipse', { cx: nx, cy: 56, rx: 22, ry: 14, fill: acetylated ? 'var(--accent-soft)' : 'var(--surface-alt)', stroke: acetylated ? 'var(--accent)' : 'var(--muted)', 'stroke-width': 1.6 }));
    svg.appendChild(elSvg('text', { x: nx, y: 59, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: acetylated ? 'var(--accent)' : 'var(--muted)' }, acetylated ? 'Ac+ Hist.' : 'Compacta'));
    if (i < 3) {
      svg.appendChild(elSvg('line', { x1: nx + 22, y1: 56, x2: nx + gap - 22, y2: 56, stroke: 'var(--tpl-top)', 'stroke-width': 2.4 }));
    }
  }
  svg.appendChild(elSvg('text', { x: 560, y: 59, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: acetylated ? 'var(--success)' : 'var(--danger)' }, acetylated ? 'Acesso Livre' : 'DNA Oculto'));

  svg.appendChild(elSvg('line', { x1: 22, y1: 84, x2: 618, y2: 84, stroke: 'var(--border)', 'stroke-dasharray': '4 3' }));

  svg.appendChild(elSvg('text', { x: 22, y: 102, 'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' },
    '2. VIGILÂNCIA NMD (REGRA 50–55 nt ANTES DA ÚLTIMA EJC)'));
  svg.appendChild(elSvg('line', { x1: 28, y1: 132, x2: 454, y2: 132, stroke: 'var(--accent)', 'stroke-width': 3 }));
  [
    { x: 32, w: 120, lbl: 'Éxon 1' },
    { x: 162, w: 140, lbl: 'Éxon 2' },
    { x: 312, w: 136, lbl: 'Éxon 3 (Último)' }
  ].forEach((ex) => {
    svg.appendChild(elSvg('rect', { x: ex.x, y: 118, width: ex.w, height: 28, rx: 6, fill: 'var(--accent-soft)', stroke: 'var(--accent)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: ex.x + ex.w / 2, y: 141, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--accent)' }, ex.lbl));
  });
  svg.appendChild(elSvg('circle', { cx: 284, cy: 116, r: 9, fill: 'var(--base-a)', stroke: 'var(--surface)', 'stroke-width': 1.4 }));
  svg.appendChild(elSvg('text', { x: 284, y: 119, 'text-anchor': 'middle', 'font-size': 6.6, 'font-weight': 800, fill: '#fff' }, 'EJC'));

  const ptcX = ptcBeforeEjc ? 196 : 362;
  svg.appendChild(elSvg('line', { x1: ptcX, y1: 112, x2: ptcX, y2: 148, stroke: 'var(--danger)', 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('rect', { x: ptcX - 20, y: 106, width: 40, height: 14, rx: 4, fill: 'var(--danger)' }));
  svg.appendChild(elSvg('text', { x: ptcX, y: 116, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 800, fill: '#fff', 'font-family': 'IBM Plex Mono, monospace' }, 'PTC*'));

  const nmdClr = ptcBeforeEjc ? 'var(--base-u)' : 'var(--base-t)';
  svg.appendChild(elSvg('rect', { x: 464, y: 106, width: 156, height: 52, rx: 10, fill: `color-mix(in srgb, ${nmdClr} 14%, var(--surface))`, stroke: nmdClr, 'stroke-width': 1.6 }));
  svg.appendChild(elSvg('text', { x: 542, y: 126, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: nmdClr },
    ptcBeforeEjc ? 'DEGRADAÇÃO NMD (UPF1)' : 'ESCAPA DO NMD'));
  svg.appendChild(elSvg('text', { x: 542, y: 144, 'text-anchor': 'middle', 'font-size': 7.6, fill: 'var(--muted)' },
    ptcBeforeEjc ? 'EJC retida aciona clivagem' : 'Gera proteína truncada'));

  svg.appendChild(elSvg('text', { x: 320, y: 174, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--muted)' },
    ptcBeforeEjc ? 'Ribossomo para >55 nt antes da última EJC → UPF1 degrada RNAm defeituoso.' : 'Ribossomo remove todas as EJCs antes de atingir o PTC → RNAm escapa e traduz peptídeo truncado.'));

  host.appendChild(svg);
  if (captionHost) {
    captionHost.textContent = `Cromatina ${acetylated ? 'acetilada (aberta)' : 'compactada (silenciada)'} · ${ptcBeforeEjc ? 'PTC >55 nt a montante da última junção ativa NMD e previne acúmulo de proteína truncada.' : 'PTC no último éxon (ou <50 nt da última EJC) escapa do NMD, podendo gerar efeito dominante-negativo.'}`;
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 11: GENÔMICA CLÍNICA (QC VCF → ACMG → CONDUTA)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasClinicalSvg(host, caseKey = 'hbs', captionHost = null) {
  if (!host) return;
  host.textContent = '';

  const cases = {
    hbs: {
      title: 'HBB c.20A>T (p.Glu7Val / Glu6Val madura · HbS)',
      vcf: { dp: '124×', vaf: '99% (Hom. 1/1 · HbSS)', sor: '0.8 (PASS)' },
      acmg: { cls: 'PATOGÊNICA', tags: 'PS3·PS4·PM1·PM3·PP3·PP4', clr: 'var(--danger)' },
      action: { l1: 'Anemia Falciforme (HbSS · AR)', l2: 'Hidroxiureia / Seguimento', clr: 'var(--accent)' },
      caption: 'Homozigoto 1/1 (HbSS) com excelente cobertura (DP 124×, VAF ~99%, sem viés de fita). Variante clássica HBB c.20A>T (p.Glu7Val; Glu6Val na β-globina madura) com evidência ACMG robusta (PS3·PS4·PM1·PM3·PP3·PP4), elegível a Hidroxiureia e seguimento hematológico.'
    },
    brca1: {
      title: 'BRCA1 c.5266dupC (p.Gln1756Profs*)',
      vcf: { dp: '92×', vaf: '74% (LOH)', sor: '1.1 (PASS)' },
      acmg: { cls: 'PATOGÊNICA', tags: 'PVS1 · PM2 · PP5', clr: 'var(--danger)' },
      action: { l1: 'Rastreamento HBOC +', l2: 'Elegível Inibidor PARP1', clr: 'var(--success)' },
      caption: 'Frameshift com perda de função (PVS1) em gene sem tolerância. VAF 74% sugere perda de heterozigosidade tumoral (LOH), conferindo letalidade sintética a PARP-i.'
    },
    tp53: {
      title: 'TP53 c.470T>C (Missense Raro)',
      vcf: { dp: '110×', vaf: '46%', sor: '1.3 (PASS)' },
      acmg: { cls: 'VUS (INCERTA)', tags: 'PM2 · PP3 (Insuf.)', clr: 'var(--base-t)' },
      action: { l1: 'Não usar em decisão clínica', l2: 'Acompanhar reclassificação', clr: 'var(--base-t)' },
      caption: 'Variante de Significado Incerto (VUS): PM2 e predição in silico isoladas não bastam para conduta cirúrgica ou terapêutica (diretriz ACMG).'
    },
    cyp2c19: {
      title: 'CYP2C19*2 (c.681G>A · Splicing)',
      vcf: { dp: '86×', vaf: '100% (*2/*2)', sor: '0.9 (PASS)' },
      acmg: { cls: 'FARMACOGENE PM', tags: 'CPIC Nível 1A', clr: 'var(--base-a)' },
      action: { l1: 'Evitar Clopidogrel!', l2: 'Substituir por Prasugrel/Ticagr.', clr: 'var(--danger)' },
      caption: 'Metabolizador Pobre (PM) não bioativa o pró-fármaco Clopidogrel — diretriz CPIC recomenda trocar antiplaquetário para evitar trombose de stent.'
    }
  };
  const cfg = cases[caseKey] || cases.hbs;
  const svg = elSvg('svg', { viewBox: '0 0 660 184', role: 'img', 'aria-label': `Pipeline clínico ${cfg.title}` });
  svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 644, height: 172, rx: 12, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 24, y: 26, 'font-size': 10, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, `CASO CLÍNICO: ${cfg.title}`));

  svg.appendChild(elSvg('rect', { x: 24, y: 40, width: 184, height: 112, rx: 10, fill: 'var(--surface)', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: 116, y: 58, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, '1. QC VCF (NGS)'));
  svg.appendChild(elSvg('text', { x: 38, y: 80, 'font-size': 8.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, `Cobertura (DP): ${cfg.vcf.dp}`));
  svg.appendChild(elSvg('text', { x: 38, y: 100, 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, `Fração (VAF): ${cfg.vcf.vaf}`));
  svg.appendChild(elSvg('text', { x: 38, y: 120, 'font-size': 8.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--success)' }, `Viés SOR: ${cfg.vcf.sor}`));
  svg.appendChild(elSvg('rect', { x: 38, y: 132, width: 156, height: 10, rx: 5, fill: 'var(--success-soft)' }));
  svg.appendChild(elSvg('rect', { x: 38, y: 132, width: 132, height: 10, rx: 5, fill: 'var(--success)' }));

  svg.appendChild(elSvg('path', { d: 'M 212 96 H 236', stroke: 'var(--accent)', 'stroke-width': 2.5, 'stroke-dasharray': '5 3', class: 'dogma-flow-dash' }));
  svg.appendChild(elSvg('polygon', { points: '234,90 244,96 234,102', fill: 'var(--accent)' }));

  svg.appendChild(elSvg('rect', { x: 246, y: 40, width: 184, height: 112, rx: 10, fill: 'var(--surface)', stroke: cfg.acmg.clr, 'stroke-width': 1.6 }));
  svg.appendChild(elSvg('text', { x: 338, y: 58, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.acmg.clr }, '2. INTERPRETAÇÃO'));
  svg.appendChild(elSvg('rect', { x: 266, y: 72, width: 144, height: 26, rx: 8, fill: `color-mix(in srgb, ${cfg.acmg.clr} 18%, var(--surface))`, stroke: cfg.acmg.clr }));
  svg.appendChild(elSvg('text', { x: 338, y: 89, 'text-anchor': 'middle', 'font-size': 9.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.acmg.clr }, cfg.acmg.cls));
  svg.appendChild(elSvg('text', { x: 338, y: 122, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, cfg.acmg.tags));

  svg.appendChild(elSvg('path', { d: 'M 434 96 H 458', stroke: 'var(--accent)', 'stroke-width': 2.5, 'stroke-dasharray': '5 3', class: 'dogma-flow-dash' }));
  svg.appendChild(elSvg('polygon', { points: '456,90 466,96 456,102', fill: 'var(--accent)' }));

  svg.appendChild(elSvg('rect', { x: 468, y: 40, width: 168, height: 112, rx: 10, fill: `color-mix(in srgb, ${cfg.action.clr} 10%, var(--surface))`, stroke: cfg.action.clr, 'stroke-width': 1.6 }));
  svg.appendChild(elSvg('text', { x: 552, y: 58, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.action.clr }, '3. LAUDO & CONDUTA'));
  svg.appendChild(elSvg('text', { x: 552, y: 90, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, fill: 'currentColor' }, cfg.action.l1));
  svg.appendChild(elSvg('text', { x: 552, y: 112, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, fill: cfg.action.clr }, cfg.action.l2));

  svg.appendChild(elSvg('text', { x: 330, y: 168, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--muted)' },
    'Pipeline de Genômica Médica: Qualidade analítica (VCF) → Evidência padronizada (ACMG/CPIC) → Decisão clínica'));

  host.appendChild(svg);
  if (captionHost) captionHost.textContent = cfg.caption;
}

