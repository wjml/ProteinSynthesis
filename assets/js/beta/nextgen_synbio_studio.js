/**
 * assets/js/beta/nextgen_synbio_studio.js
 * Controlador lazy dos painéis de Biologia Sintética (CAI, Golden Gate, GenBank .gb)
 * e Dobramento Secundário de RNA (Arc Plot Nussinov) — v152.
 */

import {
  CODON_WEIGHT_TABLES,
  GOLDEN_GATE_PRESETS,
  PHYLO_PRESETS,
  optimizeCodonUsage,
  simulateGoldenGateAssembly,
  formatGenBankRecord,
  parseGenBankRecord,
  computeMultipleSequenceAlignment,
  computeDnDsRatio,
  buildNeighborJoiningTree
} from './synbio_phylo_engines.js';
import { analyzeSequenceSplicing, foldRnaNussinov } from './genomics_nextgen_engines.js';
import { getGlobalViewMode, mountViewModeSwitch } from './core/view_mode_3d.js';
import {
  renderRnaFoldingSvg,
  renderCaiProfileSvg,
  renderGoldenGatePlasmidSvg,
  renderSplicingTrackSvg,
  renderEvolutionMsaSvg
} from './nextgen_synbio_svg_renderers.js';
import { $ } from './core/dom_utils.js';
import { hydrateIcons } from './icons.js';

const mounted = new Set();

function codonWeightsFor(dna, organism) {
  const table = CODON_WEIGHT_TABLES[organism] || CODON_WEIGHT_TABLES.ecoli;
  const clean = String(dna || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
  const out = [];
  for (let i = 0; i + 3 <= clean.length; i += 3) {
    const c = clean.slice(i, i + 3);
    if (c === 'TAA' || c === 'TAG' || c === 'TGA') break;
    out.push(table[c] ?? 0.5);
  }
  return out;
}

export function mountSynbioSubtab({ getContext, onApplyEditedDna, exportSvgAsPng, downloadBlob, showBetaToast } = {}) {
  if (mounted.has('synbio') || !$('research-sub-synbio')) return;
  mounted.add('synbio');

  let lastOpt = null;
  const cdsInput = $('synbio-cds-input');
  const orgSel = $('synbio-org-select');
  const caiSvgHost = $('synbio-cai-svg-host');
  const outBox = $('synbio-opt-summary');
  const applyBtn = $('synbio-apply-bench-btn');

  const getAvoidSites = () => {
    const sites = [];
    if ($('synbio-avoid-ecori')?.checked) sites.push('GAATTC');
    if ($('synbio-avoid-bamhi')?.checked) sites.push('GGATCC');
    if ($('synbio-avoid-bsai')?.checked) sites.push('GGTCTC');
    return sites;
  };

  const runOptimize = () => {
    const raw = cdsInput?.value || '';
    const org = orgSel?.value || 'ecoli';
    const res = optimizeCodonUsage(raw, org, { avoidSites: getAvoidSites() });
    lastOpt = res;
    renderCaiProfileSvg(caiSvgHost, res, codonWeightsFor(res.originalDna, org), codonWeightsFor(res.optimizedDna, org));
    if (outBox) {
      outBox.textContent = `Hospedeiro: ${org} | CAI: ${res.caiBefore} → ${res.caiAfter} | GC: ${res.gcBefore}% → ${res.gcAfter}% | Sítios removidos: ${res.sitesRemoved} | Proteína: ${res.proteinPreserved ? '100% preservada' : 'alterada'}\nCDS Otimizada (5'→3'): ${res.optimizedDna || '—'}`;
    }
    if (applyBtn) applyBtn.disabled = !res.optimizedDna;
  };

  $('synbio-load-bench-btn')?.addEventListener('click', () => {
    const ctx = getContext?.();
    const seq = ctx?.codingDna || '';
    if (seq && cdsInput) {
      cdsInput.value = seq;
      runOptimize();
    } else {
      showBetaToast?.('Carregue uma sequência na Bancada primeiro.', 'fa-info-circle');
    }
  });
  $('synbio-opt-btn')?.addEventListener('click', runOptimize);
  orgSel?.addEventListener('change', runOptimize);

  applyBtn?.addEventListener('click', () => {
    if (!lastOpt?.optimizedDna) return;
    onApplyEditedDna?.(lastOpt.optimizedDna);
    showBetaToast?.('CDS otimizada aplicada na Bancada Molecular!', 'fa-check-circle');
  });

  $('synbio-export-gb-btn')?.addEventListener('click', () => {
    const seq = lastOpt?.optimizedDna || cdsInput?.value || '';
    if (!seq.trim()) return;
    const gb = formatGenBankRecord({
      locus: 'PS_CONSTRUCT',
      definition: `ProteinSynthesis 3.0 Synthetic CDS (${orgSel?.value || 'ecoli'})`,
      sequence: seq,
      topology: 'linear',
      features: [{ type: 'CDS', start: 1, end: seq.replace(/[^ATCG]/gi, '').length, strand: '+', label: 'Optimized_CDS', gene: 'synCDS' }]
    });
    downloadBlob?.(new Blob([gb], { type: 'text/plain;charset=utf-8' }), 'construto-proteinsynthesis.gb');
    showBetaToast?.('Arquivo GenBank (.gb) exportado!', 'fa-file-download');
  });

  const gbFile = $('synbio-gb-file');
  $('synbio-import-gb-btn')?.addEventListener('click', () => gbFile?.click());
  gbFile?.addEventListener('change', async () => {
    const file = gbFile.files?.[0];
    gbFile.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = parseGenBankRecord(text);
    if (!parsed.sequence) {
      showBetaToast?.('Nenhuma sequência encontrada no arquivo .gb.', 'fa-exclamation-triangle');
      return;
    }
    if (cdsInput) cdsInput.value = parsed.sequence;
    runOptimize();
    showBetaToast?.(`GenBank carregado: ${parsed.locus || 'LOCUS'} (${parsed.lengthBp} pb).`, 'fa-check-circle');
  });

  $('synbio-cai-png-btn')?.addEventListener('click', () => {
    exportSvgAsPng?.(caiSvgHost?.querySelector('svg'), 'otimizacao-codons-cai-proteinsynthesis.png');
  });

  // Passo 2: Golden Gate (Type IIS) + E7 Plasmídeo 3D lazy
  const ggSel = $('synbio-gg-preset');
  const ggSvgHost = $('synbio-gg-svg-host');
  const ggOut = $('synbio-gg-summary');
  const ggPngBtn = $('synbio-gg-png-btn');
  let gg3dCtrl = null;
  let lastGg3dPayload = { mode: 'goldengate', valid: true, enzyme: 'BsaI', parts: [] };
  let ggView3dBtn = $('synbio-gg-view-3d-btn');
  let ggStage3d = $('synbio-gg-stage-3d');
  if (ggPngBtn && !ggView3dBtn) {
    ggView3dBtn = document.createElement('button');
    ggView3dBtn.type = 'button';
    ggView3dBtn.id = 'synbio-gg-view-3d-btn';
    ggView3dBtn.className = 'beta-btn-mini prot-view-3d-btn';
    ggView3dBtn.setAttribute('aria-pressed', 'false');
    ggView3dBtn.title = 'Alternar entre 3D WebGL e 2D Vetorial';
    ggView3dBtn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>3D</span>';
    ggPngBtn.parentElement?.insertBefore(ggView3dBtn, ggPngBtn);
    hydrateIcons(ggView3dBtn);
  }
  if (ggSvgHost && !ggStage3d) {
    ggStage3d = document.createElement('div');
    ggStage3d.id = 'synbio-gg-stage-3d';
    ggStage3d.className = 'three-stage-host is-compact u-my-8';
    ggStage3d.hidden = true;
    ggSvgHost.insertAdjacentElement('afterend', ggStage3d);
  }
  const ensureGg3dCtrl = async () => {
    if (!gg3dCtrl) {
      const [{ createToggleable3dController }, { createMolMaterialBank }, { buildPlasmid3dScene, getPlasmid3dTopologyKey, updatePlasmid3dFrame }] = await Promise.all([
        import('./three/mol_stage_3d.js'),
        import('./three/mol_materials_3d.js'),
        import('./three/scene_plasmid_3d.js')
      ]);
      gg3dCtrl = createToggleable3dController({
        viewBtn: ggView3dBtn,
        stage3dEl: ggStage3d,
        hideEl: ggSvgHost,
        prefix: 'gg-3d',
        ariaLabel: 'Plasmídeo Golden Gate 3D interativo (arraste para girar, rolagem para zoom)',
        buildScene: buildPlasmid3dScene,
        getTopologyKey: getPlasmid3dTopologyKey,
        onFrame: updatePlasmid3dFrame,
        createMatBank: createMolMaterialBank
      });
    }
    return gg3dCtrl;
  };
  mountViewModeSwitch(ggView3dBtn, {
    initialMode: getGlobalViewMode(),
    onSelect: async (m) => {
      const ctrl = await ensureGg3dCtrl();
      ctrl?.setMode(m, lastGg3dPayload, { persist: true, animate: true });
    }
  });
  window.addEventListener('ps:pause-res-gg-3d', () => gg3dCtrl?.pause());
  const runGoldenGate = () => {
    const key = ggSel?.value || 'moclo_valid';
    const preset = GOLDEN_GATE_PRESETS[key] || GOLDEN_GATE_PRESETS.moclo_valid;
    const res = simulateGoldenGateAssembly(preset.parts, { enzyme: preset.enzyme });
    lastGg3dPayload = { mode: 'goldengate', valid: res.valid, enzyme: res.enzyme, parts: preset.parts, errors: res.errors || [] };
    renderGoldenGatePlasmidSvg(ggSvgHost, res, preset.parts);
    if (gg3dCtrl?.is3dActive()) gg3dCtrl.render(lastGg3dPayload);
    if (ggOut) {
      ggOut.textContent = res.valid
        ? `Plasmídeo circular montado (${res.lengthBp} pb, ${res.partCount} partes, ${res.enzyme}) sem sítios internos.`
        : `Falha na montagem (${res.enzyme}): ${res.errors.join(' | ')}`;
    }
  };
  $('synbio-gg-run-btn')?.addEventListener('click', runGoldenGate);
  ggSel?.addEventListener('change', runGoldenGate);
  ggPngBtn?.addEventListener('click', () => {
    if (gg3dCtrl?.exportPng('golden-gate-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Plasmídeo Golden Gate 3D')) return;
    exportSvgAsPng?.(ggSvgHost?.querySelector('svg'), 'golden-gate-plasmid-proteinsynthesis.png');
  });

  runOptimize();
  runGoldenGate();
}

const RNA_FOLD_PRESETS = {
  trpl_term: 'GGCGUGGUUUCGCCACGCCUUUUUU',
  trpl_anti: 'CCGCUGGUUCAACCAGCGGAAUGCU'
};

export function mountRnaFoldingWidget({ getCurrentRna, exportSvgAsPng } = {}) {
  if (mounted.has('rna_fold') || !$('reg-rna-fold-card')) return;
  mounted.add('rna_fold');

  const input = $('rna-fold-input');
  const host = $('rna-fold-svg-host');
  const summary = $('rna-fold-summary');
  const rnaPngBtn = $('rna-fold-png-btn');
  let coTxLoop = null;
  let rna3dCtrl = null;
  let lastFold3dPayload = { rna: RNA_FOLD_PRESETS.trpl_term, dotBracket: '', pairs: [], tempC: 37 };

  let rnaView3dBtn = $('rna-fold-view-3d-btn');
  let rnaStage3d = $('rna-fold-stage-3d');
  if (rnaPngBtn && !rnaView3dBtn) {
    rnaView3dBtn = document.createElement('button');
    rnaView3dBtn.type = 'button';
    rnaView3dBtn.id = 'rna-fold-view-3d-btn';
    rnaView3dBtn.className = 'beta-btn-mini prot-view-3d-btn';
    rnaView3dBtn.setAttribute('aria-pressed', 'false');
    rnaView3dBtn.title = 'Alternar entre 3D WebGL e 2D Vetorial';
    rnaView3dBtn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>3D</span>';
    rnaPngBtn.parentElement?.insertBefore(rnaView3dBtn, rnaPngBtn);
    hydrateIcons(rnaView3dBtn);
  }
  if (host && !rnaStage3d) {
    rnaStage3d = document.createElement('div');
    rnaStage3d.id = 'rna-fold-stage-3d';
    rnaStage3d.className = 'three-stage-host u-my-8';
    rnaStage3d.hidden = true;
    host.insertAdjacentElement('afterend', rnaStage3d);
  }
  const ensureRna3dCtrl = async () => {
    if (rna3dCtrl) return rna3dCtrl;
    const [{ createToggleable3dController }, { createMolMaterialBank }, { buildRna3dScene, getRna3dTopologyKey, updateRna3dState, updateRna3dFrame }] = await Promise.all([
      import('./three/mol_stage_3d.js'),
      import('./three/mol_materials_3d.js'),
      import('./three/scene_rna_3d.js')
    ]);
    rna3dCtrl = createToggleable3dController({
      viewBtn: rnaView3dBtn,
      stage3dEl: rnaStage3d,
      hideEl: host,
      prefix: 'rna-3d',
      ariaLabel: 'Dobramento de RNA 3D interativo (arraste para girar, rolagem para zoom)',
      buildScene: buildRna3dScene,
      getTopologyKey: getRna3dTopologyKey,
      updateState: updateRna3dState,
      onFrame: updateRna3dFrame,
      onPick: (meta) => {
        if (meta?.kind === 'rna_nt' && Number.isInteger(meta.ntIdx)) mutateBaseAt(meta.ntIdx);
      },
      createMatBank: createMolMaterialBank
    });
    return rna3dCtrl;
  };
  mountViewModeSwitch(rnaView3dBtn, {
    initialMode: getGlobalViewMode(),
    onSelect: async (m) => {
      const ctrl = await ensureRna3dCtrl();
      ctrl?.setMode(m, lastFold3dPayload, { persist: true, animate: true });
    }
  });
  window.addEventListener('ps:pause-reg-rna-3d', () => rna3dCtrl?.pause());

  const getTempC = () => {
    const val = Number($('rna-fold-temp')?.value ?? 37);
    const t = Number.isFinite(val) ? Math.max(20, Math.min(95, val)) : 37;
    if ($('rna-fold-temp-val')) $('rna-fold-temp-val').textContent = `${t} °C`;
    return t;
  };

  const runFold = (prefixLen = null) => {
    const raw = String(input?.value || '').toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '');
    const seqForFold = prefixLen !== null ? raw.slice(0, prefixLen) : raw;
    const res = foldRnaNussinov(seqForFold, { minLoop: 3, maxLen: 80, filterLonely: true });
    // Quando em modo co-transcricional, mantemos o comprimento total da trilha para estabilidade visual
    const displayRes = (prefixLen !== null && res.valid && raw.length > res.rna.length)
      ? { ...res, rna: raw.slice(0, 80), dotBracket: res.dotBracket.padEnd(Math.min(80, raw.length), '.') }
      : res;
    const tempC = getTempC();
    lastFold3dPayload = {
      rna: displayRes.rna || seqForFold,
      dotBracket: displayRes.dotBracket || '',
      pairs: displayRes.pairs || [],
      tempC,
      prefixLen
    };
    renderRnaFoldingSvg(host, displayRes, { tempC, prefixLen });
    if (rna3dCtrl?.is3dActive()) rna3dCtrl.render(lastFold3dPayload);
    if (summary) {
      summary.textContent = res.valid
        ? `Dot-bracket: ${res.dotBracket} | ΔG estim. (Nussinov): ${res.deltaG} kcal/mol | Pareado: ${res.pairedPct}% (${res.gcPairs} G≡C, ${res.auPairs} A=U, ${res.guPairs} G·U).`
        : 'Insira ao menos 6 bases de RNA (A, U, C, G) para calcular o dobramento.';
    }
  };

  const mutateBaseAt = (idx) => {
    const raw = String(input?.value || '').toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '');
    if (idx < 0 || idx >= raw.length) return;
    const nextMap = { A: 'U', U: 'G', G: 'C', C: 'A' };
    const mutated = raw.slice(0, idx) + (nextMap[raw[idx]] || 'A') + raw.slice(idx + 1);
    if (input) input.value = mutated;
    coTxLoop?.pause();
    runFold();
  };

  host?.addEventListener('click', (e) => {
    const hit = e.target?.closest?.('[data-rna-nt-idx]');
    if (hit) mutateBaseAt(Number(hit.dataset.rnaNtIdx));
  });
  host?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target?.closest?.('[data-rna-nt-idx]');
    if (hit) { e.preventDefault(); mutateBaseAt(Number(hit.dataset.rnaNtIdx)); }
  });

  $('rna-fold-temp')?.addEventListener('input', () => runFold());
  $('rna-fold-play-btn')?.addEventListener('click', () => {
    import('./core/explorable_runtime.js').then(({ createSimLoop, prefersReducedMotion }) => {
      if (coTxLoop?.isPlaying()) { coTxLoop.pause(); return; }
      const raw = String(input?.value || '').toUpperCase().replace(/T/g, 'U').replace(/[^ACGU]/g, '').slice(0, 80);
      if (raw.length < 8 || prefersReducedMotion()) { runFold(); return; }
      let curLen = 6;
      let acc = 0;
      coTxLoop?.destroy();
      coTxLoop = createSimLoop({
        onStep: (dt) => {
          acc += dt;
          if (acc >= 0.14) {
            acc = 0;
            curLen = Math.min(raw.length, curLen + 1);
            runFold(curLen < raw.length ? curLen : null);
            return curLen < raw.length;
          }
          return true;
        }
      });
      runFold(curLen);
      coTxLoop.play();
    }).catch(() => {});
  });

  $('rna-fold-preset-term')?.addEventListener('click', () => { coTxLoop?.pause(); if (input) input.value = RNA_FOLD_PRESETS.trpl_term; runFold(); });
  $('rna-fold-preset-anti')?.addEventListener('click', () => { coTxLoop?.pause(); if (input) input.value = RNA_FOLD_PRESETS.trpl_anti; runFold(); });
  $('rna-fold-load-bench-btn')?.addEventListener('click', () => {
    coTxLoop?.pause();
    const rna = getCurrentRna?.() || '';
    if (rna && input) { input.value = rna.slice(0, 80); runFold(); }
  });
  $('rna-fold-run-btn')?.addEventListener('click', () => { coTxLoop?.pause(); runFold(); });
  rnaPngBtn?.addEventListener('click', () => {
    if (rna3dCtrl?.exportPng('rna-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Dobramento de RNA 3D')) return;
    exportSvgAsPng?.(host?.querySelector('svg'), 'dobramento-rna-arcplot-proteinsynthesis.png');
  });

  runFold();
}

const SPLICING_PRESETS = {
  hbb_ivs1: {
    wt: 'GTTGGTATCAAGGTTACAAGACAGGTTTAAGGAGACCAAT',
    mut: 'GTTGGTATCAAGGTTACAAGACAGATTTAAGGAGACCAAT'
  },
  cftr_3ss: {
    wt: 'TTTTTTTTTCCTTAGGTCAGGTAAGTAAACCCGGGTTT',
    mut: 'TTTTTTTTTCCTTAAGTCAGGTAAGTAAACCCGGGTTT'
  },
  cryptic_5ss: {
    wt: 'AAACCCAAGTTAACCCTTTCAGATAAGTGGGGTTTAAA',
    mut: 'AAACCCAGGTAAGCCCTTTCAGATAAGTGGGGTTTAAA'
  }
};

export function mountSplicingPwmSection({ exportSvgAsPng } = {}) {
  if (mounted.has('splice_pwm') || !$('reg-splicing-pwm-box')) return;
  mounted.add('splice_pwm');

  const wtInput = $('splice-wt-input');
  const mutInput = $('splice-mut-input');
  const host = $('splice-pwm-svg-host');
  const out = $('splice-pwm-summary');

  const runSplice = () => {
    const wt = wtInput?.value || '';
    const mut = mutInput?.value || '';
    const res = analyzeSequenceSplicing(wt, mut);
    renderSplicingTrackSvg(host, res, Math.max(wt.replace(/[^ATCG]/gi, '').length, 24));
    if (out) out.textContent = res.impactSummary;
  };

  $('splice-preset-hbb')?.addEventListener('click', () => {
    if (wtInput) wtInput.value = SPLICING_PRESETS.hbb_ivs1.wt;
    if (mutInput) mutInput.value = SPLICING_PRESETS.hbb_ivs1.mut;
    runSplice();
  });
  $('splice-preset-cftr')?.addEventListener('click', () => {
    if (wtInput) wtInput.value = SPLICING_PRESETS.cftr_3ss.wt;
    if (mutInput) mutInput.value = SPLICING_PRESETS.cftr_3ss.mut;
    runSplice();
  });
  $('splice-preset-cryptic')?.addEventListener('click', () => {
    if (wtInput) wtInput.value = SPLICING_PRESETS.cryptic_5ss.wt;
    if (mutInput) mutInput.value = SPLICING_PRESETS.cryptic_5ss.mut;
    runSplice();
  });
  $('splice-run-btn')?.addEventListener('click', runSplice);
  $('splice-png-btn')?.addEventListener('click', () => {
    exportSvgAsPng?.(host?.querySelector('svg'), 'splicing-pwm-proteinsynthesis.png');
  });
  $('splice-send-nmd-btn')?.addEventListener('click', () => {
    const slider = $('nmd-ptc-slider');
    if (slider) {
      slider.value = '220';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      $('nmd-svg-host')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  runSplice();
}

export function mountEvolutionMsaSection({ exportSvgAsPng, copyTextSafe, showBetaToast } = {}) {
  if (mounted.has('evo_msa') || !$('pw-evo-details')) return;
  mounted.add('evo_msa');

  const fastaInput = $('pw-msa-input');
  const host = $('pw-evo-svg-host');
  const out = $('pw-evo-summary');
  let lastNewick = '';

  const runEvo = ({ cdsA, cdsB } = {}) => {
    const msa = computeMultipleSequenceAlignment(fastaInput?.value || '');
    const a = cdsA || msa.aligned[0]?.replace(/-/g, '') || $('pw-seq-a')?.value || '';
    const b = cdsB || msa.aligned[msa.aligned.length - 1]?.replace(/-/g, '') || $('pw-seq-b')?.value || '';
    const dnds = computeDnDsRatio(a, b);
    const nj = msa.names.length >= 2 ? buildNeighborJoiningTree(msa.names, msa.jcDistance) : { newick: '' };
    lastNewick = nj.newick || '';
    renderEvolutionMsaSvg(host, { msa, dnds });
    if (out) {
      const om = dnds.omegaInfinite ? '∞ (dS = 0)' : String(dnds.omega);
      out.textContent = `ω (dN/dS) = ${om} (${dnds.selectionClass}) | dN=${dnds.dN} · dS=${dnds.dS} | MSA: ${msa.names.length} seqs · Identidade média: ${msa.meanIdentityPct}%`;
    }
  };

  $('evo-preset-hbb')?.addEventListener('click', () => {
    if (fastaInput) fastaInput.value = PHYLO_PRESETS.hbb_orthologs.fasta;
    runEvo({ cdsA: PHYLO_PRESETS.hbb_orthologs.cdsA, cdsB: PHYLO_PRESETS.hbb_orthologs.cdsB });
  });
  $('evo-preset-antigen')?.addEventListener('click', () => {
    if (fastaInput) fastaInput.value = PHYLO_PRESETS.antigen_positive.fasta;
    runEvo({ cdsA: PHYLO_PRESETS.antigen_positive.cdsA, cdsB: PHYLO_PRESETS.antigen_positive.cdsB });
  });
  $('evo-from-pair-btn')?.addEventListener('click', () => {
    runEvo({ cdsA: $('pw-seq-a')?.value || '', cdsB: $('pw-seq-b')?.value || '' });
  });
  $('evo-run-btn')?.addEventListener('click', () => runEvo());
  $('evo-copy-newick-btn')?.addEventListener('click', () => {
    if (!lastNewick) return;
    copyTextSafe?.(lastNewick);
    showBetaToast?.('Árvore Newick copiada para a área de transferência.', 'fa-copy');
  });
  $('evo-png-btn')?.addEventListener('click', () => {
    exportSvgAsPng?.(host?.querySelector('svg'), 'evolucao-dnds-msa-proteinsynthesis.png');
  });

  runEvo({ cdsA: PHYLO_PRESETS.hbb_orthologs.cdsA, cdsB: PHYLO_PRESETS.hbb_orthologs.cdsB });
}
