/**
 * assets/js/beta/visuals_atlas.js
 * Elementos visuais moleculares do Modo 1: Atlas Vivo (Caps. 1 a 5):
 * - Cap. 1: Dogma Central (Fluxo 3D & Visão Celular)
 * - Cap. 2: Barra de Chargaff + Dupla-Hélice SVG + Purinas/Pirimidinas
 * - Cap. 3: Pré-RNAm, Lariat de Íntrons e Splicing Alternativo
 * - Cap. 4: Roda de Códons SVG Circular (3 anéis) + Preview 2D
 * - Cap. 5: Patologia Molecular comparativa Normal vs Mutante
 * Re-exporta os capítulos 6–11 de visuals_atlas_genetics.js para compatibilidade total.
 */

import { CODONS } from './bio.js';
import { GROOVE_OFFSET, emitHelixRibbon } from './dna_glyphs.js';
import { build3dDefs, emit3dSphere, emit3dCapsule, emit3dEnzymeBlob } from './svg_3d_defs.js';
import { renderAminoAcidSvg } from './aa_svg_structures.js';
import {
  SVG_NS,
  elSvg,
  appendMarkupGroup,
  renderAtlasCrisprSvg,
  renderAtlasMendelSvg,
  renderAtlasPopgenSvg,
  renderAtlasCytogenSvg,
  renderAtlasPedigreeSvg,
  renderAtlasRegulationSvg,
  renderAtlasClinicalSvg
} from './visuals_atlas_genetics.js';

import { renderCodonWheel, renderCentralDogmaVisual } from './visuals_atlas_dogma.js';

export {
  renderCodonWheel,
  renderCentralDogmaVisual,
  renderAtlasCrisprSvg,
  renderAtlasMendelSvg,
  renderAtlasPopgenSvg,
  renderAtlasCytogenSvg,
  renderAtlasPedigreeSvg,
  renderAtlasRegulationSvg,
  renderAtlasClinicalSvg
};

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
    const gBack = elSvg('g');
    const gRungs = elSvg('g');
    const gHalo = elSvg('g');
    const gFront = elSvg('g');
    const gHud = elSvg('g');
    svg.append(gBack, gRungs, gHalo, gFront, gHud);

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
    const samples = 56;

    const drawFrame = (spinPhase) => {
      const back = [];
      const rungs = [];
      const halo = [];
      const front = [];

      const pts = [];
      for (let i = 0; i <= samples; i++) {
        const f = i / samples;
        const x = 26 + f * 248;
        const ang = f * Math.PI * 2.5 + spinPhase;
        pts.push({
          x,
          yTop: 56 - Math.cos(ang) * 26,
          yBot: 56 - Math.cos(ang + GROOVE_OFFSET) * 26,
          dTop: Math.sin(ang),
          dBot: Math.sin(ang + GROOVE_OFFSET),
          bubEnv: 0
        });
      }
      emitHelixRibbon(pts, true, 'var(--tpl-top)', back, halo, front, { widths: [2.4, 3.0, 3.6, 4.1] });
      emitHelixRibbon(pts, false, 'var(--tpl-bot)', back, halo, front, { widths: [2.4, 3.0, 3.6, 4.1] });

      const items = [];
      for (let idx = 0; idx < numRungs; idx++) {
        const frac = (idx + 0.5) / numRungs;
        const x = 32 + frac * 236;
        const ang = frac * Math.PI * 2.5 + spinPhase;
        const y1 = 56 - Math.cos(ang) * 26;
        const y2 = 56 - Math.cos(ang + GROOVE_OFFSET) * 26;
        const z = Math.sin(ang);
        const isAt = pairTypes[idx];
        const bTop = isAt ? (idx % 2 === 0 ? 'A' : 'T') : (idx % 2 === 0 ? 'G' : 'C');
        const bBot = { A: 'T', T: 'A', G: 'C', C: 'G' }[bTop];
        const colMap = { A: 'var(--base-a)', T: 'var(--base-t)', G: 'var(--base-g)', C: 'var(--base-c)' };
        items.push({ x, y1, y2, z, isAt, bTop, bBot, cTop: colMap[bTop], cBot: colMap[bBot] });
      }

      items.sort((u, v) => u.z - v.z).forEach((it) => {
        const span = Math.abs(it.y2 - it.y1);
        if (span < 6) return;
        const op = (0.64 + (it.z + 1) * 0.18).toFixed(2);
        const topPur = it.bTop === 'A' || it.bTop === 'G';
        const splitFrac = topPur ? 0.57 : 0.43;
        const jm = it.y1 + (it.y2 - it.y1) * splitFrac;
        const hCount = it.isAt ? 2 : 3;
        rungs.push(
          `<line x1="${it.x.toFixed(1)}" y1="${it.y1.toFixed(1)}" x2="${it.x.toFixed(1)}" y2="${jm.toFixed(1)}" stroke="${it.cTop}" stroke-width="4.2" stroke-linecap="round" opacity="${op}"/>`,
          `<line x1="${it.x.toFixed(1)}" y1="${jm.toFixed(1)}" x2="${it.x.toFixed(1)}" y2="${it.y2.toFixed(1)}" stroke="${it.cBot}" stroke-width="4.2" stroke-linecap="round" opacity="${op}"/>`
        );
        for (let hi = 0; hi < hCount; hi++) {
          const hy = jm + (hi - (hCount - 1) / 2) * 2.4;
          rungs.push(`<circle cx="${it.x.toFixed(1)}" cy="${hy.toFixed(1)}" r="1.05" fill="var(--surface)"/>`);
        }
        if (span > 22) {
          rungs.push(
            `<text x="${it.x.toFixed(1)}" y="${(it.y1 + (jm - it.y1) * 0.45 + 2.3).toFixed(1)}" text-anchor="middle" font-size="6.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="#fff" pointer-events="none">${it.bTop}</text>`,
            `<text x="${it.x.toFixed(1)}" y="${(jm + (it.y2 - jm) * 0.65 + 2.3).toFixed(1)}" text-anchor="middle" font-size="6.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="#fff" pointer-events="none">${it.bBot}</text>`
          );
        }
      });

      gBack.innerHTML = back.join('');
      gRungs.innerHTML = rungs.join('');
      gHalo.innerHTML = halo.join('');
      gFront.innerHTML = front.join('');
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

