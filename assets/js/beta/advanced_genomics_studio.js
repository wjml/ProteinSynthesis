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

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';

function elSvg(tag, attrs = {}, text = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== null && text !== undefined) el.textContent = String(text);
  return el;
}

function makeStageSvg(viewBox, ariaLabel) {
  const svg = elSvg('svg', {
    viewBox,
    role: 'img',
    'aria-label': ariaLabel,
    class: 'stage-svg-responsive'
  });
  return svg;
}

export function initAdvancedGenomicsStudio({ exportSvgAsPng } = {}) {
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

    // 1. Operon lac & trp
    const renderOperons = () => {
      const glucose = $('lac-glucose-select')?.value === 'high';
      const lactose = $('lac-lactose-select')?.value === 'present';
      const genotype = $('lac-genotype-select')?.value || 'wt';
      const lac = simulateLacOperon({ glucose, lactose, genotype });
      const trpMode = $('trp-level-select')?.value || 'low';
      const trp = simulateTrpOperon({ tryptophan: trpMode });

      if ($('operon-lac-badge')) {
        $('operon-lac-badge').textContent = `lac: ${lac.levelPct}%`;
        $('operon-lac-badge').className = `badge mono ${lac.levelPct >= 50 ? 'is-ok' : ''}`;
      }
      if ($('operon-summary-out')) {
        $('operon-summary-out').textContent = `${lac.summary}\n${trp.summary}`;
      }

      const host = $('operon-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 245', 'Diagrama dos operons bacterianos lac e trp');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 237, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));

      // Bloco Superior: Operon lac
      svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `OPERON LAC · ${lac.stateLabel}`));
      svg.appendChild(elSvg('line', { x1: 24, y1: 68, x2: 616, y2: 68, stroke: 'var(--muted)', 'stroke-width': 4 }));

      // Elementos cis: CAP, P, O, lacZ, lacY, lacA
      const lacBlocks = [
        [34, 58, 'CAP', lac.capActive ? 'var(--accent)' : 'var(--border)'],
        [98, 56, 'P (Prom.)', 'var(--strand-lead)'],
        [160, 52, 'O (Op.)', lac.repressorBound ? 'var(--danger)' : 'var(--success)'],
        [222, 120, 'lacZ (β-gal)', lac.levelPct >= 50 ? 'var(--accent)' : 'var(--surface)'],
        [350, 118, 'lacY (Perm.)', lac.levelPct >= 50 ? 'var(--accent)' : 'var(--surface)'],
        [476, 118, 'lacA (Trans.)', lac.levelPct >= 50 ? 'var(--accent)' : 'var(--surface)']
      ];
      lacBlocks.forEach(([x, w, lbl, fill]) => {
        const isDarkFill = fill.includes('accent') || fill.includes('danger') || fill.includes('success') || fill.includes('strand');
        svg.appendChild(elSvg('rect', { x, y: 54, width: w, height: 28, rx: 5, fill, stroke: 'var(--border)' }));
        svg.appendChild(elSvg('text', {
          x: x + w / 2, y: 72, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 700,
          'font-family': 'IBM Plex Mono, monospace', fill: isDarkFill ? '#ffffff' : 'var(--fg)'
        }, lbl));
      });
      if (lac.capActive) {
        svg.appendChild(elSvg('rect', { x: 40, y: 31, width: 46, height: 18, rx: 9, fill: 'var(--accent-soft)', stroke: 'var(--accent)' }));
        svg.appendChild(elSvg('text', { x: 63, y: 43, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, fill: 'var(--accent)' }, 'cAMP-CAP'));
      }
      if (lac.repressorBound) {
        svg.appendChild(elSvg('circle', { cx: 186, cy: 42, r: 11, fill: 'var(--danger)' }));
        svg.appendChild(elSvg('text', { x: 186, y: 45, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, fill: '#fff' }, 'LacI'));
      }
      // Barra de taxa transcricional RNA Pol
      svg.appendChild(elSvg('rect', { x: 222, y: 90, width: 372, height: 10, rx: 5, fill: 'var(--border)' }));
      svg.appendChild(elSvg('rect', {
        x: 222, y: 90, width: Math.max(4, Math.round((lac.levelPct / 100) * 372)), height: 10, rx: 5,
        fill: lac.levelPct >= 50 ? 'var(--success)' : (lac.levelPct > 0 ? 'var(--supercoil)' : 'var(--danger)')
      }));
      svg.appendChild(elSvg('text', { x: 24, y: 99, 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
        `RNAm lacZYA: ${lac.levelPct}%`));

      // Bloco Inferior: Operon trp + Atenuação
      svg.appendChild(elSvg('line', { x1: 18, y1: 122, x2: 622, y2: 122, stroke: 'var(--border)', 'stroke-dasharray': '4 4' }));
      svg.appendChild(elSvg('text', { x: 18, y: 142, 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `OPERON TRP (ATENUAÇÃO trpL) · ${trp.stateLabel}`));
      svg.appendChild(elSvg('line', { x1: 24, y1: 178, x2: 616, y2: 178, stroke: 'var(--muted)', 'stroke-width': 4 }));

      const trpBlocks = [
        [24, 62, 'trpP/O', trp.trpRBound ? 'var(--danger)' : 'var(--success)'],
        [94, 150, 'Líder trpL (1·2·3·4)', trp.antiterminator ? 'var(--accent)' : 'var(--supercoil)'],
        [256, 350, 'trpE · trpD · trpC · trpB · trpA', trp.levelPct >= 50 ? 'var(--accent)' : 'var(--surface)']
      ];
      trpBlocks.forEach(([x, w, lbl, fill]) => {
        const isDarkFill = fill !== 'var(--surface)';
        svg.appendChild(elSvg('rect', { x, y: 164, width: w, height: 28, rx: 5, fill, stroke: 'var(--border)' }));
        svg.appendChild(elSvg('text', {
          x: x + w / 2, y: 182, 'text-anchor': 'middle', 'font-size': 9.2, 'font-weight': 700,
          'font-family': 'IBM Plex Mono, monospace', fill: isDarkFill ? '#ffffff' : 'var(--fg)'
        }, lbl));
      });
      svg.appendChild(elSvg('text', { x: 24, y: 215, 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `Grampo dominante: ${trp.hairpin} · Ribossomo nos códons UGG-UGG: ${trp.ribosomeStalled ? 'Estacionado (Expõe seg. 2)' : 'Rápido (Cobre seg. 1–2)'}`));
      svg.appendChild(elSvg('text', { x: 24, y: 231, 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
        `Expressão estrutural trpEDCBA: ${trp.levelPct}% | Repressor TrpR: ${trp.trpRBound ? 'Ligado ao operador (holorepressor Trp)' : 'Inativo (aporepressor)'}`));

      host.appendChild(svg);
    };
    ['lac-glucose-select', 'lac-lactose-select', 'lac-genotype-select', 'trp-level-select'].forEach(id => $(id)?.addEventListener('change', renderOperons));
    $('operon-png-btn')?.addEventListener('click', () => exportSvgAsPng?.($('operon-svg-host')?.querySelector('svg'), 'operon-lac-trp.png'));
    renderOperons();

    // 2. Reparo de DNA & Letalidade Sintética (BRCA × PARPi)
    const renderRepair = () => {
      const pKey = $('repair-pathway-select')?.value || 'MMR';
      const pw = DNA_REPAIR_PATHWAYS[pKey] || DNA_REPAIR_PATHWAYS.MMR;
      const brca = Boolean($('sl-brca-check')?.checked);
      const parpi = Boolean($('sl-parpi-check')?.checked);
      const sl = evaluateSyntheticLethality({ brcaDeficient: brca, parpInhibitor: parpi });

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
      const svg = makeStageSvg('0 0 640 185', 'Comparação de sobrevivência e letalidade sintética BRCA x inibidor PARP');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 177, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 11, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `LETALIDADE SINTÉTICA (BRCA1/2 [HR] × PARP1 [BER/SSB]) · VIA EM FOCO: ${pw.id}`));

      const scenarios = [
        { b: false, p: false, lbl: 'BRCA+ / Sem PARPi', sub: 'Normal' },
        { b: false, p: true, lbl: 'BRCA+ / +PARPi', sub: 'Célula Sadia' },
        { b: true, p: false, lbl: 'BRCA− / Sem PARPi', sub: 'Tumor Basal' },
        { b: true, p: true, lbl: 'BRCA− / +PARPi', sub: 'Letalidade Sintética' }
      ];
      scenarios.forEach((sc, idx) => {
        const res = evaluateSyntheticLethality({ brcaDeficient: sc.b, parpInhibitor: sc.p });
        const active = sc.b === brca && sc.p === parpi;
        const y = 40 + idx * 33;
        if (active) {
          svg.appendChild(elSvg('rect', { x: 12, y: y - 4, width: 616, height: 28, rx: 6, fill: 'var(--surface)', stroke: 'var(--accent)', 'stroke-width': 1.8 }));
        }
        svg.appendChild(elSvg('text', { x: 20, y: y + 13, 'font-size': 9.8, 'font-weight': active ? 700 : 500, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
          sc.lbl));
        svg.appendChild(elSvg('rect', { x: 205, y: y + 3, width: 280, height: 14, rx: 7, fill: 'var(--border)' }));
        svg.appendChild(elSvg('rect', {
          x: 205, y: y + 3, width: Math.max(8, Math.round((res.viabilityPct / 100) * 280)), height: 14, rx: 7,
          fill: res.syntheticLethality ? 'var(--danger)' : (res.viabilityPct > 83 ? 'var(--success)' : 'var(--supercoil)')
        }));
        svg.appendChild(elSvg('text', { x: 496, y: y + 13, 'font-size': 9.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: res.syntheticLethality ? 'var(--danger)' : 'var(--fg)' },
          `${res.viabilityPct}% (${sc.sub})`));
      });
      host.appendChild(svg);
    };
    ['repair-pathway-select', 'sl-brca-check', 'sl-parpi-check'].forEach(id => $(id)?.addEventListener('change', renderRepair));
    renderRepair();

    // 3. Epigenética & Imprinting 15q / XIST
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
      const svg = makeStageSvg('0 0 640 148', 'Representação de eucromatina aberta vs heterocromatina condensada por metilação CpG e acetilação');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 140, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        chr.state));

      // DNA + Nucleossomos espaçados proporcionalmente à abertura cromatínica
      svg.appendChild(elSvg('line', { x1: 24, y1: 72, x2: 616, y2: 72, stroke: 'var(--strand-lead)', 'stroke-width': 3 }));
      const count = 6;
      const step = 42 + chr.nucleosomeGap * 1.15;
      const startX = Math.max(46, Math.round(320 - ((count - 1) * step) / 2));
      for (let i = 0; i < count; i++) {
        const cx = startX + i * step;
        svg.appendChild(elSvg('circle', {
          cx, cy: 72, r: 17,
          fill: meth >= 60 ? 'var(--danger-soft)' : 'var(--accent-soft)',
          stroke: meth >= 60 ? 'var(--danger)' : 'var(--accent)',
          'stroke-width': 2
        }));
        svg.appendChild(elSvg('text', { x: cx, y: 75, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, 'H2-H4'));
        if (acet >= 45) {
          svg.appendChild(elSvg('circle', { cx: cx + 13, cy: 52, r: 5, fill: 'var(--success)' }));
          svg.appendChild(elSvg('text', { x: cx + 13, y: 55, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#fff' }, 'Ac'));
        }
        if (meth >= 35 && i < count - 1) {
          const mx = cx + step / 2;
          svg.appendChild(elSvg('polygon', { points: `${mx},58 ${mx - 5},68 ${mx + 5},68`, fill: 'var(--danger)' }));
          svg.appendChild(elSvg('text', { x: mx, y: 53, 'text-anchor': 'middle', 'font-size': 7.5, 'font-weight': 700, fill: 'var(--danger)' }, 'Me'));
        }
      }
      svg.appendChild(elSvg('text', { x: 18, y: 128, 'font-size': 9.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' },
        `CpG Metilado: ${meth}% | Acetilação Histonas (HAT): ${acet}% | Fator de transcrição & RNA Pol II: ${chr.opennessPct >= 60 ? 'Acoplamento livre ✓' : (chr.opennessPct <= 35 ? 'Bloqueado por heterocromatina ✕' : 'Acesso parcial')}`));
      host.appendChild(svg);
    };
    ['epi-meth-slider', 'epi-acet-slider'].forEach(id => $(id)?.addEventListener('input', renderEpigenetics));
    $('imp-scenario-select')?.addEventListener('change', renderEpigenetics);
    renderEpigenetics();

    // 4. Splicing & NMD (Regra 50–55 nt)
    const renderNmd = () => {
      const ptcPosNt = Number($('nmd-ptc-slider')?.value ?? 260);
      if ($('nmd-ptc-val')) $('nmd-ptc-val').textContent = `nt ${ptcPosNt}`;
      const res = evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt });
      if ($('nmd-outcome-badge')) {
        $('nmd-outcome-badge').textContent = res.outcome === 'nmd' ? 'NMD Ativado' : (res.outcome === 'borderline' ? 'Limiar 50–55 nt' : 'Escape ao NMD');
      }
      if ($('nmd-summary-out')) {
        $('nmd-summary-out').textContent = `${res.label} (Éxon ${res.ptcExon} · Última EJC em nt ${res.lastEjcNt})\n${res.proteinEffect}`;
      }

      const host = $('nmd-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 165', 'Régua NMD com éxons, última junção éxon-éxon EJC e zona limiar de 50 a 55 nucleotídeos');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 157, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `REGRA NMD (50–55 NT À MONTANTE DA ÚLTIMA EJC) · PTC @ NT ${res.ptcPosNt}`));

      const x0 = 28;
      const wScale = 584 / res.totalNt;
      const barY = 74;
      res.exonBounds.forEach((eb, i) => {
        const ex = x0 + (eb.start - 1) * wScale;
        const ew = Math.max(12, eb.len * wScale - 2);
        svg.appendChild(elSvg('rect', {
          x: ex, y: barY, width: ew, height: 28, rx: 4,
          fill: i === res.exonBounds.length - 1 ? 'var(--surface)' : 'var(--accent-soft)',
          stroke: 'var(--accent)', 'stroke-width': 1.5
        }));
        svg.appendChild(elSvg('text', { x: ex + ew / 2, y: barY + 18, 'text-anchor': 'middle', 'font-size': 9, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
          `Éxon ${eb.exon} (${eb.len} nt)`));
        if (i < res.exonBounds.length - 1) {
          const ejcX = ex + ew + 1;
          svg.appendChild(elSvg('circle', { cx: ejcX, cy: barY - 12, r: 8, fill: i === res.exonBounds.length - 2 ? 'var(--strand-lead)' : 'var(--muted)' }));
          svg.appendChild(elSvg('text', { x: ejcX, y: barY - 9, 'text-anchor': 'middle', 'font-size': 7, 'font-weight': 700, fill: '#fff' }, 'EJC'));
        }
      });

      // Zona crítica 50–55 nt à montante da última EJC
      const zStart = x0 + (res.lastEjcNt - 55) * wScale;
      const zEnd = x0 + res.lastEjcNt * wScale;
      svg.appendChild(elSvg('rect', { x: zStart, y: barY + 32, width: zEnd - zStart, height: 10, rx: 3, fill: 'var(--danger-soft)', stroke: 'var(--danger)' }));
      svg.appendChild(elSvg('text', { x: (zStart + zEnd) / 2, y: barY + 54, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--danger)' },
        'Zona <50–55 nt (Escape)'));

      // Marcador PTC
      const ptcX = x0 + (res.ptcPosNt - 1) * wScale;
      const ptcClr = res.outcome === 'nmd' ? 'var(--accent)' : (res.outcome === 'borderline' ? 'var(--supercoil)' : 'var(--danger)');
      svg.appendChild(elSvg('line', { x1: ptcX, y1: 38, x2: ptcX, y2: barY + 34, stroke: ptcClr, 'stroke-width': 2.5 }));
      svg.appendChild(elSvg('rect', { x: ptcX - 24, y: 34, width: 48, height: 16, rx: 4, fill: ptcClr }));
      svg.appendChild(elSvg('text', { x: ptcX, y: 45, 'text-anchor': 'middle', 'font-size': 8.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#fff' }, 'PTC ★'));

      host.appendChild(svg);
    };
    $('nmd-ptc-slider')?.addEventListener('input', renderNmd);
    document.querySelectorAll('[data-nmd-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if ($('nmd-ptc-slider')) $('nmd-ptc-slider').value = btn.dataset.nmdPreset;
        renderNmd();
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

    // 1. Farmacogenética CPIC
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
      if ($('pgx-phenotype-badge')) $('pgx-phenotype-badge').textContent = `${res.phenotype} · AS ${res.score.toFixed(1)}`;
      if ($('pgx-out')) {
        $('pgx-out').textContent =
          `Fármaco: ${res.drug} | Mecanismo: ${res.role}\n` +
          `Zona Clínica: ${res.zone} → Conduta CPIC: ${res.rec}`;
      }
      const host = $('pgx-svg-host');
      if (!host) return;
      host.textContent = '';
      const svg = makeStageSvg('0 0 640 120', 'Barra de exposição terapêutica e risco farmacogenético CPIC');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 112, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `CPIC · ${res.geneLabel} [${res.diplotype}] → ${res.zone}`));

      // Faixas: Ineficaz (0-25%), Ajuste (25-42%), Terapêutico (42-68%), Risco Toxicidade (68-100%)
      const zones = [
        [24, 148, 'Ineficaz / Baixa Conv.', '#94a3b8'],
        [172, 100, 'Atenção / Ajuste', '#d97706'],
        [272, 160, 'Janela Terapêutica', '#16a34a'],
        [432, 184, 'Toxicidade / Contraindicado', '#dc2626']
      ];
      zones.forEach(([x, w, lbl, clr]) => {
        svg.appendChild(elSvg('rect', { x, y: 48, width: w, height: 22, fill: clr, opacity: 0.85 }));
        svg.appendChild(elSvg('text', { x: x + w / 2, y: 86, 'text-anchor': 'middle', 'font-size': 8.2, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--muted)' }, lbl));
      });
      const markerX = 24 + (res.pct / 100) * 592;
      svg.appendChild(elSvg('polygon', { points: `${markerX},44 ${markerX - 7},32 ${markerX + 7},32`, fill: 'var(--fg)' }));
      svg.appendChild(elSvg('line', { x1: markerX, y1: 44, x2: markerX, y2: 74, stroke: 'var(--fg)', 'stroke-width': 2.5 }));
      host.appendChild(svg);
    };
    $('pgx-gene-select')?.addEventListener('change', () => { syncPgxDiplotypes(); renderPgx(); });
    $('pgx-diplotype-select')?.addEventListener('change', renderPgx);
    syncPgxDiplotypes();
    renderPgx();

    // 2. Mini-NGS / VCF + Pileup SVG
    if ($('vcf-input') && !$('vcf-input').value.trim()) $('vcf-input').value = VCF_PRESET_TEXT;
    let selectedVcfIdx = 0;

    const renderVcfPileup = (v) => {
      const host = $('vcf-pileup-svg');
      if (!host) return;
      host.textContent = '';
      if (!v) return;
      const svg = makeStageSvg('0 0 640 165', `Pileup de leituras NGS para variante ${v.id}`);
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 157, rx: 10, fill: '#0f172a', stroke: '#334155' }));
      svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: '#f8fafc' },
        `PILEUP NGS · ${v.gene} (${v.chrom}:${v.pos} ${v.ref}>${v.alt}) · DP=${v.dp} · VAF=${v.vafPct}% · ${v.callClass}`));

      // Mostragem proporcional de 14 reads horizontais no pileup
      const totalReads = 12;
      const altCount = Math.max(v.adAlt > 0 ? 1 : 0, Math.round((v.vafPct / 100) * totalReads));
      for (let i = 0; i < totalReads; i++) {
        const y = 38 + i * 10;
        const isAlt = i < altCount;
        const isFwd = v.sb > 3.0 ? true : (i % 2 === 0);
        svg.appendChild(elSvg('rect', {
          x: 24 + (i % 3) * 14, y, width: 520, height: 6, rx: 3,
          fill: isAlt ? '#f59e0b' : '#334155'
        }));
        svg.appendChild(elSvg('text', { x: 560, y: y + 6, 'font-size': 7.5, 'font-family': 'IBM Plex Mono, monospace', fill: isAlt ? '#fde68a' : '#94a3b8' },
          `${isAlt ? v.alt : v.ref} ${isFwd ? '→Fwd' : '←Rev'}`));
      }
      svg.appendChild(elSvg('line', { x1: 290, y1: 34, x2: 290, y2: 156, stroke: '#38bdf8', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }));
      host.appendChild(svg);
    };

    const renderVcf = () => {
      const minDp = Number($('vcf-min-dp')?.value ?? 20);
      const minGq = Number($('vcf-min-gq')?.value ?? 20);
      const minVaf = Number($('vcf-min-vaf')?.value ?? 0.05);
      const parsed = parseAndEvaluateVcf($('vcf-input')?.value || VCF_PRESET_TEXT, { minDp, minGq, minVaf });
      if ($('vcf-summary-badge')) {
        $('vcf-summary-badge').textContent = `${parsed.qcPassed}/${parsed.total} variantes PASS QC`;
      }
      const tbody = $('vcf-table-body');
      if (tbody) {
        tbody.textContent = '';
        parsed.variants.forEach((v, idx) => {
          const tr = document.createElement('tr');
          if (idx === selectedVcfIdx) tr.className = 'is-selected';
          const cells = [v.gene, `${v.chrom}:${v.pos}`, `${v.ref}→${v.alt}`, `${v.dp}×`, `${v.vafPct}%`, `GQ ${v.gq}`, v.callClass];
          cells.forEach((cTxt) => {
            const td = document.createElement('td');
            td.textContent = cTxt;
            tr.appendChild(td);
          });
          tr.addEventListener('click', () => {
            selectedVcfIdx = idx;
            renderVcf();
          });
          tbody.appendChild(tr);
        });
      }
      renderVcfPileup(parsed.variants[selectedVcfIdx] || parsed.variants[0]);
    };
    ['vcf-min-dp', 'vcf-min-gq', 'vcf-min-vaf'].forEach(id => $(id)?.addEventListener('change', renderVcf));
    $('vcf-analyze-btn')?.addEventListener('click', renderVcf);
    $('vcf-reset-btn')?.addEventListener('click', () => {
      if ($('vcf-input')) $('vcf-input').value = VCF_PRESET_TEXT;
      selectedVcfIdx = 0;
      renderVcf();
    });
    renderVcf();

    // 3. Mutações Dinâmicas & Antecipação
    const renderRepeats = () => {
      const locusKey = $('rep-locus-select')?.value || 'HTT';
      const repeats = Number($('rep-count-slider')?.value ?? 42);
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
      const svg = makeStageSvg('0 0 640 165', 'Limiar de expansão de trincas e progressão por antecipação genética');
      svg.appendChild(elSvg('rect', { x: 4, y: 4, width: 632, height: 157, rx: 10, fill: 'var(--surface-alt)', stroke: 'var(--border)' }));
      svg.appendChild(elSvg('text', { x: 18, y: 24, 'font-size': 10.5, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' },
        `${cls.locus.gene} (${cls.locus.motif}) · ANTECIPAÇÃO EM 3 GERAÇÕES`));

      const maxScale = Math.max(cls.locus.scaleMax, ...ped.generations.map(g => g.repeats + 10));
      ped.generations.forEach((g, idx) => {
        const y = 44 + idx * 36;
        const w = Math.max(12, Math.round((g.repeats / maxScale) * 350));
        const clr = g.zone === 'full' ? 'var(--danger)' : (g.zone === 'normal' ? 'var(--success)' : 'var(--supercoil)');
        svg.appendChild(elSvg('text', { x: 20, y: y + 14, 'font-size': 9.5, 'font-family': 'IBM Plex Mono, monospace', fill: 'var(--fg)' }, g.gen));
        svg.appendChild(elSvg('rect', { x: 145, y: y + 2, width: 350, height: 16, rx: 6, fill: 'var(--border)' }));
        svg.appendChild(elSvg('rect', { x: 145, y: y + 2, width: w, height: 16, rx: 6, fill: clr }));
        svg.appendChild(elSvg('text', { x: 506, y: y + 14, 'font-size': 9.2, 'font-weight': 700, 'font-family': 'IBM Plex Mono, monospace', fill: clr },
          `${g.repeats}× (${g.locus.motif})`));
      });
      host.appendChild(svg);
    };
    $('rep-locus-select')?.addEventListener('change', renderRepeats);
    $('rep-count-slider')?.addEventListener('input', renderRepeats);
    $('rep-parent-sex')?.addEventListener('change', renderRepeats);
    renderRepeats();
  };

  return {
    mountLab: (labId) => {
      if (labId === 'regulation') mountRegulationLab();
      else if (labId === 'clinical') mountClinicalLab();
    }
  };
}
