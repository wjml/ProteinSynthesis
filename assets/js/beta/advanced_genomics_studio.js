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
import { getGlobalViewMode, mountViewModeSwitch } from './core/view_mode_3d.js';
import { getPref } from './store.js';
import { csvSafeCell } from './core/dom_utils.js';
import {
  renderOperonsSvg,
  renderRepairSvg,
  renderEpigeneticsSvg,
  renderNmdSvg,
  renderPgxSvg,
  renderVcfPileupSvg,
  renderRepeatsSvg
} from './advanced_genomics_renderers.js';
import { $ } from './core/dom_utils.js';
import { hydrateIcons } from './icons.js';

export function initAdvancedGenomicsStudio({ exportSvgAsPng, downloadBlob, onSendToAcmg, onSendToWorkbench, showBetaToast } = {}) {
  const mounted = new Set();

  const mountRegulationLab = () => {
    if (mounted.has('regulation')) return;
    mounted.add('regulation');

    // Sub-abas de Regulação & Reparo
    let epi3dCtrl = null;
    let operon3dCtrl = null;
    let repair3dCtrl = null;
    document.querySelectorAll('#reg-mode-tabs [data-reg-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.regTab;
        document.querySelectorAll('#reg-mode-tabs [data-reg-tab]').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        ['operon', 'repair', 'epigenetics', 'nmd'].forEach((t) => {
          const p = $(`reg-sub-${t}`);
          if (p) p.hidden = t !== tab;
        });
        if (tab !== 'epigenetics') epi3dCtrl?.pause();
        if (tab !== 'operon') {
          operon3dCtrl?.pause();
          window.dispatchEvent(new CustomEvent('ps:pause-reg-rna-3d'));
        }
        if (tab !== 'repair') repair3dCtrl?.pause();
        regSlotSyncers[tab]?.();
      });
    });

    const regSlotSyncers = {};
    // 1. Operon lac & trp (2D + palco 3D lazy E4)
    let lastOperon3dPayload = { mode: 'lac', repressorBound: true, capActive: true, trpHigh: false, levelPct: 0 };
    const mountReg3dSlot = ({ tabKey, prefix, svgId, pngId, btnId, stageId, ariaLabel, loadScene, getPayload, onCtrl, onFocusPresetCustom, animToggle = null }) => {
      const svgHost = $(svgId), pngBtn = $(pngId);
      let viewBtn = $(btnId), stageEl = $(stageId);
      if (pngBtn && !viewBtn) {
        viewBtn = document.createElement('button');
        viewBtn.type = 'button'; viewBtn.id = btnId;
        viewBtn.className = 'beta-btn-mini prot-view-3d-btn';
        viewBtn.setAttribute('aria-pressed', 'false');
        viewBtn.title = '3D';
        viewBtn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>3D</span>';
        pngBtn.parentElement?.insertBefore(viewBtn, pngBtn);
        hydrateIcons(viewBtn);
      }
      if (svgHost && !stageEl) {
        stageEl = document.createElement('div');
        stageEl.id = stageId; stageEl.className = 'three-stage-host u-my-8'; stageEl.hidden = true;
        svgHost.insertAdjacentElement('afterend', stageEl);
      }
      let ctrl = null;
      const ensureCtrl = async () => {
        if (!ctrl) {
          const [{ createToggleable3dController }, { createMolMaterialBank }, sceneMod] = await Promise.all([
            import('./three/mol_stage_3d.js'), import('./three/mol_materials_3d.js'), loadScene()
          ]);
          ctrl = createToggleable3dController({ viewBtn, stage3dEl: stageEl, hideEl: svgHost, prefix, ariaLabel, ...sceneMod, onFocusPresetCustom, animToggle, createMatBank: createMolMaterialBank });
          onCtrl(ctrl);
        }
        return ctrl;
      };
      const sw = mountViewModeSwitch(viewBtn, {
        initialMode: getGlobalViewMode(),
        onSelect: async (m) => {
          const c = await ensureCtrl();
          c?.setMode(m, getPayload(), { persist: true, animate: true });
        }
      });
      if (tabKey) {
        regSlotSyncers[tabKey] = () => {
          const gm = getGlobalViewMode();
          sw?.sync(gm);
          if (gm !== '2d') ensureCtrl().then((c) => c?.syncWithGlobal(getPayload())).catch(() => {});
        };
      }
    };
    mountReg3dSlot({
      tabKey: 'operon',
      prefix: 'operon-3d', svgId: 'operon-svg-host', pngId: 'operon-png-btn', btnId: 'operon-view-3d-btn', stageId: 'operon-stage-3d',
      ariaLabel: 'Operon lac/trp 3D interativo (arraste para girar, rolagem para zoom)',
      loadScene: () => import('./three/scene_operon_3d.js').then((m) => ({ buildScene: m.buildOperon3dScene, getTopologyKey: m.getOperon3dTopologyKey, updateState: m.updateOperon3dState, onFrame: m.updateOperon3dFrame })),
      getPayload: () => lastOperon3dPayload,
      onCtrl: (c) => { operon3dCtrl = c; },
      animToggle: true,
      onFocusPresetCustom: (preset) => {
        if (preset?.operonMode) {
          lastOperon3dPayload.mode = preset.operonMode;
          operon3dCtrl?.render(lastOperon3dPayload, { fit: 'always' });
          return true;
        }
        return false;
      }
    });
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

      lastOperon3dPayload = {
        mode: lastOperon3dPayload.mode || 'lac',
        genotype,
        repressorBound: Boolean(lac.repressorBound),
        capActive: Boolean(lac.capActive),
        inducerExclusion: Boolean(lac.inducerExclusion),
        trpHigh: trpMode === 'high',
        trpMode,
        poeHidden: !lacPoeRevealed,
        levelPct: Number(lac.levelPct) || 0
      };
      renderOperonsSvg($('operon-svg-host'), { lac, trp, trpMode, genotype, lacPoeRevealed });
      if (operon3dCtrl?.is3dActive()) operon3dCtrl.render(lastOperon3dPayload);
    };
    import('./nextgen_synbio_studio.js').then(({ mountRnaFoldingWidget, mountSplicingPwmSection }) => {
      const TPL_TO_RNA = { A: 'U', T: 'A', C: 'G', G: 'C' };
      mountRnaFoldingWidget?.({
        getCurrentRna: () => {
          const raw = String($('wb-dna-input')?.value || '').replace(/^>.*$/gm, '').toUpperCase().replace(/[^ATCUG]/g, '');
          if (!raw) return '';
          if ($('wb-coding-mode')?.checked) return raw.replace(/T/g, 'U');
          return raw.replace(/U/g, 'T').split('').map((b) => TPL_TO_RNA[b] || '').join('');
        },
        exportSvgAsPng
      });
      mountSplicingPwmSection?.({ exportSvgAsPng });
    }).catch(() => {});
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
      const expected = lac.levelPct >= 50 ? 'high' : (lac.levelPct >= 6 ? 'low' : 'off');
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
      lastOperon3dPayload.mode = 'lac';
      renderOperons();
    });
    ['lac-glucose-select', 'lac-lactose-select', 'lac-genotype-select'].forEach(id => $(id)?.addEventListener('change', () => {
      document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } }));
      lastOperon3dPayload.mode = 'lac';
      resetLacPoe();
      renderOperons();
    }));
    $('trp-level-select')?.addEventListener('change', () => { lastOperon3dPayload.mode = 'trp'; renderOperons(); });
    $('operon-png-btn')?.addEventListener('click', () => {
      if (operon3dCtrl?.exportPng('operon-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Operon lac/trp 3D')) return;
      exportSvgAsPng?.($('operon-svg-host')?.querySelector('svg'), 'operon-lac-trp.png');
    });
    renderOperons();

    // 2. Reparo de DNA & Letalidade Sintética (BRCA WT / Het / Hom × PARPi + palco 3D lazy E5)
    let lastRepair3dPayload = { pathway: 'MMR', brcaStatus: 'wt', parpi: false };
    mountReg3dSlot({
      tabKey: 'repair',
      prefix: 'repair-3d', svgId: 'repair-svg-host', pngId: 'repair-png-btn', btnId: 'repair-view-3d-btn', stageId: 'repair-stage-3d',
      ariaLabel: 'Reparo de DNA e Letalidade Sintética 3D interativo (arraste para girar, rolagem para zoom)',
      loadScene: () => import('./three/scene_dna_repair_3d.js').then((m) => ({ buildScene: m.buildDnaRepair3dScene, getTopologyKey: m.getDnaRepair3dTopologyKey, onFrame: m.updateDnaRepair3dFrame })),
      getPayload: () => lastRepair3dPayload,
      onCtrl: (c) => { repair3dCtrl = c; },
      animToggle: true
    });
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

      lastRepair3dPayload = { pathway: pKey, brcaStatus, parpi };
      renderRepairSvg($('repair-svg-host'), { pw, brcaStatus, parpi, evaluateSyntheticLethality });
      if (repair3dCtrl?.is3dActive()) repair3dCtrl.render(lastRepair3dPayload);
    };
    const markRegClinMission = () => document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } }));
    ['repair-pathway-select', 'sl-brca-check', 'sl-brca-zygosity', 'sl-parpi-check'].forEach(id => $(id)?.addEventListener('change', () => { renderRepair(); markRegClinMission(); }));
    $('repair-png-btn')?.addEventListener('click', () => {
      if (repair3dCtrl?.exportPng('reparo-dna-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Reparo de DNA 3D')) return;
      exportSvgAsPng?.($('repair-svg-host')?.querySelector('svg'), 'reparo-dna-proteinsynthesis.png');
    });
    renderRepair();

    // 3. Epigenética & Imprinting 15q / XIST (Cromatina 3D + Ideograma Vivo MS-MLPA)
    let lastEpi3dPayload = { meth: 15, acet: 85, opennessPct: 80, impKey: 'normal_15q' };
    mountReg3dSlot({
      tabKey: 'epigenetics',
      prefix: 'epi-3d', svgId: 'epi-svg-host', pngId: 'epi-png-btn', btnId: 'epi-view-3d-btn', stageId: 'epi-stage-3d',
      ariaLabel: 'Cromatina e nucleossomos 3D interativos (arraste para girar, rolagem para zoom)',
      loadScene: () => import('./three/scene_chromatin_3d.js').then((m) => ({ buildScene: m.buildChromatin3dScene, getTopologyKey: m.getChromatin3dTopologyKey, updateState: m.updateChromatin3dState, onFrame: m.updateChromatin3dFrame })),
      getPayload: () => lastEpi3dPayload,
      onCtrl: (c) => { epi3dCtrl = c; },
      animToggle: true
    });
    const epiSvgHost = $('epi-svg-host');
    const epiPngBtn = $('epi-png-btn');
    const renderEpigenetics = () => {
      const meth = Number($('epi-meth-slider')?.value ?? 15);
      const acet = Number($('epi-acet-slider')?.value ?? 85);
      if ($('epi-meth-val')) $('epi-meth-val').textContent = `${meth}%`;
      if ($('epi-acet-val')) $('epi-acet-val').textContent = `${acet}%`;
      const chr = simulateChromatinState({ cpgMethylationPct: meth, histoneAcetylationPct: acet });

      const impKey = $('imp-scenario-select')?.value || 'normal_15q';
      const imp = IMPRINTING_SCENARIOS[impKey] || IMPRINTING_SCENARIOS.normal_15q;
      lastEpi3dPayload = { meth, acet, opennessPct: chr.opennessPct, impKey };

      if ($('epi-state-badge')) $('epi-state-badge').textContent = `Abertura ${chr.opennessPct}% · Transcrição ~${chr.expressionPct}%`;
      if ($('imp-detail-out')) {
        $('imp-detail-out').textContent =
          `${chr.state} (${chr.marks})\n` +
          `[${imp.name}] Alelo Paterno: ${imp.paternalAllele} | Alelo Materno: ${imp.maternalAllele}\n` +
          `Clínica: ${imp.phenotype} (${imp.methylationTest})`;
      }

      renderEpigeneticsSvg(epiSvgHost, { meth, acet, chr, impKey, imp });
      if (epi3dCtrl?.is3dActive()) epi3dCtrl.render(lastEpi3dPayload);
    };
    ['epi-meth-slider', 'epi-acet-slider'].forEach(id => $(id)?.addEventListener('input', () => { renderEpigenetics(); markRegClinMission(); }));
    $('imp-scenario-select')?.addEventListener('change', () => { renderEpigenetics(); markRegClinMission(); });
    epiPngBtn?.addEventListener('click', () => {
      if (epi3dCtrl?.exportPng('cromatina-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Cromatina & Nucleossomos 3D')) return;
      exportSvgAsPng?.(epiSvgHost?.querySelector('svg'), 'epigenetica-imprinting-proteinsynthesis.png');
    });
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

      renderNmdSvg($('nmd-svg-host'), { res, has3UtrIntron });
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
    $('nmd-png-btn')?.addEventListener('click', () => exportSvgAsPng?.($('nmd-svg-host')?.querySelector('svg'), 'nmd-regra-50-55nt-proteinsynthesis.png'));
    renderNmd();
  };

  const mountClinicalLab = () => {
    if (mounted.has('clinical')) return;
    mounted.add('clinical');

    document.querySelectorAll('#clin-mode-tabs [data-clin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.clinTab;
        document.querySelectorAll('#clin-mode-tabs [data-clin-tab]').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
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
      const multidose = Boolean($('pgx-multidose-toggle')?.checked);
      renderPgxSvg($('pgx-svg-host'), { res, multidose });
    };
    $('pgx-gene-select')?.addEventListener('change', () => { syncPgxDiplotypes(); renderPgx(); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } })); });
    $('pgx-diplotype-select')?.addEventListener('change', () => { renderPgx(); document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } })); });
    $('pgx-multidose-toggle')?.addEventListener('change', renderPgx);
    $('pgx-png-btn')?.addEventListener('click', () => exportSvgAsPng?.($('pgx-svg-host')?.querySelector('svg'), 'farmacogenetica-cpic-proteinsynthesis.png'));
    syncPgxDiplotypes();
    renderPgx();

    // 2. Mini-NGS / VCF + Pileup IGV (Histograma Cobertura + Fitas Fwd/Rev + SB + Caveat)
    if ($('vcf-input') && !$('vcf-input').value.trim()) $('vcf-input').value = VCF_PRESET_TEXT;
    let lastParsedVcf = null;
    let selectedVcfIdx = 0;

    const renderVcfPileup = (v, caveat = '') => renderVcfPileupSvg($('vcf-pileup-svg'), v, caveat);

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
        const extra = [];
        if (parsed.skippedLines > 0) extra.push(`⚠ ${parsed.skippedLines} linha(s) ignorada(s)`);
        if (parsed.truncated) extra.push('⚠ truncado em 500 linhas');
        $('vcf-summary-badge').textContent = `${parsed.qcPassed}/${parsed.total} variantes PASS QC${extra.length ? ` · ${extra.join(' · ')}` : ''}`;
      }
      if (tbody) {
        tbody.textContent = '';
        parsed.variants.forEach((v, idx) => {
          const tr = document.createElement('tr');
          tr.tabIndex = 0;
          tr.setAttribute('aria-label', `Selecionar variante ${v.gene} ${v.chrom}:${v.pos} ${v.ref} para ${v.alt}`);
          if (idx === selectedVcfIdx) tr.className = 'is-selected';
          const vafStr = v.vafPct !== null ? `${v.vafPct}%` : 'N/D';
          const gqStr = v.gq !== null && v.gq !== undefined ? `GQ ${v.gq}` : 'GQ N/D';
          const cells = [v.gene, `${v.chrom}:${v.pos}`, `${v.ref}→${v.alt}`, `${v.dp}×`, vafStr, gqStr, `${v.sbMetric}:${v.sb}`, v.callClass];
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
      const header = ['CHROM', 'POS', 'ID', 'GENE', 'REF', 'ALT', 'GT', 'DP', 'VAF_pct', 'GQ', 'SB', 'QC', 'Classificacao'].map(csvSafeCell).join(',');
      const lines = [header, ...vars.map(v => [
        v.chrom, v.pos, v.id, v.gene, v.ref, v.alt, v.gt, v.dp,
        v.vafPct !== null ? v.vafPct : '', v.gq ?? '', v.sb, v.passQc ? 'PASS' : 'FAIL', v.callClass
      ].map(csvSafeCell).join(','))];
      downloadBlob?.(new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }), 'variantes-vcf-proteinsynthesis.csv');
    });
    $('vcf-pileup-png-btn')?.addEventListener('click', () => exportSvgAsPng?.($('vcf-pileup-svg')?.querySelector('svg'), 'vcf-pileup-igv-proteinsynthesis.png'));
    $('vcf-send-acmg-btn')?.addEventListener('click', () => {
      const activeVar = lastParsedVcf?.variants?.[selectedVcfIdx] || lastParsedVcf?.variants?.[0];
      if (!activeVar) return;
      if (!activeVar.passQc) {
        const msg = `Variante ${activeVar.gene || activeVar.id} falhou no QC (${activeVar.callClass}): artefatos técnicos exigem exclusão ou validação ortogonal (Sanger), nunca classificação benigna BA1 no ACMG.`;
        if (showBetaToast) showBetaToast(msg, 'fa-exclamation-triangle');
        else if ($('vcf-summary-badge')) $('vcf-summary-badge').textContent = `⚠ ${msg}`;
        return;
      }
      const gene = String(activeVar.gene || '').toUpperCase();
      const payload = gene === 'HBB' ? 'hbs' : (gene === 'BRCA1' ? 'brca1' : (gene === 'TP53' ? 'tp53' : ['PM2', 'PP3']));
      onSendToAcmg?.(payload, activeVar);
    });
    $('vcf-send-bench-btn')?.addEventListener('click', () => {
      const activeVar = lastParsedVcf?.variants?.[selectedVcfIdx] || lastParsedVcf?.variants?.[0];
      if (activeVar) onSendToWorkbench?.(activeVar);
    });
    $('vcf-reset-btn')?.addEventListener('click', () => {
      if ($('vcf-input')) $('vcf-input').value = VCF_PRESET_TEXT;
      selectedVcfIdx = 0; renderVcf();
    });
    renderVcf();

    // 3. Mutações Dinâmicas & Antecipação (Faixas de Limiar + Mini-Heredograma 3 Gerações)
    const LOCUS_SLIDER_MAX = { HTT: 120, FMR1: 300, DMPK: 1000, FXN: 1000 };
    const renderRepeats = () => {
      const locusKey = $('rep-locus-select')?.value || 'HTT';
      const sliderEl = $('rep-count-slider');
      const maxForLocus = LOCUS_SLIDER_MAX[locusKey] || 300;
      if (sliderEl) { sliderEl.max = String(maxForLocus); if (Number(sliderEl.value) > maxForLocus) sliderEl.value = String(maxForLocus); }
      const repeats = safeNumInput(sliderEl, 42, { min: 1, max: 1200 });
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
      renderRepeatsSvg($('rep-svg-host'), { cls, ped, parentSex });
    };
    const markClinMission = () => document.dispatchEvent(new CustomEvent('ps:mission', { detail: { id: 'reg_clin_case' } }));
    $('rep-locus-select')?.addEventListener('change', () => { renderRepeats(); markClinMission(); });
    $('rep-count-slider')?.addEventListener('input', () => { renderRepeats(); markClinMission(); });
    $('rep-png-btn')?.addEventListener('click', () => exportSvgAsPng?.($('rep-svg-host')?.querySelector('svg'), 'expansao-trincas-proteinsynthesis.png'));
    $('rep-parent-sex')?.addEventListener('change', () => { renderRepeats(); markClinMission(); });
    renderRepeats();
  };

  return { mountLab: (labId) => { if (labId === 'regulation') mountRegulationLab(); else if (labId === 'clinical') mountClinicalLab(); } };
}
