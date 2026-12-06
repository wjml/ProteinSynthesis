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
    // Lado esquerdo: Tetrâmero α₂β₂ real com grupos Heme e bolso hidrofóbico Val6
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 198, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 18, y: 22, 'font-size': 9.4, 'font-weight': 700, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'HbS (α₂β₂ˢ · Val6 Hidrofóbico)' : 'HbA (α₂β₂ · Glu6 Solúvel)'));

    const drawTetramer = (cx, cy, sc = 1, mut = false) => {
      const g = elSvg('g', { transform: `translate(${cx},${cy}) scale(${sc})` });
      // 2 subunidades α (topo-esq, baixo-dir) + 2 subunidades β (topo-dir, baixo-esq) com separação limpa rótulo ↔ Heme
      const subs = [
        { x: -12.5, y: -11, lbl: 'α₁', fill: 'rgba(15,118,110,0.20)', stroke: 'var(--accent)' },
        { x: 12.5, y: -11, lbl: 'β₁', fill: mut ? 'rgba(220,38,38,0.20)' : 'rgba(37,99,235,0.18)', stroke: mut ? 'var(--danger)' : 'var(--base-a)' },
        { x: -12.5, y: 11, lbl: 'β₂', fill: mut ? 'rgba(220,38,38,0.20)' : 'rgba(37,99,235,0.18)', stroke: mut ? 'var(--danger)' : 'var(--base-a)' },
        { x: 12.5, y: 11, lbl: 'α₂', fill: 'rgba(15,118,110,0.20)', stroke: 'var(--accent)' }
      ];
      subs.forEach((s) => {
        g.appendChild(elSvg('circle', { cx: s.x, cy: s.y, r: 12.2, fill: s.fill, stroke: s.stroke, 'stroke-width': 1.4 }));
        g.appendChild(elSvg('text', { x: s.x, y: s.y - 2.2, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, fill: s.stroke }, s.lbl));
        // Grupo Heme (Fe²⁺) separado na metade inferior da globina
        g.appendChild(elSvg('circle', { cx: s.x, cy: s.y + 5.6, r: 2.8, fill: '#b45309', stroke: '#fde68a', 'stroke-width': 0.7 }));
      });
      if (mut) {
        // Saliência hidrofóbica Val6 (direita) + bolso receptor Phe85/Leu88 (esquerda)
        g.appendChild(elSvg('polygon', { points: '23.5,-15 30.5,-11 23.5,-7', fill: 'var(--danger)' }));
        g.appendChild(elSvg('path', { d: 'M-24.5,-15 L-19,-11 L-24.5,-7', fill: 'var(--bg)', stroke: 'var(--danger)', 'stroke-width': 1.3 }));
      }
      svg.appendChild(g);
    };

    if (isMut) {
      // Polímero rígido encaixando Val6 → bolso hidrofóbico
      svg.appendChild(elSvg('line', { x1: 24, y1: 60, x2: 190, y2: 60, stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '3 2', opacity: 0.45 }));
      drawTetramer(47, 60, 0.84, true);
      drawTetramer(106, 60, 0.84, true);
      drawTetramer(165, 60, 0.84, true);
      svg.appendChild(elSvg('text', { x: 107, y: 99, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'var(--danger)', 'font-weight': 700 }, 'Encaixe Val6 → Bolso hidrofóbico'));
      svg.appendChild(elSvg('text', { x: 107, y: 111, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--muted)' }, 'Polimerização em fibras desoxi-HbS'));
    } else {
      drawTetramer(58, 59, 0.9, false);
      drawTetramer(148, 63, 0.9, false);
      svg.appendChild(elSvg('text', { x: 107, y: 101, 'text-anchor': 'middle', 'font-size': 8.6, fill: 'var(--accent)', 'font-weight': 700 }, 'Tetrâmeros α₂β₂ livres e solúveis'));
      svg.appendChild(elSvg('text', { x: 107, y: 112, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--muted)' }, 'Glu6 polar repele agregação'));
    }

    // Lado direito: Morfologia da Hemácia com profundidade bicôncava (gradiente radial + especular)
    const defs = elSvg('defs');
    const rbcGrad = elSvg('radialGradient', { id: 'atlas-rbc-biconcave', cx: '46%', cy: '44%', r: '56%' });
    rbcGrad.appendChild(elSvg('stop', { offset: '0%', 'stop-color': '#fecaca', 'stop-opacity': 0.35 }));
    rbcGrad.appendChild(elSvg('stop', { offset: '42%', 'stop-color': '#ef4444', 'stop-opacity': 0.25 }));
    rbcGrad.appendChild(elSvg('stop', { offset: '78%', 'stop-color': '#dc2626', 'stop-opacity': 0.56 }));
    rbcGrad.appendChild(elSvg('stop', { offset: '100%', 'stop-color': '#991b1b', 'stop-opacity': 0.72 }));
    defs.appendChild(rbcGrad);
    svg.appendChild(defs);

    svg.appendChild(elSvg('rect', { x: 214, y: 6, width: 198, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 224, y: 22, 'font-size': 9.4, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, 'ERITRÓCITO'));
    if (isMut) {
      svg.appendChild(elSvg('path', {
        d: 'M284 36 C268 58, 278 88, 316 92 C344 94, 360 80, 360 68 C344 76, 314 74, 304 54 C300 45, 294 38, 284 36 Z',
        fill: 'url(#atlas-rbc-biconcave)', stroke: 'var(--danger)', 'stroke-width': 2.2
      }));
      // Fibras internas de HbS distorcendo a membrana
      svg.appendChild(elSvg('path', { d: 'M284 54 Q306 78 346 80', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 1.4, 'stroke-dasharray': '4 2' }));
      svg.appendChild(elSvg('path', { d: 'M288 64 Q310 84 342 84', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('text', { x: 313, y: 109, 'text-anchor': 'middle', 'font-size': 8.8, fill: 'var(--danger)', 'font-weight': 700 }, 'Foice rígida (vaso-oclusão)'));
    } else {
      // Sombra sutil sob a hemácia + disco bicôncavo volumétrico + brilho especular
      svg.appendChild(elSvg('ellipse', { cx: 315, cy: 86, rx: 30, ry: 5, fill: 'rgba(15,23,42,0.10)' }));
      svg.appendChild(elSvg('ellipse', { cx: 313, cy: 61, rx: 38, ry: 23, fill: 'url(#atlas-rbc-biconcave)', stroke: 'var(--danger)', 'stroke-width': 2 }));
      svg.appendChild(elSvg('ellipse', { cx: 313, cy: 61, rx: 17, ry: 8.5, fill: 'var(--bg)', 'fill-opacity': 0.65, stroke: 'var(--danger)', 'stroke-width': 1.1, 'stroke-opacity': 0.5 }));
      svg.appendChild(elSvg('path', { d: 'M288 49 Q302 41 322 43', fill: 'none', stroke: '#ffffff', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: 0.55 }));
      svg.appendChild(elSvg('text', { x: 313, y: 109, 'text-anchor': 'middle', 'font-size': 8.8, fill: 'var(--accent)', 'font-weight': 700 }, 'Disco bicôncavo flexível'));
    }
  } else if (diseaseKey === 'thalassemia') {
    svg.appendChild(elSvg('rect', { x: 8, y: 6, width: 404, height: 112, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 20, y: 22, 'font-size': 9.4, 'font-weight': 700, fill: isMut ? 'var(--danger)' : 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'MUTAÇÃO NONSENSE (UAG PREMATURO · β-GLOBINA TRUNCADA)' : 'TRADUÇÃO ÍNTEGRA DA β-GLOBINA + DOMÍNIO HEME'));

    const codons = isMut ? ['AUG', 'GUG', 'CAC', 'CUG', 'ACU', 'UAG'] : ['AUG', 'GUG', 'CAC', 'CUG', 'ACU', 'UGG', 'GAG'];
    codons.forEach((c, idx) => {
      const x = 20 + idx * 46;
      const isStop = c === 'UAG';
      svg.appendChild(elSvg('rect', {
        x, y: 34, width: 40, height: 20, rx: 5,
        fill: isStop ? 'rgba(126,34,206,0.20)' : 'var(--surface)',
        stroke: isStop ? 'var(--base-u)' : 'var(--accent)',
        'stroke-width': isStop ? 2 : 1.3
      }));
      svg.appendChild(elSvg('text', {
        x: x + 20, y: 48, 'text-anchor': 'middle', 'font-size': 9.2, 'font-weight': 700,
        'font-family': 'IBM Plex Mono, monospace', fill: isStop ? 'var(--base-u)' : 'currentColor'
      }, c));

      if (!isStop) {
        if (idx > 0) svg.appendChild(elSvg('line', { x1: x - 26, y1: 75, x2: x + 20, y2: 75, stroke: 'var(--accent)', 'stroke-width': 2.2 }));
        svg.appendChild(elSvg('circle', { cx: x + 20, cy: 75, r: 6.5, fill: 'var(--accent)' }));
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
 * CAPÍTULO 1: REGRA DE CHARGAFF + DUPLA HÉLICE SVG ANTIPARALELA
 * ═══════════════════════════════════════════════════════════════ */
export function renderChargaffVisual(barHost, helixHost, aPct = 28) {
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
    helixHost.textContent = '';
    const svg = elSvg('svg', { viewBox: '0 0 280 126', role: 'img', 'aria-label': 'Dupla hélice antiparalela de DNA' });
    const steps = 10;
    const pts1 = [];
    const pts2 = [];
    const smoothSteps = 40;
    const rungStep = 4;
    const atCount = Math.max(1, Math.round((2 * a / 100) * steps));

    for (let i = 0; i <= smoothSteps; i++) {
      const frac = i / smoothSteps;
      const x = 32 + frac * 216;
      const phase = frac * Math.PI * 2 + 0.18 * Math.sin(frac * Math.PI * 2);
      const y1 = 62 + Math.sin(phase) * 32;
      const y2 = 62 - Math.sin(phase) * 32;
      pts1.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y1.toFixed(1)}`);
      pts2.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y2.toFixed(1)}`);

      if (i > 0 && i < smoothSteps && i % rungStep === 0) {
        const rungIdx = i / rungStep;
        const isAt = rungIdx <= atCount;
        const joinY = y1 + (y2 - y1) * 0.6;
        svg.appendChild(elSvg('line', {
          x1: x.toFixed(1), y1: y1.toFixed(1),
          x2: x.toFixed(1), y2: joinY.toFixed(1),
          stroke: isAt ? 'var(--base-a)' : 'var(--base-g)', 'stroke-width': 3.6, 'stroke-linecap': 'round'
        }));
        svg.appendChild(elSvg('line', {
          x1: x.toFixed(1), y1: joinY.toFixed(1),
          x2: x.toFixed(1), y2: y2.toFixed(1),
          stroke: isAt ? 'var(--base-t)' : 'var(--base-c)', 'stroke-width': 3.6, 'stroke-linecap': 'round'
        }));
        svg.appendChild(elSvg('circle', {
          cx: x.toFixed(1), cy: joinY.toFixed(1), r: 1.6, fill: 'var(--surface)'
        }));
      }
    }

    // Fita traseira + halo de profundidade para cruzamento 3D suave da fita frontal
    svg.appendChild(elSvg('path', { fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.4, opacity: 0.78, 'stroke-linecap': 'round', d: pts2.join(' ') }));
    svg.appendChild(elSvg('path', { fill: 'none', stroke: 'var(--surface)', 'stroke-width': 6.4, 'stroke-linecap': 'round', d: pts1.join(' ') }));
    svg.appendChild(elSvg('path', { fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.8, 'stroke-linecap': 'round', d: pts1.join(' ') }));
    // Polaridades completas das 2 fitas antiparalelas
    svg.appendChild(elSvg('text', { x: 8, y: 52, 'font-size': 9.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'"));
    svg.appendChild(elSvg('text', { x: 8, y: 76, 'font-size': 9.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "3'"));
    svg.appendChild(elSvg('text', { x: 254, y: 52, 'font-size': 9.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "5'"));
    svg.appendChild(elSvg('text', { x: 254, y: 76, 'font-size': 9.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "3'"));
    svg.appendChild(elSvg('text', { x: 140, y: 118, 'text-anchor': 'middle', 'font-size': 8.6, fill: 'var(--muted)' }, 'Purina (2 anéis) ↔ Pirimidina (1 anel) · A=T · G≡C'));

    helixHost.appendChild(svg);
  }
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 2: RNA & SPLICING ALTERNATIVO (SVG INTERATIVO)
 * ═══════════════════════════════════════════════════════════════ */
export function renderSplicingDiagram(host, { spliced = true, skipExon2 = false } = {}) {
  if (!host) return;
  host.textContent = '';

  const svg = elSvg('svg', {
    viewBox: '0 0 640 124',
    role: 'img',
    'aria-label': 'Diagrama de processamento do pré-RNAm por splicing'
  });

  // Cap 5'
  svg.appendChild(elSvg('circle', { cx: 28, cy: 70, r: 14, fill: 'var(--base-t)' }));
  svg.appendChild(elSvg('text', { x: 28, y: 74, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, fill: '#fff', 'font-family': 'IBM Plex Mono, monospace' }, 'm⁷G'));

  const drawExon = (x, w, label, codons, color, faded = false) => {
    const g = elSvg('g', { opacity: faded ? 0.35 : 1 });
    g.appendChild(elSvg('rect', { x, y: 50, width: w, height: 40, rx: 8, fill: color }));
    g.appendChild(elSvg('text', { x: x + w / 2, y: 67, 'text-anchor': 'middle', 'font-size': 10.5, 'font-weight': 700, fill: '#fff' }, label));
    g.appendChild(elSvg('text', { x: x + w / 2, y: 82, 'text-anchor': 'middle', 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: 'rgba(255,255,255,0.92)' }, codons));
    svg.appendChild(g);
  };

  if (!spliced) {
    // Pré-RNAm linear com íntrons visíveis, sítios GU..AG e branch point A
    svg.appendChild(elSvg('line', { x1: 42, y1: 70, x2: 560, y2: 70, stroke: 'var(--muted)', 'stroke-width': 3 }));
    drawExon(52, 92, 'Éxon 1', 'AUG GUG', 'var(--accent)');
    // Íntron 1
    svg.appendChild(elSvg('rect', { x: 152, y: 58, width: 92, height: 24, rx: 5, fill: 'var(--surface-alt)', stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
    svg.appendChild(elSvg('text', { x: 198, y: 74, 'text-anchor': 'middle', 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Íntron 1 GU·A·AG'));
    svg.appendChild(elSvg('path', { d: 'M152 54 Q198 18 244 54', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.6, 'stroke-dasharray': '3 3' }));
    svg.appendChild(elSvg('circle', { cx: 212, cy: 36, r: 6.5, fill: 'var(--surface)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
    svg.appendChild(elSvg('text', { x: 212, y: 39, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--base-a)' }, 'A'));

    drawExon(252, 92, 'Éxon 2', 'CAC CUG', 'var(--base-a)');
    // Íntron 2
    svg.appendChild(elSvg('rect', { x: 352, y: 58, width: 92, height: 24, rx: 5, fill: 'var(--surface-alt)', stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
    svg.appendChild(elSvg('text', { x: 398, y: 74, 'text-anchor': 'middle', 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Íntron 2 GU·A·AG'));
    svg.appendChild(elSvg('path', { d: 'M352 54 Q398 18 444 54', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.6, 'stroke-dasharray': '3 3' }));
    svg.appendChild(elSvg('circle', { cx: 412, cy: 36, r: 6.5, fill: 'var(--surface)', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
    svg.appendChild(elSvg('text', { x: 412, y: 39, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--base-a)' }, 'A'));

    drawExon(452, 92, 'Éxon 3', 'GAG UAA', 'var(--base-c)');
    svg.appendChild(elSvg('text', { x: 584, y: 74, 'font-size': 10, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'AAAA...'));
    svg.appendChild(elSvg('text', { x: 320, y: 112, 'text-anchor': 'middle', 'font-size': 9.8, fill: 'var(--muted)' }, 'Pré-RNAm: spliceossomo reconhece GU–AG e o ponto de ramificação (A) dos íntrons'));
  } else {
    // RNAm Maduro com íntrons excisados em laço acima
    const endX = skipExon2 ? 320 : 416;
    svg.appendChild(elSvg('line', { x1: 42, y1: 70, x2: endX, y2: 70, stroke: 'var(--accent)', 'stroke-width': 3 }));

    // Dois laços paralelos do spliceossomo + Cauda Poli-A com esferas A·A·A·A
    svg.appendChild(elSvg('path', { d: 'M144 48 C144 16, 186 16, 186 34 C186 44, 166 44, 166 31', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.8, 'stroke-dasharray': '3 2', opacity: 0.8 }));
    if (!skipExon2) {
      svg.appendChild(elSvg('path', { d: 'M252 48 C252 16, 294 16, 294 34 C294 44, 274 44, 274 31', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 1.8, 'stroke-dasharray': '3 2', opacity: 0.8 }));
    }
    svg.appendChild(elSvg('circle', { cx: 165, cy: 23, r: 5.5, fill: 'var(--surface)', stroke: 'var(--base-a)', 'stroke-width': 1.3 }));
    svg.appendChild(elSvg('text', { x: 165, y: 25.5, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, fill: 'var(--base-a)' }, 'A'));
    svg.appendChild(elSvg('text', { x: skipExon2 ? 200 : 228, y: 12, 'text-anchor': 'middle', 'font-size': 8.4, fill: 'var(--base-u)' }, skipExon2 ? 'Íntrons + Éxon 2 (spliceossomo · ponto A)' : 'Íntrons 1 & 2 excisados (laços no ponto A)'));

    drawExon(64, 102, 'Éxon 1', 'AUG GUG', 'var(--accent)');
    if (skipExon2) {
      drawExon(172, 102, 'Éxon 3', 'GAG UAA', 'var(--base-c)');
    } else {
      drawExon(172, 102, 'Éxon 2', 'CAC CUG', 'var(--base-a)');
      drawExon(280, 102, 'Éxon 3', 'GAG UAA', 'var(--base-c)');
    }

    const tailX = skipExon2 ? 286 : 394;
    svg.appendChild(elSvg('rect', { x: tailX, y: 58, width: 122, height: 24, rx: 12, fill: 'var(--surface-alt)', stroke: 'var(--accent)' }));
    [0, 1, 2, 3].forEach((b) => {
      svg.appendChild(elSvg('circle', { cx: tailX + 16 + b * 14, cy: 70, r: 5.5, fill: 'var(--base-a)' }));
      svg.appendChild(elSvg('text', { x: tailX + 16 + b * 14, y: 72.5, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, fill: '#fff' }, 'A'));
    });
    svg.appendChild(elSvg('text', { x: tailX + 94, y: 73.5, 'text-anchor': 'middle', 'font-size': 8.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Poli-A'));
    svg.appendChild(elSvg('text', { x: 320, y: 112, 'text-anchor': 'middle', 'font-size': 9.8, fill: 'var(--accent)', 'font-weight': 600 },
      skipExon2 ? 'Isoforma Alternativa (ΔÉxon 2: perde 2 resíduos/domínio interno) pronta p/ tradução' : 'RNAm Maduro (Éxons 1 + 2 + 3) com Cap 5\' e Cauda Poli-A'));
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

    // Área de mídia com altura fixa para AA (PNG 2D) ou STOP (sinalização sem colapsar altura!)
    ui.mediaBox = document.createElement('div');
    ui.mediaBox.className = 'wheel-detail-img';
    ui.img = document.createElement('img');
    ui.img.alt = 'Estrutura 2D do aminoácido';
    ui.stopPill = document.createElement('div');
    ui.stopPill.className = 'wheel-stop-card mono';
    ui.stopPill.hidden = true;
    ui.mediaBox.append(ui.img, ui.stopPill);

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
        ui.img.hidden = true;
        ui.stopPill.hidden = false;
        ui.stopPill.textContent = `■ STOP (${STOP_NAMES[codon] || codon}) · Fator RF1/RF2 / eRF1`;
      } else {
        const nextSrc = `assets/images/aminoacids/${info.abbr}.png`;
        if (ui.img.getAttribute('src') !== nextSrc) ui.img.setAttribute('src', nextSrc);
        ui.img.alt = `Estrutura 2D de ${info.name}`;
        ui.img.hidden = false;
        ui.stopPill.hidden = true;
      }

      ui.metrics[0].textContent = `3'-${dna}-5'`;
      ui.metrics[1].textContent = `3'-${anti}-5'`;
      ui.metrics[2].textContent = isStop ? 'Sinal' : `${info.mw} Da`;
      ui.metrics[3].textContent = isStop ? 'Parada' : `${info.kd > 0 ? '+' : ''}${info.kd}`;
      ui.btn.textContent = `Enviar ${codon} para a Bancada →`;
      ui.hintNote.textContent = codon === 'AUG'
        ? 'Será enviada uma fita iniciadora (AUG) pronta para traduzir na Bancada.'
        : `Ao enviar à Bancada, um códon iniciador AUG é anteposto (TAC + trinca) para que o ribossomo traduza ${info.abbr}.`;
    }

    // Destaque radial coordenado nos 3 anéis (1ª base -> 2ª base -> 3ª base) sem piscar a roda
    const b1Cur = codon[0];
    const b12Cur = codon.slice(0, 2);
    svg.querySelectorAll('.wheel-r1').forEach((s) => s.classList.toggle('is-path-active', s.dataset.b1 === b1Cur));
    svg.querySelectorAll('.wheel-r2').forEach((s) => s.classList.toggle('is-path-active', s.dataset.b12 === b12Cur));
    svg.querySelectorAll('.wheel-sector').forEach((s) => s.classList.toggle('is-active', s.dataset.codon === codon));
    onActiveChange?.(codon, info);
  };

  // Anel 1 (Centro -> 1ª Base 5') — agora interativo e com opacidade equilibrada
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
    p1.addEventListener('click', () => updateInspector(`${b1}${activeCodon[1]}${activeCodon[2]}`));
    p1.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); updateInspector(`${b1}${activeCodon[1]}${activeCodon[2]}`); } });
    svg.appendChild(p1);
    const l1Pos = polarToCartesian(cx, cy, 56, a1Start + 45);
    svg.appendChild(elSvg('text', {
      x: l1Pos.x.toFixed(1), y: (l1Pos.y + 5).toFixed(1),
      'text-anchor': 'middle', 'font-size': 16, 'font-weight': 800,
      'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)', 'pointer-events': 'none'
    }, b1));

    // Anel 2 (2ª Base) — interativo e equilibrado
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
      p2.addEventListener('click', () => updateInspector(`${b1}${b2}${activeCodon[2]}`));
      p2.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); updateInspector(`${b1}${b2}${activeCodon[2]}`); } });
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

        // Rótulo do Aminoácido no anel externo
        const aaPos = polarToCartesian(cx, cy, 191, midAngle);
        const rot = midAngle > 180 ? midAngle + 90 : midAngle - 90;
        svg.appendChild(elSvg('text', {
          x: aaPos.x.toFixed(1), y: (aaPos.y + 2.5).toFixed(1),
          'text-anchor': 'middle',
          transform: `rotate(${rot.toFixed(1)} ${aaPos.x.toFixed(1)} ${aaPos.y.toFixed(1)})`,
          'font-size': 7.8, 'font-weight': 700,
          'font-family': 'IBM Plex Mono, monospace',
          fill: aaColor(info),
          'pointer-events': 'none'
        }, info.abbr === 'STOP' ? 'STOP' : info.abbr));
      });
    });
  });

  // Miolo central (5'→3')
  svg.appendChild(elSvg('circle', { cx, cy, r: 32, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: cx, y: cy - 2, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'→3'"));
  svg.appendChild(elSvg('text', { x: cx, y: cy + 11, 'text-anchor': 'middle', 'font-size': 8, fill: 'var(--muted)' }, 'Códons'));

  svgHost.appendChild(svg);
  updateInspector(activeCodon);

  return { selectCodon: updateInspector };
}

/* ═══════════════════════════════════════════════════════════════
 * CAPÍTULO 5: EDIÇÃO GÊNICA CRISPR-Cas9 (NHEJ vs HDR)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasCrisprSvg(host, repairMode = 'nhej') {
  if (!host) return;
  host.textContent = '';

  const isHdr = repairMode === 'hdr';
  const svg = elSvg('svg', {
    viewBox: '0 0 600 164',
    role: 'img',
    'aria-label': `Esquema CRISPR-Cas9 (R-loop, RuvC/HNH) com reparo ${isHdr ? 'HDR' : 'NHEJ'}`
  });

  // Rótulo DSB acima do complexo Cas9 para zero sobreposição
  svg.appendChild(elSvg('text', { x: 222, y: 14, 'text-anchor': 'middle', 'font-size': 9.2, 'font-weight': 700, fill: 'var(--danger)' }, '✂ Corte DSB (-3 pb)'));

  // Complexo Cas9 translúcido envolvendo bolha R-loop de 2 fitas
  svg.appendChild(elSvg('rect', { x: 18, y: 22, width: 356, height: 104, rx: 26, fill: 'var(--accent-soft)', stroke: 'var(--accent-border)', 'stroke-width': 1.5 }));
  svg.appendChild(elSvg('text', { x: 32, y: 37, 'font-size': 8.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'CAS9 (R-LOOP 2 FITAS)'));

  // Fita não-alvo deslocada no topo (5' -> 3' com PAM TGG)
  svg.appendChild(elSvg('path', {
    d: 'M24 66 L76 66 Q98 48 134 48 L240 48 Q254 48 264 66 L320 66',
    fill: 'none', stroke: 'var(--muted)', 'stroke-width': 2.2
  }));
  svg.appendChild(elSvg('text', { x: 15, y: 69, 'text-anchor': 'end', 'font-size': 9, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'"));
  svg.appendChild(elSvg('text', { x: 326, y: 69, 'font-size': 9, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "3'"));
  svg.appendChild(elSvg('text', { x: 142, y: 61, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Fita não-alvo'));

  // PAM NGG na fita não-alvo 5'-NGG-3'
  svg.appendChild(elSvg('rect', { x: 264, y: 55, width: 52, height: 20, rx: 5, fill: 'var(--base-t)' }));
  svg.appendChild(elSvg('text', { x: 290, y: 68.5, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#fff' }, 'PAM NGG'));

  // Fita alvo inferior (3' -> 5') pareada ao sgRNA (híbrido RNA:DNA)
  svg.appendChild(elSvg('path', {
    d: 'M24 98 L76 98 Q98 110 134 110 L240 110 Q254 110 264 98 L320 98',
    fill: 'none', stroke: 'var(--fg)', 'stroke-width': 2.2
  }));
  svg.appendChild(elSvg('text', { x: 15, y: 102, 'text-anchor': 'end', 'font-size': 8.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "3'"));
  svg.appendChild(elSvg('text', { x: 326, y: 102, 'font-size': 8.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "5'"));

  // Pontes de hidrogênio verticais entre sgRNA e fita-alvo (híbrido RNA:DNA)
  for (let hx = 104; hx <= 236; hx += 12) {
    svg.appendChild(elSvg('line', {
      x1: hx, y1: 101, x2: hx, y2: 110,
      stroke: 'var(--base-a)', 'stroke-width': 1.2, 'stroke-dasharray': '2 2', opacity: 0.75
    }));
  }

  // sgRNA pareando na fita alvo complementar (20 nt + Seed 8 nt)
  svg.appendChild(elSvg('rect', { x: 96, y: 84, width: 146, height: 17, rx: 4, fill: 'rgba(37,99,235,0.20)', stroke: 'var(--base-a)', 'stroke-width': 1.4 }));
  svg.appendChild(elSvg('text', { x: 169, y: 95.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, "sgRNA 5'→3' · Seed (8nt)"));

  // Domínios catalíticos RuvC (pílula abaixo da borda Cas9 e acima da fita superior) e HNH (base) + linha de corte DSB -3 pb
  svg.appendChild(elSvg('line', { x1: 222, y1: 18, x2: 222, y2: 124, stroke: 'var(--danger)', 'stroke-width': 2, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('rect', { x: 204, y: 24, width: 36, height: 14, rx: 4, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 1 }));
  svg.appendChild(elSvg('text', { x: 222, y: 34, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--danger)' }, 'RuvC'));
  svg.appendChild(elSvg('polygon', { points: '217,40 227,40 222,48', fill: 'var(--danger)' }));
  svg.appendChild(elSvg('polygon', { points: '217,121 227,121 222,113', fill: 'var(--danger)' }));
  svg.appendChild(elSvg('rect', { x: 230, y: 112, width: 30, height: 12, rx: 3, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 0.8 }));
  svg.appendChild(elSvg('text', { x: 245, y: 121, 'text-anchor': 'middle', 'font-size': 7.3, 'font-weight': 700, fill: 'var(--danger)' }, 'HNH'));

  // Seta para desfecho
  svg.appendChild(elSvg('line', { x1: 378, y1: 74, x2: 406, y2: 74, stroke: 'var(--accent)', 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('polygon', { points: '406,69 416,74 406,79', fill: 'var(--accent)' }));

  // Caixa de Desfecho NHEJ ou HDR
  svg.appendChild(elSvg('rect', {
    x: 420, y: 30, width: 168, height: 88, rx: 10,
    fill: isHdr ? 'var(--success-soft)' : 'var(--danger-soft)',
    stroke: isHdr ? 'var(--success)' : 'var(--danger)',
    'stroke-width': 1.6
  }));
  svg.appendChild(elSvg('text', {
    x: 504, y: 52, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700,
    'font-family': 'IBM Plex Mono, monospace', fill: isHdr ? 'var(--success)' : 'var(--danger)'
  }, isHdr ? 'VIA HDR (PRECISA)' : 'VIA NHEJ (INDEL)'));
  svg.appendChild(elSvg('text', { x: 504, y: 74, 'text-anchor': 'middle', 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' },
    isHdr ? 'Molde doador → GAG (HbA)' : 'Deleção/Inserção aleatória'));
  svg.appendChild(elSvg('text', { x: 504, y: 94, 'text-anchor': 'middle', 'font-size': 8.8, fill: 'var(--muted)' },
    isHdr ? 'Correção pontual sem frameshift' : 'Frameshift → Knockout do gene'));

  svg.appendChild(elSvg('text', { x: 300, y: 148, 'text-anchor': 'middle', 'font-size': 9.1, fill: 'var(--muted)' },
    isHdr
      ? 'DSB = Quebra Dupla Fita (RuvC + HNH) · N em NGG = A, T, C ou G · HDR copia o molde doador exato.'
      : 'DSB = Quebra Dupla Fita (RuvC + HNH) · N em NGG = A, T, C ou G · NHEJ gera indels (desligamento gênico).'));

  host.appendChild(svg);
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

  const colW = Math.floor(568 / sc.items.length);

  sc.items.forEach((it, idx) => {
    const cx = 16 + idx * colW + colW / 2;
    svg.appendChild(elSvg('rect', { x: 20 + idx * colW, y: 34, width: colW - 8, height: 78, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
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
    svg.appendChild(elSvg('text', { x: cx, y: 88, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: 'currentColor' }, it.label));
    svg.appendChild(elSvg('text', { x: cx, y: 102, 'text-anchor': 'middle', 'font-size': 9.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, it.ratio));
  });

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
 * CAPÍTULO 8: CITOGENÉTICA & HEREDOGRAMAS (MEIOSE + SÍMBOLOS)
 * ═══════════════════════════════════════════════════════════════ */
export function renderAtlasCytogenSvg(host, mode = 'normal') {
  if (!host) return;
  host.textContent = '';

  const svg = elSvg('svg', { viewBox: '0 0 600 132', role: 'img', 'aria-label': `Segregação cromossômica ${mode}` });
  const configs = {
    normal: { title: 'MEIOSE NORMAL (DISJUNÇÃO CORRETA)', gametes: ['n', 'n', 'n', 'n'], color: 'var(--success)', note: '100% gametas euploides normais (23 cromossomos em humanos)' },
    m1: { title: 'NÃO-DISJUNÇÃO NA MEIOSE I (HOMÓLOGOS)', gametes: ['n+1', 'n+1', 'n−1', 'n−1'], color: 'var(--danger)', note: '100% gametas aneuploides (2 dissômicos + 2 nulissômicos)' },
    m2: { title: 'NÃO-DISJUNÇÃO NA MEIOSE II (CROMÁTIDES)', gametes: ['n', 'n', 'n+1', 'n−1'], color: 'var(--base-t)', note: '50% gametas normais + 25% dissômicos (n+1) + 25% nulissômicos (n−1)' }
  };
  const cfg = configs[mode] || configs.normal;

  svg.appendChild(elSvg('rect', { x: 10, y: 8, width: 580, height: 116, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 24, y: 26, 'font-size': 10, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: cfg.color }, cfg.title));

  // Célula 2n (com par de bastões cromossômicos desenhados) -> 4 gametas
  svg.appendChild(elSvg('circle', { cx: 66, cy: 62, r: 24, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 2 }));
  svg.appendChild(elSvg('rect', { x: 58, y: 46, width: 5, height: 14, rx: 2, fill: 'var(--accent)' }));
  svg.appendChild(elSvg('rect', { x: 69, y: 46, width: 5, height: 14, rx: 2, fill: 'var(--base-a)' }));
  svg.appendChild(elSvg('text', { x: 66, y: 74, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, '2n'));
  svg.appendChild(elSvg('line', { x1: 92, y1: 62, x2: 146, y2: 62, stroke: cfg.color, 'stroke-width': 2 }));
  svg.appendChild(elSvg('polygon', { points: '146,57 156,62 146,67', fill: cfg.color }));

  cfg.gametes.forEach((g, idx) => {
    const gx = 192 + idx * 95;
    const isAnom = g !== 'n';
    const isZero = g.includes('−');
    const stroke = isAnom ? cfg.color : 'var(--success)';
    svg.appendChild(elSvg('circle', {
      cx: gx, cy: 60, r: 24, fill: 'var(--surface)', stroke, 'stroke-width': 2,
      'stroke-dasharray': isZero ? '4 3' : ''
    }));
    // Bastões cromossômicos internos para leitura intuitiva (0, 1 ou 2 cópias)
    if (g === 'n') {
      svg.appendChild(elSvg('rect', { x: gx - 2.5, y: 44, width: 5, height: 13, rx: 2, fill: 'var(--success)' }));
    } else if (g.includes('+')) {
      svg.appendChild(elSvg('rect', { x: gx - 7, y: 44, width: 5, height: 13, rx: 2, fill: stroke }));
      svg.appendChild(elSvg('rect', { x: gx + 2, y: 44, width: 5, height: 13, rx: 2, fill: stroke }));
    } else {
      svg.appendChild(elSvg('rect', { x: gx - 2.5, y: 44, width: 5, height: 13, rx: 2, fill: 'none', stroke: 'var(--muted)', 'stroke-dasharray': '2 2' }));
    }
    svg.appendChild(elSvg('text', { x: gx, y: 72, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: stroke }, g));
  });

  svg.appendChild(elSvg('text', { x: 300, y: 110, 'text-anchor': 'middle', 'font-size': 9.2, fill: 'var(--muted)' }, cfg.note));
  host.appendChild(svg);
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
    title: '1. Replicação Semiconservativa (DNA ⇄ DNA)',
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
    summary: 'No citoplasma, o ribossomo decodifica cada trinca (códon) do RNAm via anticódon do tRNA e catalisa ligações peptídicas formando a proteína funcional enovelada.',
    ctaLabel: 'Abrir Simulador de Tradução →'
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
    viewBox: '0 0 740 310',
    class: 'dogma-atlas-svg',
    role: 'group',
    'aria-label': isCell
      ? 'Esquema celular do Dogma Central: Núcleo, Poro Nuclear e Citoplasma'
      : 'Esquema do Dogma Central da Biologia Molecular: Replicação, Transcrição, Transcrição Reversa e Tradução'
  });

  const drawMiniHelix = (x0, y0, len, amp, cycles) => {
    const g = elSvg('g');
    const step = 4;
    let d1 = '';
    let d2 = '';
    const baseClrs = ['var(--base-a)', 'var(--base-t)', 'var(--base-c)', 'var(--base-g)'];
    for (let dx = 0; dx <= len; dx += step) {
      const ang = (dx / len) * Math.PI * 2 * cycles;
      const y1 = y0 - amp * Math.cos(ang);
      const y2 = y0 - amp * Math.cos(ang + 2.38);
      d1 += `${dx === 0 ? 'M' : 'L'} ${(x0 + dx).toFixed(1)} ${y1.toFixed(1)} `;
      d2 += `${dx === 0 ? 'M' : 'L'} ${(x0 + dx).toFixed(1)} ${y2.toFixed(1)} `;
      if (dx > 4 && dx < len - 4 && dx % 12 === 0) {
        const bi = (dx / 12) % 4;
        const ym = (y1 + y2) / 2;
        g.appendChild(elSvg('line', { x1: x0 + dx, y1: y1, x2: x0 + dx, y2: ym, stroke: baseClrs[bi], 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
        g.appendChild(elSvg('line', { x1: x0 + dx, y1: ym, x2: x0 + dx, y2: y2, stroke: baseClrs[(bi + 1) % 4], 'stroke-width': 2.6, 'stroke-linecap': 'round' }));
      }
    }
    g.appendChild(elSvg('path', { d: d1, fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
    g.appendChild(elSvg('path', { d: d2, fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.4, 'stroke-linecap': 'round' }));
    return g;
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
      'stroke-width': isSel ? 2.4 : 1.4
    }));
    g.appendChild(elSvg('text', {
      x: x + w / 2, y: y + 18, 'text-anchor': 'middle',
      'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace',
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

  // Gradientes 3D editoriais alinhados aos 3 estúdios (Replicação, Transcrição e Tradução)
  const dogmaDefs = elSvg('defs');
  const mkGrad = (id, c1, c2) => {
    const lg = elSvg('linearGradient', { id, x1: '0%', y1: '0%', x2: '0%', y2: '100%' });
    lg.appendChild(elSvg('stop', { offset: '0%', 'stop-color': c1, 'stop-opacity': 0.34 }));
    lg.appendChild(elSvg('stop', { offset: '100%', 'stop-color': c2, 'stop-opacity': 0.08 }));
    return lg;
  };
  dogmaDefs.append(
    mkGrad('dogma-grad-pol', 'var(--enz-topo)', 'var(--base-u)'),
    mkGrad('dogma-grad-ribo60', 'var(--accent)', 'var(--accent)'),
    mkGrad('dogma-grad-ribo40', 'var(--strand-lead)', 'var(--strand-lead)')
  );
  svg.appendChild(dogmaDefs);

  if (!isCell) {
    // 1. Replicação (DNA ⇄ DNA)
    const gRepl = makeHitCard('replication', 16, 14, 212, 274, '1. REPLICAÇÃO (DNA ⇄ DNA)', 'var(--strand-lead)');
    gRepl.appendChild(elSvg('path', {
      d: 'M 92 46 C 38 46, 32 106, 82 112',
      fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 2.6, 'stroke-dasharray': '5 3',
      class: 'dogma-flow-dash'
    }));
    gRepl.appendChild(elSvg('polygon', { points: '80,106 92,113 79,118', fill: 'var(--strand-lead)' }));
    gRepl.appendChild(drawMiniHelix(42, 78, 162, 16, 2.5));
    gRepl.appendChild(elSvg('path', { d: 'M 32 186 H 70 C 90 156, 152 156, 172 186 H 212', fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.4 }));
    gRepl.appendChild(elSvg('path', { d: 'M 32 196 H 70 C 90 226, 152 226, 172 196 H 212', fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.4 }));
    gRepl.appendChild(elSvg('path', { d: 'M 82 174 C 102 164, 138 164, 158 174', fill: 'none', stroke: 'var(--strand-lag)', 'stroke-width': 3.2, 'stroke-dasharray': '8 3' }));
    gRepl.appendChild(elSvg('path', { d: 'M 82 208 C 102 218, 138 218, 158 208', fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 3.2 }));
    gRepl.appendChild(elSvg('rect', { x: 103, y: 158, width: 38, height: 18, rx: 6, fill: 'color-mix(in srgb, var(--strand-lag) 24%, var(--surface))', stroke: 'var(--strand-lag)', 'stroke-width': 1.6 }));
    gRepl.appendChild(elSvg('rect', { x: 103, y: 206, width: 38, height: 18, rx: 6, fill: 'color-mix(in srgb, var(--strand-lead) 24%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.6 }));
    gRepl.appendChild(elSvg('text', { x: 122, y: 170, 'text-anchor': 'middle', 'font-size': 7.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lag)' }, 'Pol δ/III'));
    gRepl.appendChild(elSvg('text', { x: 122, y: 218, 'text-anchor': 'middle', 'font-size': 7.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Pol ε/III'));
    gRepl.appendChild(elSvg('text', { x: 122, y: 254, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, '2 Duplas-Hélices Filhas'));
    gRepl.appendChild(elSvg('text', { x: 122, y: 270, 'text-anchor': 'middle', 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Semiconservativa'));
    svg.appendChild(gRepl);

    // Seta 1 -> 2
    svg.appendChild(elSvg('path', { d: 'M 232 128 H 260', stroke: 'var(--accent)', 'stroke-width': 3, class: 'dogma-flow-dash', 'stroke-dasharray': '6 3' }));
    svg.appendChild(elSvg('polygon', { points: '256,122 266,128 256,134', fill: 'var(--accent)' }));

    // 2. Transcrição & Splicing (DNA -> RNA)
    const gTx = makeHitCard('transcription', 268, 14, 212, 224, '2. TRANSCRIÇÃO (DNA → RNA)', 'var(--base-u)');
    gTx.appendChild(elSvg('path', { d: 'M 282 96 H 322 C 342 68, 402 68, 422 96 H 464', fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.4 }));
    gTx.appendChild(elSvg('path', { d: 'M 282 106 H 322 C 342 134, 402 134, 422 106 H 464', fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.4 }));
    // Silhueta bilobada 3D da RNA Pol II (combinando com Estúdio de Transcrição)
    gTx.appendChild(elSvg('path', {
      d: 'M 334 101 C 334 68, 362 62, 380 71 C 398 62, 426 68, 426 101 C 426 134, 398 139, 380 130 C 362 139, 334 134, 334 101 Z',
      fill: 'url(#dogma-grad-pol)', stroke: 'var(--enz-topo)', 'stroke-width': 2
    }));
    gTx.appendChild(elSvg('text', { x: 380, y: 86, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-topo)' }, 'RNA Pol II'));
    gTx.appendChild(elSvg('path', { d: 'M 298 154 Q 330 132, 354 112 H 402', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.8, 'stroke-linecap': 'round' }));
    gTx.appendChild(elSvg('text', { x: 296, y: 168, 'font-size': 8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, "5' Cap · pré-RNAm"));
    gTx.appendChild(elSvg('rect', { x: 286, y: 186, width: 46, height: 18, rx: 5, fill: 'color-mix(in srgb, var(--strand-lead) 22%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('rect', { x: 338, y: 186, width: 46, height: 18, rx: 5, fill: 'color-mix(in srgb, var(--strand-lead) 22%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('rect', { x: 390, y: 186, width: 68, height: 18, rx: 9, fill: 'color-mix(in srgb, var(--enz-lig) 22%, var(--surface))', stroke: 'var(--enz-lig)', 'stroke-width': 1.5 }));
    gTx.appendChild(elSvg('text', { x: 309, y: 198, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Éxon 1'));
    gTx.appendChild(elSvg('text', { x: 361, y: 198, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Éxon 2'));
    gTx.appendChild(elSvg('text', { x: 424, y: 198, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)' }, "Poli-A 3'"));
    gTx.appendChild(elSvg('text', { x: 374, y: 224, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Splicing (GU·A·AG) → Maduro'));
    svg.appendChild(gTx);

    // Transcrição Reversa
    const gRev = makeHitCard('reverse', 268, 246, 212, 42, '↺ TRANSCRIÇÃO REVERSA (RNA → DNA)', 'var(--enz-hel)');
    gRev.appendChild(elSvg('text', { x: 374, y: 277, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Transcriptase Reversa · Telomerase'));
    svg.appendChild(gRev);

    // Seta 2 -> 3
    svg.appendChild(elSvg('path', { d: 'M 484 128 H 512', stroke: 'var(--accent)', 'stroke-width': 3, class: 'dogma-flow-dash', 'stroke-dasharray': '6 3' }));
    svg.appendChild(elSvg('polygon', { points: '508,122 518,128 508,134', fill: 'var(--accent)' }));

    // 3. Tradução (RNA -> Proteína)
    const drawCloverleafTrna = (parent, cx, topY, mrnaY, labelX) => {
      const stemTop = topY + 6;
      const armY = topY + 18;
      const footY = mrnaY - 8;
      const pathD = [
        `M ${cx - 3.2} ${stemTop}`,
        `L ${cx - 3.2} ${armY - 5}`,
        `C ${cx - 13} ${armY - 9}, ${cx - 15} ${armY + 7}, ${cx - 4.5} ${armY + 4}`,
        `L ${cx - 4.5} ${footY - 4}`,
        `C ${cx - 8} ${footY + 2}, ${cx + 8} ${footY + 2}, ${cx + 4.5} ${footY - 4}`,
        `L ${cx + 4.5} ${armY + 4}`,
        `C ${cx + 15} ${armY + 7}, ${cx + 13} ${armY - 9}, ${cx + 3.2} ${armY - 5}`,
        `L ${cx + 3.2} ${stemTop}`,
        'Z'
      ].join(' ');
      parent.appendChild(elSvg('path', {
        d: pathD,
        fill: 'color-mix(in srgb, var(--base-t) 24%, var(--surface))',
        stroke: 'var(--base-t)',
        'stroke-width': 1.6,
        'stroke-linejoin': 'round'
      }));
      // 3 bases do anticódon encaixando no códon do mRNA
      [-4.2, 0, 4.2].forEach((dx, bi) => {
        const clr = ['var(--base-a)', 'var(--base-u)', 'var(--base-g)'][bi];
        parent.appendChild(elSvg('rect', {
          x: (cx + dx - 1.5).toFixed(1),
          y: (footY - 0.5).toFixed(1),
          width: 3,
          height: 4.5,
          rx: 1,
          fill: clr
        }));
        parent.appendChild(elSvg('circle', {
          cx: (cx + dx).toFixed(1),
          cy: (mrnaY - 2.3).toFixed(1),
          r: 0.9,
          fill: 'var(--muted)'
        }));
      });
      // Aminoácido ligado na extremidade aceptora 3'-CCA
      parent.appendChild(elSvg('circle', { cx, cy: topY, r: 6, fill: 'var(--base-t)', stroke: 'var(--surface)', 'stroke-width': 1.4 }));
      parent.appendChild(elSvg('circle', { cx: cx - 1.8, cy: topY - 1.8, r: 1.6, fill: '#fff', opacity: 0.55 }));
      parent.appendChild(elSvg('text', {
        x: labelX, y: topY - 4, 'font-size': 7.6, 'font-weight': 700,
        'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)'
      }, 'tRNA'));
    };

    const gTr = makeHitCard('translation', 520, 14, 204, 274, '3. TRADUÇÃO (RNA → PROTEÍNA)', 'var(--accent)');
    gTr.appendChild(elSvg('path', { d: 'M 556 178 C 552 126, 594 108, 622 108 C 650 108, 690 126, 686 178 Z', fill: 'url(#dogma-grad-ribo60)', stroke: 'var(--accent)', 'stroke-width': 2 }));
    gTr.appendChild(elSvg('rect', { x: 562, y: 196, width: 118, height: 26, rx: 13, fill: 'url(#dogma-grad-ribo40)', stroke: 'var(--strand-lead)', 'stroke-width': 1.8 }));
    gTr.appendChild(elSvg('line', { x1: 534, y1: 188, x2: 710, y2: 188, stroke: 'var(--base-u)', 'stroke-width': 4, 'stroke-linecap': 'round' }));
    gTr.appendChild(elSvg('text', { x: 621, y: 212, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Ribossomo 80S/70S'));
    drawCloverleafTrna(gTr, 639, 136, 188, 678);
    const aaPts = [[616, 114, 'var(--base-a)'], [602, 96, 'var(--base-t)'], [588, 84, 'var(--accent)'], [574, 72, 'var(--base-g)'], [590, 56, 'var(--base-c)'], [610, 52, 'var(--base-a)'], [628, 60, 'var(--base-t)']];
    let pLine = '';
    aaPts.forEach(([ax, ay], idx) => { pLine += `${idx === 0 ? 'M' : 'L'} ${ax} ${ay} `; });
    gTr.appendChild(elSvg('path', { d: pLine, fill: 'none', stroke: 'var(--text)', 'stroke-width': 2 }));
    aaPts.forEach(([ax, ay, clr]) => {
      gTr.appendChild(elSvg('circle', { cx: ax, cy: ay, r: 7, fill: clr, stroke: 'var(--surface)', 'stroke-width': 1.4 }));
    });
    gTr.appendChild(elSvg('text', { x: 668, y: 62, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Proteína'));
    gTr.appendChild(elSvg('text', { x: 621, y: 254, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Códons → Aminoácidos'));
    gTr.appendChild(elSvg('text', { x: 621, y: 270, 'text-anchor': 'middle', 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'N-terminal → C-terminal'));
    svg.appendChild(gTr);
  } else {
    // Visão Celular Compartimentada: Núcleo -> Poro Nuclear -> Citoplasma
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 724, height: 294, rx: 16, fill: 'color-mix(in srgb, var(--accent) 5%, var(--bg))', stroke: 'var(--border)', 'stroke-width': 1.4 }));
    svg.appendChild(elSvg('text', { x: 714, y: 28, 'text-anchor': 'end', 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'CITOPLASMA'));

    svg.appendChild(elSvg('path', {
      d: 'M 14 14 H 286 C 344 14, 366 78, 366 130 H 352 C 352 84, 332 28, 280 28 H 14 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 14%, var(--surface))', stroke: 'var(--enz-hel)', 'stroke-width': 2
    }));
    svg.appendChild(elSvg('path', {
      d: 'M 14 296 H 286 C 344 296, 366 232, 366 184 H 352 C 352 226, 332 282, 280 282 H 14 Z',
      fill: 'color-mix(in srgb, var(--enz-hel) 14%, var(--surface))', stroke: 'var(--enz-hel)', 'stroke-width': 2
    }));
    svg.appendChild(elSvg('rect', { x: 14, y: 28, width: 336, height: 254, rx: 10, fill: 'color-mix(in srgb, var(--enz-hel) 7%, var(--surface))', opacity: 0.55 }));
    svg.appendChild(elSvg('text', { x: 28, y: 46, 'font-size': 9.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'NÚCLEO CELULAR'));
    svg.appendChild(elSvg('text', { x: 359, y: 122, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'Poro'));
    svg.appendChild(elSvg('text', { x: 359, y: 198, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-hel)' }, 'Nuclear'));

    const gNucRepl = makeHitCard('replication', 28, 58, 290, 82, 'REPLICAÇÃO (DNA ⇄ DNA)', 'var(--strand-lead)');
    gNucRepl.appendChild(drawMiniHelix(44, 106, 256, 15, 3.5));
    svg.appendChild(gNucRepl);

    const gNucTx = makeHitCard('transcription', 28, 154, 290, 118, "TRANSCRIÇÃO & SPLICING (Cap 5' · Poli-A)", 'var(--base-u)');
    gNucTx.appendChild(elSvg('path', { d: 'M 42 204 H 96 C 118 180, 178 180, 200 204 H 302', fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 3.2 }));
    gNucTx.appendChild(elSvg('path', { d: 'M 42 214 H 96 C 118 238, 178 238, 200 214 H 302', fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 3.2 }));
    gNucTx.appendChild(elSvg('ellipse', { cx: 150, cy: 209, rx: 38, ry: 24, fill: 'color-mix(in srgb, var(--enz-topo) 20%, var(--surface))', stroke: 'var(--enz-topo)', 'stroke-width': 1.8 }));
    gNucTx.appendChild(elSvg('text', { x: 150, y: 212, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--enz-topo)' }, 'RNA Pol II'));
    gNucTx.appendChild(elSvg('path', { d: 'M 150 222 Q 210 250, 294 246', fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.8, 'stroke-linecap': 'round' }));
    gNucTx.appendChild(elSvg('text', { x: 220, y: 263, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'pré-RNAm → RNAm maduro'));
    svg.appendChild(gNucTx);

    svg.appendChild(elSvg('path', {
      d: 'M 322 206 C 348 190, 366 158, 424 158',
      fill: 'none', stroke: 'var(--base-u)', 'stroke-width': 3.6, 'stroke-dasharray': '7 3',
      class: 'dogma-flow-dash'
    }));
    svg.appendChild(elSvg('polygon', { points: '420,152 432,158 420,164', fill: 'var(--base-u)' }));
    svg.appendChild(elSvg('text', { x: 394, y: 146, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'RNAm maduro'));

    const gCytTr = makeHitCard('translation', 436, 56, 276, 218, 'TRADUÇÃO NO RIBOSSOMO 80S', 'var(--accent)');
    gCytTr.appendChild(elSvg('path', { d: 'M 498 186 C 492 130, 540 112, 574 112 C 608 112, 654 130, 650 186 Z', fill: 'color-mix(in srgb, var(--accent) 18%, var(--surface))', stroke: 'var(--accent)', 'stroke-width': 2 }));
    gCytTr.appendChild(elSvg('rect', { x: 506, y: 204, width: 136, height: 28, rx: 14, fill: 'color-mix(in srgb, var(--strand-lead) 16%, var(--surface))', stroke: 'var(--strand-lead)', 'stroke-width': 1.8 }));
    gCytTr.appendChild(elSvg('line', { x1: 454, y1: 196, x2: 694, y2: 196, stroke: 'var(--base-u)', 'stroke-width': 4, 'stroke-linecap': 'round' }));
    gCytTr.appendChild(elSvg('text', { x: 574, y: 221, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--strand-lead)' }, 'Subunidades 60S + 40S'));
    // tRNA em trevo encaixado no mRNA (visão celular)
    const cytCx = 606;
    const cytTopY = 136;
    const cytArmY = 154;
    const cytFootY = 188;
    gCytTr.appendChild(elSvg('path', {
      d: `M ${cytCx - 3.4} ${cytTopY + 6} L ${cytCx - 3.4} ${cytArmY - 5} C ${cytCx - 14} ${cytArmY - 9}, ${cytCx - 16} ${cytArmY + 7}, ${cytCx - 4.8} ${cytArmY + 4} L ${cytCx - 4.8} ${cytFootY - 4} C ${cytCx - 8.5} ${cytFootY + 2}, ${cytCx + 8.5} ${cytFootY + 2}, ${cytCx + 4.8} ${cytFootY - 4} L ${cytCx + 4.8} ${cytArmY + 4} C ${cytCx + 16} ${cytArmY + 7}, ${cytCx + 14} ${cytArmY - 9}, ${cytCx + 3.4} ${cytArmY - 5} L ${cytCx + 3.4} ${cytTopY + 6} Z`,
      fill: 'color-mix(in srgb, var(--base-t) 24%, var(--surface))', stroke: 'var(--base-t)', 'stroke-width': 1.6, 'stroke-linejoin': 'round'
    }));
    [-4.2, 0, 4.2].forEach((dx, bi) => {
      gCytTr.appendChild(elSvg('rect', { x: (cytCx + dx - 1.5).toFixed(1), y: (cytFootY - 0.5).toFixed(1), width: 3, height: 4.5, rx: 1, fill: ['var(--base-a)', 'var(--base-u)', 'var(--base-g)'][bi] }));
    });
    gCytTr.appendChild(elSvg('circle', { cx: cytCx, cy: cytTopY, r: 6, fill: 'var(--base-t)', stroke: 'var(--surface)', 'stroke-width': 1.4 }));
    gCytTr.appendChild(elSvg('circle', { cx: cytCx - 1.8, cy: cytTopY - 1.8, r: 1.6, fill: '#fff', opacity: 0.55 }));
    gCytTr.appendChild(elSvg('text', { x: 650, y: 144, 'font-size': 8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-t)' }, 'tRNA'));
    const pBeads = [[564, 120, 'var(--base-a)'], [546, 108, 'var(--base-t)'], [530, 96, 'var(--accent)'], [548, 86, 'var(--base-g)'], [568, 86, 'var(--base-c)'], [588, 92, 'var(--base-a)'], [608, 88, 'var(--accent)']];
    pBeads.forEach(([bx, by, clr], idx) => {
      if (idx > 0) {
        gCytTr.appendChild(elSvg('line', { x1: pBeads[idx - 1][0], y1: pBeads[idx - 1][1], x2: bx, y2: by, stroke: 'var(--text)', 'stroke-width': 2 }));
      }
      gCytTr.appendChild(elSvg('circle', { cx: bx, cy: by, r: 6.5, fill: clr, stroke: 'var(--surface)', 'stroke-width': 1.5 }));
    });
    gCytTr.appendChild(elSvg('text', { x: 654, y: 92, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Proteína'));
    gCytTr.appendChild(elSvg('text', { x: 574, y: 256, 'text-anchor': 'middle', 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Enovelamento co-traducional no citosol'));
    svg.appendChild(gCytTr);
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

