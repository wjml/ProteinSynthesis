/**
 * assets/js/beta/advanced_genomics_studio.js
 * Controlador visual e SVG de Rodada J1:
 * - #lab-panel-regulation: Operon lac/trp, Reparo & Letalidade Sintética, Epigenética & Imprinting, Regra NMD 50–55 nt
 * - #lab-panel-clinical: Farmacogenética CPIC, Interpretador Mini-NGS/VCF c/ Pileup, Mutações Dinâmicas & Antecipação
 */

import {
  LAC_GENOTYPES,
  simulateLacOperon,
  simulateTrpOperon,
  DNA_REPAIR_PATHWAYS,
  evaluateSyntheticLethality,
  simulateChromatinState,
  IMPRINTING_SCENARIOS,
  evaluateNmdRule,
  PGX_GENES,
  evaluatePharmacogenetics,
  VCF_PRESET_TEXT,
  parseAndEvaluateVcf,
  REPEAT_DISORDERS,
  classifyRepeatExpansion,
  simulateAnticipationPedigree
} from './advanced_genomics_engines.js';
import { safeNumInput } from './research_engines.js';
import { getPref } from './store.js';
import { build3dDefs, emit3dCapsule, emit3dEnzymeBlob, emit3dSphere } from './svg_3d_defs.js';
import { elSvg } from './core/svg_export.js';

const $ = (id) => document.getElementById(id);

function makeStageSvg(viewBox, ariaLabel) {
  const svg = elSvg('svg', {
    viewBox,
    role: 'img',
    'aria-label': ariaLabel,
    class: 'stage-svg-responsive'
  });
  return svg;
}

export function initAdvancedGenomicsStudio({ exportSvgAsPng, downloadBlob, onSendToAcmg, onSendToWorkbench } = {}) {
  const mounted = new Set();

  const mountRegulationLab = () => {
    if (mounted.has('regulation')) return;
    mounted.add('regulation');

    // Sub-abas de Regulação & Reparo
    document.querySelectorAll('#reg-mode-tabs [data-reg-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.regTab;
        document.querySelectorAll('#reg-mode-tabs [data-reg-tab]').forEach(b => b.classList.toggle('active', b === btn));
        ['operon', 'repair', 'epigenetics', 'nmd'].forEach((t) => {
          const p = $(`reg-sub-${t}`);
          if (p) p.hidden = t !== tab;
        });
      });
    });

    // 1. Operon lac & trp (Nature/BioRender 2D diagram + alças trpL + EIIA^Glc)
    const isPoeEnabled = () => getPref('proteinSynthesis.poeMode', 'on') !== 'off';
    let lacPoeRevealed = !isPoeEnabled();
    const renderOperons = () => {
      const poeCardEl = $('lac-poe-card');
      if (poeCardEl) poeCardEl.hidden = !isPoeEnabled();
      const glucose = $('lac-glucose-select')?.value === 'high';
      const lactose = $('lac-lactose-select')?.value === 'present';
      const genotype = $('lac-genotype-select')?.value || 'wt';
      const lac = simulateLacOperon({ glucose, lactose, genotype });
      const trpMode = $('trp-level-select')?.value || 'low';
      const trp = simulateTrpOperon({ tryptophan: trpMode });

      if ($('operon-lac-badge')) {
        if (lacPoeRevealed) {
          $('operon-lac-badge').textContent = `lac: ${lac.levelPct}%`;
          $('operon-lac-badge').className = `badge mono ${lac.levelPct >= 50 ? 'is-ok' : ''}`;
        } else {
          $('operon-lac-badge').textContent = 'lac: ?% (preveja)';
          $('operon-lac-badge').className = 'badge mono';
        }
      }
      if ($('operon-summary-out')) {
        const lacLine = lacPoeRevealed
          ? lac.summary
          : 'Operon lac: selecione sua predição no quadro POE acima para revelar o nível de expressão.';
        $('operon-summary-out').textContent = `${lacLine}\n${trp.summary}`;
      }

      const host = $('operon-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 282', 'Diagrama estrutural dos operons bacterianos lac e trp');
      const agDefs = elSvg('defs');
      agDefs.innerHTML = build3dDefs('ag3d');
      svg.appendChild(agDefs);
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 274, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));

      // Bloco Superior: Operon lac (mascarado até predição POE para evitar spoiler)
      svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        lacPoeRevealed ? `OPERON LAC · ${lac.stateLabel}` : 'OPERON LAC · Aguardando predição POE'));
      svg.appendChild(elSvg('line', { x1: 24, y1: 68, x2: 616, y2: 68, stroke: 'var(--muted)', 'stroke-width': 3.5 }));

      const chipFill = (toneClr, active = true) => (active ? `color-mix(in srgb, ${toneClr} 24%, var(--surface))` : 'var(--surface)');
      const lacBlocks = lacPoeRevealed ? [
        [28, 56, 'CAP', lac.capActive ? 'var(--accent)' : 'var(--muted)', lac.capActive],
        [90, 56, 'P (Prom.)', 'var(--strand-lead)', true],
        [152, 54, 'O (Op.)', lac.repressorBound ? 'var(--danger)' : 'var(--success)', true],
        [214, 124, 'lacZ (β-gal)', lac.levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', lac.levelPct >= 50],
        [346, 124, 'lacY (Perm.)', lac.levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', lac.levelPct >= 50],
        [478, 128, 'lacA (Trans.)', lac.levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', lac.levelPct >= 50]
      ] : [
        [28, 56, 'CAP (?)', 'var(--muted)', false],
        [90, 56, 'P (Prom.)', 'var(--strand-lead)', true],
        [152, 54, 'O (?)', 'var(--muted)', false],
        [214, 124, 'lacZ (β-gal)', 'var(--muted)', false],
        [346, 124, 'lacY (Perm.)', 'var(--muted)', false],
        [478, 128, 'lacA (Trans.)', 'var(--muted)', false]
      ];
      const opParts = [];
      lacBlocks.forEach(([x, w, lbl, clr, isActive]) => {
        emit3dCapsule(opParts, {
          x, y: 53, width: w, height: 28, rx: 7,
          fill: chipFill(clr, isActive), stroke: clr, strokeWidth: isActive ? 1.8 : 1.1,
          label: lbl, ink: isActive ? 'var(--fg)' : 'var(--muted)', fontSize: 9.0,
          shadowFilter: isActive ? 'url(#ag3d-shadow)' : ''
        });
      });
      if (lacPoeRevealed) {
        if (lac.capActive) {
          emit3dEnzymeBlob(opParts, {
            cx: 56, cy: 38, rx: 32, ry: 11,
            fill: 'url(#ag3d-rad-accent)', stroke: 'var(--accent)', strokeWidth: 1.5,
            label: 'cAMP-CAP', ink: 'var(--accent)', fontSize: 7.4, shadowFilter: 'url(#ag3d-shadow)'
          });
          opParts.push(`<path d="M 88 38 Q 104 34 114 49" fill="none" stroke="var(--accent)" stroke-width="1.6"/>`);
        }
        if (lac.repressorBound) {
          // Tetrâmero LacI 3D em 4 subunidades esféricas sobre O
          [[173, 38], [185, 38], [173, 47], [185, 47]].forEach(([cx, cy]) => {
            emit3dSphere(opParts, { cx, cy, r: 5.8, fill: 'url(#ag3d-bead-danger)', stroke: 'var(--surface)', strokeWidth: 1, shadowFilter: 'url(#ag3d-shadow)' });
          });
          opParts.push(`<text x="200" y="46" font-size="8.2" font-weight="800" font-family="IBM Plex Mono, monospace" fill="var(--danger)">LacI</text>`);
        }
      }
      const opG = elSvg('g');
      opG.innerHTML = opParts.join('');
      svg.appendChild(opG);
      if (lacPoeRevealed) {
        if (lac.inducerExclusion) {
          svg.appendChild(elSvg('rect', { x: 422, y: 28, width: 194, height: 18, rx: 9, fill: 'var(--danger-soft)', stroke: 'var(--danger)', 'stroke-width': 1.2 }));
          svg.appendChild(elSvg('text', { x: 519, y: 40, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'EIIA^Glc bloqueia LacY (Exclusão indutor)'));
        }
        // Barra RNA Polimerase lacZYA
        svg.appendChild(elSvg('text', { x: 24, y: 100, 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `RNAm lacZYA: ${lac.levelPct}%`));
        svg.appendChild(elSvg('rect', { x: 214, y: 91, width: 392, height: 10, rx: 5, fill: 'var(--border)' }));
        svg.appendChild(elSvg('rect', {
          x: 214, y: 91, width: Math.max(6, Math.round((lac.levelPct / 100) * 392)), height: 10, rx: 5,
          fill: lac.levelPct >= 50 ? 'var(--success)' : (lac.levelPct > 0 ? 'var(--supercoil)' : 'var(--danger)')
        }));
      } else {
        svg.appendChild(elSvg('rect', { x: 214, y: 28, width: 224, height: 18, rx: 9, fill: 'var(--accent-soft)', stroke: 'var(--accent)', 'stroke-width': 1.1, 'stroke-dasharray': '3 2' }));
        svg.appendChild(elSvg('text', { x: 326, y: 40, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, 'Preveja acima para revelar cAMP-CAP / LacI'));
        svg.appendChild(elSvg('text', { x: 24, y: 100, 'font-size': 8.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'RNAm lacZYA: ?% (preveja)'));
        svg.appendChild(elSvg('rect', { x: 214, y: 91, width: 392, height: 10, rx: 5, fill: 'var(--surface)', stroke: 'var(--border)', 'stroke-dasharray': '4 3' }));
      }

      // Bloco Inferior: Operon trp + Esquema 2D das alças trpL
      svg.appendChild(elSvg('line', { x1: 18, y1: 118, x2: 622, y2: 118, stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
      svg.appendChild(elSvg('text', { x: 18, y: 136, 'font-size': 10.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `OPERON TRP (ATENUAÇÃO trpL 14 aa) · ${trp.stateLabel}`));
      svg.appendChild(elSvg('line', { x1: 24, y1: 172, x2: 432, y2: 172, stroke: 'var(--muted)', 'stroke-width': 3.5 }));

      const trpBlocks = [
        [24, 62, 'trpP/O', trp.trpRBound ? 'var(--danger)' : 'var(--success)', true],
        [92, 134, 'Líder trpL (1·2·3·4)', trp.antiterminator ? 'var(--accent)' : 'var(--supercoil)', true],
        [232, 198, 'trpE · D · C · B · A', trp.levelPct >= 50 ? 'var(--accent)' : 'var(--muted)', trp.levelPct >= 50]
      ];
      const trpParts = [];
      trpBlocks.forEach(([x, w, lbl, clr, isActive]) => {
        emit3dCapsule(trpParts, {
          x, y: 157, width: w, height: 28, rx: 7,
          fill: chipFill(clr, isActive), stroke: clr, strokeWidth: isActive ? 1.8 : 1.1,
          label: lbl, ink: isActive ? 'var(--fg)' : 'var(--muted)', fontSize: 8.6,
          shadowFilter: isActive ? 'url(#ag3d-shadow)' : ''
        });
      });
      const trpG = elSvg('g');
      trpG.innerHTML = trpParts.join('');
      svg.appendChild(trpG);
      // Caixa 2D grampo trpL à direita (x=444..622) com pareamento G≡C / A=U visível nas hastes
      svg.appendChild(elSvg('rect', { x: 444, y: 144, width: 178, height: 112, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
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
      if (trp.antiterminator) {
        // Antiterminador 2–3 orgânico + degraus de pareamento + ribossomo com relevo
        drawHairpinRungs(498, 524, 182, 224, 5, 'var(--accent)');
        svg.appendChild(elSvg('path', { d: 'M 462 228 Q 486 228 494 222 C 499 216 498 192 498 178 C 498 160 524 160 524 178 C 524 192 523 216 528 222 Q 536 228 584 228', fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linecap': 'round' }));
        svg.appendChild(elSvg('ellipse', { cx: 472, cy: 228, rx: 16, ry: 10, fill: 'color-mix(in srgb, var(--accent) 18%, var(--surface))', stroke: 'var(--accent)', 'stroke-width': 1.8 }));
        svg.appendChild(elSvg('text', { x: 472, y: 231, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--accent)' }, 'Ribo'));
        svg.appendChild(elSvg('text', { x: 511, y: 173, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' }, '2–3'));
        svg.appendChild(elSvg('text', { x: 533, y: 247, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--success)' }, 'Antiterminador → ON'));
      } else if (trpMode === 'no_translation') {
        drawHairpinRungs(474, 496, 184, 224, 4, 'var(--muted)');
        drawHairpinRungs(526, 548, 184, 224, 4, 'var(--danger)');
        svg.appendChild(elSvg('path', { d: 'M 456 228 Q 468 228 472 222 C 475 214 474 192 474 180 C 474 164 496 164 496 180 C 496 192 495 214 498 222 Q 504 228 522 228 Q 526 224 526 180 C 526 164 548 164 548 180 C 548 214 548 224 554 228 H 592', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 2.8, 'stroke-linecap': 'round' }));
        svg.appendChild(elSvg('text', { x: 485, y: 173, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--muted)' }, '1–2'));
        svg.appendChild(elSvg('text', { x: 537, y: 173, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, fill: 'var(--danger)' }, '3–4'));
        svg.appendChild(elSvg('text', { x: 533, y: 247, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--danger)' }, 'Sem Ribo: 1–2 + 3–4 STOP'));
      } else {
        drawHairpinRungs(524, 550, 180, 224, 5, 'var(--danger)');
        svg.appendChild(elSvg('path', { d: 'M 462 228 Q 512 228 520 222 C 525 216 524 192 524 176 C 524 158 550 158 550 176 C 550 192 549 216 554 222 Q 562 228 604 228', fill: 'none', stroke: 'var(--danger)', 'stroke-width': 3, 'stroke-linecap': 'round' }));
        svg.appendChild(elSvg('text', { x: 537, y: 171, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, '3–4'));
        [0, 1, 2, 3, 4].forEach((ui) => {
          const ux = 562 + ui * 9.5;
          svg.appendChild(elSvg('circle', { cx: ux, cy: 221, r: 4.1, fill: 'var(--base-u)', stroke: 'var(--surface)', 'stroke-width': 0.9 }));
          svg.appendChild(elSvg('text', { x: ux, y: 223.2, 'text-anchor': 'middle', 'font-size': 5.6, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: '#fff' }, 'U'));
        });
        svg.appendChild(elSvg('text', { x: 533, y: 247, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--danger)' }, 'Terminador Rho-indep.'));
      }

      svg.appendChild(elSvg('text', { x: 24, y: 215, 'font-size': 9.2, 'font-weight': 600, 'font-family': 'var(--font-sans)', fill: 'var(--fg)' },
        `Grampo: ${trp.hairpin}`));
      svg.appendChild(elSvg('text', { x: 24, y: 233, 'font-size': 8.9, 'font-family': 'var(--font-sans)', fill: 'var(--muted)' },
        `Ribossomo em trpL (UGG-UGG): ${trpMode === 'no_translation' ? 'Ausente' : (trp.ribosomeStalled ? 'Estacionado (expõe seg. 2)' : 'Avança rápido (cobre seg. 1–2)')}`));
      svg.appendChild(elSvg('text', { x: 24, y: 251, 'font-size': 8.9, 'font-family': 'var(--font-sans)', fill: 'var(--muted)' },
        `trpEDCBA: ${trp.levelPct}% · TrpR: ${trp.trpRBound ? 'Ligado ao operador (holorepressor Trp)' : 'Inativo (aporepressor)'}`));

      host.appendChild(svg);
    };
    const lacPoeCard = $('lac-poe-card');
    const lacPoeFb = $('lac-poe-fb');
    const resetLacPoe = () => {
      lacPoeRevealed = !isPoeEnabled();
      if (!lacPoeCard) return;
      lacPoeCard.hidden = !isPoeEnabled();
      lacPoeCard.querySelectorAll('[data-lac-poe]').forEach((b) => {
        b.disabled = false;
        b.classList.remove('is-correct', 'is-wrong');
      });
      if (lacPoeFb) {
        lacPoeFb.hidden = true;
        lacPoeFb.textContent = '';
      }
    };
    window.addEventListener('beta:settings-changed', (ev) => {
      if (ev?.detail && 'poeMode' in ev.detail) {
        if (!$('lac-glucose-select')) return;
        resetLacPoe();
        renderOperons();
      }
    });
    lacPoeCard?.addEventListener('click', (e) => {
      const btn = e.target.closest?.('[data-lac-poe]');
      if (!btn || btn.disabled) return;
      const glucose = $('lac-glucose-select')?.value === 'high';
      const lactose = $('lac-lactose-select')?.value === 'present';
      const genotype = $('lac-genotype-select')?.value || 'wt';
      const lac = simulateLacOperon({ glucose, lactose, genotype });
      const expected = lac.repressorBound ? 'off' : (lac.capActive ? 'high' : 'low');
      const ok = btn.dataset.lacPoe === expected;
      lacPoeRevealed = true;
      lacPoeCard.querySelectorAll('[data-lac-poe]').forEach((b) => {
        b.disabled = true;
        b.classList.toggle('is-correct', b.dataset.lacPoe === expected);
        if (!ok && b === btn) b.classList.add('is-wrong');
      });
      if (lacPoeFb) {
        const capState = lac.capActive ? 'cAMP-CAP ativo' : 'cAMP-CAP inativo';
        const opState = lac.repressorBound ? 'LacI ligado ao operador O' : 'Operador livre de LacI';
        lacPoeFb.textContent = `${ok ? '✓ Predição correta!' : '✗ Revise o mecanismo:'} lacZYA = ${lac.levelPct}% (${capState}; ${opState}).`;
        lacPoeFb.hidden = false;
      }
      renderOperons();
    });
    ['lac-glucose-select', 'lac-lactose-select', 'lac-genotype-select'].forEach(id => $(id)?.addEventListener('change', () => {
      document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } }));
      resetLacPoe();
      renderOperons();
    }));
    $('trp-level-select')?.addEventListener('change', renderOperons);
    $('operon-png-btn')?.addEventListener('click', () => exportSvgAsPng?.($('operon-svg-host')?.querySelector('svg'), 'operon-lac-trp.png'));
    renderOperons();

    // 2. Reparo de DNA & Letalidade Sintética (BRCA WT / Het / Hom × PARPi)
    const renderRepair = () => {
      const pKey = $('repair-pathway-select')?.value || 'MMR';
      const pw = DNA_REPAIR_PATHWAYS[pKey] || DNA_REPAIR_PATHWAYS.MMR;
      const brcaChecked = Boolean($('sl-brca-check')?.checked);
      const zygEl = $('sl-brca-zygosity');
      if (zygEl) zygEl.disabled = !brcaChecked;
      const brcaStatus = brcaChecked ? (zygEl?.value || 'hom') : 'wt';
      const parpi = Boolean($('sl-parpi-check')?.checked);
      const sl = evaluateSyntheticLethality({ brcaStatus, parpInhibitor: parpi });

      if ($('repair-detail-box')) {
        $('repair-detail-box').textContent =
          `${pw.name}\n• Lesão-alvo: ${pw.lesion}\n• Enzimas-chave: ${pw.enzymes.join(' → ')}\n• Fase do ciclo: ${pw.phase} | Fidelidade: ${pw.fidelity}\n• Síndrome clínica: ${pw.disease}`;
      }
      if ($('sl-summary-out')) {
        $('sl-summary-out').textContent = `${sl.status} (Viabilidade: ${sl.viabilityPct}%) — ${sl.mechanism}`;
      }

      const host = $('repair-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 226', 'Mecanismo de letalidade sintética BRCA x inibidor PARP e comparação de viabilidade celular');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 218, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `LETALIDADE SINTÉTICA (BER/PARP1 × HR/BRCA1-2) · VIA: ${pw.id}`));

      // Coluna esquerda (x=14..262): Fluxo mecanístico
      svg.appendChild(elSvg('rect', { x: 14, y: 34, width: 248, height: 176, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
      const flowNodes = [
        { y: 44, lbl: 'Quebra Fita Simples (SSB)', clr: 'var(--strand-lead)', on: true },
        { y: 82, lbl: parpi ? 'PARPi → Trapping PARP1!' : 'PARP1 (BER) Repara SSB ✓', clr: parpi ? 'var(--supercoil)' : 'var(--success)', on: true },
        { y: 120, lbl: 'Forquilha S → Colapso DSB', clr: parpi ? 'var(--danger)' : 'var(--muted)', on: parpi },
        { y: 158, lbl: brcaStatus === 'hom' ? 'BRCA⁻/⁻: HR Falha → Morte' : (brcaStatus === 'het' ? 'BRCA⁺/⁻: HR Resgata (84%)' : 'BRCA⁺/⁺: HR Resgata (86%)'), clr: brcaStatus === 'hom' && parpi ? 'var(--danger)' : 'var(--success)', on: true }
      ];
      flowNodes.forEach((fn, i) => {
        svg.appendChild(elSvg('rect', {
          x: 24, y: fn.y, width: 228, height: 28, rx: 6,
          fill: fn.on ? `color-mix(in srgb, ${fn.clr} 18%, var(--surface))` : 'var(--bg)',
          stroke: fn.clr, 'stroke-width': fn.on ? 1.6 : 1, opacity: fn.on ? 1 : 0.45
        }));
        svg.appendChild(elSvg('text', { x: 138, y: fn.y + 17.5, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)', opacity: fn.on ? 1 : 0.5 }, fn.lbl));
        if (i < flowNodes.length - 1) {
          svg.appendChild(elSvg('line', { x1: 138, y1: fn.y + 28, x2: 138, y2: fn.y + 38, stroke: 'var(--muted)', 'stroke-width': 1.5 }));
        }
      });

      // Coluna direita (x=272..626): Barras comparativas WT / Het / Hom
      const scenarios = [
        { s: 'wt', p: false, lbl: 'BRCA⁺/⁺ / Sem PARPi', sub: 'Normal' },
        { s: 'wt', p: true, lbl: 'BRCA⁺/⁺ / +PARPi', sub: 'Tecido Sadio' },
        { s: 'het', p: true, lbl: 'BRCA⁺/⁻ / +PARPi', sub: 'Portador (HR OK)' },
        { s: 'hom', p: false, lbl: 'BRCA⁻/⁻ / Sem PARPi', sub: 'Tumor Basal' },
        { s: 'hom', p: true, lbl: 'BRCA⁻/⁻ / +PARPi', sub: 'Letalidade' }
      ];
      scenarios.forEach((sc, idx) => {
        const res = evaluateSyntheticLethality({ brcaStatus: sc.s, parpInhibitor: sc.p });
        const active = sc.s === brcaStatus && sc.p === parpi;
        const y = 36 + idx * 35;
        if (active) {
          svg.appendChild(elSvg('rect', { x: 272, y: y - 3, width: 354, height: 30, rx: 6, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 1.8 }));
        }
        svg.appendChild(elSvg('text', { x: 278, y: y + 12, 'font-size': 8.4, 'font-weight': active ? 800 : 600, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, sc.lbl));
        svg.appendChild(elSvg('rect', { x: 278, y: y + 17, width: 210, height: 8, rx: 4, fill: 'var(--border)' }));
        svg.appendChild(elSvg('rect', {
          x: 278, y: y + 17, width: Math.max(8, Math.round((res.viabilityPct / 100) * 210)), height: 8, rx: 4,
          fill: res.syntheticLethality ? 'var(--danger)' : (res.viabilityPct >= 84 ? 'var(--success)' : 'var(--supercoil)')
        }));
        svg.appendChild(elSvg('text', { x: 496, y: y + 16, 'font-size': 8.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: res.syntheticLethality ? 'var(--danger)' : 'var(--fg)' },
          `${res.viabilityPct}% (${sc.sub})`));
      });
      host.appendChild(svg);
    };
    const markRegClinMission = () => document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } }));
    ['repair-pathway-select', 'sl-brca-check', 'sl-brca-zygosity', 'sl-parpi-check'].forEach(id => $(id)?.addEventListener('change', () => { renderRepair(); markRegClinMission(); }));
    renderRepair();

    // 3. Epigenética & Imprinting 15q / XIST (Cromatina 3D + Ideograma Vivo MS-MLPA)
    const renderEpigenetics = () => {
      const meth = Number($('epi-meth-slider')?.value ?? 15);
      const acet = Number($('epi-acet-slider')?.value ?? 85);
      if ($('epi-meth-val')) $('epi-meth-val').textContent = `${meth}%`;
      if ($('epi-acet-val')) $('epi-acet-val').textContent = `${acet}%`;
      const chr = simulateChromatinState({ cpgMethylationPct: meth, histoneAcetylationPct: acet });

      const impKey = $('imp-scenario-select')?.value || 'normal_15q';
      const imp = IMPRINTING_SCENARIOS[impKey] || IMPRINTING_SCENARIOS.normal_15q;

      if ($('epi-state-badge')) $('epi-state-badge').textContent = `Abertura ${chr.opennessPct}% · Transcrição ~${chr.expressionPct}%`;
      if ($('imp-detail-out')) {
        $('imp-detail-out').textContent =
          `${chr.state} (${chr.marks})\n` +
          `[${imp.name}] Alelo Paterno: ${imp.paternalAllele} | Alelo Materno: ${imp.maternalAllele}\n` +
          `Clínica: ${imp.phenotype} (${imp.methylationTest})`;
      }

      const host = $('epi-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 232', 'Nucleossomos 3D e ideograma epigenético de imprinting 15q11-q13 / XIST');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 224, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, chr.state));

      // Banda superior: Nucleossomos 3D estilizados com fita enrolada, caudas Ac e lollipops 5mC
      svg.appendChild(elSvg('line', { x1: 24, y1: 68, x2: 616, y2: 68, stroke: 'var(--strand-lead)', 'stroke-width': 3 }));
      const count = 6;
      const step = 42 + chr.nucleosomeGap * 1.15;
      const startX = Math.max(52, Math.round(320 - ((count - 1) * step) / 2));
      for (let i = 0; i < count; i++) {
        const cx = startX + i * step;
        const nucClr = meth >= 60 ? 'var(--danger)' : 'var(--accent)';
        svg.appendChild(elSvg('ellipse', { cx: cx + 2, cy: 71, rx: 19, ry: 17, fill: 'var(--border)', opacity: 0.45 }));
        svg.appendChild(elSvg('circle', {
          cx, cy: 68, r: 17,
          fill: `color-mix(in srgb, ${nucClr} 22%, var(--surface))`,
          stroke: nucClr, 'stroke-width': 2
        }));
        // Voltas da dupla-hélice ao redor do octâmero
        svg.appendChild(elSvg('path', { d: `M ${cx - 17} 63 Q ${cx} 54 ${cx + 17} 63 M ${cx - 17} 74 Q ${cx} 65 ${cx + 17} 74`, fill: 'none', stroke: 'var(--strand-lead)', 'stroke-width': 2 }));
        svg.appendChild(elSvg('text', { x: cx, y: 71, 'text-anchor': 'middle', 'font-size': 6.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'H2A–H4'));
        if (acet >= 45) {
          svg.appendChild(elSvg('line', { x1: cx + 10, y1: 52, x2: cx + 16, y2: 43, stroke: 'var(--success)', 'stroke-width': 1.5 }));
          svg.appendChild(elSvg('circle', { cx: cx + 18, cy: 40, r: 7, fill: 'var(--success)', stroke: 'var(--surface)' }));
          svg.appendChild(elSvg('text', { x: cx + 18, y: 42.6, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 800, fill: '#fff' }, 'Ac'));
        }
        if (meth >= 35 && i < count - 1) {
          const mx = cx + step / 2;
          svg.appendChild(elSvg('line', { x1: mx, y1: 68, x2: mx, y2: 50, stroke: 'var(--danger)', 'stroke-width': 1.6 }));
          svg.appendChild(elSvg('circle', { cx: mx, cy: 45, r: 7, fill: 'var(--danger)', stroke: 'var(--surface)' }));
          svg.appendChild(elSvg('text', { x: mx, y: 47.6, 'text-anchor': 'middle', 'font-size': 6.6, 'font-weight': 800, fill: '#fff' }, 'Me'));
        }
      }
      svg.appendChild(elSvg('text', { x: 18, y: 112, 'font-size': 8.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
        `CpG 5mC: ${meth}% | Acetilação (HAT): ${acet}% | RNA Pol II: ${chr.opennessPct >= 60 ? 'Acoplamento livre ✓' : (chr.opennessPct <= 35 ? 'Bloqueado (Heterocromatina) ✕' : 'Acesso parcial')}`));

      // Banda inferior: Ideograma Imprinting 15q11-q13 / XIST + Simulador MS-MLPA
      svg.appendChild(elSvg('line', { x1: 18, y1: 124, x2: 622, y2: 124, stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
      svg.appendChild(elSvg('text', { x: 18, y: 141, 'font-size': 9.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `CENÁRIO CLÍNICO: ${imp.name}`));

      if (impKey === 'x_inactivation') {
        svg.appendChild(elSvg('rect', { x: 24, y: 152, width: 276, height: 58, rx: 8, fill: 'color-mix(in srgb, var(--success) 14%, var(--surface))', stroke: 'var(--success)' }));
        svg.appendChild(elSvg('text', { x: 36, y: 171, 'font-size': 9.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--success)' }, 'Xa (Cromossomo X Ativo)'));
        svg.appendChild(elSvg('text', { x: 36, y: 189, 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'XIST silenciado · Transcrição normal'));
        svg.appendChild(elSvg('text', { x: 36, y: 202, 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Mosaicismo somático 46,XX (~50:50)'));

        svg.appendChild(elSvg('rect', { x: 314, y: 152, width: 302, height: 58, rx: 8, fill: 'color-mix(in srgb, var(--danger) 14%, var(--surface))', stroke: 'var(--danger)' }));
        svg.appendChild(elSvg('text', { x: 326, y: 171, 'font-size': 9.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, 'Xi (Corpúsculo de Barr · Heterocromatina)'));
        svg.appendChild(elSvg('text', { x: 326, y: 189, 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'lncRNA XIST + PRC2 (H3K27me3)'));
        svg.appendChild(elSvg('text', { x: 326, y: 202, 'font-size': 7.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, 'Escape: PAR1/PAR2 + genes em Xp (KDM6A)'));
      } else {
        const patLost = impKey === 'pws_del_pat' || impKey === 'pws_upd_mat';
        const matLost = impKey === 'as_del_mat' || impKey === 'as_upd_pat';
        const ubeMut = impKey === 'as_ube3a_mut';
        const drawChr15 = (x, y, role, snrpnOn, ubeOn, delTag, mutTag) => {
          svg.appendChild(elSvg('rect', { x, y, width: 286, height: 26, rx: 13, fill: delTag ? 'var(--bg)' : 'var(--surface)', stroke: delTag ? 'var(--danger)' : 'var(--border)', 'stroke-dasharray': delTag ? '4 3' : '' }));
          svg.appendChild(elSvg('text', { x: x + 12, y: y + 16.5, 'font-size': 8.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, role));
          if (delTag) {
            svg.appendChild(elSvg('text', { x: x + 175, y: y + 16.5, 'text-anchor': 'middle', 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' }, delTag));
          } else {
            svg.appendChild(elSvg('rect', { x: x + 88, y: y + 4, width: 88, height: 18, rx: 9, fill: snrpnOn ? 'var(--success-soft)' : 'var(--danger-soft)', stroke: snrpnOn ? 'var(--success)' : 'var(--danger)' }));
            svg.appendChild(elSvg('text', { x: x + 132, y: y + 16, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: snrpnOn ? 'var(--success)' : 'var(--danger)' }, `SNRPN ${snrpnOn ? 'ON' : 'Me✕'}`));
            svg.appendChild(elSvg('rect', { x: x + 184, y: y + 4, width: 92, height: 18, rx: 9, fill: mutTag ? 'var(--danger-soft)' : (ubeOn ? 'var(--success-soft)' : 'var(--bg)'), stroke: mutTag ? 'var(--danger)' : (ubeOn ? 'var(--success)' : 'var(--muted)') }));
            svg.appendChild(elSvg('text', { x: x + 230, y: y + 16, 'text-anchor': 'middle', 'font-size': 7.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: mutTag ? 'var(--danger)' : (ubeOn ? 'var(--success)' : 'var(--muted)') }, mutTag ? 'UBE3A LOF✕' : `UBE3A ${ubeOn ? 'ON' : 'ATS✕'}`));
          }
        };
        drawChr15(20, 152, 'Pai (15q)', !patLost, false, impKey === 'pws_del_pat' ? 'DELETADO' : (impKey === 'pws_upd_mat' ? 'AUSENTE (UPDmat)' : ''), false);
        drawChr15(20, 184, 'Mãe (15q)', false, !matLost && !ubeMut, impKey === 'as_del_mat' ? 'DELETADO' : (impKey === 'as_upd_pat' ? 'AUSENTE (UPDpat)' : ''), ubeMut);

        // Mini-painel MS-MLPA à direita
        svg.appendChild(elSvg('rect', { x: 322, y: 152, width: 298, height: 58, rx: 8, fill: 'var(--surface)', stroke: 'var(--border)' }));
        svg.appendChild(elSvg('text', { x: 334, y: 168, 'font-size': 8.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'Diagnóstico MS-MLPA (SNRPN)'));
        const patFrac = patLost ? 0 : (impKey === 'as_upd_pat' || impKey === 'as_del_mat' ? 100 : 50);
        const matFrac = 100 - patFrac;
        svg.appendChild(elSvg('rect', { x: 334, y: 176, width: 128, height: 12, rx: 4, fill: 'var(--border)' }));
        if (patFrac > 0) svg.appendChild(elSvg('rect', { x: 334, y: 176, width: Math.round((patFrac / 100) * 128), height: 12, rx: 4, fill: 'var(--accent)' }));
        svg.appendChild(elSvg('text', { x: 470, y: 185, 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, `Não-met (Pat): ${patFrac}%`));
        svg.appendChild(elSvg('rect', { x: 334, y: 193, width: 128, height: 12, rx: 4, fill: 'var(--border)' }));
        if (matFrac > 0) svg.appendChild(elSvg('rect', { x: 334, y: 193, width: Math.round((matFrac / 100) * 128), height: 12, rx: 4, fill: 'var(--danger)' }));
        svg.appendChild(elSvg('text', { x: 470, y: 202, 'font-size': 7.6, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, `Metilada (Mat): ${matFrac}%`));
      }
      host.appendChild(svg);
    };
    ['epi-meth-slider', 'epi-acet-slider'].forEach(id => $(id)?.addEventListener('input', () => { renderEpigenetics(); markRegClinMission(); }));
    $('imp-scenario-select')?.addEventListener('change', () => { renderEpigenetics(); markRegClinMission(); });
    renderEpigenetics();

    // 4. Splicing & NMD (m⁷G + Start-Proximal ≤100 nt + EJC −24 nt + 3'-UTR Íntron + Ribossomo)
    const renderNmd = () => {
      const ptcPosNt = Number($('nmd-ptc-slider')?.value ?? 260);
      const has3UtrIntron = Boolean($('nmd-3utr-intron-check')?.checked);
      if ($('nmd-ptc-val')) $('nmd-ptc-val').textContent = `nt ${ptcPosNt}`;
      const res = evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt, has3UtrIntron });
      if ($('nmd-outcome-badge')) {
        $('nmd-outcome-badge').textContent = res.outcome === 'nmd' ? 'NMD Ativado' : (res.outcome === 'borderline' ? 'Limiar 50–55 nt' : 'Escape ao NMD');
      }
      if ($('nmd-summary-out')) {
        $('nmd-summary-out').textContent = `${res.label} (Éxon ${res.ptcExon} · Última junção em nt ${res.lastEjcNt})\n${res.proteinEffect}`;
      }

      const host = $('nmd-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 206', 'Régua NMD com m7G Cap, zona start-proximal 100 nt, EJCs -24 nt, última junção e cauda Poli-A');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 198, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `REGRA NMD (50–55 NT · START ≤100 NT · EJC −24 NT) · PTC @ NT ${res.ptcPosNt}`));

      const x0 = 56;
      const wScale = 508 / res.totalNt;
      const barY = 92;
      // m⁷G Cap 5' e Cauda Poli-A
      svg.appendChild(elSvg('circle', { cx: 30, cy: barY + 14, r: 14, fill: 'color-mix(in srgb, var(--enz-topo) 22%, var(--surface))', stroke: 'var(--enz-topo)', 'stroke-width': 1.8 }));
      svg.appendChild(elSvg('text', { x: 30, y: barY + 17, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'm⁷G'));
      svg.appendChild(elSvg('rect', { x: x0 + res.totalNt * wScale + 4, y: barY + 4, width: 58, height: 20, rx: 10, fill: 'color-mix(in srgb, var(--enz-lig) 20%, var(--surface))', stroke: 'var(--enz-lig)' }));
      svg.appendChild(elSvg('text', { x: x0 + res.totalNt * wScale + 33, y: barY + 17, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'Poli-A'));

      // Zona start-proximal <= 100 nt
      const spW = 100 * wScale;
      svg.appendChild(elSvg('rect', { x: x0, y: barY + 32, width: spW, height: 10, rx: 3, fill: 'var(--supercoil-soft)', stroke: 'var(--supercoil)' }));
      svg.appendChild(elSvg('text', { x: x0 + spW / 2, y: barY + 54, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--supercoil)' }, '≤100 nt Escape'));

      res.exonBounds.forEach((eb, i) => {
        const ex = x0 + (eb.start - 1) * wScale;
        const ew = Math.max(12, eb.len * wScale - 2);
        svg.appendChild(elSvg('rect', {
          x: ex, y: barY, width: ew, height: 28, rx: 4,
          fill: i === res.exonBounds.length - 1 ? 'var(--surface)' : 'var(--accent-soft)',
          stroke: 'var(--accent)', 'stroke-width': 1.5
        }));
        svg.appendChild(elSvg('text', { x: ex + ew / 2, y: barY + 18, 'text-anchor': 'middle', 'font-size': 8.4, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
          `Éxon ${eb.exon} (${eb.len})`));
        if (i < res.exonBounds.length - 1) {
          const juncX = ex + ew + 1;
          const ejcX = Math.max(ex + 10, juncX - 24 * wScale);
          const isLast = i === res.exonBounds.length - 2;
          svg.appendChild(elSvg('line', { x1: juncX, y1: barY - 2, x2: juncX, y2: barY + 30, stroke: 'var(--border)', 'stroke-width': 1.2, 'stroke-dasharray': '2 2' }));
          svg.appendChild(elSvg('rect', { x: ejcX - 14, y: barY - 22, width: 28, height: 15, rx: 7.5, fill: isLast ? 'var(--strand-lead)' : 'var(--muted)' }));
          svg.appendChild(elSvg('text', { x: ejcX, y: barY - 11.5, 'text-anchor': 'middle', 'font-size': 7.2, 'font-weight': 800, fill: '#fff' }, 'EJC'));
        }
      });

      if (has3UtrIntron) {
        const utrEjcX = x0 + (res.totalNt - 24) * wScale;
        svg.appendChild(elSvg('rect', { x: utrEjcX - 18, y: barY - 22, width: 36, height: 15, rx: 7.5, fill: 'var(--accent)' }));
        svg.appendChild(elSvg('text', { x: utrEjcX, y: barY - 11.5, 'text-anchor': 'middle', 'font-size': 7.0, 'font-weight': 800, fill: 'var(--on-accent)' }, '3\'EJC'));
      }

      // Zona crítica 50–55 nt à montante da última junção
      const zStart = x0 + (res.lastEjcNt - 55) * wScale;
      const zEnd = x0 + res.lastEjcNt * wScale;
      svg.appendChild(elSvg('rect', { x: zStart, y: barY + 32, width: zEnd - zStart, height: 10, rx: 3, fill: 'var(--danger-soft)', stroke: 'var(--danger)' }));
      svg.appendChild(elSvg('text', { x: (zStart + zEnd) / 2, y: barY + 54, 'text-anchor': 'middle', 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' },
        '<50–55 nt (Escape)'));

      // Marcador PTC + Ribossomo estacionado + cota Δ nt
      const ptcX = x0 + (res.ptcPosNt - 1) * wScale;
      const ptcClr = res.outcome === 'nmd' ? 'var(--accent)' : (res.outcome === 'borderline' ? 'var(--supercoil)' : 'var(--danger)');
      svg.appendChild(elSvg('line', { x1: ptcX, y1: 52, x2: ptcX, y2: barY + 34, stroke: ptcClr, 'stroke-width': 2.4 }));
      svg.appendChild(elSvg('ellipse', { cx: ptcX, cy: barY + 14, rx: 14, ry: 21, fill: `color-mix(in srgb, ${ptcClr} 18%, transparent)`, stroke: ptcClr, 'stroke-width': 1.4, 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('rect', { x: ptcX - 28, y: 34, width: 56, height: 17, rx: 8.5, fill: ptcClr }));
      svg.appendChild(elSvg('text', { x: ptcX, y: 45.5, 'text-anchor': 'middle', 'font-size': 8.0, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: '#fff' }, 'PTC ★'));
      svg.appendChild(elSvg('text', { x: 18, y: 186, 'font-size': 8.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
        `Distância PTC → última junção: ${res.distUpstreamOfLastEjc} nt | Complexo UPF1: ${res.outcome === 'nmd' ? 'Recrutado (Decaimento via SMG6)' : 'Bloqueado / Atenuado'}`));

      host.appendChild(svg);
    };
    $('nmd-ptc-slider')?.addEventListener('input', () => { renderNmd(); markRegClinMission(); });
    $('nmd-3utr-intron-check')?.addEventListener('change', () => { renderNmd(); markRegClinMission(); });
    document.querySelectorAll('[data-nmd-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if ($('nmd-ptc-slider')) $('nmd-ptc-slider').value = btn.dataset.nmdPreset;
        renderNmd();
        markRegClinMission();
      });
    });
    renderNmd();
  };

  const mountClinicalLab = () => {
    if (mounted.has('clinical')) return;
    mounted.add('clinical');

    document.querySelectorAll('#clin-mode-tabs [data-clin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.clinTab;
        document.querySelectorAll('#clin-mode-tabs [data-clin-tab]').forEach(b => b.classList.toggle('active', b === btn));
        ['pgx', 'ngs', 'repeats'].forEach((t) => {
          const p = $(`clin-sub-${t}`);
          if (p) p.hidden = t !== tab;
        });
      });
    });

    // 1. Farmacogenética CPIC (PK/AUC Flow + Janela Terapêutica)
    const syncPgxDiplotypes = () => {
      const geneKey = $('pgx-gene-select')?.value || 'CYP2D6';
      const dipSel = $('pgx-diplotype-select');
      const gene = PGX_GENES[geneKey] || PGX_GENES.CYP2D6;
      if (!dipSel) return;
      dipSel.textContent = '';
      Object.entries(gene.diplotypes).forEach(([k, v]) => {
        const opt = document.createElement('option');
        opt.value = k;
        opt.textContent = v.label;
        dipSel.appendChild(opt);
      });
    };
    const renderPgx = () => {
      const geneKey = $('pgx-gene-select')?.value || 'CYP2D6';
      const dip = $('pgx-diplotype-select')?.value;
      const res = evaluatePharmacogenetics(geneKey, dip);
      if ($('pgx-phenotype-badge')) $('pgx-phenotype-badge').textContent = `${res.phenotype} · ${res.asBadge}`;
      if ($('pgx-out')) {
        $('pgx-out').textContent =
          `Fármaco: ${res.drug} | Mecanismo: ${res.role}\n` +
          `Zona Clínica: ${res.zone} → Conduta CPIC: ${res.rec}`;
      }
      const host = $('pgx-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 236', 'Curva farmacocinética CPIC e janela terapêutica');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 228, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `CPIC · ${res.geneLabel} [${res.diplotype} · ${res.asBadge}] → ${res.zone}`));

      // Cards PK/AUC no topo
      const toneClr = res.tone === 'danger' ? 'var(--danger)' : (res.tone === 'warn' ? 'var(--supercoil)' : 'var(--success)');
      const pkCards = [
        [18, 178, 'Substrato / Fármaco', res.drug.split('/')[0].trim(), 'var(--strand-lead)'],
        [216, 206, 'Enzima / Transportador', `${res.geneKey} (${res.asBadge})`, 'var(--accent)'],
        [442, 180, 'Exposição Sistêmica', res.phenotype, toneClr]
      ];
      pkCards.forEach(([x, w, sub, main, clr], idx) => {
        svg.appendChild(elSvg('rect', { x, y: 32, width: w, height: 34, rx: 7, fill: `color-mix(in srgb, ${clr} 14%, var(--surface))`, stroke: clr, 'stroke-width': 1.3 }));
        svg.appendChild(elSvg('text', { x: x + w / 2, y: 45, 'text-anchor': 'middle', 'font-size': 7.4, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--muted)' }, sub));
        svg.appendChild(elSvg('text', { x: x + w / 2, y: 59, 'text-anchor': 'middle', 'font-size': 8.3, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, main.slice(0, 26)));
        if (idx < 2) {
          const ax = x + w + 3;
          svg.appendChild(elSvg('text', { x: ax + 6, y: 53, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: 'var(--muted)' }, '→'));
        }
      });

      // Gráfico Farmacocinético C(t) × Tempo (h) com Faixas Clínica
      const gx0 = 54, gx1 = 612, gyTop = 82, gyBot = 206;
      const gW = gx1 - gx0, gH = gyBot - gyTop;
      const yTox = gyTop + 26;
      const yMinEff = gyBot - 32;

      // Zona Toxicidade (topo)
      svg.appendChild(elSvg('rect', { x: gx0, y: gyTop, width: gW, height: yTox - gyTop, fill: 'var(--danger)', opacity: 0.10 }));
      // Faixa Janela Terapêutica (meio)
      svg.appendChild(elSvg('rect', { x: gx0, y: yTox, width: gW, height: yMinEff - yTox, fill: 'var(--success)', opacity: 0.13 }));
      // Zona Sub-terapêutica (base)
      svg.appendChild(elSvg('rect', { x: gx0, y: yMinEff, width: gW, height: gyBot - yMinEff, fill: 'var(--muted)', opacity: 0.08 }));

      // Linhas limiares tracejadas + rótulos à direita
      svg.appendChild(elSvg('line', { x1: gx0, y1: yTox, x2: gx1, y2: yTox, stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '4 3', opacity: 0.78 }));
      svg.appendChild(elSvg('line', { x1: gx0, y1: yMinEff, x2: gx1, y2: yMinEff, stroke: 'var(--muted)', 'stroke-width': 1.1, 'stroke-dasharray': '4 3', opacity: 0.65 }));
      svg.appendChild(elSvg('text', { x: gx1 - 6, y: gyTop + 14, 'text-anchor': 'end', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--danger)' }, 'Limiar de Toxicidade / Contraind.'));
      svg.appendChild(elSvg('text', { x: gx1 - 6, y: yTox + 14, 'text-anchor': 'end', 'font-size': 7.8, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--success)' }, 'Janela Terapêutica'));
      svg.appendChild(elSvg('text', { x: gx1 - 6, y: yMinEff + 12, 'text-anchor': 'end', 'font-size': 7.4, 'font-weight': 600, 'font-family': 'var(--font-sans)', fill: 'var(--muted)' }, 'Ineficaz / Sub-terapêutica'));

      // Eixos C(t) e Tempo
      svg.appendChild(elSvg('line', { x1: gx0, y1: gyTop, x2: gx0, y2: gyBot, stroke: 'var(--border)', 'stroke-width': 1.3 }));
      svg.appendChild(elSvg('line', { x1: gx0, y1: gyBot, x2: gx1, y2: gyBot, stroke: 'var(--border)', 'stroke-width': 1.3 }));
      svg.appendChild(elSvg('text', { x: 18, y: (gyTop + gyBot) / 2, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--muted)', transform: `rotate(-90 18 ${(gyTop + gyBot) / 2})` }, 'Conc. Plasmática'));
      [0, 4, 8, 12, 24].forEach((hr, idx) => {
        const tx = gx0 + (idx / 4) * gW;
        svg.appendChild(elSvg('text', { x: tx, y: gyBot + 14, 'text-anchor': 'middle', 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `${hr}h`));
      });

      // Curva PK de referência (NM) pontilhada sutil
      const pkPath = (peakRatio, tPeakFrac) => {
        const px = gx0 + gW * tPeakFrac;
        const py = gyBot - Math.max(0.08, Math.min(0.96, peakRatio)) * gH;
        return {
          px, py,
          d: `M ${gx0} ${gyBot} C ${gx0 + gW * 0.06} ${gyBot - gH * peakRatio * 0.85}, ${px - gW * 0.06} ${py}, ${px} ${py} C ${px + gW * 0.14} ${py}, ${gx0 + gW * 0.56} ${gyBot - gH * peakRatio * 0.25}, ${gx1} ${gyBot - 4}`
        };
      };
      const isNormal = /Normal\s*\(NM\)/i.test(res.phenotype || '');
      const refCurve = pkPath(0.55, 0.24);
      svg.appendChild(elSvg('path', { d: refCurve.d, fill: 'none', stroke: 'var(--muted)', 'stroke-width': isNormal ? 1.2 : 1.5, 'stroke-dasharray': '4 3', opacity: isNormal ? 0.35 : 0.65 }));
      if (!isNormal) {
        svg.appendChild(elSvg('text', { x: (refCurve.px + 6).toFixed(1), y: (refCurve.py - 4).toFixed(1), 'font-size': 7.2, 'font-weight': 700, 'font-family': 'var(--font-sans)', fill: 'var(--muted)' }, 'Ref. NM'));
      }

      // Curva PK ativa do genótipo selecionado
      const peakRatio = Math.max(0.14, Math.min(0.94, res.pct / 100));
      const tPeakFrac = res.pct > 70 ? 0.19 : (res.pct < 30 ? 0.32 : 0.24);
      const actCurve = pkPath(peakRatio, tPeakFrac);
      svg.appendChild(elSvg('path', { d: `${actCurve.d} L ${gx1} ${gyBot} Z`, fill: toneClr, opacity: 0.14 }));
      svg.appendChild(elSvg('path', { d: actCurve.d, fill: 'none', stroke: toneClr, 'stroke-width': 2.8, 'stroke-linecap': 'round' }));
      svg.appendChild(elSvg('circle', { cx: actCurve.px.toFixed(1), cy: actCurve.py.toFixed(1), r: 4.5, fill: toneClr, stroke: 'var(--surface)', 'stroke-width': 1.6 }));
      svg.appendChild(elSvg('text', { x: (actCurve.px + 8).toFixed(1), y: Math.max(gyTop + 12, actCurve.py - 6).toFixed(1), 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: toneClr }, `Cmax · ${res.diplotype}`));
      host.appendChild(svg);
    };
    $('pgx-gene-select')?.addEventListener('change', () => { syncPgxDiplotypes(); renderPgx(); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } })); });
    $('pgx-diplotype-select')?.addEventListener('change', () => { renderPgx(); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } })); });
    syncPgxDiplotypes();
    renderPgx();

    // 2. Mini-NGS / VCF + Pileup IGV (Histograma Cobertura + Fitas Fwd/Rev + SB + Caveat)
    if ($('vcf-input') && !$('vcf-input').value.trim()) $('vcf-input').value = VCF_PRESET_TEXT;
    let lastParsedVcf = null;
    let selectedVcfIdx = 0;

    const renderVcfPileup = (v, caveat = '') => {
      const host = $('vcf-pileup-svg');
      if (!host) return;
      host.textContent = '';
      if (!v) return;
      const vafDisp = v.vafPct !== null ? `${v.vafPct}%` : 'N/D';
      const posNum = Number(v.pos) || 1000;
      const maxDp = Math.max(40, Math.ceil((Number(v.dp) || 20) / 20) * 20);
      const svg = makeStageSvg('0 0 640 226', `Pileup IGV de leituras NGS para variante ${v.id}`);
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 218, rx: 10, fill: 'var(--surface)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 22, 'font-size': 9.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `IGV PILEUP · ${v.gene} (${v.chrom}:${v.pos} ${v.ref}>${v.alt}) · DP=${v.dp}× · VAF=${vafDisp} · ${v.sbMetric}=${v.sb}`));

      // Régua genômica de coordenadas acima da cobertura
      const trackX = 44;
      const trackW = 496;
      const locusX = trackX + trackW * 0.5;
      svg.appendChild(elSvg('line', { x1: trackX, x2: trackX + trackW, y1: 35, y2: 35, stroke: 'var(--border)', 'stroke-width': 1 }));
      [
        [trackX, `${v.chrom}:${Math.max(1, posNum - 10)}`, 'start'],
        [locusX, `${v.chrom}:${posNum}`, 'middle'],
        [trackX + trackW, `${v.chrom}:${posNum + 10}`, 'end']
      ].forEach(([tx, lbl, anc]) => {
        svg.appendChild(elSvg('line', { x1: tx, x2: tx, y1: 32, y2: 38, stroke: 'var(--muted)', 'stroke-width': 1 }));
        svg.appendChild(elSvg('text', { x: tx, y: 31, 'text-anchor': anc, 'font-size': 6.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, lbl));
      });

      // Track 1: Histograma de Cobertura com eixo Y real (0x..maxDp×)
      svg.appendChild(elSvg('rect', { x: trackX, y: 42, width: trackW, height: 34, rx: 4, fill: 'var(--surface-alt)', stroke: 'var(--border)', 'stroke-width': 0.9 }));
      [
        [48, `${maxDp}×`],
        [61, `${Math.round(maxDp / 2)}×`],
        [75, '0×']
      ].forEach(([ty, lbl]) => {
        svg.appendChild(elSvg('text', { x: trackX - 5, y: ty, 'text-anchor': 'end', 'font-size': 6.8, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, lbl));
      });
      const bins = 26;
      const bw = trackW / bins;
      const effVaf = v.vaf !== null ? v.vaf : 0.5;
      const dpRatio = Math.min(1, Math.max(0.08, (Number(v.dp) || 10) / maxDp));
      for (let bi = 0; bi < bins; bi++) {
        const isLocus = bi === 13;
        const shape = Math.max(0.55, 1 - Math.abs(bi - 13) * 0.025);
        const hTot = Math.min(31, Math.max(4, Math.round(dpRatio * 30 * shape)));
        const bx = trackX + bi * bw + 1;
        svg.appendChild(elSvg('rect', { x: bx.toFixed(1), y: (76 - hTot).toFixed(1), width: (bw - 2).toFixed(1), height: hTot, fill: 'var(--tpl-bot)', opacity: 0.72 }));
        if (isLocus && effVaf > 0) {
          const hAlt = Math.max(2, Math.round(hTot * effVaf));
          svg.appendChild(elSvg('rect', { x: bx.toFixed(1), y: (76 - hAlt).toFixed(1), width: (bw - 2).toFixed(1), height: hAlt, fill: 'var(--base-t)' }));
        }
      }
      const refDepth = v.adRef !== undefined && v.adRef !== null ? v.adRef : Math.round((Number(v.dp) || 0) * (1 - effVaf));
      const altDepth = v.adAlt !== undefined && v.adAlt !== null ? v.adAlt : Math.round((Number(v.dp) || 0) * effVaf);
      svg.appendChild(elSvg('text', { x: 548, y: 60, 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, `DP ${v.dp}×`));
      svg.appendChild(elSvg('text', { x: locusX, y: 88, 'text-anchor': 'middle', 'font-size': 7.8, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--accent)' },
        `Ref: ${v.ref} (${refDepth}×)  |  Alt: ${v.alt} (${altDepth}×)`));

      // Track 2: 11 leituras alinhadas Fwd / Rev com marca de variante no centro
      const totalReads = 11;
      const altCount = v.vaf !== null
        ? Math.max(v.adAlt > 0 ? 1 : 0, Math.round(effVaf * totalReads))
        : (v.gt === '1/1' || v.gt === '1|1' ? totalReads : Math.round(totalReads / 2));
      for (let i = 0; i < totalReads; i++) {
        const y = 96 + i * 10.6;
        const isAlt = i < altCount;
        const isFwd = (v.sb > 3.5 || v.fs > 60) ? true : (i % 2 === 0);
        const rx = trackX + (i % 3) * 10;
        svg.appendChild(elSvg('rect', {
          x: rx, y, width: trackW - 20, height: 6.8, rx: 3,
          fill: isAlt ? 'color-mix(in srgb, var(--base-t) 18%, var(--surface-alt))' : 'color-mix(in srgb, var(--muted) 16%, var(--surface-alt))',
          stroke: isAlt ? 'var(--base-t)' : 'color-mix(in srgb, var(--muted) 52%, var(--border))', 'stroke-width': 0.95
        }));
        if (isAlt) {
          svg.appendChild(elSvg('rect', { x: locusX - 6, y: y - 0.5, width: 12, height: 7.8, rx: 2, fill: 'var(--base-t)' }));
          svg.appendChild(elSvg('text', { x: locusX, y: y + 5.6, 'text-anchor': 'middle', 'font-size': 6.4, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--on-base-t)' }, v.alt.slice(0, 2)));
        }
        svg.appendChild(elSvg('text', { x: 548, y: y + 6, 'font-size': 7.4, 'font-family': 'IBM Plex Mono, monospace', fill: isAlt ? 'var(--fg)' : 'var(--muted)' },
          `${isAlt ? v.alt : v.ref} ${isFwd ? '→Fwd' : '←Rev'}`));
      }
      svg.appendChild(elSvg('line', { x1: locusX, y1: 38, x2: locusX, y2: 214, stroke: 'var(--accent)', 'stroke-width': 1.1, 'stroke-dasharray': '3 3' }));
      host.appendChild(svg);
      if (caveat) {
        const p = document.createElement('p');
        p.className = 'muted-text u-mt-6 u-mb-0 u-fs-78';
        p.textContent = caveat;
        host.appendChild(p);
      }
    };

    const renderVcf = () => {
      const minDp = safeNumInput($('vcf-min-dp'), 20, { min: 1, max: 500 });
      const minGq = safeNumInput($('vcf-min-gq'), 20, { min: 0, max: 99 });
      const minVaf = safeNumInput($('vcf-min-vaf'), 0.05, { min: 0, max: 1 });
      const rawVcf = ($('vcf-input')?.value || '').trim();
      const tbody = $('vcf-table-body');
      if (!rawVcf) {
        if ($('vcf-summary-badge')) $('vcf-summary-badge').textContent = 'VCF vazio — cole variantes ou clique em Restaurar Exemplo';
        if (tbody) {
          tbody.textContent = '';
          const tr = document.createElement('tr');
          const td = document.createElement('td');
          td.colSpan = 8;
          td.className = 'muted-text';
          td.textContent = 'Nenhuma linha VCF informada. Cole registros VCF acima ou clique em "Restaurar Exemplo".';
          tr.appendChild(td);
          tbody.appendChild(tr);
        }
        const pileupHost = $('vcf-pileup-svg');
        if (pileupHost) pileupHost.textContent = '';
        return;
      }
      const parsed = parseAndEvaluateVcf(rawVcf, { minDp, minGq, minVaf });
      lastParsedVcf = parsed;
      if ($('vcf-summary-badge')) {
        $('vcf-summary-badge').textContent = `${parsed.qcPassed}/${parsed.total} variantes PASS QC`;
      }
      if (tbody) {
        tbody.textContent = '';
        parsed.variants.forEach((v, idx) => {
          const tr = document.createElement('tr');
          tr.tabIndex = 0;
          tr.setAttribute('aria-label', `Selecionar variante ${v.gene} ${v.chrom}:${v.pos} ${v.ref} para ${v.alt}`);
          if (idx === selectedVcfIdx) tr.className = 'is-selected';
          const vafStr = v.vafPct !== null ? `${v.vafPct}%` : 'N/D';
          const cells = [v.gene, `${v.chrom}:${v.pos}`, `${v.ref}→${v.alt}`, `${v.dp}×`, vafStr, `GQ ${v.gq}`, `${v.sbMetric}:${v.sb}`, v.callClass];
          cells.forEach((cTxt, cIdx) => {
            const td = document.createElement('td');
            if (cIdx === cells.length - 1) {
              const badge = document.createElement('span');
              const low = String(cTxt || '').toLowerCase();
              const cls = low.includes('artefato') || low.includes('baixa')
                ? 'is-art'
                : (low.includes('somática') || low.includes('mosaic') || low.includes('discord') ? 'is-som' : 'is-germ');
              badge.className = `vcf-class-badge ${cls}`;
              badge.textContent = cTxt;
              td.appendChild(badge);
            } else {
              td.textContent = cTxt;
            }
            tr.appendChild(td);
          });
          const selectRow = () => {
            selectedVcfIdx = idx;
            renderVcf();
          };
          tr.addEventListener('click', selectRow);
          tr.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectRow();
            }
          });
          tbody.appendChild(tr);
        });
      }
      if (selectedVcfIdx >= parsed.variants.length) selectedVcfIdx = 0;
      const activeVar = parsed.variants[selectedVcfIdx] || parsed.variants[0];
      renderVcfPileup(activeVar, activeVar?.clinicalCaveat || '');
    };
    ['vcf-min-dp', 'vcf-min-gq', 'vcf-min-vaf'].forEach(id => $(id)?.addEventListener('change', renderVcf));
    $('vcf-analyze-btn')?.addEventListener('click', () => { renderVcf(); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } })); });
    $('vcf-upload-btn')?.addEventListener('click', () => $('vcf-file-input')?.click());
    $('vcf-file-input')?.addEventListener('change', async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const text = (await file.text()).slice(0, 262144);
      if ($('vcf-input')) $('vcf-input').value = text;
      selectedVcfIdx = 0;
      renderVcf();
      e.target.value = '';
    });
    const vcfInputEl = $('vcf-input');
    if (vcfInputEl) {
      const stopEvt = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      vcfInputEl.addEventListener('dragenter', (ev) => { stopEvt(ev); vcfInputEl.classList.add('is-drag-over'); });
      vcfInputEl.addEventListener('dragover', (ev) => { stopEvt(ev); vcfInputEl.classList.add('is-drag-over'); });
      vcfInputEl.addEventListener('dragleave', () => vcfInputEl.classList.remove('is-drag-over'));
      vcfInputEl.addEventListener('drop', async (ev) => {
        stopEvt(ev);
        vcfInputEl.classList.remove('is-drag-over');
        const file = ev.dataTransfer?.files?.[0];
        if (!file) return;
        const text = (await file.text()).slice(0, 262144);
        if (text.trim()) {
          vcfInputEl.value = text;
          selectedVcfIdx = 0;
          renderVcf();
        }
      });
    }
    $('vcf-export-csv-btn')?.addEventListener('click', () => {
      const vars = lastParsedVcf?.variants || [];
      if (!vars.length) return;
      const header = ['CHROM', 'POS', 'ID', 'GENE', 'REF', 'ALT', 'GT', 'DP', 'VAF_pct', 'GQ', 'SB', 'QC', 'Classificacao'];
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [header.join(','), ...vars.map(v => [
        v.chrom, v.pos, v.id, v.gene, v.ref, v.alt, v.gt, v.dp,
        v.vafPct !== null ? v.vafPct : '', v.gq ?? '', v.sb, v.passQc ? 'PASS' : 'FAIL', v.callClass
      ].map(esc).join(','))];
      downloadBlob?.(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' }), 'variantes-vcf-proteinsynthesis.csv');
    });
    $('vcf-send-acmg-btn')?.addEventListener('click', () => {
      const activeVar = lastParsedVcf?.variants?.[selectedVcfIdx] || lastParsedVcf?.variants?.[0];
      if (!activeVar) return;
      const gene = String(activeVar.gene || '').toUpperCase();
      const payload = gene === 'HBB' ? 'hbs'
        : (gene === 'BRCA1' ? 'brca1'
          : (gene === 'TP53' ? 'tp53' : (activeVar.passQc ? ['PM2', 'PP3'] : ['BA1'])));
      onSendToAcmg?.(payload, activeVar);
    });
    $('vcf-send-bench-btn')?.addEventListener('click', () => {
      const activeVar = lastParsedVcf?.variants?.[selectedVcfIdx] || lastParsedVcf?.variants?.[0];
      if (activeVar) onSendToWorkbench?.(activeVar);
    });
    $('vcf-reset-btn')?.addEventListener('click', () => {
      if ($('vcf-input')) $('vcf-input').value = VCF_PRESET_TEXT;
      selectedVcfIdx = 0;
      renderVcf();
    });
    renderVcf();

    // 3. Mutações Dinâmicas & Antecipação (Faixas de Limiar + Mini-Heredograma 3 Gerações)
    const renderRepeats = () => {
      const locusKey = $('rep-locus-select')?.value || 'HTT';
      const repeats = safeNumInput($('rep-count-slider'), 42, { min: 1, max: 500 });
      const parentSex = $('rep-parent-sex')?.value || 'paternal';
      if ($('rep-count-val')) $('rep-count-val').textContent = `${repeats}×`;
      const cls = classifyRepeatExpansion(locusKey, repeats);
      const ped = simulateAnticipationPedigree(locusKey, repeats, parentSex);

      if ($('rep-class-badge')) $('rep-class-badge').textContent = cls.label;
      if ($('rep-summary-out')) {
        const genStr = ped.generations.map(g => `${g.gen}: ${g.repeats}× (${g.label})`).join(' → ');
        $('rep-summary-out').textContent =
          `${cls.locus.gene} · ${cls.locus.disease} (Trinca ${cls.locus.motif} · ${cls.locus.inheritance})\n` +
          `${cls.clinicalNote}\nAntecipação (Transmissão ${parentSex === 'paternal' ? 'Paterna' : 'Materna'}): ${genStr}`;
      }

      const host = $('rep-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 202', 'Limiares de expansão de trincas e heredograma de antecipação genética');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 194, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 23, 'font-size': 10.2, 'font-weight': 800, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `${cls.locus.gene} (${cls.locus.motif}) · LIMIARES & ANTECIPAÇÃO EM 3 GERAÇÕES`));

      const maxScale = Math.max(cls.locus.scaleMax, ...ped.generations.map(g => g.repeats + 10));
      const barX0 = 176;
      const barW = 330;
      const th = cls.locus.thresholds;
      const normX = barX0 + (th.normalMax / maxScale) * barW;
      const fullX = barX0 + (th.fullMin / maxScale) * barW;

      // Bandas de fundo dos limiares (Normal / Pré-mutação / Completa)
      svg.appendChild(elSvg('rect', { x: barX0, y: 40, width: Math.max(2, normX - barX0), height: 120, fill: 'var(--success-soft)', opacity: 0.55 }));
      svg.appendChild(elSvg('rect', { x: normX, y: 40, width: Math.max(2, fullX - normX), height: 120, fill: 'var(--supercoil-soft)', opacity: 0.55 }));
      svg.appendChild(elSvg('rect', { x: fullX, y: 40, width: Math.max(2, barX0 + barW - fullX), height: 120, fill: 'var(--danger-soft)', opacity: 0.55 }));
      svg.appendChild(elSvg('line', { x1: fullX, y1: 38, x2: fullX, y2: 162, stroke: 'var(--danger)', 'stroke-width': 1.2, 'stroke-dasharray': '3 2' }));
      svg.appendChild(elSvg('text', { x: fullX, y: 176, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' },
        `Limiar ≥${th.fullMin}×`));

      ped.generations.forEach((g, idx) => {
        const y = 52 + idx * 38;
        const w = Math.max(12, Math.round((g.repeats / maxScale) * barW));
        const clr = g.zone === 'full' ? 'var(--danger)' : (g.zone === 'normal' ? 'var(--success)' : 'var(--supercoil)');
        // Mini-heredograma à esquerda (quadrado/círculo por geração)
        const gx = 28;
        if (idx < 2) svg.appendChild(elSvg('line', { x1: gx, y1: y + 16, x2: gx, y2: y + 36, stroke: 'var(--muted)', 'stroke-width': 1.3 }));
        svg.appendChild(elSvg(idx % 2 === 0 ? 'rect' : 'circle', idx % 2 === 0
          ? { x: gx - 7, y: y + 1, width: 14, height: 14, rx: 2, fill: clr, stroke: 'var(--surface)', 'stroke-width': 1.4 }
          : { cx: gx, cy: y + 8, r: 7, fill: clr, stroke: 'var(--surface)', 'stroke-width': 1.4 }
        ));
        svg.appendChild(elSvg('text', { x: 44, y: y + 12, 'font-size': 8.8, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, g.gen));
        svg.appendChild(elSvg('rect', { x: barX0, y: y + 1, width: barW, height: 16, rx: 6, fill: 'var(--border)', opacity: 0.45 }));
        svg.appendChild(elSvg('rect', { x: barX0, y: y + 1, width: w, height: 16, rx: 6, fill: clr }));
        const zTag = g.zone === 'full' ? 'Patogênica' : (g.zone === 'premutation' ? 'Pré-mutação' : (g.zone === 'reduced' ? 'Pen. Reduz.' : (g.zone === 'intermediate' ? 'Interm.' : 'Normal')));
        svg.appendChild(elSvg('text', { x: barX0 + barW + 10, y: y + 12.5, 'font-size': 8.6, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: clr },
          `${g.repeats}× (${zTag})`));
      });
      host.appendChild(svg);
    };
    const markClinMission = () => document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } }));
    $('rep-locus-select')?.addEventListener('change', () => { renderRepeats(); markClinMission(); });
    $('rep-count-slider')?.addEventListener('input', () => { renderRepeats(); markClinMission(); });
    $('rep-parent-sex')?.addEventListener('change', () => { renderRepeats(); markClinMission(); });
    renderRepeats();
  };

  return {
    mountLab: (labId) => {
      if (labId === 'regulation') mountRegulationLab();
      else if (labId === 'clinical') mountClinicalLab();
    }
  };
}
