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
    viewBox: '0 0 420 112',
    role: 'img',
    'aria-label': `Esquema molecular ${isMut ? 'mutante' : 'normal'} para ${diseaseKey}`
  });

  if (diseaseKey === 'sickle') {
    // Lado esquerdo: Tetrâmero de Hemoglobina (4 subunidades)
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 196, height: 96, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 10, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'HbS (Val6 · Hidrofóbico)' : 'HbA (Glu6 · Solúvel)'));

    const centers = isMut
      ? [[46, 56], [68, 56], [104, 56], [126, 56], [162, 56]]
      : [[58, 52], [116, 60], [168, 50]];
    if (isMut) {
      svg.appendChild(elSvg('line', { x1: 32, y1: 56, x2: 176, y2: 56, stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '3 3' }));
    }
    centers.forEach(([cx, cy]) => {
      svg.appendChild(elSvg('circle', {
        cx, cy, r: 14,
        fill: isMut ? 'var(--danger-soft)' : 'var(--accent-soft)',
        stroke: isMut ? 'var(--danger)' : 'var(--accent)',
        'stroke-width': 2
      }));
      svg.appendChild(elSvg('text', {
        x: cx, y: cy + 3, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700,
        'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor'
      }, isMut ? 'HbS' : 'HbA'));
    });
    if (isMut) {
      svg.appendChild(elSvg('text', { x: 104, y: 92, 'text-anchor': 'middle', 'font-size': 9.5, fill: 'var(--danger)', 'font-weight': 600 }, 'Polimerização em fibra rígida'));
    } else {
      svg.appendChild(elSvg('text', { x: 104, y: 92, 'text-anchor': 'middle', 'font-size': 9.5, fill: 'var(--accent)', 'font-weight': 600 }, 'Tetrâmeros livres e solúveis'));
    }

    // Lado direito: Morfologia da Hemácia
    svg.appendChild(elSvg('rect', { x: 214, y: 8, width: 198, height: 96, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 224, y: 24, 'font-size': 10, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' }, 'ERITRÓCITO'));
    if (isMut) {
      svg.appendChild(elSvg('path', {
        d: 'M286 38 C272 56, 280 82, 314 86 C340 88, 356 76, 356 66 C342 74, 314 72, 304 54 C300 46, 294 40, 286 38 Z',
        fill: 'rgba(220,38,38,0.22)', stroke: 'var(--danger)', 'stroke-width': 2.2
      }));
      svg.appendChild(elSvg('text', { x: 313, y: 100, 'text-anchor': 'middle', 'font-size': 9, fill: 'var(--danger)', 'font-weight': 600 }, 'Foice rígida (vaso-oclusão)'));
    } else {
      svg.appendChild(elSvg('ellipse', { cx: 313, cy: 60, rx: 34, ry: 22, fill: 'rgba(220,38,38,0.16)', stroke: 'var(--danger)', 'stroke-width': 2 }));
      svg.appendChild(elSvg('ellipse', { cx: 313, cy: 60, rx: 16, ry: 8, fill: 'var(--bg)', stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-opacity': 0.55 }));
      svg.appendChild(elSvg('text', { x: 313, y: 98, 'text-anchor': 'middle', 'font-size': 9, fill: 'var(--accent)', 'font-weight': 600 }, 'Disco bicôncavo flexível'));
    }
  } else if (diseaseKey === 'thalassemia') {
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 404, height: 96, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 20, y: 25, 'font-size': 10, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'MUTAÇÃO NONSENSE (UAG PREMATURO · RECORTE 1–7)' : 'RECORTE N-TERMINAL β-GLOBINA (CÓDONS 1–7)'));

    // Trilho de RNAm + códons
    const codons = isMut ? ['AUG', 'GUG', 'CAC', 'CUG', 'ACU', 'UAG'] : ['AUG', 'GUG', 'CAC', 'CUG', 'ACU', 'CCU', 'GAG'];
    codons.forEach((c, idx) => {
      const x = 24 + idx * 52;
      const isStop = c === 'UAG';
      svg.appendChild(elSvg('rect', {
        x, y: 42, width: 44, height: 22, rx: 5,
        fill: isStop ? 'rgba(126,34,206,0.18)' : 'var(--surface)',
        stroke: isStop ? 'var(--base-u)' : 'var(--accent)',
        'stroke-width': isStop ? 2 : 1.3
      }));
      svg.appendChild(elSvg('text', {
        x: x + 22, y: 57, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700,
        'font-family': 'IBM Plex Mono, monospace', fill: isStop ? 'var(--base-u)' : 'currentColor'
      }, c));

      if (!isStop) {
        svg.appendChild(elSvg('circle', { cx: x + 22, cy: 82, r: 7, fill: 'var(--accent)' }));
        if (idx > 0) svg.appendChild(elSvg('line', { x1: x - 23, y1: 82, x2: x + 15, y2: 82, stroke: 'var(--accent)', 'stroke-width': 2 }));
      } else {
        svg.appendChild(elSvg('text', { x: x + 22, y: 85, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700, fill: 'var(--danger)' }, '✕ STOP'));
      }
    });
    svg.appendChild(elSvg('text', { x: 210, y: 100, 'text-anchor': 'middle', 'font-size': 9, fill: isMut ? 'var(--danger)' : 'var(--accent)', 'font-weight': 600 },
      isMut ? 'Cadeia truncada e degradada antes de completar o domínio heme' : 'Cadeia íntegra segue até o códon de parada fisiológico'));
  } else {
    // Fibrose Cística (CFTR)
    svg.appendChild(elSvg('rect', { x: 8, y: 8, width: 404, height: 96, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    // Bicamada lipídica
    svg.appendChild(elSvg('rect', { x: 20, y: 44, width: 380, height: 26, rx: 4, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 26, y: 24, 'font-size': 10, 'font-weight': 700, fill: 'var(--muted)', 'font-family': 'IBM Plex Mono, monospace' },
      isMut ? 'CANAL CFTR ΔF508 (RETIDO NO RE)' : 'CANAL CFTR NA MEMBRANA APICAL'));

    if (isMut) {
      svg.appendChild(elSvg('rect', { x: 185, y: 38, width: 48, height: 38, rx: 8, fill: 'rgba(220,38,38,0.16)', stroke: 'var(--danger)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      svg.appendChild(elSvg('text', { x: 209, y: 61, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: 'var(--danger)' }, '✕ Cl⁻'));
      svg.appendChild(elSvg('text', { x: 210, y: 94, 'text-anchor': 'middle', 'font-size': 9.5, fill: 'var(--danger)', 'font-weight': 600 }, 'Dobramento falho → degradação proteassômica (muco espesso)'));
    } else {
      svg.appendChild(elSvg('rect', { x: 180, y: 34, width: 18, height: 46, rx: 6, fill: 'var(--accent)' }));
      svg.appendChild(elSvg('rect', { x: 222, y: 34, width: 18, height: 46, rx: 6, fill: 'var(--accent)' }));
      svg.appendChild(elSvg('line', { x1: 210, y1: 24, x2: 210, y2: 86, stroke: 'var(--base-a)', 'stroke-width': 2.5, 'stroke-dasharray': '4 2' }));
      svg.appendChild(elSvg('text', { x: 210, y: 98, 'text-anchor': 'middle', 'font-size': 9.5, fill: 'var(--accent)', 'font-weight': 600 }, 'Transporte ativo de íons Cl⁻ hidrata o epitélio'));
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
    const atCount = Math.max(1, Math.round((2 * a / 100) * steps));

    for (let i = 0; i <= steps; i++) {
      const x = 32 + (i / steps) * 216;
      // Modulação sutil sugere sulco maior vs sulco menor em 3D
      const phase = (i / steps) * Math.PI * 2 + 0.18 * Math.sin((i / steps) * Math.PI * 2);
      const y1 = 62 + Math.sin(phase) * 32;
      const y2 = 62 - Math.sin(phase) * 32;
      pts1.push(`${x.toFixed(1)},${y1.toFixed(1)}`);
      pts2.push(`${x.toFixed(1)},${y2.toFixed(1)}`);

      if (i > 0 && i < steps) {
        const isAt = i <= atCount;
        // Degrau assimétrico 60% Purina (2 anéis) ↔ 40% Pirimidina (1 anel)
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

    // Fita traseira + halo de profundidade para cruzamento 3D da fita frontal
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--muted)', 'stroke-width': 2.8, opacity: 0.72, points: pts2.join(' ') }));
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--surface)', 'stroke-width': 5.6, 'stroke-linecap': 'round', points: pts1.join(' ') }));
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3.1, 'stroke-linecap': 'round', points: pts1.join(' ') }));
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
    role: 'img',
    'aria-label': 'Roda interativa do código genético (5\' para 3\')'
  });

  let activeCodon = 'AUG';

  const updateInspector = (codon) => {
    activeCodon = codon;
    const info = CODONS[codon];
    if (!detailHost || !info) return;
    detailHost.textContent = '';

    const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };
    const rnaComp = { A: 'U', U: 'A', C: 'G', G: 'C' };
    const dna = codon.split('').map(b => rnaToDna[b]).join('');
    const anti = codon.split('').map(b => rnaComp[b]).join('');

    const head = document.createElement('div');
    head.className = 'wheel-detail-head';
    const tag = document.createElement('span');
    tag.className = 'orf-frame-badge mono';
    tag.textContent = `5'-${codon}-3'`;
    const cls = document.createElement('span');
    cls.className = 'aa-card-type';
    cls.style.borderColor = aaColor(info);
    cls.style.color = aaColor(info);
    cls.textContent = info.type;
    head.append(tag, cls);

    const title = document.createElement('h3');
    title.style.margin = '8px 0 4px';
    const STOP_NAMES = { UAA: 'Ocre (UAA)', UAG: 'Âmbar (UAG)', UGA: 'Opala (UGA)' };
    title.textContent = info.abbr === 'STOP'
      ? `Códon de Parada · ${STOP_NAMES[codon] || info.name}`
      : `${info.name} (${info.abbr} · ${info.aa})`;

    const degBadge = document.createElement('div');
    degBadge.className = 'muted-text mono';
    degBadge.style.cssText = 'font-size:0.75rem; margin:0 0 8px;';
    const synCount = Object.values(CODONS).filter(v => v.abbr === info.abbr).length;
    degBadge.textContent = info.abbr === 'STOP'
      ? `Degenerescência: ${synCount} códons de terminação (Ocre/Âmbar/Opala)`
      : `Degenerescência: ${synCount} ${synCount === 1 ? 'códon único' : 'códons sinônimos'} para ${info.abbr}`;

    const imgWrap = document.createElement('div');
    if (info.abbr !== 'STOP') {
      imgWrap.className = 'wheel-detail-img';
      const img = document.createElement('img');
      img.src = `assets/images/aminoacids/${info.abbr}.png`;
      img.alt = `Estrutura 2D de ${info.name}`;
      imgWrap.appendChild(img);
    }

    const meta = document.createElement('div');
    meta.className = 'biochem-metrics';
    [
      ['DNA Molde', `3'-${dna}-5'`],
      ['Anticódon tRNA', `3'-${anti}-5'`],
      ['Massa Molar', info.abbr === 'STOP' ? 'Sinal' : `${info.mw} Da`],
      ['Hidropatia KD', info.abbr === 'STOP' ? 'Parada' : `${info.kd > 0 ? '+' : ''}${info.kd}`]
    ].forEach(([k, v]) => {
      const tile = document.createElement('div');
      tile.className = 'metric-tile';
      const sp = document.createElement('span');
      sp.textContent = k;
      const st = document.createElement('strong');
      st.className = 'mono';
      st.textContent = v;
      tile.append(sp, st);
      meta.appendChild(tile);
    });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'beta-btn-primary full-width';
    btn.innerHTML = `<i class="fas fa-external-link-alt" aria-hidden="true"></i> Enviar ${codon} para a Bancada`;
    btn.addEventListener('click', () => onSendCodon?.(codon));

    const hintNote = document.createElement('p');
    hintNote.className = 'muted-text';
    hintNote.style.cssText = 'font-size:0.75rem; margin:8px 0 0;';
    hintNote.textContent = codon === 'AUG'
      ? 'Será enviada uma fita iniciadora (AUG) pronta para traduzir na Bancada.'
      : `Ao enviar à Bancada, um códon iniciador AUG é anteposto (TAC + trinca) para que o ribossomo traduza ${info.abbr}.`;

    detailHost.append(head, title, degBadge);
    if (info.abbr !== 'STOP') detailHost.appendChild(imgWrap);
    detailHost.append(meta, btn, hintNote);

    svg.querySelectorAll('.wheel-sector').forEach((s) => {
      s.classList.toggle('is-active', s.dataset.codon === codon);
    });
    onActiveChange?.(codon, info);
  };

  // Anel 1 (Centro -> 1ª Base 5')
  WHEEL_BASES.forEach((b1, i1) => {
    const a1Start = i1 * 90;
    const a1End = a1Start + 90;
    const p1 = elSvg('path', {
      d: arcSectorPath(cx, cy, 34, 78, a1Start, a1End),
      fill: BASE_FILL[b1],
      'fill-opacity': 0.85,
      stroke: 'var(--surface)',
      'stroke-width': 2
    });
    svg.appendChild(p1);
    const l1Pos = polarToCartesian(cx, cy, 56, a1Start + 45);
    svg.appendChild(elSvg('text', {
      x: l1Pos.x.toFixed(1), y: (l1Pos.y + 5).toFixed(1),
      'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700,
      'font-family': 'IBM Plex Mono, monospace', fill: '#fff', 'pointer-events': 'none'
    }, b1));

    // Anel 2 (2ª Base)
    WHEEL_BASES.forEach((b2, i2) => {
      const a2Start = a1Start + i2 * 22.5;
      const a2End = a2Start + 22.5;
      svg.appendChild(elSvg('path', {
        d: arcSectorPath(cx, cy, 80, 122, a2Start, a2End),
        fill: BASE_FILL[b2],
        'fill-opacity': 0.72,
        stroke: 'var(--surface)',
        'stroke-width': 1.5
      }));
      const l2Pos = polarToCartesian(cx, cy, 101, a2Start + 11.25);
      svg.appendChild(elSvg('text', {
        x: l2Pos.x.toFixed(1), y: (l2Pos.y + 3.5).toFixed(1),
        'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700,
        'font-family': 'IBM Plex Mono, monospace', fill: '#fff', 'pointer-events': 'none'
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
          'fill-opacity': 0.24,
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

  // sgRNA pareando na fita alvo complementar (20 nt + Seed 8 nt)
  svg.appendChild(elSvg('rect', { x: 96, y: 84, width: 146, height: 17, rx: 4, fill: 'rgba(37,99,235,0.20)', stroke: 'var(--base-a)', 'stroke-width': 1.4 }));
  svg.appendChild(elSvg('text', { x: 169, y: 95.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, "sgRNA 5'→3' · Seed (8nt)"));

  // Domínios catalíticos RuvC (topo) e HNH (base) + linha de corte DSB -3 pb
  svg.appendChild(elSvg('line', { x1: 222, y1: 18, x2: 222, y2: 124, stroke: 'var(--danger)', 'stroke-width': 2, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('polygon', { points: '216,44 228,44 222,54', fill: 'var(--danger)' }));
  svg.appendChild(elSvg('text', { x: 230, y: 52, 'font-size': 7.5, 'font-weight': 700, fill: 'var(--danger)' }, 'RuvC'));
  svg.appendChild(elSvg('polygon', { points: '216,118 228,118 222,108', fill: 'var(--danger)' }));
  svg.appendChild(elSvg('text', { x: 230, y: 118, 'font-size': 7.5, 'font-weight': 700, fill: 'var(--danger)' }, 'HNH'));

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
    svg.appendChild(elSvg('rect', { x: 20 + idx * colW, y: 34, width: colW - 8, height: 76, rx: 10, fill: 'var(--bg)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('circle', { cx, cy: 58, r: 13, fill: it.color, opacity: 0.9, stroke: 'var(--border)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: cx, y: 86, 'text-anchor': 'middle', 'font-size': 10, 'font-weight': 700, fill: 'currentColor' }, it.label));
    svg.appendChild(elSvg('text', { x: cx, y: 100, 'text-anchor': 'middle', 'font-size': 9.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, it.ratio));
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

