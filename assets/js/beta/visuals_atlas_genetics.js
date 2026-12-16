/**
 * assets/js/beta/visuals_atlas_genetics.js
 * Ilustrações SVG interativas de Genética & Genômica do Atlas Vivo (Caps. 6 a 11):
 * CRISPR/Cas, Mendel, PopGen (HW), Citogenética/Meiose 3D, Heredogramas, Regulação/NMD e Genômica Clínica.
 */

import { renderPedigreeSvg, PEDIGREE_PATTERNS } from './labs_extra.js';
import { GROOVE_OFFSET, emitHelixRibbon } from './dna_glyphs.js';
import { build3dDefs, emit3dSphere, emit3dCapsule, emit3dEnzymeBlob } from './svg_3d_defs.js';

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function getAtlasLayer() {
  return (typeof document !== 'undefined' && document.body?.getAttribute('data-layer')) || 'intermediate';
}

import { elSvg } from './core/svg_export.js';
export { elSvg };

export function appendMarkupGroup(svg, markup = '') {
  if (!markup) return null;
  const g = elSvg('g');
  g.innerHTML = markup;
  svg.appendChild(g);
  return g;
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
  const isBasic = getAtlasLayer() === 'basic';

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
    helixLeft.push({ x: hx, yTop: 109 + Math.sin(ph) * 9, yBot: 109 + Math.sin(ph + GROOVE_OFFSET) * 9, dTop: Math.cos(ph), dBot: Math.cos(ph + GROOVE_OFFSET) });
  }
  for (let hx = 340; hx <= 404; hx += 8) {
    const ph = ((hx - 340) / 64) * Math.PI * 2;
    helixRight.push({ x: hx, yTop: 109 + Math.sin(ph) * 9, yBot: 109 + Math.sin(ph + GROOVE_OFFSET) * 9, dTop: Math.cos(ph), dBot: Math.cos(ph + GROOVE_OFFSET) });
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
  if (!isBasic) {
    svg.appendChild(elSvg('text', { x: 110, y: 173, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)', opacity: 0.85 }, 'Lóbulo REC'));
    svg.appendChild(elSvg('text', { x: 374, y: 173, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)', opacity: 0.85 }, 'Lóbulo NUC'));
  }

  // Fitas de DNA internas (x=92..340 — nunca sobrepõem os braços 3D flanqueadores!)
  const bubbleOpen = stg >= 2;
  const topD = bubbleOpen
    ? 'M 92 103 Q 114 72 152 72 H 284 Q 312 72 340 103'
    : 'M 92 103 H 340';
  const botD = bubbleOpen
    ? 'M 92 115 Q 114 142 152 142 H 284 Q 312 142 340 115'
    : 'M 92 115 H 340';

  svg.appendChild(elSvg('path', { d: topD, fill: 'none', stroke: 'var(--tpl-top)', 'stroke-width': 2.6 }));
  svg.appendChild(elSvg('path', { d: botD, fill: 'none', stroke: 'var(--tpl-bot)', 'stroke-width': 2.6 }));
  svg.appendChild(elSvg('text', { x: 20, y: 99, 'text-anchor': 'end', 'font-size': 8.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "5'"));
  svg.appendChild(elSvg('text', { x: 408, y: 99, 'font-size': 8.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, "3'"));
  svg.appendChild(elSvg('text', { x: 20, y: 124, 'text-anchor': 'end', 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "3'"));
  svg.appendChild(elSvg('text', { x: 408, y: 124, 'font-size': 8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, "5'"));

  // Destaque PAM (5' no Cas12a em x=86 fora da hélice esquerda; 3' no Cas9 / Base Editor em x=322)
  const pamX = edMeta.pamAt5 ? 86 : 322;
  svg.appendChild(elSvg('rect', {
    x: pamX, y: 84, width: 64, height: 24, rx: 6,
    fill: stg === 1 ? 'var(--base-t)' : 'color-mix(in srgb, var(--base-t) 85%, var(--surface))',
    stroke: stg === 1 ? 'var(--fg)' : 'none', 'stroke-width': stg === 1 ? 1.8 : 0
  }));
  svg.appendChild(elSvg('text', { x: pamX + 32, y: 99.5, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--on-base-t)' }, edMeta.pam));

  if (stg === 1) {
    svg.appendChild(elSvg('text', { x: 214, y: 146, 'text-anchor': 'middle', 'font-size': 8.6, 'font-weight': 700, fill: 'var(--base-t)' },
      `Escaneamento PAM: sem ${edMeta.pam}, o complexo não abre a dupla-hélice!`));
  }

  // Estágio >= 2: R-loop com sgRNA (Cas9/BE) ou crRNA (Cas12a) + região Seed (8 nt) + pontes de H
  if (stg >= 2) {
    for (let hx = 148; hx <= 290; hx += 12) {
      svg.appendChild(elSvg('line', {
        x1: hx, y1: 124, x2: hx, y2: 141,
        stroke: 'var(--base-a)', 'stroke-width': 1.4, 'stroke-dasharray': '2 2'
      }));
    }
    svg.appendChild(elSvg('rect', { x: 142, y: 108, width: 158, height: 19, rx: 5, fill: 'color-mix(in srgb, var(--base-a) 20%, var(--surface))', stroke: 'var(--base-a)', 'stroke-width': 1.5 }));
    const seedX = edMeta.pamAt5 ? 144 : 240;
    svg.appendChild(elSvg('rect', { x: seedX, y: 109, width: 58, height: 17, rx: 4, fill: 'color-mix(in srgb, var(--base-a) 28%, var(--surface))' }));
    svg.appendChild(elSvg('text', { x: seedX + 29, y: 120.5, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-a)' }, 'Seed 8nt'));
    const guideLbl = ed === 'cas12a' ? "crRNA 5'→3'" : (isBasic ? "RNA Guia" : "sgRNA 5'→3'");
    svg.appendChild(elSvg('text', { x: edMeta.pamAt5 ? 250 : 192, y: 120.5, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--text)' }, guideLbl));
  }

  // Estágio >= 3: Clivagem (RuvC/HNH, escalonada Cas12a, ou Desaminase topo + Nick HNH molde inferior)
  if (stg >= 3) {
    if (ed === 'base') {
      svg.appendChild(elSvg('ellipse', { cx: 194, cy: 72, rx: 42, ry: 12, fill: 'color-mix(in srgb, var(--base-u) 24%, var(--surface))', stroke: 'var(--base-u)', 'stroke-width': 1.6 }));
      svg.appendChild(elSvg('text', { x: 194, y: 75, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 800, fill: 'var(--base-u)' }, 'Desaminase'));
      // nCas9(D10A): RuvC inativo no topo; HNH ativo faz nick APENAS na fita molde INFERIOR (y=142)!
      svg.appendChild(elSvg('line', { x1: 286, y1: 134, x2: 286, y2: 150, stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('rect', { x: 222, y: 150, width: 126, height: 15, rx: 5, fill: 'var(--surface)', stroke: 'var(--base-u)', 'stroke-width': 1.1 }));
      svg.appendChild(elSvg('text', { x: 285, y: 160.2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--base-u)' }, '✂ Nick HNH (fita molde)'));
    } else if (ed === 'cas12a') {
      svg.appendChild(elSvg('path', { d: 'M 270 66 V 98 H 294 V 150', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '4 2' }));
      svg.appendChild(elSvg('rect', { x: 230, y: 150, width: 102, height: 15, rx: 4, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 1 }));
      svg.appendChild(elSvg('text', { x: 281, y: 160.2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, "RuvC 5' overhang"));
    } else {
      svg.appendChild(elSvg('line', { x1: 304, y1: 60, x2: 304, y2: 154, stroke: 'var(--danger)', 'stroke-width': 2.2, 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('rect', { x: 284, y: 50, width: 40, height: 14, rx: 4, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 1 }));
      svg.appendChild(elSvg('text', { x: 304, y: 60, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, 'RuvC'));
      svg.appendChild(elSvg('rect', { x: 284, y: 150, width: 40, height: 14, rx: 4, fill: 'var(--surface)', stroke: 'var(--danger)', 'stroke-width': 1 }));
      svg.appendChild(elSvg('text', { x: 304, y: 160, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, 'HNH'));
    }
    svg.appendChild(elSvg('text', { x: 214, y: 185, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 700, fill: 'var(--danger)' }, `${edMeta.cutLabel} · ${edMeta.cutDesc}`));
  }

  // Seta e Caixa de Desfecho NHEJ / HDR / Base Editor com miniatura visual de reparo DNA
  const outOpacity = stg === 4 ? 1 : 0.42;
  svg.appendChild(elSvg('line', { x1: 420, y1: 106, x2: 454, y2: 106, stroke: 'var(--accent)', 'stroke-width': 2.4, opacity: outOpacity }));
  svg.appendChild(elSvg('polygon', { points: '452,100 464,106 452,112', fill: 'var(--accent)', opacity: outOpacity }));

  const outStroke = ed === 'base' ? 'var(--base-u)' : (isHdr ? 'var(--success)' : 'var(--danger)');
  const outFill = ed === 'base' ? 'color-mix(in srgb, var(--base-u) 12%, var(--surface))' : (isHdr ? 'var(--success-soft)' : 'var(--danger-soft)');
  const gOut = elSvg('g', { opacity: outOpacity });
  gOut.appendChild(elSvg('rect', { x: 468, y: 46, width: 176, height: 120, rx: 12, fill: outFill, stroke: outStroke, 'stroke-width': 1.8 }));
  gOut.appendChild(elSvg('text', { x: 556, y: 66, 'text-anchor': 'middle', 'font-size': 9.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: outStroke },
    ed === 'base' ? 'BASE EDITING' : (isHdr ? 'VIA HDR (PRECISA)' : 'VIA NHEJ (INDEL)')));
  // Miniatura visual do DNA reparado dentro do card
  if (ed === 'base') {
    gOut.appendChild(elSvg('line', { x1: 484, y1: 84, x2: 628, y2: 84, stroke: 'var(--tpl-top)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('line', { x1: 484, y1: 100, x2: 628, y2: 100, stroke: 'var(--tpl-bot)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('rect', { x: 536, y: 76, width: 40, height: 32, rx: 5, fill: 'var(--base-u)', opacity: 0.22, stroke: 'var(--base-u)', 'stroke-width': 1.2 }));
    gOut.appendChild(elSvg('text', { x: 556, y: 95, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--base-u)' }, 'C·G→T·A'));
  } else if (isHdr) {
    gOut.appendChild(elSvg('line', { x1: 484, y1: 84, x2: 532, y2: 84, stroke: 'var(--tpl-top)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('line', { x1: 580, y1: 84, x2: 628, y2: 84, stroke: 'var(--tpl-top)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('line', { x1: 484, y1: 100, x2: 532, y2: 100, stroke: 'var(--tpl-bot)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('line', { x1: 580, y1: 100, x2: 628, y2: 100, stroke: 'var(--tpl-bot)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('rect', { x: 532, y: 78, width: 48, height: 28, rx: 5, fill: 'var(--success)', stroke: 'var(--surface)', 'stroke-width': 1.2 }));
    gOut.appendChild(elSvg('text', { x: 556, y: 95, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--on-success)' }, 'Molde ✓'));
  } else {
    gOut.appendChild(elSvg('path', { d: 'M 484 84 H 540 L 548 79 L 556 89 L 564 84 H 628', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('path', { d: 'M 484 100 H 540 L 548 95 L 556 105 L 564 100 H 628', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.4 }));
    gOut.appendChild(elSvg('text', { x: 556, y: 77, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, '−2 pb (Indel)'));
  }
  gOut.appendChild(elSvg('text', { x: 556, y: 124, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' },
    ed === 'base' ? 'Sem quebra dupla (DSB = 0)' : (isHdr ? 'Fase S/G2 · sem frameshift' : 'Frameshift → Knockout')));
  gOut.appendChild(elSvg('text', { x: 556, y: 152, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, fill: outStroke },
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

  const colW = Math.floor((mode === 'epistasis' ? 412 : 428) / sc.items.length);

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
  const boxX = mode === 'epistasis' ? 432 : 448;
  const boxW = mode === 'epistasis' ? 156 : 138;
  const boxCx = boxX + boxW / 2;
  svg.appendChild(elSvg('rect', { x: boxX, y: 34, width: boxW, height: 78, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  if (mode === 'epistasis') {
    svg.appendChild(elSvg('text', { x: boxCx, y: 47, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'ROTA EPISTÁTICA'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 60, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'currentColor' }, 'B/b → Melanina'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 70, 'text-anchor': 'middle', 'font-size': 7.0, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Preto (B_) · Choc. (bb)'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 83, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'ee → Bloqueia depósito'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 93, 'text-anchor': 'middle', 'font-size': 7.0, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'Labrador Amarelo (__ee)'));
    svg.appendChild(elSvg('text', { x: boxCx, y: 105, 'text-anchor': 'middle', 'font-size': 7.1, fill: 'var(--muted)' }, '9 B_E_ : 3 bbE_ : 4 __ee'));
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

