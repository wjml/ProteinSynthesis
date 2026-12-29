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

import { GROOVE_OFFSET, emitHelixRibbon, baseInk } from './dna_glyphs.js';
import { build3dDefs, emit3dSphere, emit3dCapsule } from './svg_3d_defs.js';
import { isReducedMotion } from './core/dom_utils.js';
import {
  SVG_NS,
  elSvg,
  appendMarkupGroup,
  getAtlasLayer,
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
 * CAPÍTULO 5: PATOLOGIA MOLECULAR (SVG 3D COMPARATIVO WT vs MUT)
 * ═══════════════════════════════════════════════════════════════ */
export function renderDiseaseSvg(host, diseaseKey = 'sickle', isMut = false, { deoxy = true } = {}) {
  if (!host) return;
  host.textContent = '';

  const isBasic = getAtlasLayer() === 'basic';
  const viewH = diseaseKey === 'cftr' && isMut ? 148 : 124;
  const svg = elSvg('svg', {
    viewBox: `0 0 420 ${viewH}`,
    role: 'img',
    'aria-label': `Esquema molecular 3D ${isMut ? 'mutante' : 'normal'} para ${diseaseKey}`
  });

  const d5Defs = elSvg('defs');
  d5Defs.innerHTML = build3dDefs('a5d') +
    `<radialGradient id="atlas-rbc-biconcave" cx="44%" cy="38%" r="60%">` +
    `<stop offset="0%" stop-color="color-mix(in srgb, var(--danger) 55%, var(--svg-spec-hi, #ffffff))"/>` +
    `<stop offset="38%" stop-color="var(--danger)"/>` +
    `<stop offset="76%" stop-color="color-mix(in srgb, var(--danger) 76%, var(--svg-shade-lo, #090d16))"/>` +
    `<stop offset="100%" stop-color="color-mix(in srgb, var(--danger) 50%, var(--svg-shade-lo, #090d16))"/>` +
    `</radialGradient>` +
    `<radialGradient id="atlas-rbc-dimple" cx="50%" cy="52%" r="54%">` +
    `<stop offset="0%" stop-color="color-mix(in srgb, var(--danger) 28%, var(--svg-shade-lo, #090d16))" stop-opacity="0.68"/>` +
    `<stop offset="58%" stop-color="color-mix(in srgb, var(--danger) 42%, var(--svg-shade-lo, #090d16))" stop-opacity="0.30"/>` +
    `<stop offset="100%" stop-color="var(--danger)" stop-opacity="0"/>` +
    `</radialGradient>`;
  svg.appendChild(d5Defs);

  if (diseaseKey === 'sickle') {
    const isPolymer = isMut && deoxy;
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 198, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 16, y: 21, 'font-size': 8.4, 'font-weight': 700, fill: isPolymer ? 'var(--danger)' : 'var(--accent)', 'font-family': 'var(--font-mono)' },
      isMut
        ? (deoxy ? 'HbS (Val6 · Desoxi T)' : 'HbS (Val6 · Oxi R)')
        : 'HbA (α₂β₂ · Glu6)'));
    // Legenda compacta dos pontos Heme / O₂ no canto superior direito do painel
    const legG = elSvg('g', { 'data-peel-layer': 'micro' });
    legG.appendChild(elSvg('circle', { cx: 158, cy: 18, r: 3.1, fill: 'url(#a5d-bead-gold)', stroke: 'var(--surface)', 'stroke-width': 0.7 }));
    legG.appendChild(elSvg('text', { x: 164, y: 21, 'font-size': 7.5, 'font-weight': 700, fill: 'var(--muted)' }, 'Heme'));
    svg.appendChild(legG);

    const drawTetramer = (cx, cy, sc = 1, mut = false, tIdx = 0, showO2 = false) => {
      const g = elSvg('g', { transform: `translate(${cx},${cy}) scale(${sc})`, 'data-peel-layer': 'meso' });
      const flip = tIdx % 2 === 1;
      const subs = flip
        ? [
            { x: 12.5, y: -11, lbl: 'α₁', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)', ink: 'var(--on-accent)' },
            { x: -12.5, y: -11, lbl: 'β₂', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)', ink: mut ? 'var(--on-danger)' : 'var(--on-chem-basic)' },
            { x: 12.5, y: 11, lbl: 'β₁', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)', ink: mut ? 'var(--on-danger)' : 'var(--on-chem-basic)' },
            { x: -12.5, y: 11, lbl: 'α₂', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)', ink: 'var(--on-accent)' }
          ]
        : [
            { x: -12.5, y: -11, lbl: 'α₁', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)', ink: 'var(--on-accent)' },
            { x: 12.5, y: -11, lbl: 'β₁', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)', ink: mut ? 'var(--on-danger)' : 'var(--on-chem-basic)' },
            { x: -12.5, y: 11, lbl: 'β₂', fill: mut ? 'url(#a5d-bead-danger)' : 'url(#a5d-bead-basic)', stroke: mut ? 'var(--danger)' : 'var(--base-a)', ink: mut ? 'var(--on-danger)' : 'var(--on-chem-basic)' },
            { x: 12.5, y: 11, lbl: 'α₂', fill: 'url(#a5d-bead-accent)', stroke: 'var(--accent)', ink: 'var(--on-accent)' }
          ];
      const parts = [];
      subs.forEach((s) => {
        emit3dSphere(parts, {
          cx: s.x, cy: s.y, r: 12.2,
          fill: s.fill, stroke: s.stroke, strokeWidth: 1.2,
          label: '', shadowFilter: 'url(#a5d-shadow)'
        });
        parts.push(
          `<text x="${s.x}" y="${(s.y - 1.2).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" fill="${s.ink}">${s.lbl}</text>`,
          `<circle cx="${s.x}" cy="${(s.y + 5.6).toFixed(1)}" r="2.9" fill="url(#a5d-bead-gold)" stroke="var(--surface)" stroke-width="0.7"/>`
        );
      });
      if (showO2) {
        parts.push(
          `<rect x="-11" y="-33" width="22" height="12" rx="6" fill="var(--strand-lead)" stroke="var(--surface)" stroke-width="0.9"/>`,
          `<text x="0" y="-24.3" text-anchor="middle" font-size="7.6" font-weight="800" fill="var(--on-accent)">O₂</text>`,
          `<line x1="0" y1="-21" x2="0" y2="-13" stroke="var(--strand-lead)" stroke-width="1.2" stroke-dasharray="2 1.5"/>`
        );
      }
      g.innerHTML = parts.join('');
      if (mut && deoxy) {
        if (!flip) {
          g.appendChild(elSvg('polygon', { points: '23.5,-15 30.5,-11 23.5,-7', fill: 'var(--danger)' }));
        } else {
          g.appendChild(elSvg('path', { d: 'M-24.5,-15 L-19,-11 L-24.5,-7', fill: 'var(--bg)', stroke: 'var(--danger)', 'stroke-width': 1.3 }));
        }
      }
      svg.appendChild(g);
    };

    if (isPolymer) {
      svg.appendChild(elSvg('line', { x1: 68, y1: 50, x2: 146, y2: 50, stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '3 2', opacity: 0.72, class: 'atlas-fiber-pulse', 'data-peel-layer': 'micro' }));
      drawTetramer(62, 60, 0.92, true, 0, false);
      drawTetramer(152, 60, 0.92, true, 1, false);
      svg.appendChild(elSvg('text', { x: 107, y: 99, 'text-anchor': 'middle', 'font-size': 7.8, fill: 'var(--danger)', 'font-weight': 700 }, isBasic ? 'Val6 gruda na β₂ vizinha' : 'Val6 (β₁) → Bolso Phe85/Leu88 (β₂)'));
      svg.appendChild(elSvg('text', { x: 107, y: 111, 'text-anchor': 'middle', 'font-size': 7.6, fill: 'var(--muted)' }, 'Polimerização em fibras (desoxi-HbS)'));
    } else if (isMut && !deoxy) {
      drawTetramer(58, 63, 0.86, true, 0, true);
      drawTetramer(150, 63, 0.86, true, 0, true);
      svg.appendChild(elSvg('text', { x: 107, y: 100, 'text-anchor': 'middle', 'font-size': 7.8, fill: 'var(--accent)', 'font-weight': 700 }, 'O₂ ligado → Estado R solúvel'));
      svg.appendChild(elSvg('text', { x: 107, y: 112, 'text-anchor': 'middle', 'font-size': 7.5, fill: 'var(--muted)' }, 'Bolso Val6 oculto → sem fibras'));
    } else {
      drawTetramer(58, 59, 0.9, false, 0, false);
      drawTetramer(148, 63, 0.9, false, 0, false);
      svg.appendChild(elSvg('text', { x: 107, y: 101, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--accent)', 'font-weight': 700 }, 'Tetrâmeros α₂β₂ livres e solúveis'));
      svg.appendChild(elSvg('text', { x: 107, y: 112, 'text-anchor': 'middle', 'font-size': 7.8, fill: 'var(--muted)' }, 'Glu6 polar repele agregação'));
    }

    const rbcG = elSvg('g', { 'data-peel-layer': 'macro' });
    rbcG.appendChild(elSvg('rect', { x: 214, y: 6, width: 198, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    rbcG.appendChild(elSvg('text', { x: 224, y: 22, 'font-size': 9.0, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'var(--font-mono)' }, 'ERITRÓCITO'));
    if (isPolymer) {
      rbcG.appendChild(elSvg('path', {
        d: 'M284 36 C268 58, 278 88, 316 92 C344 94, 360 80, 360 68 C344 76, 314 74, 304 54 C300 45, 294 38, 284 36 Z',
        fill: 'url(#atlas-rbc-biconcave)', stroke: 'color-mix(in srgb, var(--danger) 55%, var(--svg-shade-lo, #090d16))', 'stroke-width': 1.8, filter: 'url(#a5d-shadow)'
      }));
      rbcG.appendChild(elSvg('path', { d: 'M284 54 Q306 78 346 80', fill: 'none', stroke: 'var(--surface)', 'stroke-width': 1.3, 'stroke-dasharray': '4 2', opacity: 0.72, class: 'atlas-fiber-pulse' }));
      rbcG.appendChild(elSvg('path', { d: 'M288 64 Q310 84 342 84', fill: 'none', stroke: 'var(--surface)', 'stroke-width': 1.1, 'stroke-dasharray': '3 2', opacity: 0.65, class: 'atlas-fiber-pulse' }));
      rbcG.appendChild(elSvg('text', { x: 313, y: 109, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'var(--danger)', 'font-weight': 700 }, 'Foice rígida (vaso-oclusão)'));
    } else {
      rbcG.appendChild(elSvg('ellipse', { cx: 315, cy: 88, rx: 33, ry: 5, fill: 'var(--svg-ink-shadow)', opacity: 0.22 }));
      rbcG.appendChild(elSvg('ellipse', { cx: 313, cy: 61, rx: 39, ry: 23.5, fill: 'url(#atlas-rbc-biconcave)', stroke: 'color-mix(in srgb, var(--danger) 55%, var(--svg-shade-lo, #090d16))', 'stroke-width': 1.8, filter: 'url(#a5d-shadow)' }));
      rbcG.appendChild(elSvg('ellipse', { cx: 313, cy: 61, rx: 22.5, ry: 12, fill: 'url(#atlas-rbc-dimple)' }));
      rbcG.appendChild(elSvg('path', { d: 'M290 47 Q313 39 336 47', fill: 'none', stroke: 'var(--surface)', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.56 }));
      rbcG.appendChild(elSvg('path', { d: 'M296 71 Q313 76 330 71', fill: 'none', stroke: 'var(--surface)', 'stroke-width': 1.5, 'stroke-linecap': 'round', opacity: 0.45 }));
      rbcG.appendChild(elSvg('text', { x: 313, y: 109, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'var(--accent)', 'font-weight': 700 }, isMut ? 'Flexível (com O₂)' : 'Disco bicôncavo flexível'));
    }
    svg.appendChild(rbcG);
  } else if (diseaseKey === 'thalassemia') {
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 404, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 20, y: 22, 'font-size': 8.8, 'font-weight': 700, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-family': 'var(--font-mono)' },
      isMut ? (isBasic ? 'CÓDON DE PARADA PREMATURO (UAG · PROTEÍNA CORTADA)' : 'HBB c.47G>A · CÓDON 16 UAG (p.Trp16* · VIA NMD)') : 'HBB ÉXON 1 · CÓDON 16 UGG (Trp16 ÍNTEGRO + HEME)'));

    const codons = isMut ? ['...', 'GCC', 'CUG', 'UAG'] : ['...', 'GCC', 'CUG', 'UGG', 'GGC', 'AAG'];
    const thParts = [];
    codons.forEach((c, idx) => {
      const x = 18 + idx * 46;
      const isStop = c === 'UAG';
      const isCtx = c === '...';
      emit3dCapsule(thParts, {
        x, y: 33, width: 41, height: 21, rx: 6,
        fill: isStop ? 'var(--base-u)' : (isCtx ? 'var(--surface-alt)' : 'var(--accent)'),
        stroke: isStop ? 'var(--danger)' : 'var(--surface)', strokeWidth: isStop ? 1.6 : 1.1,
        label: c, ink: isStop ? 'var(--on-base-u)' : (isCtx ? 'var(--muted)' : 'var(--on-accent)'),
        fontSize: 8.4, shadowFilter: 'url(#a5d-shadow)'
      });
      if (!isStop) {
        if (idx > 0) thParts.push(`<line x1="${x - 24}" y1="75" x2="${x + 20}" y2="75" stroke="var(--accent)" stroke-width="2.2"/>`);
        emit3dSphere(thParts, {
          cx: x + 20, cy: 75, r: 7.2,
          fill: isCtx ? 'var(--muted)' : 'url(#a5d-bead-accent)',
          stroke: 'var(--surface)', strokeWidth: 1.1,
          label: isCtx ? '·' : ['A', 'L', 'W', 'G', 'K'][idx - 1] || '',
          ink: 'var(--on-accent)', fontSize: 7.5, shadowFilter: 'url(#a5d-shadow)'
        });
      } else {
        thParts.push(`<text x="${x + 20}" y="78" text-anchor="middle" font-size="8.4" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">✕ ${isBasic ? 'STOP' : 'eRF1'}</text>`);
      }
    });

    if (isMut) {
      // Visualização NMD (mRNA com EJC a jusante + UPF1 degradando o transcrito!)
      thParts.push(`<path d="M 218 46 H 396" fill="none" stroke="var(--danger)" stroke-width="2.2" stroke-dasharray="4 3"/>`);
      emit3dSphere(thParts, { cx: 288, cy: 46, r: 10, fill: 'url(#a5d-bead-danger)', stroke: 'var(--surface)', strokeWidth: 1.2, label: 'EJC', ink: 'var(--on-danger)', fontSize: 7.5, shadowFilter: 'url(#a5d-shadow)' });
      emit3dCapsule(thParts, { x: 316, y: 63, width: 84, height: 24, rx: 8, fill: 'var(--danger-soft)', stroke: 'var(--danger)', strokeWidth: 1.4, label: isBasic ? 'Reciclado (NMD)' : 'UPF1 → NMD', ink: 'var(--danger)', fontSize: 7.8, shadowFilter: 'url(#a5d-shadow)' });
    } else {
      thParts.push(`<ellipse cx="366" cy="68" rx="32" ry="22" fill="url(#a5d-vol-globule)" stroke="var(--accent)" stroke-width="2" filter="url(#a5d-shadow)"/>`);
      emit3dSphere(thParts, { cx: 366, cy: 68, r: 8.0, fill: 'url(#a5d-bead-gold)', stroke: 'var(--surface)', strokeWidth: 1.2, label: 'Fe', ink: 'var(--on-supercoil)', fontSize: 7.5, shadowFilter: 'url(#a5d-shadow)' });
    }
    appendMarkupGroup(svg, thParts.join(''));
    svg.appendChild(elSvg('text', { x: 210, y: 108, 'text-anchor': 'middle', 'font-size': 8.4, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-weight': 600 },
      isMut ? 'Stop precoce dispara degradação NMD do RNAm → déficit de β-globina' : 'Cadeia íntegra dobra-se em 3D em torno do Heme (Fe²⁺) para transportar O₂'));
  } else {
    // Fibrose Cística (CFTR): 2 Zonas — Membrana Apical (topo) + Retículo Endoplasmático / ERAD (base em ΔF508)
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 404, height: viewH - 12, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 20, y: 21, 'font-size': 8.8, 'font-weight': 700, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-family': 'var(--font-mono)' },
      isMut ? 'CFTR ΔF508: MEMBRANA APICAL VAZIA · RETIDO NO RE (ERAD)' : 'CANAL CFTR 3D NA MEMBRANA APICAL (TRANSPORTE DE Cl⁻)'));

    for (let px = 26; px <= 394; px += 12) {
      if (!isMut && px >= 176 && px <= 244) continue;
      svg.appendChild(elSvg('circle', { cx: px, cy: 46, r: 4.1, fill: 'url(#a5d-bead-apolar)', stroke: 'var(--surface)', 'stroke-width': 0.6, opacity: 0.88 }));
      svg.appendChild(elSvg('path', { d: `M ${px - 1.5} 50 Q ${px - 3.2} 55 ${px - 1.5} 60`, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.68 }));
      svg.appendChild(elSvg('path', { d: `M ${px + 1.5} 50 Q ${px + 3.2} 55 ${px + 1.5} 60`, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.68 }));
      svg.appendChild(elSvg('circle', { cx: px, cy: 76, r: 4.1, fill: 'url(#a5d-bead-apolar)', stroke: 'var(--surface)', 'stroke-width': 0.6, opacity: 0.88 }));
      svg.appendChild(elSvg('path', { d: `M ${px - 1.5} 72 Q ${px - 3.2} 67 ${px - 1.5} 62`, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.68 }));
      svg.appendChild(elSvg('path', { d: `M ${px + 1.5} 72 Q ${px + 3.2} 67 ${px + 1.5} 62`, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.1, opacity: 0.68 }));
    }

    const cfParts = [];
    if (isMut) {
      // Zona Apical VAZIA (sem canal!) + muco espesso acima
      cfParts.push(
        `<path d="M 118 33 Q 160 25 210 33 T 302 33" fill="none" stroke="var(--danger)" stroke-width="4.2" stroke-linecap="round" opacity="0.45"/>`,
        `<text x="210" y="34" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Muco desidratado · 0 canais Cl⁻ na membrana</text>`,
        // Zona Inferior: Retículo Endoplasmático (RE) retendo CFTR ΔF508 mal dobrado + Ubiquitina -> Proteassomo (ERAD)
        `<rect x="24" y="88" width="372" height="36" rx="10" fill="var(--danger-soft)" stroke="var(--danger)" stroke-width="1.3" stroke-dasharray="4 3"/>`,
        `<text x="34" y="102" font-size="7.6" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">${isBasic ? 'RETÍCULO (RE)' : 'RE · ERAD'}</text>`
      );
      emit3dCapsule(cfParts, { x: 114, y: 94, width: 92, height: 24, rx: 8, fill: 'var(--danger)', stroke: 'var(--surface)', strokeWidth: 1.2, label: 'ΔF508 (NBD1)', ink: 'var(--on-danger)', fontSize: 7.8, shadowFilter: 'url(#a5d-shadow)' });
      emit3dSphere(cfParts, { cx: 222, cy: 106, r: 8.5, fill: 'url(#a5d-bead-gold)', stroke: 'var(--surface)', strokeWidth: 1, label: 'Ub', ink: 'var(--on-supercoil)', fontSize: 7.5 });
      cfParts.push(`<line x1="234" y1="106" x2="268" y2="106" stroke="var(--danger)" stroke-width="2" stroke-dasharray="3 2"/>`, `<polygon points="266,102 274,106 266,110" fill="var(--danger)"/>`);
      emit3dCapsule(cfParts, { x: 278, y: 94, width: 104, height: 24, rx: 8, fill: 'var(--surface)', stroke: 'var(--danger)', strokeWidth: 1.5, label: 'Proteassomo ✕', ink: 'var(--danger)', fontSize: 7.8, shadowFilter: 'url(#a5d-shadow)' });
      appendMarkupGroup(svg, cfParts.join(''));
      svg.appendChild(elSvg('text', { x: 210, y: 138, 'text-anchor': 'middle', 'font-size': 8.2, fill: 'var(--danger)', 'font-weight': 600 }, 'Perda de Phe508 impede dobramento → ubiquitinação no RE e degradação (ERAD)'));
    } else {
      emit3dCapsule(cfParts, { x: 178, y: 36, width: 18, height: 48, rx: 7, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 1.2, shadowFilter: 'url(#a5d-shadow)' });
      emit3dCapsule(cfParts, { x: 224, y: 36, width: 18, height: 48, rx: 7, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 1.2, shadowFilter: 'url(#a5d-shadow)' });
      emit3dSphere(cfParts, { cx: 187, cy: 90, r: 7.5, fill: 'url(#a5d-bead-accent)', stroke: 'var(--surface)', strokeWidth: 1, label: '', shadowFilter: 'url(#a5d-shadow)' });
      emit3dSphere(cfParts, { cx: 233, cy: 90, r: 7.5, fill: 'url(#a5d-bead-accent)', stroke: 'var(--surface)', strokeWidth: 1, label: '', shadowFilter: 'url(#a5d-shadow)' });
      cfParts.push(`<line x1="210" y1="90" x2="210" y2="28" stroke="var(--base-a)" stroke-width="2.4" stroke-dasharray="3 2"/>`, `<polygon points="205,34 215,34 210,25" fill="var(--base-a)"/>`);
      [38, 60, 82].forEach((iy) => {
        emit3dSphere(cfParts, { cx: 210, cy: iy, r: 7.2, fill: 'url(#a5d-bead-basic)', stroke: 'var(--surface)', strokeWidth: 1, label: 'Cl⁻', ink: 'var(--on-chem-basic)', fontSize: 7.5 });
      });
      appendMarkupGroup(svg, cfParts.join(''));
      svg.appendChild(elSvg('text', { x: 306, y: 35, 'font-size': 8.0, 'font-weight': 700, fill: 'var(--base-a)' }, 'H₂O + Muco fluido'));
      svg.appendChild(elSvg('text', { x: 210, y: 109, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'var(--accent)', 'font-weight': 600 }, 'Canal TMD1/TMD2 + NBD ativo exporta Cl⁻ e hidrata o epitélio'));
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
    const tmRel = (69.3 + 0.41 * gcTotal).toFixed(1);
    meta.textContent = `A=T (${a}%) · G=C (${g}%) · Purinas=50% = Pirimidinas · GC=${gcTotal}% · ${avgHbonds} H/pb · Tm~${tmRel}°C (1× SSC, >50 pb)`;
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
    const gEnds = elSvg('g');
    const gHud = elSvg('g');
    svg.append(gBack, gRungs, gHalo, gFront, gEnds, gHud);

    gHud.appendChild(elSvg('text', { x: 150, y: 112, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' },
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

      // Rótulos 5'/3' acompanhando fisicamente cada fita durante a rotação 3D
      const p0 = pts[0];
      const pN = pts[samples];
      const sepY = (y1, y2) => (Math.abs(y1 - y2) < 12 ? [y1 < y2 ? y1 - 5 : y1 + 5, y1 < y2 ? y2 + 5 : y2 - 5] : [y1, y2]);
      const [lTopY, lBotY] = sepY(p0.yTop, p0.yBot);
      const [rTopY, rBotY] = sepY(pN.yTop, pN.yBot);
      gEnds.innerHTML = [
        `<text x="12" y="${(lTopY + 3).toFixed(1)}" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">5'</text>`,
        `<text x="12" y="${(lBotY + 3).toFixed(1)}" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">3'</text>`,
        `<text x="288" y="${(rTopY + 3).toFixed(1)}" text-anchor="end" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-top)">3'</text>`,
        `<text x="288" y="${(rBotY + 3).toFixed(1)}" text-anchor="end" font-size="9.2" font-weight="800" font-family="var(--font-mono)" fill="var(--tpl-bot)">5'</text>`
      ].join('');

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
          `<line x1="${it.x.toFixed(1)}" y1="${it.y1.toFixed(1)}" x2="${it.x.toFixed(1)}" y2="${jm.toFixed(1)}" stroke="${it.cTop}" stroke-width="4.4" stroke-linecap="round" opacity="${op}"/>`,
          `<line x1="${it.x.toFixed(1)}" y1="${jm.toFixed(1)}" x2="${it.x.toFixed(1)}" y2="${it.y2.toFixed(1)}" stroke="${it.cBot}" stroke-width="4.4" stroke-linecap="round" opacity="${op}"/>`
        );
        for (let hi = 0; hi < hCount; hi++) {
          const hx = it.x + (hi - (hCount - 1) / 2) * 2.4;
          rungs.push(`<circle cx="${hx.toFixed(1)}" cy="${jm.toFixed(1)}" r="1.05" fill="var(--surface)"/>`);
        }
        if (span > 24) {
          rungs.push(
            `<text x="${it.x.toFixed(1)}" y="${(it.y1 + (jm - it.y1) * 0.45 + 2.5).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(it.bTop)}" pointer-events="none">${it.bTop}</text>`,
            `<text x="${it.x.toFixed(1)}" y="${(jm + (it.y2 - jm) * 0.65 + 2.5).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="${baseInk(it.bBot)}" pointer-events="none">${it.bBot}</text>`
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
    const reduced = isReducedMotion();
    drawFrame(spinPhase);

    if (!reduced) {
      let rafId = 0;
      let rafRunning = false;
      let lastTs = 0;
      const stopLoop = () => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
        rafRunning = false;
      };
      const tick = (ts) => {
        if (!helixHost.isConnected || paused || document.hidden) {
          stopLoop();
          return;
        }
        if (helixHost.offsetParent !== null) {
          const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
          spinPhase = (spinPhase + dt * 1.15) % (Math.PI * 2);
          drawFrame(spinPhase);
        }
        lastTs = ts;
        rafId = requestAnimationFrame(tick);
      };
      const startLoop = () => {
        if (rafRunning || paused || document.hidden || !helixHost.isConnected) return;
        rafRunning = true;
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      };
      const onVisibilityChange = () => {
        if (!helixHost.isConnected) {
          document.removeEventListener('visibilitychange', onVisibilityChange);
          stopLoop();
          return;
        }
        if (document.hidden) stopLoop();
        else if (!paused) startLoop();
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      if (!paused) startLoop();
      helixHost._rafCancel = () => {
        stopLoop();
        document.removeEventListener('visibilitychange', onVisibilityChange);
      };
      helixHost._setPaused = (nextPaused) => {
        paused = Boolean(nextPaused);
        if (paused) stopLoop();
        else startLoop();
      };
      helixHost._isLoopAlive = () => rafRunning;
    } else {
      helixHost._setPaused = () => {};
      helixHost._isLoopAlive = () => false;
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
  svg.appendChild(elSvg('text', { x: cx, y: 24, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: cfg.ok ? 'var(--accent)' : 'var(--danger)' }, cfg.widthLabel));

  // Esqueletos açúcar-fosfato antiparalelos (5'→3' vs 3'←5') com relevo cilíndrico 2.5D
  const isBasic = getAtlasLayer() === 'basic';
  const skelParts = [];
  emit3dCapsule(skelParts, { x: xL - 14, y: 34, width: 28, height: 60, rx: 6, fill: 'var(--tpl-top)', stroke: 'var(--surface)', strokeWidth: 1.1, label: "5'↓3'", ink: 'var(--on-strand-lead)', fontSize: 7.5, shadowFilter: 'url(#a2p-shadow)' });
  emit3dCapsule(skelParts, { x: xR - 14, y: 34, width: 28, height: 60, rx: 6, fill: 'var(--tpl-bot)', stroke: 'var(--surface)', strokeWidth: 1.1, label: "3'↑5'", ink: 'var(--on-strand-lag)', fontSize: 7.5, shadowFilter: 'url(#a2p-shadow)' });
  appendMarkupGroup(svg, skelParts.join(''));

  const drawBaseRings = (anchorX, side, info) => {
    const dir = side === 'left' ? 1 : -1;
    const midY = 64;
    // Ligação N-glicosídica C1'–N9 (purina) ou C1'–N1 (pirimidina)
    svg.appendChild(elSvg('line', { x1: anchorX + dir * 11, y1: midY, x2: anchorX + dir * 24, y2: midY, stroke: info.color, 'stroke-width': 2.6 }));
    if (info.rings === 2) {
      // Purina bicíclica FUNDIDA compartilhando a aresta vertical C4=C5 (pentágono N9 + hexágono pirimidina)
      const xN9 = anchorX + dir * 24;
      const xFuse = anchorX + dir * 44;
      const xOuter = anchorX + dir * 70;
      const xMidHex = anchorX + dir * 57;
      const pentPts = [
        `${xN9},${midY}`,
        `${anchorX + dir * 32},${midY - 12}`,
        `${xFuse},${midY - 9}`,
        `${xFuse},${midY + 9}`,
        `${anchorX + dir * 32},${midY + 12}`
      ].join(' ');
      const hexPts = [
        `${xFuse},${midY - 9}`,
        `${xMidHex},${midY - 16}`,
        `${xOuter},${midY - 9}`,
        `${xOuter},${midY + 9}`,
        `${xMidHex},${midY + 16}`,
        `${xFuse},${midY + 9}`
      ].join(' ');
      svg.appendChild(elSvg('polygon', { points: pentPts, fill: `color-mix(in srgb, ${info.color} 22%, var(--surface))`, stroke: info.color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
      svg.appendChild(elSvg('polygon', { points: hexPts, fill: `color-mix(in srgb, ${info.color} 30%, var(--surface))`, stroke: info.color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
      // Ligações duplas aromáticas conjugadas internas (purina)
      svg.appendChild(elSvg('line', { x1: anchorX + dir * 28, y1: midY - 4, x2: anchorX + dir * 34, y2: midY - 9, stroke: info.color, 'stroke-width': 1.35, 'stroke-linecap': 'round', opacity: 0.8 }));
      svg.appendChild(elSvg('line', { x1: xFuse + dir * 3, y1: midY - 6, x2: xFuse + dir * 3, y2: midY + 6, stroke: info.color, 'stroke-width': 1.35, 'stroke-linecap': 'round', opacity: 0.8 }));
      svg.appendChild(elSvg('line', { x1: xOuter - dir * 3, y1: midY - 6, x2: xOuter - dir * 3, y2: midY + 6, stroke: info.color, 'stroke-width': 1.35, 'stroke-linecap': 'round', opacity: 0.8 }));
      svg.appendChild(elSvg('line', { x1: xFuse + dir * 6, y1: midY + 10, x2: xMidHex, y2: midY + 13, stroke: info.color, 'stroke-width': 1.35, 'stroke-linecap': 'round', opacity: 0.8 }));
      if (!isBasic) {
        svg.appendChild(elSvg('text', { x: anchorX + dir * 34, y: midY + 2.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: info.color }, 'N9'));
      }
      return xOuter;
    }
    const xN1 = anchorX + dir * 24;
    const xMidP = anchorX + dir * 37;
    const xTipP = anchorX + dir * 50;
    const hexPts = [
      `${xN1},${midY - 9}`,
      `${xMidP},${midY - 16}`,
      `${xTipP},${midY - 9}`,
      `${xTipP},${midY + 9}`,
      `${xMidP},${midY + 16}`,
      `${xN1},${midY + 9}`
    ].join(' ');
    svg.appendChild(elSvg('polygon', { points: hexPts, fill: `color-mix(in srgb, ${info.color} 28%, var(--surface))`, stroke: info.color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    // Ligações duplas aromáticas conjugadas internas (pirimidina)
    svg.appendChild(elSvg('line', { x1: xN1 + dir * 3, y1: midY - 6, x2: xN1 + dir * 3, y2: midY + 6, stroke: info.color, 'stroke-width': 1.35, 'stroke-linecap': 'round', opacity: 0.8 }));
    svg.appendChild(elSvg('line', { x1: xMidP, y1: midY - 12.5, x2: xTipP - dir * 3, y2: midY - 7, stroke: info.color, 'stroke-width': 1.35, 'stroke-linecap': 'round', opacity: 0.8 }));
    svg.appendChild(elSvg('line', { x1: xMidP, y1: midY + 12.5, x2: xTipP - dir * 3, y2: midY + 7, stroke: info.color, 'stroke-width': 1.35, 'stroke-linecap': 'round', opacity: 0.8 }));
    if (!isBasic) {
      svg.appendChild(elSvg('text', { x: xMidP, y: midY + 2.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: info.color }, 'N1'));
    }
    return xTipP;
  };

  const tipL = drawBaseRings(xL, 'left', cfg.left);
  const tipR = drawBaseRings(xR, 'right', cfg.right);

  if (cfg.bonds > 0) {
    const gapYs = cfg.bonds === 2 ? [57, 71] : [53, 64, 75];
    gapYs.forEach((by) => {
      svg.appendChild(elSvg('line', { x1: tipL + 4, y1: by, x2: tipR - 4, y2: by, stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      svg.appendChild(elSvg('circle', { cx: tipL + 4, cy: by, r: 2.0, fill: cfg.left.color }));
      svg.appendChild(elSvg('circle', { cx: tipR - 4, cy: by, r: 2.0, fill: cfg.right.color }));
    });
    svg.appendChild(elSvg('text', { x: cx, y: 94, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, `${cfg.bonds} pontes H`));
  } else {
    // Aviso fora dos anéis (y=94) em pílula opaca — zero sobreposição em PURPUR e PYRPYR!
    const warnTxt = pairMode === 'PURPUR' ? '✕ Choque estérico (>2,3 nm)' : '✕ Distância excessiva (<1,7 nm)';
    svg.appendChild(elSvg('rect', { x: cx - 104, y: 83, width: 208, height: 18, rx: 9, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1.2 }));
    svg.appendChild(elSvg('text', { x: cx, y: 95, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'var(--font-mono)', fill: 'var(--danger)' }, warnTxt));
  }

  // Rótulos externos
  svg.appendChild(elSvg('text', { x: 22, y: 116, 'font-size': 8.4, 'font-weight': 700, fill: cfg.left.color }, `${cfg.left.name} · ${cfg.left.kind}`));
  svg.appendChild(elSvg('text', { x: 578, y: 116, 'text-anchor': 'end', 'font-size': 8.4, 'font-weight': 700, fill: cfg.right.color }, `${cfg.right.name} · ${cfg.right.kind}`));

  host.appendChild(svg);
  if (captionHost) captionHost.textContent = cfg.caption;
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 3: RNA, SPLICEOSSOMO (3 ETAPAS) & EJC (SVG 3D INTERATIVO)
 * ═══════════════════════════════════════════════════════════════ */
export function renderSplicingDiagram(host, { spliced = true, skipExon2 = false, step = null } = {}) {
  if (!host) return;
  host.textContent = '';

  const isBasic = getAtlasLayer() === 'basic';
  const effStep = step ? Math.max(1, Math.min(3, Number(step))) : (spliced ? 3 : 1);

  const svg = elSvg('svg', {
    viewBox: '0 0 640 146',
    role: 'img',
    'aria-label': `Diagrama 3D do processamento do pré-RNAm por splicing (Etapa ${effStep}/3)`
  });
  const s3Defs = elSvg('defs');
  s3Defs.innerHTML = build3dDefs('a3s');
  svg.appendChild(s3Defs);

  const capParts = [];
  emit3dSphere(capParts, { cx: 24, cy: 70, r: 13.5, fill: 'url(#a3s-bead-apolar)', stroke: 'var(--surface)', strokeWidth: 1.4, label: isBasic ? 'Cap' : 'm⁷G', ink: 'var(--on-chem-apolar)', fontSize: 8.2, shadowFilter: 'url(#a3s-shadow)' });
  appendMarkupGroup(svg, capParts.join(''));

  const drawExon = (x, w, label, codons, color, ink = 'var(--on-accent)', faded = false) => {
    const parts = ['<g data-peel-layer="meso">'];
    emit3dCapsule(parts, {
      x, y: 50, width: w, height: 40, rx: 9,
      fill: color, stroke: 'var(--surface)', strokeWidth: 1.3,
      label, sublabel: codons, ink, fontSize: 9.8,
      opacity: faded ? 0.35 : 1, shadowFilter: 'url(#a3s-shadow)'
    });
    parts.push('</g>');
    appendMarkupGroup(svg, parts.join(''));
  };

  if (effStep === 1) {
    // Etapa 1: Montagem do Spliceossomo (U1 em 5'-GU, U2 no ponto A, U2AF em AG-3') + UTRs
    svg.appendChild(elSvg('line', { x1: 38, y1: 70, x2: 586, y2: 70, stroke: 'var(--muted)', 'stroke-width': 3 }));
    if (!isBasic) {
      svg.appendChild(elSvg('text', { x: 46, y: 46, 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, "5'-UTR"));
    }
    drawExon(52, 92, 'Éxon 1', 'AUG GUG', 'var(--accent)', 'var(--on-accent)');
    const snParts = ['<g data-peel-layer="micro">'];
    [152, 352].forEach((ix, idx) => {
      svg.appendChild(elSvg('rect', { x: ix, y: 58, width: 92, height: 24, rx: 6, fill: 'var(--surface-alt)', stroke: 'var(--muted)', 'stroke-dasharray': '4 3', 'data-peel-layer': 'meso' }));
      svg.appendChild(elSvg('text', { x: ix + 46, y: 73, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'var(--font-mono)', fill: 'var(--muted)', 'data-peel-layer': 'meso' }, `Íntron ${idx + 1} GU·A·AG`));
      svg.appendChild(elSvg('path', { d: `M${ix} 54 Q${ix + 46} 18 ${ix + 92} 54`, fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.6, 'stroke-dasharray': '3 3', 'data-peel-layer': 'micro' }));
      emit3dSphere(snParts, { cx: ix + 12, cy: 48, r: 8.5, fill: 'url(#a3s-bead-topo)', stroke: 'var(--surface)', strokeWidth: 1.2, label: 'U1', ink: 'var(--on-enz-topo)', fontSize: 7.5, shadowFilter: 'url(#a3s-shadow)' });
      emit3dSphere(snParts, { cx: ix + 52, cy: 33, r: 8.8, fill: 'url(#a3s-bead-basic)', stroke: 'var(--surface)', strokeWidth: 1.2, label: 'U2', ink: 'var(--on-chem-basic)', fontSize: 7.5, shadowFilter: 'url(#a3s-shadow)' });
      emit3dSphere(snParts, { cx: ix + 84, cy: 48, r: 7.8, fill: 'url(#a3s-bead-apolar)', stroke: 'var(--surface)', strokeWidth: 1.1, label: 'AG', ink: 'var(--on-chem-apolar)', fontSize: 7.5 });
    });
    snParts.push('</g>');
    appendMarkupGroup(svg, snParts.join(''));
    drawExon(252, 92, 'Éxon 2', 'CAC CUG', 'var(--base-a)', 'var(--on-base-a)');
    drawExon(452, 92, 'Éxon 3', 'GAG UAA', 'var(--base-c)', 'var(--on-base-c)');
    svg.appendChild(elSvg('text', { x: 586, y: 74, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, "3'-UTR"));
    svg.appendChild(elSvg('text', { x: 320, y: 112, 'text-anchor': 'middle', 'font-size': 9.0, fill: 'var(--muted)' }, isBasic ? 'Etapa 1: Spliceossomo marca onde cada íntron começa e termina' : 'Etapa 1 (Pré-RNAm): U1 ancora em 5\'-GU, U2 expõe a Adenina (A · 2\'-OH) e U2AF marca AG-3\''));
    svg.appendChild(elSvg('text', { x: 320, y: 130, 'text-anchor': 'middle', 'font-size': 8.6, 'font-family': 'var(--font-mono)', fill: 'var(--danger)', 'font-weight': 700 }, 'Se retido sem splicing → frameshift / códon de parada prematuro (alvo NMD)'));
  } else if (effStep === 2) {
    // Etapa 2: Ataque nucleofílico 2'-OH formando laço Lariat real (2'-5' em A + cauda 3'-AG)
    svg.appendChild(elSvg('line', { x1: 38, y1: 70, x2: 586, y2: 70, stroke: 'var(--accent)', 'stroke-width': 2.6, 'stroke-dasharray': '4 3' }));
    drawExon(52, 92, 'Éxon 1', 'AUG GUG', 'var(--accent)', 'var(--on-accent)');
    const larParts = ['<g class="atlas-lariat-anim" data-peel-layer="micro">'];
    if (skipExon2) {
      // Lariat grande englobando Íntron 1 + Éxon 2 + Íntron 2
      larParts.push(`<path d="M 146 58 C 168 12, 412 12, 434 52 C 446 68, 396 68, 384 52 C 378 44, 396 36, 404 52 L 444 64" fill="none" stroke="var(--base-u)" stroke-width="2.2" stroke-dasharray="4 2"/>`);
      emit3dCapsule(larParts, { x: 252, y: 18, width: 78, height: 24, rx: 7, fill: 'var(--base-a)', stroke: 'var(--surface)', strokeWidth: 1.2, label: 'Éxon 2 (pulo)', ink: 'var(--on-base-a)', fontSize: 7.8, opacity: 0.72 });
      emit3dSphere(larParts, { cx: 388, cy: 48, r: 8.2, fill: 'url(#a3s-bead-danger)', stroke: 'var(--surface)', strokeWidth: 1.2, label: 'A', ink: 'var(--on-danger)', fontSize: 7.8 });
    } else {
      [152, 352].forEach((ix) => {
        larParts.push(`<path d="M ${ix} 60 C ${ix + 10} 14, ${ix + 72} 14, ${ix + 76} 44 C ${ix + 78} 56, ${ix + 54} 56, ${ix + 54} 42 L ${ix + 90} 62" fill="none" stroke="var(--base-u)" stroke-width="2.1" stroke-dasharray="4 2"/>`);
        emit3dSphere(larParts, { cx: ix + 56, cy: 42, r: 7.8, fill: 'url(#a3s-bead-danger)', stroke: 'var(--surface)', strokeWidth: 1.1, label: 'A', ink: 'var(--on-danger)', fontSize: 7.5 });
      });
      drawExon(252, 92, 'Éxon 2', 'CAC CUG', 'var(--base-a)', 'var(--on-base-a)');
    }
    larParts.push('</g>');
    appendMarkupGroup(svg, larParts.join(''));
    drawExon(452, 92, 'Éxon 3', 'GAG UAA', 'var(--base-c)', 'var(--on-base-c)');
    svg.appendChild(elSvg('text', { x: 320, y: 112, 'text-anchor': 'middle', 'font-size': 9.0, fill: 'var(--base-u)', 'font-weight': 700 },
      skipExon2 ? 'Etapa 2 (Splicing Alternativo): ataque 2\'-OH fecha laço Lariat englobando o Éxon 2!' : 'Etapa 2 (Catálise U2/U6 · U5): 2\'-OH da Adenina ataca 5\'-GU formando laço Lariat (2\'-5\') + cauda 3\'-AG'));
    svg.appendChild(elSvg('text', { x: 320, y: 130, 'text-anchor': 'middle', 'font-size': 8.4, 'font-family': 'var(--font-mono)', fill: 'var(--muted)' }, 'Em seguida, o 3\'-OH livre do Éxon 1 ataca AG-3\' para unir os éxons covalentemente'));
  } else {
    // Etapa 3: RNAm Maduro ligado + Lariat excisado acima + EJC + UTRs + Cauda Poli-A 3D
    const endX = skipExon2 ? 326 : 426;
    svg.appendChild(elSvg('line', { x1: 38, y1: 70, x2: endX, y2: 70, stroke: 'var(--accent)', 'stroke-width': 3 }));

    const l3Parts = [];
    // Laço Lariat excisado com cauda 3'-AG e ponto A (mostrando Éxon 2 dentro quando skipExon2!)
    l3Parts.push(`<path d="M 140 36 C 142 10, 194 10, 196 30 C 197 40, 174 40, 172 28 L 210 38" fill="none" stroke="var(--base-u)" stroke-width="1.9" stroke-dasharray="3 2" opacity="0.88"/>`);
    emit3dSphere(l3Parts, { cx: 172, cy: 26, r: 6.5, fill: 'url(#a3s-bead-danger)', stroke: 'var(--surface)', strokeWidth: 1, label: 'A', ink: 'var(--on-danger)', fontSize: 7.5 });
    if (skipExon2) {
      emit3dCapsule(l3Parts, { x: 218, y: 16, width: 88, height: 22, rx: 7, fill: 'var(--base-a)', stroke: 'var(--base-u)', strokeWidth: 1.2, label: 'Éxon 2 (Lariat)', ink: 'var(--on-base-a)', fontSize: 7.5, opacity: 0.78 });
    } else {
      l3Parts.push(`<path d="M 262 36 C 264 10, 316 10, 318 30 C 319 40, 296 40, 294 28 L 330 38" fill="none" stroke="var(--base-u)" stroke-width="1.9" stroke-dasharray="3 2" opacity="0.88"/>`);
      emit3dSphere(l3Parts, { cx: 294, cy: 26, r: 6.5, fill: 'url(#a3s-bead-danger)', stroke: 'var(--surface)', strokeWidth: 1, label: 'A', ink: 'var(--on-danger)', fontSize: 7.5 });
    }
    appendMarkupGroup(svg, l3Parts.join(''));
    svg.appendChild(elSvg('text', { x: 432, y: 26, 'font-size': 8.2, 'font-weight': 700, fill: 'var(--base-u)' }, skipExon2 ? 'Lariat excisado (Íntrons + Éxon 2)' : 'Lariats excisados (2\'-5\' + cauda 3\'-AG)'));

    drawExon(56, 102, 'Éxon 1', 'AUG GUG', 'var(--accent)', 'var(--on-accent)');
    if (skipExon2) {
      drawExon(164, 102, 'Éxon 3', 'GAG UAA', 'var(--base-c)', 'var(--on-base-c)');
    } else {
      drawExon(164, 102, 'Éxon 2', 'CAC CUG', 'var(--base-a)', 'var(--on-base-a)');
      drawExon(272, 102, 'Éxon 3', 'GAG UAA', 'var(--base-c)', 'var(--on-base-c)');
    }

    // Marcadores EJC (~20–24 nt a montante de cada junção éxon-éxon — ponte para NMD no Cap. 10!)
    if (!isBasic) {
      const ejcParts = ['<g data-peel-layer="micro">'];
      const ejcXs = skipExon2 ? [144] : [144, 252];
      ejcXs.forEach((ex) => {
        emit3dCapsule(ejcParts, { x: ex - 16, y: 40, width: 32, height: 14, rx: 7, fill: 'var(--enz-topo)', stroke: 'var(--surface)', strokeWidth: 1.1, label: 'EJC', ink: 'var(--on-enz-topo)', fontSize: 7.5 });
      });
      ejcParts.push('</g>');
      appendMarkupGroup(svg, ejcParts.join(''));
    }

    const tailX = skipExon2 ? 286 : 394;
    svg.appendChild(elSvg('rect', { x: tailX, y: 58, width: 126, height: 24, rx: 12, fill: 'var(--surface-alt)', stroke: 'var(--accent)' }));
    const polyParts = [];
    [0, 1, 2, 3].forEach((b) => {
      emit3dSphere(polyParts, { cx: tailX + 16 + b * 15, cy: 70, r: 6.2, fill: 'url(#a3s-bead-basic)', stroke: 'var(--surface)', strokeWidth: 0.9, label: 'A', ink: 'var(--on-chem-basic)', fontSize: 7.5 });
    });
    appendMarkupGroup(svg, polyParts.join(''));
    svg.appendChild(elSvg('text', { x: tailX + 98, y: 73.5, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 700, 'font-family': 'var(--font-mono)', fill: 'var(--accent)' }, 'Poli-A'));
    svg.appendChild(elSvg('text', { x: 320, y: 112, 'text-anchor': 'middle', 'font-size': 9.0, fill: 'var(--accent)', 'font-weight': 600 },
      skipExon2 ? 'Isoforma Alternativa (ΔÉxon 2 · EJC depositada na junção 1–3)' : 'RNAm Maduro (5\'-UTR + Éxons 1–2–3 + EJC + Cauda Poli-A)'));
    svg.appendChild(elSvg('text', { x: 320, y: 130, 'text-anchor': 'middle', 'font-size': 8.6, 'font-family': 'var(--font-mono)', fill: 'var(--fg)', 'font-weight': 700 },
      skipExon2 ? 'Peptídeo traduzido: N–Met–Val–Glu–C (3 aa · Domínio 2 ausente)' : 'Peptídeo traduzido: N–Met–Val–His–Leu–Glu–C (5 aa · Completo)'));
  }

  host.appendChild(svg);
}

