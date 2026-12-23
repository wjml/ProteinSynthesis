/**
 * assets/js/beta/advanced_genomics_renderers.js
 * Renderizadores SVG 3D de Regulação Gênica & Genômica Clínica (Rodada 7E):
 * Operons lac/trp (merodiploide + TrpR), Reparo DNA dinâmico (5 vias), Epigenética 3D (UPD 2× + Dosagem MS-MLPA),
 * NMD (3'-UTR real + UPF1), Farmacogenética CPIC (Bateman PK + VKORC1 PD), VCF Pileup (indels + SB só ALT) e Trincas.
 */

import { build3dDefs, emit3dCapsule, emit3dEnzymeBlob, emit3dSphere } from './svg_3d_defs.js';
import { computeMultidoseBatemanSeries } from './clinical_triad_visuals.js';
import { elSvg } from './core/svg_export.js';

function makeStageSvg(viewBox, ariaLabel) {
  return elSvg('svg', {
    viewBox,
    role: 'img',
    'aria-label': ariaLabel,
    class: 'stage-svg-responsive'
  });
}

function appendMarkup(svg, markup) {
  if (!markup) return;
  const g = elSvg('g');
  g.innerHTML = markup;
  svg.appendChild(g);
}

/* ═══════════════════════════════════════════════════════════════
 * 1. OPERONS lac (MERODIPLOIDE F' + RNA POL) & trp (TrpR + 4 NÍVEIS)
 * ═══════════════════════════════════════════════════════════════ */
export function renderOperonsSvg(host, { lac, trp, trpMode, genotype = 'wt', lacPoeRevealed = true }) {
  if (!host) return;
  host.textContent = '';
  const isMero = genotype.startsWith('mero_');
  const viewH = isMero ? 326 : 292;
  const svg = makeStageSvg(`0 0 640 ${viewH}`, 'Diagrama estrutural 3D dos operons bacterianos lac e trp');
  const agDefs = elSvg('defs');
  agDefs.innerHTML = build3dDefs('ag3d');
  svg.appendChild(agDefs);
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: viewH - 8, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));

  const chipFill = (toneClr, active = true) => (active ? `color-mix(in srgb, ${toneClr} 24%, var(--surface))` : 'var(--surface)');

  // Bloco Superior: Operon lac
  svg.appendChild(elSvg('text', { x: 18, y: 22, 'font-size': 10.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    lacPoeRevealed ? `OPERON LAC · ${lac.stateLabel}` : 'OPERON LAC · Aguardando predição POE'));

  const opParts = [];
  const drawLacTrack = (yLine, tag, isOc, repBound, levelPct, capOn) => {
    opParts.push(`<line x1="20" y1="${yLine}" x2="618" y2="${yLine}" stroke="var(--muted)" stroke-width="3.2"/>`);
    if (tag) {
      opParts.push(`<text x="20" y="${yLine - 18}" font-size="7.5" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--accent)">${tag}</text>`);
    }
    const blocks = lacPoeRevealed ? [
      [22, 46, 'lacI', 'var(--base-u)', true],
      [74, 48, 'CAP', capOn ? 'var(--accent)' : 'var(--muted)', capOn],
      [128, 48, 'P', 'var(--strand-lead)', true],
      [182, 54, isOc ? 'Oᶜ (mut)' : 'O (Op.)', repBound ? 'var(--danger)' : 'var(--success)', true],
      [244, 118, 'lacZ (β-gal)', levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', levelPct >= 50],
      [368, 118, 'lacY (Perm.)', levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', levelPct >= 50],
      [492, 120, 'lacA (Trans.)', levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', levelPct >= 50]
    ] : [
      [22, 46, 'lacI', 'var(--muted)', false],
      [74, 48, 'CAP (?)', 'var(--muted)', false],
      [128, 48, 'P', 'var(--strand-lead)', true],
      [182, 54, 'O (?)', 'var(--muted)', false],
      [244, 118, 'lacZ (β-gal)', 'var(--muted)', false],
      [368, 118, 'lacY (Perm.)', 'var(--muted)', false],
      [492, 120, 'lacA (Trans.)', 'var(--muted)', false]
    ];
    blocks.forEach(([x, w, lbl, clr, isActive]) => {
      emit3dCapsule(opParts, {
        x, y: yLine - 14, width: w, height: 26, rx: 7,
        fill: chipFill(clr, isActive), stroke: clr, strokeWidth: isActive ? 1.7 : 1.1,
        label: lbl, ink: isActive ? 'var(--fg)' : 'var(--muted)', fontSize: 8.2,
        shadowFilter: isActive ? 'url(#ag3d-shadow)' : ''
      });
    });
    if (lacPoeRevealed) {
      if (capOn) {
        emit3dEnzymeBlob(opParts, {
          cx: 98, cy: yLine - 27, rx: 28, ry: 10,
          fill: 'url(#ag3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 1.4,
          label: 'CAP·cAMP', ink: 'var(--accent)', fontSize: 7.5, shadowFilter: 'url(#ag3d-shadow)'
        });
      }
      // RNA Pol 3D (avançando cinematograficamente se operador livre ou bloqueada em P se LacI ligado)
      const isGliding = !repBound && levelPct >= 50;
      if (isGliding) opParts.push('<g class="op-rnapol-glide">');
      if (isGliding) {
        opParts.push(`<path d="M 242 ${yLine - 27} q -8 -6 -16 0 t -16 0" fill="none" stroke="var(--base-u)" stroke-width="1.8" stroke-linecap="round" opacity="0.88"/>`);
      }
      emit3dEnzymeBlob(opParts, {
        cx: repBound ? 152 : 268, cy: yLine - 27, rx: 25, ry: 10, bilobed: true,
        fill: 'url(#ag3d-rad-topo)', stroke: 'var(--enz-topo)', strokeWidth: 1.4,
        label: 'RNA Pol', ink: 'var(--enz-topo)', fontSize: 7.5, shadowFilter: 'url(#ag3d-shadow)'
      });
      if (isGliding) opParts.push('</g>');
      if (repBound) {
        [[202, yLine - 29], [214, yLine - 29], [202, yLine - 20], [214, yLine - 20]].forEach(([cx, cy]) => {
          emit3dSphere(opParts, { cx, cy, r: 5.2, fill: 'url(#ag3d-bead-danger)', stroke: 'var(--surface)', strokeWidth: 0.9, shadowFilter: 'url(#ag3d-shadow)' });
        });
        opParts.push(`<text x="226" y="${yLine - 22}" font-size="7.8" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--danger)">LacI</text>`);
      } else if (!isOc) {
        emit3dCapsule(opParts, {
          x: 184, y: yLine - 38, width: 64, height: 16, rx: 7,
          fill: 'var(--surface)', stroke: 'var(--muted)', strokeWidth: 1,
          label: 'LacI+Alo.', ink: 'var(--muted)', fontSize: 7.5, opacity: 0.85
        });
      }
    }
  };

  if (isMero) {
    const isOcCis = genotype === 'mero_oc_cis';
    const cisConstitLvl = lac.capActive ? 100 : 15;
    drawLacTrack(68, isOcCis ? 'Cromossomo (I⁺ Oᶜ Z⁻ · cis-constitutivo)' : 'Cromossomo (I⁺ O⁺ Z⁺)', isOcCis, !isOcCis && lac.repressorBound, isOcCis ? cisConstitLvl : lac.levelPct, lac.capActive);
    drawLacTrack(126, isOcCis ? "Epissomo F' (I⁻ O⁺ Z⁺ · regulado em trans)" : "Epissomo F' (Iˢ O⁺ Z⁺ · trans-dominante!)", false, lac.repressorBound, lac.levelPct, lac.capActive);
    if (lacPoeRevealed) {
      // Seta difusível trans mostrando LacI/Iˢ agindo em ambos os DNA
      opParts.push(
        `<path d="M 45 84 C 45 100, 198 92, 204 102" fill="none" stroke="var(--base-u)" stroke-width="1.6" stroke-dasharray="3 2"/>`,
        `<text x="122" y="96" text-anchor="middle" font-size="7.5" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--base-u)">LacI difusível (trans)</text>`
      );
    }
  } else {
    drawLacTrack(72, '', genotype === 'oc', lac.repressorBound, lac.levelPct, lac.capActive);
  }
  appendMarkup(svg, opParts.join(''));

  const barY = isMero ? 148 : 96;
  if (lacPoeRevealed) {
    if (lac.inducerExclusion) {
      svg.appendChild(elSvg('rect', { x: 422, y: 26, width: 196, height: 18, rx: 9, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1.2 }));
      svg.appendChild(elSvg('text', { x: 520, y: 38, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'EIIA^Glc bloqueia LacY'));
    }
    svg.appendChild(elSvg('text', { x: 22, y: barY + 9, 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `RNAm lacZYA: ${lac.levelPct}%`));
    svg.appendChild(elSvg('rect', { x: 214, y: barY, width: 396, height: 10, rx: 5, fill: 'var(--border)' }));
    svg.appendChild(elSvg('rect', {
      x: 214, y: barY, width: Math.max(6, Math.round((lac.levelPct / 100) * 396)), height: 10, rx: 5,
      fill: lac.levelPct >= 50 ? 'var(--success)' : (lac.levelPct > 0 ? 'var(--supercoil)' : 'var(--danger)')
    }));
  } else {
    svg.appendChild(elSvg('rect', { x: 214, y: 26, width: 224, height: 18, rx: 9, fill: 'var(--accent-soft)', stroke: 'var(--accent)', 'stroke-width': 1.1, 'stroke-dasharray': '3 2' }));
    svg.appendChild(elSvg('text', { x: 326, y: 38, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Preveja acima para revelar cAMP-CAP / LacI'));
    svg.appendChild(elSvg('text', { x: 22, y: barY + 9, 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'RNAm lacZYA: ?% (preveja)'));
    svg.appendChild(elSvg('rect', { x: 214, y: barY, width: 396, height: 10, rx: 5, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-dasharray': '4 3' }));
  }

  // Bloco Inferior: Operon trp + Holorepressor TrpR 3D + Alças trpL
  const trpTop = isMero ? 168 : 122;
  svg.appendChild(elSvg('line', { x1: 18, y1: trpTop, x2: 622, y2: trpTop, stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
  svg.appendChild(elSvg('text', { x: 18, y: trpTop + 17, 'font-size': 10.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `OPERON TRP (ATENUAÇÃO trpL 14 aa) · ${trp.stateLabel}`));
  const trpLineY = trpTop + 56;
  svg.appendChild(elSvg('line', { x1: 24, y1: trpLineY, x2: 432, y2: trpLineY, stroke: 'var(--muted)', 'stroke-width': 3.4 }));

  const trpParts = [];
  [
    [24, 62, 'trpP/O', trp.trpRBound ? 'var(--danger)' : 'var(--success)', true],
    [92, 134, 'Líder trpL (1·2·3·4)', trp.antiterminator ? 'var(--accent)' : 'var(--supercoil)', true],
    [232, 198, 'trpE · D · C · B · A', trp.levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', trp.levelPct >= 50]
  ].forEach(([x, w, lbl, clr, isActive]) => {
    emit3dCapsule(trpParts, {
      x, y: trpLineY - 14, width: w, height: 28, rx: 7,
      fill: chipFill(clr, isActive), stroke: clr, strokeWidth: isActive ? 1.8 : 1.1,
      label: lbl, ink: isActive ? 'var(--fg)' : 'var(--muted)', fontSize: 8.4,
      shadowFilter: isActive ? 'url(#ag3d-shadow)' : ''
    });
  });
  if (trp.trpRBound) {
    emit3dEnzymeBlob(trpParts, {
      cx: 55, cy: trpLineY - 26, rx: 28, ry: 10, bilobed: true,
      fill: 'url(#ag3d-rad-danger)', stroke: 'var(--danger)', strokeWidth: 1.5,
      label: 'TrpR+Trp', ink: 'var(--danger)', fontSize: 7.5, shadowFilter: 'url(#ag3d-shadow)'
    });
  }
  appendMarkup(svg, trpParts.join(''));

  // Caixa 2D grampo trpL à direita (x=444..622) preservando >=4 [data-trpl-rung] + var(--on-base-u)
  const boxY = trpTop + 26;
  svg.appendChild(elSvg('rect', { x: 444, y: boxY, width: 178, height: 118, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
  const drawHairpinRungs = (xL, xR, yTop, yBot, count, pairClr) => {
    const xm = (xL + xR) * 0.5;
    for (let r = 0; r < count; r++) {
      const yr = yTop + (r + 0.5) * ((yBot - yTop) / count);
      svg.appendChild(elSvg('line', {
        x1: xL + 2.5, y1: yr.toFixed(1), x2: xm - 2.8, y2: yr.toFixed(1),
        stroke: pairClr, 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.78, 'data-trpl-rung': '1'
      }));
      svg.appendChild(elSvg('line', {
        x1: xm + 2.8, y1: yr.toFixed(1), x2: xR - 2.5, y2: yr.toFixed(1),
        stroke: pairClr, 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.78
      }));
      svg.appendChild(elSvg('circle', { cx: xm.toFixed(1), cy: yr.toFixed(1), r: 1.0, fill: 'var(--muted)' }));
    }
  };
  const baseY = boxY + 84;
  if (trp.antiterminator) {
    drawHairpinRungs(498, 524, boxY + 38, baseY - 4, 5, 'var(--accent)');
    svg.appendChild(elSvg('path', { class: 'op-hairpin-pulse', d: `M 456 ${baseY} Q 486 ${baseY} 494 ${baseY - 6} C 499 ${baseY - 12} 498 ${boxY + 48} 498 ${boxY + 34} C 498 ${boxY + 16} 524 ${boxY + 16} 524 ${boxY + 34} C 524 ${boxY + 48} 523 ${baseY - 12} 528 ${baseY - 6} Q 536 ${baseY} 592 ${baseY}`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    svg.appendChild(elSvg('ellipse', { cx: 472, cy: baseY, rx: 16, ry: 10, fill: 'color-mix(in srgb, var(--accent) 18%, var(--surface))', stroke: 'var(--accent)', 'stroke-width': 1.8 }));
    svg.appendChild(elSvg('text', { x: 472, y: baseY + 3, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--accent)' }, 'Ribo1'));
    svg.appendChild(elSvg('text', { x: 511, y: boxY + 29, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, '2–3'));
    svg.appendChild(elSvg('text', { x: 533, y: boxY + 106, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, fill: 'var(--success)' }, 'Antiterminador → ON'));
  } else if (trpMode === 'no_translation') {
    drawHairpinRungs(474, 496, boxY + 40, baseY - 4, 4, 'var(--muted)');
    drawHairpinRungs(526, 548, boxY + 40, baseY - 4, 4, 'var(--danger)');
    svg.appendChild(elSvg('path', { d: `M 456 ${baseY} Q 468 ${baseY} 472 ${baseY - 6} C 475 ${baseY - 14} 474 ${boxY + 48} 474 ${boxY + 36} C 474 ${boxY + 20} 496 ${boxY + 20} 496 ${boxY + 36} C 496 ${boxY + 48} 495 ${baseY - 14} 498 ${baseY - 6} Q 504 ${baseY} 522 ${baseY} Q 526 ${baseY - 4} 526 ${boxY + 36} C 526 ${boxY + 20} 548 ${boxY + 20} 548 ${boxY + 36} C 548 ${baseY - 14} 548 ${baseY - 4} 554 ${baseY} H 592`, fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.8, 'stroke-linecap': 'round' }));
    svg.appendChild(elSvg('text', { x: 485, y: boxY + 29, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--muted)' }, '1–2'));
    svg.appendChild(elSvg('text', { x: 537, y: boxY + 29, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, '3–4'));
    svg.appendChild(elSvg('text', { x: 533, y: boxY + 106, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, fill: 'var(--danger)' }, 'Sem Ribo: 1–2 + 3–4 STOP'));
  } else {
    drawHairpinRungs(524, 550, boxY + 36, baseY - 4, 5, 'var(--danger)');
    svg.appendChild(elSvg('path', { class: 'op-hairpin-pulse', d: `M 456 ${baseY} Q 512 ${baseY} 520 ${baseY - 6} C 525 ${baseY - 12} 524 ${boxY + 48} 524 ${boxY + 32} C 524 ${boxY + 14} 550 ${boxY + 14} 550 ${boxY + 32} C 550 ${boxY + 48} 549 ${baseY - 12} 554 ${baseY - 6} Q 562 ${baseY} 604 ${baseY}`, fill: 'none', stroke: 'var(--danger)', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    svg.appendChild(elSvg('ellipse', { cx: 494, cy: baseY, rx: 16, ry: 9.5, fill: 'color-mix(in srgb, var(--danger) 16%, var(--surface))', stroke: 'var(--danger)', 'stroke-width': 1.5 }));
    svg.appendChild(elSvg('text', { x: 494, y: baseY + 2.8, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, 'Ribo2'));
    svg.appendChild(elSvg('text', { x: 537, y: boxY + 27, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, '3–4'));
    [0, 1, 2, 3, 4].forEach((ui) => {
      const ux = 562 + ui * 9.5;
      svg.appendChild(elSvg('circle', { cx: ux, cy: baseY - 7, r: 4.3, fill: 'var(--base-u)', stroke: 'var(--surface)', 'stroke-width': 0.9 }));
      svg.appendChild(elSvg('text', { x: ux, y: baseY - 4.2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--on-base-u)' }, 'U'));
    });
    svg.appendChild(elSvg('text', { x: 533, y: boxY + 106, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, fill: 'var(--danger)' }, 'Terminador Rho-indep.'));
  }

  svg.appendChild(elSvg('text', { x: 24, y: trpTop + 98, 'font-size': 8.8, 'font-weight': 700, fill: 'var(--fg)' }, `Grampo: ${trp.hairpin}`));
  svg.appendChild(elSvg('text', { x: 24, y: trpTop + 116, 'font-size': 8.4, fill: 'var(--muted)' },
    `Ribossomo em trpL (UGG-UGG): ${trpMode === 'no_translation' ? 'Ausente' : (trp.ribosomeStalled ? 'Estacionado em 1 (expõe 2)' : 'Avança rápido (cobre 1–2)')}`));
  svg.appendChild(elSvg('text', { x: 24, y: trpTop + 134, 'font-size': 8.4, fill: 'var(--muted)' },
    `trpEDCBA: ${trp.levelPct}% · TrpR: ${trp.trpRBound ? 'Holorepressor ligado ao operador' : 'Inativo (aporepressor)'}`));

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 2. REPARO DE DNA DINÂMICO (5 VIAS: BER/NER/MMR/HR/NHEJ + PARPi)
 * ═══════════════════════════════════════════════════════════════ */
export function renderRepairSvg(host, { pw, brcaStatus, parpi, evaluateSyntheticLethality }) {
  if (!host) return;
  host.textContent = '';
  const svg = makeStageSvg('0 0 640 236', `Esquema dinâmico da via de reparo ${pw.id} e letalidade sintética BRCA x PARP`);
  const defs = elSvg('defs');
  defs.innerHTML = build3dDefs('rep3d');
  svg.appendChild(defs);
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 228, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `VIA SELECIONADA: ${pw.id} (${pw.name.split('(')[0].trim()}) · LETALIDADE SINTÉTICA`));

  // Coluna esquerda (x=14..266): Esquema Molecular Dinâmico para CADA uma das 5 vias!
  svg.appendChild(elSvg('rect', { x: 14, y: 34, width: 252, height: 186, rx: 8, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 1.4 }));
  const rParts = [];
  const pId = pw.id || 'MMR';
  rParts.push(`<text x="140" y="50" text-anchor="middle" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--accent)">MECÂNICA MOLECULAR · ${pId}</text>`);
  if (pId === 'BER') {
    rParts.push(
      `<line x1="30" y1="86" x2="250" y2="86" stroke="var(--tpl-top)" stroke-width="3"/>`,
      `<line x1="30" y1="102" x2="250" y2="102" stroke="var(--tpl-bot)" stroke-width="3"/>`,
      `<circle cx="140" cy="86" r="8" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.2"/>`,
      `<text x="140" y="88.8" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--on-danger)">8oG</text>`
    );
    emit3dEnzymeBlob(rParts, { cx: 140, cy: 132, rx: 68, ry: 16, fill: 'url(#rep3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 1.5, label: 'OGG1 → APE1 → Pol β', ink: 'var(--accent)', fontSize: 7.6 });
    rParts.push(`<text x="140" y="168" text-anchor="middle" font-size="7.6" fill="var(--muted)">Remove base oxidada (sítio AP)</text><text x="140" y="182" text-anchor="middle" font-size="7.6" font-weight="700" fill="${parpi ? 'var(--danger)' : 'var(--success)'}">${parpi ? 'PARPi trava PARP1 na SSB!' : 'PARP1 + Ligase III selam SSB ✓'}</text>`);
  } else if (pId === 'NER') {
    rParts.push(
      `<path d="M 30 88 H 104 Q 140 66 176 88 H 250" fill="none" stroke="var(--tpl-top)" stroke-width="3"/>`,
      `<path d="M 30 102 H 104 Q 140 120 176 102 H 250" fill="none" stroke="var(--tpl-bot)" stroke-width="3"/>`,
      `<rect x="122" y="72" width="36" height="14" rx="4" fill="var(--danger)"/><text x="140" y="82" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--on-danger)">T=T UV</text>`
    );
    emit3dEnzymeBlob(rParts, { cx: 140, cy: 136, rx: 72, ry: 16, fill: 'url(#rep3d-rad-u)', stroke: 'var(--base-u)', strokeWidth: 1.5, label: 'XPC/TFIIH · XPG/ERCC1', ink: 'var(--base-u)', fontSize: 7.5 });
    rParts.push(`<text x="140" y="170" text-anchor="middle" font-size="7.6" fill="var(--muted)">Excisa oligômero de ~25–30 nt</text><text x="140" y="184" text-anchor="middle" font-size="7.6" font-weight="700" fill="var(--base-u)">Defeito: Xeroderma Pigmentoso</text>`);
  } else if (pId === 'MMR') {
    rParts.push(
      `<path d="M 30 88 H 124 Q 140 72 156 88 H 250" fill="none" stroke="var(--tpl-top)" stroke-width="3"/>`,
      `<line x1="30" y1="102" x2="250" y2="102" stroke="var(--tpl-bot)" stroke-width="3"/>`,
      `<text x="140" y="74" text-anchor="middle" font-size="7.8" font-weight="800" fill="var(--danger)">G·T / Loop</text>`
    );
    emit3dEnzymeBlob(rParts, { cx: 140, cy: 132, rx: 68, ry: 16, fill: 'url(#rep3d-rad-lead)', stroke: 'var(--strand-lead)', strokeWidth: 1.5, label: 'MutSα (MSH2/6) · MLH1', ink: 'var(--strand-lead)', fontSize: 7.5 });
    rParts.push(`<text x="140" y="168" text-anchor="middle" font-size="7.6" fill="var(--muted)">EXO1 remove fita filha pós-S</text><text x="140" y="182" text-anchor="middle" font-size="7.6" font-weight="700" fill="var(--danger)">Defeito: Síndrome de Lynch (MSI-H)</text>`);
  } else if (pId === 'HR') {
    rParts.push(
      `<line x1="30" y1="78" x2="120" y2="78" stroke="var(--danger)" stroke-width="3"/><line x1="160" y1="78" x2="250" y2="78" stroke="var(--danger)" stroke-width="3"/>`,
      `<path d="M 120 78 Q 140 104 160 78" fill="none" stroke="var(--success)" stroke-width="2.4" stroke-dasharray="3 2"/>`,
      `<line x1="30" y1="106" x2="250" y2="106" stroke="var(--accent)" stroke-width="3"/>`,
      `<text x="140" y="68" text-anchor="middle" font-size="7.6" font-weight="800" fill="var(--danger)">DSB → Invasão D-loop</text>`
    );
    emit3dEnzymeBlob(rParts, { cx: 140, cy: 136, rx: 72, ry: 16, fill: 'url(#rep3d-rad-accent)', stroke: 'var(--success)', strokeWidth: 1.5, label: 'BRCA1/2 · RAD51 (S/G2)', ink: 'var(--success)', fontSize: 7.5 });
    rParts.push(`<text x="140" y="170" text-anchor="middle" font-size="7.6" fill="var(--muted)">Molde: cromátide-irmã (Alta fidel.)</text><text x="140" y="184" text-anchor="middle" font-size="7.6" font-weight="700" fill="var(--danger)">BRCA⁻/⁻ + PARPi → Letalidade</text>`);
  } else {
    rParts.push(
      `<line x1="30" y1="86" x2="122" y2="86" stroke="var(--danger)" stroke-width="3"/><line x1="158" y1="86" x2="250" y2="86" stroke="var(--danger)" stroke-width="3"/>`,
      `<line x1="30" y1="100" x2="122" y2="100" stroke="var(--danger)" stroke-width="3"/><line x1="158" y1="100" x2="250" y2="100" stroke="var(--danger)" stroke-width="3"/>`,
      `<rect x="114" y="80" width="14" height="26" rx="4" fill="var(--warn)"/><rect x="152" y="80" width="14" height="26" rx="4" fill="var(--warn)"/>`,
      `<text x="140" y="72" text-anchor="middle" font-size="7.6" font-weight="800" fill="var(--danger)">DSB · Ligação Direta (Indel)</text>`
    );
    emit3dEnzymeBlob(rParts, { cx: 140, cy: 136, rx: 70, ry: 16, fill: 'url(#rep3d-rad-danger)', stroke: 'var(--warn)', strokeWidth: 1.5, label: 'Ku70/80 · DNA-PKcs · Lig IV', ink: 'var(--warn)', fontSize: 7.5 });
    rParts.push(`<text x="140" y="170" text-anchor="middle" font-size="7.6" fill="var(--muted)">Atua em G1 sem molde irmão</text><text x="140" y="184" text-anchor="middle" font-size="7.6" font-weight="700" fill="var(--warn)">Propensa a micro-indels (CRISPR)</text>`);
  }
  const shortPhase = String(pw.phase || '').split('(')[0].trim();
  const shortFid = String(pw.fidelity || '').split('(')[0].trim();
  rParts.push(`<text x="140" y="206" text-anchor="middle" font-size="7.5" font-family="IBM Plex Mono, monospace" fill="var(--accent)">Fase: ${shortPhase} · ${shortFid}</text>`);
  appendMarkup(svg, rParts.join(''));

  // Coluna direita (x=276..626): Barras comparativas WT / Het / Hom (Letalidade Sintética — todas 6 combinações)
  const scenarios = [
    { s: 'wt', p: false, lbl: 'BRCA⁺/⁺ / Sem PARPi', sub: 'Normal' },
    { s: 'wt', p: true, lbl: 'BRCA⁺/⁺ / +PARPi', sub: 'Tecido Sadio' },
    { s: 'het', p: false, lbl: 'BRCA⁺/⁻ / Sem PARPi', sub: 'Portador Basal' },
    { s: 'het', p: true, lbl: 'BRCA⁺/⁻ / +PARPi', sub: 'Portador (HR OK)' },
    { s: 'hom', p: false, lbl: 'BRCA⁻/⁻ / Sem PARPi', sub: 'Tumor Basal' },
    { s: 'hom', p: true, lbl: 'BRCA⁻/⁻ / +PARPi', sub: 'Letalidade' }
  ];
  scenarios.forEach((sc, idx) => {
    const res = evaluateSyntheticLethality({ brcaStatus: sc.s, parpInhibitor: sc.p });
    const active = sc.s === brcaStatus && sc.p === parpi;
    const y = 36 + idx * 31;
    if (active) {
      svg.appendChild(elSvg('rect', { x: 274, y: y - 2, width: 352, height: 26, rx: 6, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 1.8 }));
    }
    svg.appendChild(elSvg('text', { x: 280, y: y + 10, 'font-size': 8.0, 'font-weight': active ? 800 : 600, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, sc.lbl));
    svg.appendChild(elSvg('rect', { x: 280, y: y + 14, width: 204, height: 7, rx: 3.5, fill: 'var(--border)' }));
    svg.appendChild(elSvg('rect', {
      x: 280, y: y + 14, width: Math.max(8, Math.round((res.viabilityPct / 100) * 204)), height: 7, rx: 3.5,
      fill: res.syntheticLethality ? 'var(--danger)' : (res.viabilityPct >= 84 ? 'var(--success)' : 'var(--supercoil)')
    }));
    svg.appendChild(elSvg('text', { x: 492, y: y + 14, 'font-size': 8.0, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: res.syntheticLethality ? 'var(--danger)' : 'var(--fg)' },
      `${res.viabilityPct}% (${sc.sub})`));
  });
  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 3. EPIGENÉTICA 3D & IMPRINTING (UPD 2 CÓPIAS + DOSAGEM MS-MLPA)
 * ═══════════════════════════════════════════════════════════════ */
export function renderEpigeneticsSvg(host, { meth, acet, chr, impKey, imp }) {
  if (!host) return;
  host.textContent = '';
  const svg = makeStageSvg('0 0 640 242', 'Nucleossomos 3D e ideograma epigenético de imprinting 15q11-q13 / XIST');
  const defs = elSvg('defs');
  defs.innerHTML = build3dDefs('ep3d');
  svg.appendChild(defs);
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 234, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, chr.state));

  // Nucleossomos 3D preservando 'H2A–H4' e usando --on-success / --on-danger (zero #fff!)
  svg.appendChild(elSvg('line', { x1: 24, y1: 68, x2: 616, y2: 68, stroke: 'var(--strand-lead)', 'stroke-width': 3 }));
  const count = 6;
  const step = 42 + chr.nucleosomeGap * 1.15;
  const startX = Math.max(52, Math.round(320 - ((count - 1) * step) / 2));
  for (let i = 0; i < count; i++) {
    const cx = startX + i * step;
    const nucClr = meth >= 60 ? 'var(--danger)' : 'var(--accent)';
    svg.appendChild(elSvg('circle', { cx, cy: 68, r: 17, fill: `color-mix(in srgb, ${nucClr} 22%, var(--surface))`, stroke: nucClr, 'stroke-width': 2, filter: 'url(#ep3d-shadow)' }));
    svg.appendChild(elSvg('path', { d: `M ${cx - 17} 63 Q ${cx} 54 ${cx + 17} 63 M ${cx - 17} 74 Q ${cx} 65 ${cx + 17} 74`, fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 2 }));
    svg.appendChild(elSvg('text', { x: cx, y: 71, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'H2A–H4'));
    if (acet >= 45) {
      svg.appendChild(elSvg('line', { x1: cx + 10, y1: 52, x2: cx + 16, y2: 43, stroke: 'var(--success)', 'stroke-width': 1.5 }));
      svg.appendChild(elSvg('circle', { cx: cx + 18, cy: 40, r: 7.4, fill: 'var(--success)', stroke: 'var(--surface)' }));
      svg.appendChild(elSvg('text', { x: cx + 18, y: 42.6, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--on-success)' }, 'Ac'));
    }
    if (meth >= 35 && i < count - 1) {
      const mx = cx + step / 2;
      svg.appendChild(elSvg('line', { x1: mx, y1: 68, x2: mx, y2: 50, stroke: 'var(--danger)', 'stroke-width': 1.6 }));
      svg.appendChild(elSvg('circle', { cx: mx, cy: 45, r: 7.4, fill: 'var(--danger)', stroke: 'var(--surface)' }));
      svg.appendChild(elSvg('text', { x: mx, y: 47.6, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--on-danger)' }, 'Me'));
    }
  }
  svg.appendChild(elSvg('text', { x: 18, y: 112, 'font-size': 8.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
    `CpG 5mC: ${meth}% | Acetilação (HAT): ${acet}% | RNA Pol II: ${chr.opennessPct >= 60 ? 'Acoplamento livre ✓' : (chr.opennessPct <= 35 ? 'Bloqueado (Heterocromatina) ✕' : 'Acesso parcial')}`));

  svg.appendChild(elSvg('line', { x1: 18, y1: 124, x2: 622, y2: 124, stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
  svg.appendChild(elSvg('text', { x: 18, y: 141, 'font-size': 9.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `CENÁRIO CLÍNICO: ${imp.name}`));

  if (impKey === 'x_inactivation') {
    svg.appendChild(elSvg('rect', { x: 24, y: 152, width: 276, height: 68, rx: 8, fill: 'color-mix(in srgb, var(--success) 14%, var(--surface))', stroke: 'var(--success)' }));
    svg.appendChild(elSvg('text', { x: 36, y: 172, 'font-size': 9.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--success)' }, 'Xa (Cromossomo X Ativo)'));
    svg.appendChild(elSvg('text', { x: 36, y: 190, 'font-size': 8.0, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'XIST silenciado · Transcrição normal'));
    svg.appendChild(elSvg('text', { x: 36, y: 206, 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Mosaicismo somático 46,XX (~50:50)'));

    svg.appendChild(elSvg('rect', { x: 314, y: 152, width: 302, height: 68, rx: 8, fill: 'color-mix(in srgb, var(--danger) 14%, var(--surface))', stroke: 'var(--danger)' }));
    svg.appendChild(elSvg('text', { x: 326, y: 172, 'font-size': 9.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'Xi (Corpúsculo de Barr · Heterocromatina)'));
    svg.appendChild(elSvg('text', { x: 326, y: 190, 'font-size': 8.0, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'lncRNA XIST + PRC2 (H3K27me3)'));
    svg.appendChild(elSvg('text', { x: 326, y: 206, 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Escape: PAR1/PAR2 + genes em Xp (KDM6A)'));
  } else {
    const isUpdMat = impKey === 'pws_upd_mat';
    const isUpdPat = impKey === 'as_upd_pat';
    const isDelPat = impKey === 'pws_del_pat';
    const isDelMat = impKey === 'as_del_mat';
    const ubeMut = impKey === 'as_ube3a_mut';
    const drawChr15 = (x, y, role, snrpnOn, ubeOn, delTag, mutTag) => {
      svg.appendChild(elSvg('rect', { x, y, width: 286, height: 28, rx: 14, fill: delTag ? 'var(--bg)' : 'var(--surface)', stroke: delTag ? 'var(--danger)' : 'var(--border)', 'stroke-dasharray': delTag ? '4 3' : '' }));
      svg.appendChild(elSvg('text', { x: x + 12, y: y + 17.5, 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, role));
      if (delTag) {
        svg.appendChild(elSvg('text', { x: x + 180, y: y + 17.5, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, delTag));
      } else {
        svg.appendChild(elSvg('rect', { x: x + 94, y: y + 5, width: 84, height: 18, rx: 9, fill: snrpnOn ? 'var(--success-soft)' : 'var(--danger-soft)', stroke: snrpnOn ? 'var(--success)' : 'var(--danger)' }));
        svg.appendChild(elSvg('text', { x: x + 136, y: y + 16.8, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: snrpnOn ? 'var(--success)' : 'var(--danger)' }, `SNRPN ${snrpnOn ? 'ON' : 'Me✕'}`));
        svg.appendChild(elSvg('rect', { x: x + 184, y: y + 5, width: 92, height: 18, rx: 9, fill: mutTag ? 'var(--danger-soft)' : (ubeOn ? 'var(--success-soft)' : 'var(--bg)'), stroke: mutTag ? 'var(--danger)' : (ubeOn ? 'var(--success)' : 'var(--muted)') }));
        svg.appendChild(elSvg('text', { x: x + 230, y: y + 16.8, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: mutTag ? 'var(--danger)' : (ubeOn ? 'var(--success)' : 'var(--muted)') }, mutTag ? 'UBE3A LOF✕' : `UBE3A ${ubeOn ? 'ON' : 'ATS✕'}`));
      }
    };
    // UPD exibe corretamente 2 CÓPIAS uniparentais (2× Mãe em PWS UPDmat; 2× Pai em AS UPDpat)!
    if (isUpdMat) {
      drawChr15(20, 152, 'Mãe 1 (UPD)', false, true, '', false);
      drawChr15(20, 188, 'Mãe 2 (UPD)', false, true, '', false);
    } else if (isUpdPat) {
      drawChr15(20, 152, 'Pai 1 (UPD)', true, false, '', false);
      drawChr15(20, 188, 'Pai 2 (UPD)', true, false, '', false);
    } else {
      drawChr15(20, 152, 'Pai (15q)', !isDelPat, false, isDelPat ? 'DELETADO (CN=1)' : '', false);
      drawChr15(20, 188, 'Mãe (15q)', false, !isDelMat && !ubeMut, isDelMat ? 'DELETADO (CN=1)' : '', ubeMut);
    }

    // Mini-painel MS-MLPA com Metilação (%) + Dosagem de Cópias (CN = 1× vs 2×)!
    svg.appendChild(elSvg('rect', { x: 322, y: 150, width: 298, height: 74, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
    svg.appendChild(elSvg('text', { x: 334, y: 165, 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'MS-MLPA: Metilação + Dosagem (CN)'));
    const patFrac = (isDelPat || isUpdMat) ? 0 : ((isUpdPat || isDelMat) ? 100 : 50);
    const matFrac = 100 - patFrac;
    const cnVal = (isDelPat || isDelMat) ? 1 : 2;
    svg.appendChild(elSvg('rect', { x: 334, y: 172, width: 118, height: 11, rx: 4, fill: 'var(--border)' }));
    if (patFrac > 0) svg.appendChild(elSvg('rect', { x: 334, y: 172, width: Math.round((patFrac / 100) * 118), height: 11, rx: 4, fill: 'var(--accent)' }));
    svg.appendChild(elSvg('text', { x: 460, y: 180.5, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, `Não-met (Pat): ${patFrac}%`));
    svg.appendChild(elSvg('rect', { x: 334, y: 188, width: 118, height: 11, rx: 4, fill: 'var(--border)' }));
    if (matFrac > 0) svg.appendChild(elSvg('rect', { x: 334, y: 188, width: Math.round((matFrac / 100) * 118), height: 11, rx: 4, fill: 'var(--danger)' }));
    svg.appendChild(elSvg('text', { x: 460, y: 196.5, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, `Metilada (Mat): ${matFrac}%`));
    svg.appendChild(elSvg('rect', { x: 334, y: 204, width: 118, height: 11, rx: 4, fill: 'var(--border)' }));
    svg.appendChild(elSvg('rect', { x: 334, y: 204, width: cnVal === 2 ? 118 : 59, height: 11, rx: 4, fill: cnVal === 2 ? 'var(--success)' : 'var(--warn)' }));
    svg.appendChild(elSvg('text', { x: 460, y: 212.5, 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: cnVal === 2 ? 'var(--success)' : 'var(--warn)' }, `Dosagem CN: ${cnVal}× (${cnVal === 2 ? 'Normal/UPD' : 'Deleção'})`));
  }
  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 4. SPLICING & NMD (3'-UTR REAL + PONTE UPF1 + ZERO #fff)
 * ═══════════════════════════════════════════════════════════════ */
export function renderNmdSvg(host, { res, has3UtrIntron }) {
  if (!host) return;
  host.textContent = '';
  const svg = makeStageSvg('0 0 640 214', 'Régua NMD 3D com m7G Cap, zona start-proximal, EJCs, 3-UTR real e ponte UPF1');
  const defs = elSvg('defs');
  defs.innerHTML = build3dDefs('nmd3d');
  svg.appendChild(defs);
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 206, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 9.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `REGRA NMD (50–55 NT · START ≤100 NT · EJC −24 NT) · PTC @ NT ${res.ptcPosNt}`));

  const x0 = 54;
  const utrSpan = has3UtrIntron ? 74 : 26;
  const cdsSpan = 508 - utrSpan;
  const wScale = cdsSpan / res.totalNt;
  const barY = 96;

  // m⁷G Cap 5', segmento dedicado 3'-UTR e Cauda Poli-A
  svg.appendChild(elSvg('circle', { cx: 28, cy: barY + 14, r: 14, fill: 'color-mix(in srgb, var(--enz-topo) 22%, var(--surface))', stroke: 'var(--enz-topo)', 'stroke-width': 1.8 }));
  svg.appendChild(elSvg('text', { x: 28, y: barY + 17, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'm⁷G'));

  const utrX = x0 + cdsSpan;
  svg.appendChild(elSvg('rect', { x: utrX, y: barY + 5, width: utrSpan, height: 18, rx: 4, fill: 'var(--surface)', stroke: 'var(--muted)', 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('text', { x: utrX + utrSpan / 2, y: barY + 17, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, has3UtrIntron ? "3'-UTR" : 'UTR'));

  svg.appendChild(elSvg('rect', { x: utrX + utrSpan + 4, y: barY + 4, width: 54, height: 20, rx: 10, fill: 'color-mix(in srgb, var(--enz-lig) 20%, var(--surface))', stroke: 'var(--enz-lig)' }));
  svg.appendChild(elSvg('text', { x: utrX + utrSpan + 31, y: barY + 17, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'Poli-A'));

  // Zona start-proximal <= 100 nt
  const spW = 100 * wScale;
  svg.appendChild(elSvg('rect', { x: x0, y: barY + 34, width: spW, height: 10, rx: 3, fill: 'var(--supercoil-soft)', stroke: 'var(--supercoil)' }));
  svg.appendChild(elSvg('text', { x: x0 + spW / 2, y: barY + 56, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--supercoil)' }, '≤100 nt Escape'));

  const nParts = [];
  let lastEjcDrawX = x0 + res.lastEjcNt * wScale;
  res.exonBounds.forEach((eb, i) => {
    const ex = x0 + (eb.start - 1) * wScale;
    const ew = Math.max(12, eb.len * wScale - 2);
    emit3dCapsule(nParts, {
      x: ex, y: barY, width: ew, height: 28, rx: 5,
      fill: i === res.exonBounds.length - 1 ? 'var(--surface)' : 'var(--accent-soft)',
      stroke: 'var(--accent)', strokeWidth: 1.5,
      label: `Éxon ${eb.exon}`, ink: 'var(--fg)', fontSize: 8.0, shadowFilter: 'url(#nmd3d-shadow)'
    });
    if (i < res.exonBounds.length - 1) {
      const juncX = ex + ew + 1;
      const ejcX = Math.max(ex + 12, juncX - 24 * wScale);
      const isLast = i === res.exonBounds.length - 2 && !has3UtrIntron;
      if (isLast) lastEjcDrawX = ejcX;
      nParts.push(
        `<line x1="${juncX.toFixed(1)}" y1="${barY - 2}" x2="${juncX.toFixed(1)}" y2="${barY + 30}" stroke="var(--border)" stroke-width="1.2" stroke-dasharray="2 2"/>`,
        `<rect x="${(ejcX - 14).toFixed(1)}" y="${barY - 24}" width="28" height="16" rx="8" fill="${isLast ? 'var(--base-a)' : 'var(--surface-alt)'}" stroke="${isLast ? 'var(--surface)' : 'var(--muted)'}"/>`,
        `<text x="${ejcX.toFixed(1)}" y="${barY - 13}" text-anchor="middle" font-size="7.5" font-weight="800" fill="${isLast ? 'var(--on-base-a)' : 'var(--muted)'}">EJC</text>`
      );
    }
  });
  if (has3UtrIntron) {
    // 3'EJC verdadeiramente dentro da 3'-UTR (a jusante do último éxon codificante!)
    const utrEjcX = utrX + utrSpan * 0.56;
    lastEjcDrawX = utrEjcX;
    nParts.push(
      `<rect x="${(utrEjcX - 18).toFixed(1)}" y="${barY - 24}" width="36" height="16" rx="8" fill="var(--accent)" stroke="var(--surface)"/>`,
      `<text x="${utrEjcX.toFixed(1)}" y="${barY - 13}" text-anchor="middle" font-size="7.5" font-weight="800" fill="var(--on-accent)">3'EJC</text>`
    );
  }
  appendMarkup(svg, nParts.join(''));

  const zStart = x0 + Math.max(0, res.lastEjcNt - 55) * wScale;
  const zEnd = Math.min(utrX, x0 + res.lastEjcNt * wScale);
  svg.appendChild(elSvg('rect', { x: zStart, y: barY + 34, width: Math.max(12, zEnd - zStart), height: 10, rx: 3, fill: 'var(--danger-soft)', stroke: 'var(--danger)' }));
  svg.appendChild(elSvg('text', { x: (zStart + zEnd) / 2, y: barY + 56, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, '<50–55 nt Escape'));

  const ptcX = x0 + (res.ptcPosNt - 1) * wScale;
  const ptcClr = res.outcome === 'nmd' ? 'var(--accent)' : (res.outcome === 'borderline' ? 'var(--warn)' : 'var(--danger)');
  const ptcInk = res.outcome === 'nmd' ? 'var(--on-accent)' : 'var(--on-danger)';
  if (res.outcome === 'nmd' && lastEjcDrawX > ptcX + 18) {
    // Arco de recrutamento UPF1–SMG6 entre ribossomo estacionado e EJC retida
    svg.appendChild(elSvg('path', {
      d: `M ${ptcX.toFixed(1)} 56 Q ${((ptcX + lastEjcDrawX) / 2).toFixed(1)} 36 ${lastEjcDrawX.toFixed(1)} ${barY - 24}`,
      fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.8, 'stroke-dasharray': '4 2'
    }));
  }
  svg.appendChild(elSvg('line', { x1: ptcX, y1: 52, x2: ptcX, y2: barY + 34, stroke: ptcClr, 'stroke-width': 2.2 }));
  svg.appendChild(elSvg('ellipse', { cx: ptcX, cy: barY + 14, rx: 14, ry: 20, fill: `color-mix(in srgb, ${ptcClr} 18%, transparent)`, stroke: ptcClr, 'stroke-width': 1.4, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('rect', { x: ptcX - 28, y: 34, width: 56, height: 17, rx: 8.5, fill: ptcClr }));
  svg.appendChild(elSvg('text', { x: ptcX, y: 45.5, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: ptcInk }, 'PTC ★'));
  svg.appendChild(elSvg('text', { x: 18, y: 194, 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
    `Distância PTC → última junção: ${res.distUpstreamOfLastEjc} nt | UPF1/SMG6: ${res.outcome === 'nmd' ? 'Ativado (Decaimento)' : 'Bloqueado / Escape'}`));

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 5. FARMACOGENÉTICA CPIC (EIXO LINEAR + BATEMAN PK + VKORC1 PD)
 * ═══════════════════════════════════════════════════════════════ */
export function renderPgxSvg(host, { res, multidose = false }) {
  if (!host) return;
  host.textContent = '';
  const svg = makeStageSvg('0 0 640 242', 'Curva farmacocinética Bateman CPIC e janela terapêutica');
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 234, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 9.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `CPIC · ${res.geneLabel} [${res.diplotype} · ${res.asBadge}] → ${res.zone}`));

  const toneClr = res.tone === 'danger' ? 'var(--danger)' : (res.tone === 'warn' ? 'var(--warn)' : 'var(--success)');
  [
    [18, 178, 'Substrato / Fármaco', res.drug.split('/')[0].trim(), 'var(--strand-lead)'],
    [216, 206, 'Enzima / Alvo', `${res.geneKey} (${res.asBadge})`, 'var(--accent)'],
    [442, 180, 'Fenótipo / Exposição', res.phenotype, toneClr]
  ].forEach(([x, w, sub, main, clr], idx) => {
    svg.appendChild(elSvg('rect', { x, y: 32, width: w, height: 34, rx: 7, fill: `color-mix(in srgb, ${clr} 14%, var(--surface))`, stroke: clr, 'stroke-width': 1.3 }));
    svg.appendChild(elSvg('text', { x: x + w / 2, y: 45, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--muted)' }, sub));
    svg.appendChild(elSvg('text', { x: x + w / 2, y: 59, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, main.slice(0, 26)));
    if (idx < 2) {
      const fluxW = /Ultra/i.test(res.phenotype || '') ? 2.6 : (/Lento|Pobre|Poor/i.test(res.phenotype || '') ? 1.4 : 2.0);
      svg.appendChild(elSvg('line', {
        x1: x + w + 2, y1: 49, x2: x + w + 18, y2: 49,
        stroke: toneClr, 'stroke-width': fluxW, class: 'pgx-flux-flow'
      }));
    }
  });

  const gx0 = 60, gx1 = 612, gyTop = 82, gyBot = 206;
  const gW = gx1 - gx0, gH = gyBot - gyTop;
  const isVkorc1 = /VKORC1/i.test(res.geneKey || '');
  const isProdrug = res.geneKey === 'CYP2D6' || res.geneKey === 'CYP2C19';
  const isNormal = /Normal/i.test(res.phenotype || '');
  // Para VKORC1 (sensibilidade PD), desloca o limiar terapêutico/tóxico para BAIXO apenas quando sensibilidade aumentada!
  const pdShift = isVkorc1 && !isNormal ? (res.pct > 80 ? 36 : 20) : 0;
  const yTox = gyTop + 26 + pdShift;
  const yMinEff = Math.min(gyBot - 16, gyBot - 32 + pdShift * 0.45);

  svg.appendChild(elSvg('rect', { x: gx0, y: gyTop, width: gW, height: yTox - gyTop, fill: 'var(--danger)', opacity: 0.11 }));
  svg.appendChild(elSvg('rect', { x: gx0, y: yTox, width: gW, height: yMinEff - yTox, fill: 'var(--success)', opacity: 0.14 }));
  svg.appendChild(elSvg('rect', { x: gx0, y: yMinEff, width: gW, height: gyBot - yMinEff, fill: 'var(--muted)', opacity: 0.08 }));
  svg.appendChild(elSvg('line', { x1: gx0, y1: yTox, x2: gx1, y2: yTox, stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '4 3', opacity: 0.8 }));
  svg.appendChild(elSvg('line', { x1: gx0, y1: yMinEff, x2: gx1, y2: yMinEff, stroke: 'var(--muted)', 'stroke-width': 1.1, 'stroke-dasharray': '4 3', opacity: 0.65 }));
  svg.appendChild(elSvg('text', { x: gx1 - 6, y: gyTop + 14, 'text-anchor': 'end', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--danger)' },
    isVkorc1 && !isNormal ? 'Toxicidade (Limiar PD reduzido!)' : 'Limiar de Toxicidade'));
  svg.appendChild(elSvg('text', { x: gx1 - 6, y: yTox + 14, 'text-anchor': 'end', 'font-size': 7.6, 'font-weight': 700, fill: 'var(--success)' }, 'Janela Terapêutica'));

  // Eixos lineares reais: Tempo [0, 6, 12, 18, 24] h e Escala Y (0×..2× NM)
  svg.appendChild(elSvg('line', { x1: gx0, y1: gyTop, x2: gx0, y2: gyBot, stroke: 'var(--border)', 'stroke-width': 1.3 }));
  svg.appendChild(elSvg('line', { x1: gx0, y1: gyBot, x2: gx1, y2: gyBot, stroke: 'var(--border)', 'stroke-width': 1.3 }));
  [[0, '0×'], [0.5, '1×NM'], [1.0, '2×NM']].forEach(([f, lbl]) => {
    const ty = gyBot - f * gH;
    svg.appendChild(elSvg('text', { x: gx0 - 5, y: (ty + 3).toFixed(1), 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, lbl));
  });
  const yLbl = isProdrug ? '[Metabólito Ativo]' : '[Fármaco Plasm.]';
  svg.appendChild(elSvg('text', { x: 14, y: (gyTop + gyBot) / 2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--muted)', transform: `rotate(-90 14 ${(gyTop + gyBot) / 2})` }, yLbl));
  [0, 6, 12, 18, 24].forEach((hr) => {
    const tx = gx0 + (hr / 24) * gW;
    svg.appendChild(elSvg('text', { x: tx.toFixed(1), y: gyBot + 14, 'text-anchor': 'middle', 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `${hr}h`));
  });
  svg.appendChild(elSvg('text', { x: gx0 + gW / 2, y: gyBot + 27, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Tempo pós-dose (escala linear 0–24 h)'));

  // Equação Bateman oral 1-compartimento: C(t) = A * (e^(-ke*t) - e^(-ka*t)) com integral analítica AUC = A*(1/ke - 1/ka)
  const buildBateman = (scale, ke, ka = 0.72) => {
    const tPeak = Math.log(ka / ke) / (ka - ke);
    const rawPeak = Math.exp(-ke * tPeak) - Math.exp(-ka * tPeak);
    const auc = (scale / Math.max(0.01, rawPeak)) * (1 / ke - 1 / ka);
    const pts = [];
    for (let hr = 0; hr <= 24; hr += 0.5) {
      const c = Math.max(0, (Math.exp(-ke * hr) - Math.exp(-ka * hr)) / Math.max(0.01, rawPeak)) * scale;
      const x = gx0 + (hr / 24) * gW;
      const y = gyBot - Math.min(0.95, c) * gH;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return { pts: pts.join(' '), px: gx0 + (Math.min(22, tPeak) / 24) * gW, py: gyBot - Math.min(0.95, scale) * gH, auc };
  };

  const refB = buildBateman(0.50, 0.18);
  svg.appendChild(elSvg('polyline', { fill: 'none', stroke: 'var(--muted)', 'stroke-width': isNormal ? 1.2 : 1.6, 'stroke-dasharray': '4 3', opacity: isNormal ? 0.35 : 0.7, points: refB.pts }));
  if (!isNormal) {
    svg.appendChild(elSvg('text', { x: (refB.px + 6).toFixed(1), y: (refB.py - 4).toFixed(1), 'font-size': 7.5, 'font-weight': 700, fill: 'var(--muted)' }, 'Ref. NM'));
  }

  let actScale = Math.max(0.12, Math.min(0.93, res.pct / 100));
  let actKe = !isProdrug && res.pct > 65 ? 0.085 : 0.18;
  if (isVkorc1) {
    // CYP2C9 altera PK (clearance de S-varfarina) enquanto VKORC1 altera PD (limiar terapêutico)
    const asScore = Number(res.score ?? 2.0);
    if (asScore >= 2.0) { actScale = 0.50; actKe = 0.18; }
    else if (asScore >= 1.0) { actScale = 0.68; actKe = 0.135; }
    else { actScale = 0.84; actKe = 0.095; }
  }
  const actB = buildBateman(actScale, actKe);
  const aucRatio = (actB.auc / Math.max(0.001, refB.auc)).toFixed(1);
  if (multidose) {
    const multi = computeMultidoseBatemanSeries(actScale, actKe, 0.72, 8, 24);
    const mPts = multi.series.map((pt) => `${(gx0 + (pt.hr / 24) * gW).toFixed(1)},${(gyBot - Math.min(0.97, pt.c) * gH).toFixed(1)}`).join(' ');
    svg.appendChild(elSvg('path', { d: `M ${gx0},${gyBot} L ${mPts.replace(/ /g, ' L ')} L ${gx1},${gyBot} Z`, fill: toneClr, opacity: 0.16 }));
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: toneClr, 'stroke-width': 2.8, 'stroke-linecap': 'round', points: mPts }));
    multi.doses.forEach((dHr, dIdx) => {
      const dx = gx0 + (dHr / 24) * gW;
      svg.appendChild(elSvg('line', { x1: dx.toFixed(1), y1: gyBot - 10, x2: dx.toFixed(1), y2: gyBot, stroke: toneClr, 'stroke-width': 1.6 }));
      svg.appendChild(elSvg('text', { x: (dx + 3).toFixed(1), y: gyBot - 3, 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: toneClr }, `D${dIdx + 1}`));
    });
  } else {
    svg.appendChild(elSvg('path', { d: `M ${gx0},${gyBot} L ${actB.pts.replace(/ /g, ' L ')} L ${gx1},${gyBot} Z`, fill: toneClr, opacity: 0.14 }));
    svg.appendChild(elSvg('polyline', { fill: 'none', stroke: toneClr, 'stroke-width': 2.8, 'stroke-linecap': 'round', points: actB.pts }));
    svg.appendChild(elSvg('circle', { cx: actB.px.toFixed(1), cy: actB.py.toFixed(1), r: 4.5, fill: toneClr, stroke: 'var(--surface)', 'stroke-width': 1.6 }));
  }
  svg.appendChild(elSvg('text', { x: (actB.px + 8).toFixed(1), y: Math.max(gyTop + 12, actB.py - 6).toFixed(1), 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: toneClr },
    `${res.diplotype} (${isVkorc1 ? `PK+PD · AUC ${aucRatio}×` : `AUC ${aucRatio}×`})`));

  host.appendChild(svg);
}

/* ═══════════════════════════════════════════════════════════════
 * 6. MINI-NGS / VCF PILEUP IGV (INDELS REAIS + STRAND BIAS SÓ ALT)
 * ═══════════════════════════════════════════════════════════════ */
export function renderVcfPileupSvg(host, v, caveat = '') {
  if (!host) return;
  host.textContent = '';
  if (!v) return;
  const vafDisp = v.vafPct !== null ? `${v.vafPct}%` : 'N/D';
  const posNum = Number(v.pos) || 1000;
  const maxDp = Math.max(40, Math.ceil((Number(v.dp) || 20) / 20) * 20);
  const isDel = String(v.ref || '').length > String(v.alt || '').length;
  const isIns = String(v.alt || '').length > String(v.ref || '').length;
  const indelDiff = Math.abs(String(v.ref || '').length - String(v.alt || '').length);

  const svg = makeStageSvg('0 0 640 236', `Pileup IGV de leituras NGS para variante ${v.id}`);
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 228, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 18, y: 22, 'font-size': 9.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `IGV PILEUP · ${v.gene} (${v.chrom}:${v.pos} ${v.ref}>${v.alt}) · DP=${v.dp}× · VAF=${vafDisp} · ${v.sbMetric}=${v.sb}`));

  const trackX = 44;
  const trackW = 492;
  const locusX = trackX + trackW * 0.5;
  svg.appendChild(elSvg('line', { x1: trackX, x2: trackX + trackW, y1: 34, y2: 34, stroke: 'var(--border)', 'stroke-width': 1 }));
  [
    [trackX, `${v.chrom}:${Math.max(1, posNum - 10)}`, 'start'],
    [locusX, `${v.chrom}:${posNum}`, 'middle'],
    [trackX + trackW, `${v.chrom}:${posNum + 10}`, 'end']
  ].forEach(([tx, lbl, anc]) => {
    svg.appendChild(elSvg('line', { x1: tx, x2: tx, y1: 31, y2: 37, stroke: 'var(--muted)', 'stroke-width': 1 }));
    svg.appendChild(elSvg('text', { x: tx, y: 30, 'text-anchor': anc, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, lbl));
  });

  // Track 1: Cobertura (preserva '0×')
  svg.appendChild(elSvg('rect', { x: trackX, y: 40, width: trackW, height: 34, rx: 4, fill: 'var(--surface-alt)', stroke: 'var(--border)', 'stroke-width': 0.9 }));
  [[47, `${maxDp}×`], [60, `${Math.round(maxDp / 2)}×`], [73, '0×']].forEach(([ty, lbl]) => {
    svg.appendChild(elSvg('text', { x: trackX - 5, y: ty, 'text-anchor': 'end', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, lbl));
  });
  const bins = 26;
  const bw = trackW / bins;
  const effVaf = v.vaf !== null ? v.vaf : 0.5;
  const dpRatio = Math.min(1, Math.max(0.1, (Number(v.dp) || 10) / maxDp));
  for (let bi = 0; bi < bins; bi++) {
    const isLocus = bi === 13;
    const hTot = Math.min(31, Math.max(4, Math.round(dpRatio * 30 * (0.86 + ((bi * 7) % 3) * 0.05))));
    const bx = trackX + bi * bw + 1;
    svg.appendChild(elSvg('rect', { x: bx.toFixed(1), y: (74 - hTot).toFixed(1), width: (bw - 2).toFixed(1), height: hTot, fill: 'var(--tpl-bot)', opacity: 0.72 }));
    if (isLocus && effVaf > 0) {
      const hAlt = Math.max(2, Math.round(hTot * effVaf));
      svg.appendChild(elSvg('rect', { x: bx.toFixed(1), y: (74 - hAlt).toFixed(1), width: (bw - 2).toFixed(1), height: hAlt, fill: isDel ? 'var(--fg)' : (isIns ? 'var(--base-u)' : 'var(--base-t)') }));
    }
  }
  const refDepth = v.adRef !== undefined && v.adRef !== null ? v.adRef : Math.round((Number(v.dp) || 0) * (1 - effVaf));
  const altDepth = v.adAlt !== undefined && v.adAlt !== null ? v.adAlt : Math.round((Number(v.dp) || 0) * effVaf);
  svg.appendChild(elSvg('text', { x: 544, y: 58, 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `DP ${v.dp}×`));
  svg.appendChild(elSvg('text', { x: locusX, y: 86, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
    `Ref: ${v.ref} (${refDepth}×)  |  Alt: ${v.alt} (${altDepth}×)${isDel ? ` · DEL −${indelDiff} pb` : (isIns ? ` · INS +${indelDiff} pb` : '')}`));

  // Track 2: 11 leituras pentagonais (Strand Bias aplicado SOMENTE aos reads ALT!)
  const totalReads = 11;
  const altCount = v.vaf !== null
    ? Math.max(v.adAlt > 0 ? 1 : 0, Math.round(effVaf * totalReads))
    : (v.gt === '1/1' || v.gt === '1|1' ? totalReads : Math.round(totalReads / 2));
  const hasSb = v.sb > 3.5 || v.fs > 60;
  for (let i = 0; i < totalReads; i++) {
    const y = 94 + i * 11.2;
    const isAlt = i < altCount;
    // REF mantém fita balanceada (→/←); viés de fita enviesa SOMENTE leituras ALT!
    const isFwd = isAlt && hasSb ? true : (i % 2 === 0);
    const rx = trackX + (i % 3) * 8;
    const rw = trackW - 22;
    const polyPts = isFwd
      ? `${rx},${y} ${rx + rw - 5},${y} ${rx + rw},${y + 3.6} ${rx + rw - 5},${y + 7.2} ${rx},${y + 7.2}`
      : `${rx + 5},${y} ${rx + rw},${y} ${rx + rw},${y + 7.2} ${rx + 5},${y + 7.2} ${rx},${y + 3.6}`;
    svg.appendChild(elSvg('polygon', {
      points: polyPts,
      fill: isAlt ? 'color-mix(in srgb, var(--base-t) 18%, var(--surface-alt))' : 'color-mix(in srgb, var(--muted) 15%, var(--surface-alt))',
      stroke: isAlt ? 'var(--base-t)' : 'color-mix(in srgb, var(--muted) 52%, var(--border))', 'stroke-width': 0.9
    }));
    if (isAlt) {
      if (isDel) {
        // Barra preta IGV de deleção com tamanho -N pb
        svg.appendChild(elSvg('line', { x1: locusX - 14, y1: y + 3.6, x2: locusX + 14, y2: y + 3.6, stroke: 'var(--fg)', 'stroke-width': 2.2 }));
        svg.appendChild(elSvg('rect', { x: locusX - 10, y: y - 0.5, width: 20, height: 8.2, rx: 2, fill: 'var(--fg)' }));
        svg.appendChild(elSvg('text', { x: locusX, y: y + 6.2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--surface)' }, `-${indelDiff}`));
      } else if (isIns) {
        svg.appendChild(elSvg('rect', { x: locusX - 9, y: y - 0.5, width: 18, height: 8.2, rx: 2, fill: 'var(--base-u)' }));
        svg.appendChild(elSvg('text', { x: locusX, y: y + 6.2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--on-base-u)' }, `+${indelDiff}`));
      } else {
        svg.appendChild(elSvg('rect', { x: locusX - 6, y: y - 0.5, width: 12, height: 8.2, rx: 2, fill: 'var(--base-t)' }));
        svg.appendChild(elSvg('text', { x: locusX, y: y + 6.2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--on-base-t)' }, v.alt.slice(0, 2)));
      }
    }
    svg.appendChild(elSvg('text', { x: 544, y: y + 6.2, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: isAlt ? 'var(--fg)' : 'var(--muted)' },
      `${isAlt ? v.alt.slice(0, 4) : v.ref.slice(0, 4)} ${isFwd ? '→Fwd' : '←Rev'}`));
  }
  svg.appendChild(elSvg('line', { x1: locusX, y1: 38, x2: locusX, y2: 222, stroke: 'var(--accent)', 'stroke-width': 1.1, 'stroke-dasharray': '3 3' }));
  host.appendChild(svg);
  if (caveat) {
    const p = document.createElement('p');
    p.className = 'muted-text u-mt-6 u-mb-0 u-fs-78';
    p.textContent = caveat;
    host.appendChild(p);
  }
}

/* ═══════════════════════════════════════════════════════════════
 * 7. EXPANSÃO DE TRINCAS (parentSex, SHERMAN & FXN AR BIALÉLICO)
 * ═══════════════════════════════════════════════════════════════ */
export function renderRepeatsSvg(host, { cls, ped, parentSex = 'paternal' }) {
  if (!host) return;
  host.textContent = '';
  const isFxnAr = Boolean(ped.isAutosomalRecessive || cls.locus.id === 'FXN');
  const isFmr1Pat = cls.locus.id === 'FMR1' && parentSex === 'paternal';

  const svg = makeStageSvg('0 0 640 214', 'Limiares de expansão de trincas e heredograma de antecipação genética');
  svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 206, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
  svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 9.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
    `${cls.locus.gene} (${cls.locus.motif}) · ${isFxnAr ? 'HERANÇA AUTOSSÔMICA RECESSIVA (BIALÉLICA)' : (isFmr1Pat ? 'PARADOXO DE SHERMAN (TRANSMISSÃO PATERNA)' : 'LIMIARES & ANTECIPAÇÃO (3 GERAÇÕES)')}`));

  const maxScale = Math.max(cls.locus.scaleMax, ...ped.generations.map(g => g.repeats + 10));
  const barX0 = 186;
  const barW = 316;
  const th = cls.locus.thresholds;
  const normX = barX0 + (th.normalMax / maxScale) * barW;
  const fullX = barX0 + (th.fullMin / maxScale) * barW;

  // 3/4 bandas rotuladas no topo
  svg.appendChild(elSvg('rect', { x: barX0, y: 44, width: Math.max(2, normX - barX0), height: 122, fill: 'var(--success-soft)', opacity: 0.55 }));
  svg.appendChild(elSvg('rect', { x: normX, y: 44, width: Math.max(2, fullX - normX), height: 122, fill: 'var(--supercoil-soft)', opacity: 0.55 }));
  svg.appendChild(elSvg('rect', { x: fullX, y: 44, width: Math.max(2, barX0 + barW - fullX), height: 122, fill: 'var(--danger-soft)', opacity: 0.55 }));
  svg.appendChild(elSvg('text', { x: (barX0 + normX) / 2, y: 39, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--success)' }, 'Normal'));
  svg.appendChild(elSvg('text', { x: (normX + fullX) / 2, y: 39, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--warn)' }, 'Interm./Pré'));
  svg.appendChild(elSvg('text', { x: (fullX + barX0 + barW) / 2, y: 39, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'Completa'));
  svg.appendChild(elSvg('line', { x1: fullX, y1: 42, x2: fullX, y2: 168, stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }));
  svg.appendChild(elSvg('text', { x: fullX, y: 182, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, `Limiar ≥${th.fullMin}×`));

  // Símbolos sexuais sincronizados com parentSex, Paradoxo de Sherman ou FXN AR!
  const sexSeq = isFxnAr
    ? ['M', 'F', 'M']
    : (isFmr1Pat ? ['M', 'F', 'M'] : (parentSex === 'paternal' ? ['M', 'M', 'F'] : ['F', 'F', 'M']));
  const fxnChildLbl = ped.generations?.[2]?.zone === 'normal' ? 'Filho (AA · Normal)' : 'Filho (aa · AR)';
  const genLabels = isFxnAr
    ? ['Pai (Port. Aa)', 'Mãe (Port. Aa)', fxnChildLbl]
    : (isFmr1Pat ? ['I-1 Pai (Pré)', 'II-1 Filha (Pré)', 'III-1 Neto (Mat.)'] : ped.generations.map(g => g.gen));

  ped.generations.forEach((g, idx) => {
    const y = 56 + idx * 38;
    const w = Math.max(12, Math.round((g.repeats / maxScale) * barW));
    const clr = g.zone === 'full' ? 'var(--danger)' : (g.zone === 'normal' ? 'var(--success)' : 'var(--warn)');
    const gx = 28;
    if (!isFxnAr && idx < 2) svg.appendChild(elSvg('line', { x1: gx, y1: y + 16, x2: gx, y2: y + 36, stroke: 'var(--muted)', 'stroke-width': 1.3 }));
    if (isFxnAr && idx === 1) svg.appendChild(elSvg('line', { x1: gx, y1: y + 16, x2: gx, y2: y + 36, stroke: 'var(--muted)', 'stroke-width': 1.3 }));
    const isMale = sexSeq[idx] === 'M';
    svg.appendChild(elSvg(isMale ? 'rect' : 'circle', isMale
      ? { x: gx - 7, y: y + 1, width: 14, height: 14, rx: 2, fill: isFxnAr && idx < 2 ? 'var(--surface)' : clr, stroke: clr, 'stroke-width': 1.8 }
      : { cx: gx, cy: y + 8, r: 7, fill: isFxnAr && idx < 2 ? 'var(--surface)' : clr, stroke: clr, 'stroke-width': 1.8 }
    ));
    if (isFxnAr && idx < 2) svg.appendChild(elSvg('circle', { cx: gx, cy: y + 8, r: 2.5, fill: clr }));
    svg.appendChild(elSvg('text', { x: 44, y: y + 12, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, genLabels[idx] || g.gen));
    svg.appendChild(elSvg('rect', { x: barX0, y: y + 1, width: barW, height: 16, rx: 6, fill: 'var(--border)', opacity: 0.45 }));
    svg.appendChild(elSvg('rect', { x: barX0, y: y + 1, width: w, height: 16, rx: 6, fill: clr }));
    const zTag = g.zone === 'full' ? 'Patogênica' : (g.zone === 'premutation' ? 'Pré-mut.' : (g.zone === 'reduced' ? 'Pen. Red.' : (g.zone === 'intermediate' ? 'Interm.' : 'Normal')));
    svg.appendChild(elSvg('text', { x: barX0 + barW + 8, y: y + 12.5, 'font-size': 8.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: clr },
      `${g.repeats}× (${zTag})`));
  });

  if (isFmr1Pat || isFxnAr) {
    svg.appendChild(elSvg('text', { x: 320, y: 199, 'text-anchor': 'middle', 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
      isFmr1Pat
        ? 'Paradoxo de Sherman: pai transmite pré-mutação estável às filhas; expansão completa (>200×) ocorre na meiose materna.'
        : 'FXN (Friedreich AR): ambos os pais são portadores (Aa); a doença manifesta-se na prole bialélica (aa).'));
  }
  host.appendChild(svg);
}
