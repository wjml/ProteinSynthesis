/**
 * assets/js/beta/workbench/basic_labs_controller.js
 * Montagem sob demanda dos 5 laboratórios leves da Bancada:
 * CRISPR-Cas9/Cas12a, Genética Mendeliana, Genética de Populações,
 * Heredogramas SVG/Bayes e Cariótipo (Denver) + Meiose.
 */

import { convertCodingToTemplate, FALLBACK_DISEASES } from '../bio.js';
import {
  findPamTargets, simulateCrisprRepair, checkHdrPamPreservation,
  computePunnett, computeDihybrid, computeEpistasis, computeAbo,
  computeLinkage, computeThreePointCross, computeHardyWeinberg,
  computeBreedingResponse, computeDeterministicTrajectory, simulateDriftAndSelection
} from '../labs.js';
import {
  PEDIGREE_PATTERNS, computeBayesianCarrierRisk, renderPedigreeSvg,
  KARYOTYPE_CONDITIONS, DENVER_GROUPS, simulateNondisjunction
} from '../labs_extra.js';
import {
  renderChromosomeSvg, renderMeiosisSvg, renderCrisprMap,
  renderPhenotypeBars, renderDriftSvg, renderCrossingOverSvg, renderThreePointMapSvg
} from '../visuals_labs.js';
import { exportSvgAsPng, serializeStandaloneSvg, downloadBlob, numInput, showBetaToast } from '../core/svg_export.js';
import { bindAccessibleTablist } from '../a11y_tts.js';
import { enforceUppercaseInput } from './molecular_controller.js';
import { $ } from '../core/dom_utils.js';
import { getGlobalViewMode, mountViewModeSwitch } from '../core/view_mode_3d.js';
import { hydrateIcons } from '../icons.js';

export function createBasicLabsController({
  state,
  onApplyEditedDna,
  onMarkMission,
  onRefreshWorkbench,
  onPushUndo,
  onSwitchToMolecular
} = {}) {
  let lastCrisprEdited = '';
  let lastCrisprTarget = null;
  let lastCrisprCodingDna = '';
  let renderPedigreeFn = null;

  const pushUndoSnapshot = (v) => onPushUndo?.(v);
  const refreshWorkbench = () => onRefreshWorkbench?.();
  const markMissionDone = (id) => onMarkMission?.(id);

  // CRISPR-Cas9 & LbCas12a (Dual-Strand na fita codificante 5'->3' + Checagem PAM no HDR + Base Editing)
  const mountCrisprLab = () => {
    let crispr3dCtrl = null;
    let activeBaseEditor = null;
    const crisprMismatches = new Set();
    const getCrispr3dPayload = () => ({
      target: lastCrisprTarget,
      nuclease: $('crispr-nuclease')?.value || lastCrisprTarget?.nuclease || 'cas9',
      mismatches: [...crisprMismatches],
      repairMode: document.querySelector('input[name="crispr-mode"]:checked')?.value || 'nhej',
      baseEditor: activeBaseEditor,
      donorSeq: $('crispr-donor-input')?.value || ''
    });
    window.addEventListener('ps:crispr-editor-changed', (ev) => {
      activeBaseEditor = ev?.detail?.baseEditor || null;
      if (crispr3dCtrl?.is3dActive()) crispr3dCtrl.render(getCrispr3dPayload(), { fit: 'none' });
    });
    const ensureCrispr3dCtrl = async () => {
      if (crispr3dCtrl) return crispr3dCtrl;
      const [{ createToggleable3dController }, { createMolMaterialBank }, { buildCrispr3dScene, getCrispr3dTopologyKey, updateCrispr3dState, updateCrispr3dFrame }] = await Promise.all([
        import('../three/mol_stage_3d.js'),
        import('../three/mol_materials_3d.js'),
        import('../three/scene_crispr_3d.js')
      ]);
      crispr3dCtrl = createToggleable3dController({
        viewBtn: $('crispr-view-3d-btn'),
        stage3dEl: $('crispr-stage-3d'),
        hideEl: $('crispr-map-svg'),
        prefix: 'crispr-3d',
        ariaLabel: 'Complexo CRISPR-Cas9 / Cas12a 3D interativo (arraste para girar, rolagem para zoom)',
        buildScene: buildCrispr3dScene,
        getTopologyKey: getCrispr3dTopologyKey,
        updateState: updateCrispr3dState,
        onFrame: updateCrispr3dFrame,
        onPick: (meta) => {
          if (meta?.kind === 'crispr_mm' && Number.isInteger(meta.protoIdx)) {
            if (crisprMismatches.has(meta.protoIdx)) crisprMismatches.delete(meta.protoIdx);
            else crisprMismatches.add(meta.protoIdx);
            if (lastCrisprTarget && lastCrisprCodingDna) {
              renderCrisprMap($('crispr-map-svg'), lastCrisprCodingDna, lastCrisprTarget, { mismatches: crisprMismatches, keepHidden: crispr3dCtrl?.getMode() === '3d' });
            }
            crispr3dCtrl?.render(getCrispr3dPayload(), { fit: 'none' });
          }
        },
        createMatBank: createMolMaterialBank
      });
      return crispr3dCtrl;
    };
    mountViewModeSwitch($('crispr-view-3d-btn'), {
      initialMode: getGlobalViewMode(),
      onSelect: async (m) => {
        const ctrl = await ensureCrispr3dCtrl();
        ctrl?.setMode(m, getCrispr3dPayload(), { persist: true, animate: true });
      }
    });
    if (getGlobalViewMode() !== '2d') {
      ensureCrispr3dCtrl().then((c) => c?.syncWithGlobal(getCrispr3dPayload())).catch(() => {});
    }
    $('crispr-grna-filter')?.addEventListener('input', (e) => enforceUppercaseInput(e.target));
    $('crispr-donor-input')?.addEventListener('input', (e) => enforceUppercaseInput(e.target));
    $('crispr-png-btn')?.addEventListener('click', () => {
      if (crispr3dCtrl?.exportPng('crispr-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Complexo CRISPR 3D')) return;
      exportSvgAsPng($('crispr-map-svg')?.querySelector('svg'), 'mapa-crispr.png');
    });
    const toggleCrisprMismatch = (el) => {
      if (!el || !lastCrisprTarget || !lastCrisprCodingDna) return;
      const idx = Number(el.dataset.protoIdx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= 20) return;
      if (crisprMismatches.has(idx)) crisprMismatches.delete(idx);
      else crisprMismatches.add(idx);
      renderCrisprMap($('crispr-map-svg'), lastCrisprCodingDna, lastCrisprTarget, { mismatches: crisprMismatches, keepHidden: crispr3dCtrl?.getMode() === '3d' });
      if (crispr3dCtrl?.is3dActive()) crispr3dCtrl.render(getCrispr3dPayload());
      import('../audio_synth.js').then(({ playScrubDetent }) => playScrubDetent?.()).catch(() => {});
    };
    $('crispr-map-svg')?.addEventListener('click', (e) => {
      const hit = e.target?.closest?.('[data-proto-idx]');
      if (hit) toggleCrisprMismatch(hit);
    });
    $('crispr-map-svg')?.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const hit = e.target?.closest?.('[data-proto-idx]');
      if (hit) { e.preventDefault(); toggleCrisprMismatch(hit); }
    });
    const selectCrisprTarget = (codingDna, target) => {
      if (target !== lastCrisprTarget) {
        crisprMismatches.clear();
        activeBaseEditor = null;
      }
      lastCrisprCodingDna = codingDna;
      lastCrisprTarget = target;
      if ($('crispr-base-apply-btn')) $('crispr-base-apply-btn').hidden = true;
      const mode = document.querySelector('input[name="crispr-mode"]:checked')?.value || 'nhej';
      const donor = $('crispr-donor-input')?.value || '';
      const editedCoding = simulateCrisprRepair(codingDna, target.cutPos, mode, donor);
      const isCodingInput = Boolean($('wb-coding-mode')?.checked);
      // Aplica na Bancada respeitando o modo ativo (Codificante 5'->3' ou Molde 3'->5')
      lastCrisprEdited = isCodingInput ? editedCoding : convertCodingToTemplate(editedCoding);
      renderCrisprMap($('crispr-map-svg'), codingDna, target, { mismatches: crisprMismatches, keepHidden: crispr3dCtrl?.getMode() === '3d' });
      if (crispr3dCtrl?.is3dActive()) {
        if ($('crispr-map-svg')) $('crispr-map-svg').hidden = true;
        crispr3dCtrl.render(getCrispr3dPayload());
      }
      $('crispr-result-box').hidden = false;
      const cutTag = target.cutType === 'staggered' ? "corte escalonado 5'-overhang" : 'corte cego (DSB)';
      const hdrClean = donor.toUpperCase().replace(/[^ATCG]/g, '');
      const hdrWarn = mode === 'hdr' && donor.trim() && !hdrClean.length ? '\n# Aviso: molde doador sem bases A/T/C/G válidas (sequência preservada).' : '';
      const hdrCenteredNote = (mode === 'hdr' && hdrClean.length > 0 && editedCoding.length === codingDna.length && hdrClean.length < 10)
        ? '\n# Nota HDR: molde curto sem braços de homologia (4–6 nt) — aplicada substituição centrada no corte.'
        : '';
      const hdrCheck = mode === 'hdr' && hdrClean.length ? `\n${checkHdrPamPreservation(editedCoding, target).note}${hdrCenteredNote}` : hdrWarn;
      $('crispr-diff-preview').textContent = `# ${target.nuclease === 'cas12a' ? 'LbCas12a' : 'SpCas9'} (${target.strand}) · PAM ${target.pam} · ${cutTag}\n- Original 5'→3' (${codingDna.length} nt): ${codingDna}\n+ Editado  5'→3' (${editedCoding.length} nt): ${editedCoding}${hdrCheck}`;
    };
    const runCrisprScan = () => {
      const rawIn = String($('wb-dna-input').value || '').replace(/^>.*$/gm, '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
      const isCodingInput = Boolean($('wb-coding-mode')?.checked);
      const dna = isCodingInput ? rawIn : convertCodingToTemplate(rawIn);
      const includeNag = Boolean($('crispr-include-nag')?.checked);
      const grnaFilter = $('crispr-grna-filter')?.value || '';
      const nuclease = $('crispr-nuclease')?.value || 'cas9';
      if ($('crispr-pam-badge')) {
        $('crispr-pam-badge').textContent = nuclease === 'cas12a' ? "PAM: 5'-TTTV-3' (±)" : "PAM: 5'-NGG-3' (±)";
      }
      const listEl = $('crispr-targets-list');
      if (!listEl) return;
      listEl.textContent = '';
      const targets = findPamTargets(dna, { includeNag, grnaFilter, nuclease, bothStrands: true });
      if (!targets.length) {
        lastCrisprTarget = null;
        activeBaseEditor = null;
        renderCrisprMap($('crispr-map-svg'), dna, null, { nuclease, keepHidden: crispr3dCtrl?.getMode() === '3d' });
        if (crispr3dCtrl?.is3dActive()) crispr3dCtrl.render(getCrispr3dPayload());
        const cleanLen = dna.replace(/[^ATCG]/gi, '').length;
        if (cleanLen < 25) {
          listEl.textContent = '';
          const msg = document.createElement('p');
          msg.className = 'muted-text';
          msg.style.marginBottom = '8px';
          msg.textContent = `A sequência ativa tem ${cleanLen} nt (protospacer + PAM exige ≥23–24 nt contínuos).`;
          const loadBtn = document.createElement('button');
          loadBtn.type = 'button';
          loadBtn.className = 'beta-btn-secondary';
          loadBtn.textContent = 'Carregar HBB Estendido (57 nt) e Buscar PAMs';
          loadBtn.addEventListener('click', () => {
            const catalog = state.diseases.length ? state.diseases : FALLBACK_DISEASES;
            const ext = catalog.find(d => d.id === 'hbb_crispr') || catalog[catalog.length - 1];
            if (ext) {
              state.activeRef = ext;
              state.wildDna = ext.wildDna;
              const isCoding = Boolean($('wb-coding-mode')?.checked);
              $('wb-dna-input').value = isCoding ? convertCodingToTemplate(ext.mutDna) : ext.mutDna;
              refreshWorkbench();
              runCrisprScan();
            }
          });
          listEl.append(msg, loadBtn);
        } else {
          listEl.textContent = `Nenhum sítio PAM (${nuclease === 'cas12a' ? 'TTTV' : 'NGG'}) encontrado nas fitas + e − com os filtros atuais.`;
        }
        return;
      }
      selectCrisprTarget(dna, targets[0]);
      targets.forEach((t, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `orf-item${idx === 0 ? ' active' : ''}`;
        const warn = t.hasPolyT ? ' · ⚠ Poly-T' : '';
        const snippet = t.nuclease === 'cas12a' ? `[${t.pam}]${t.protospacer.slice(0, 8)}` : `${t.protospacer.slice(-8)}[${t.pam}]`;
        b.textContent = `${t.pamType} (${t.strand}) #${idx + 1} (nt ${t.index + 1}) · ${snippet} · GC ${t.gc}% (Seed ${t.seedGc}%)${warn} · Score ${t.score}%`;
        b.addEventListener('click', () => {
          listEl.querySelectorAll('.orf-item').forEach(el => el.classList.remove('active'));
          b.classList.add('active');
          selectCrisprTarget(dna, t);
        });
        listEl.appendChild(b);
      });
    };
    $('crispr-scan-btn')?.addEventListener('click', () => {
      runCrisprScan();
      if (crispr3dCtrl?.is3dActive()) crispr3dCtrl.render(getCrispr3dPayload());
    });
    $('crispr-nuclease')?.addEventListener('change', () => {
      lastCrisprTarget = null;
      activeBaseEditor = null;
      runCrisprScan();
      if (crispr3dCtrl?.is3dActive()) crispr3dCtrl.render(getCrispr3dPayload());
    });
    $('crispr-include-nag')?.addEventListener('change', runCrisprScan);
    $('crispr-grna-filter')?.addEventListener('input', runCrisprScan);
    document.querySelectorAll('input[name="crispr-mode"]').forEach((r) => {
      r.addEventListener('change', () => {
        activeBaseEditor = null;
        if (lastCrisprTarget && lastCrisprCodingDna) selectCrisprTarget(lastCrisprCodingDna, lastCrisprTarget);
      });
    });
    $('crispr-donor-input')?.addEventListener('input', () => {
      if (lastCrisprTarget && lastCrisprCodingDna) selectCrisprTarget(lastCrisprCodingDna, lastCrisprTarget);
    });
    renderCrisprMap($('crispr-map-svg'), '', null, { nuclease: $('crispr-nuclease')?.value || 'cas9' });
    if ($('crispr-apply-btn')) {
      $('crispr-apply-btn').addEventListener('click', () => {
        if (!lastCrisprEdited) return;
        pushUndoSnapshot($('wb-dna-input').value);
        $('wb-dna-input').value = lastCrisprEdited;
        
        markMissionDone('crispr_edit');
        document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
        refreshWorkbench();
      });
    }
  };

  // Genética Mendeliana (Monoíbrido, Diíbrido, ABO, Epistasia, Ligação cM)
  const mountMendelLab = () => {
    document.querySelectorAll('#mendel-mode-tabs [data-mendel-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.mendelTab;
        document.querySelectorAll('#mendel-mode-tabs [data-mendel-tab]').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        ['mono', 'di', 'abo', 'epistasis', 'linkage'].forEach(t => {
          const p = $(`mendel-sub-${t}`);
          if (p) p.hidden = t !== tab;
        });
      });
    });

    const renderMendel = () => {
      const p1 = $('mendel-p1')?.value || 'Aa';
      const p2 = $('mendel-p2')?.value || 'Aa';
      const dom = $('mendel-dom')?.value || 'complete';
      const { g1, g2, cells, counts } = computePunnett(p1, p2);
      const grid = $('mendel-punnett-grid');
      if (!grid) return;
      grid.textContent = '';
      ['×', g2[0], g2[1], g1[0], cells[0], cells[1], g1[1], cells[2], cells[3]].forEach((txt, i) => {
        const c = document.createElement('div');
        const isHead = i < 3 || i === 3 || i === 6;
        let cls = '';
        if (!isHead) cls = txt === 'AA' ? ' is-dom' : (txt === 'Aa' ? (dom === 'complete' ? ' is-dom' : ' is-het') : ' is-rec');
        c.className = `punnett-cell${isHead ? ' punnett-head' : cls}`;
        c.textContent = txt;
        grid.appendChild(c);
      });
      const genoStr = Object.entries(counts).map(([k, v]) => `${k}: ${(v / 4) * 100}%`).join(' | ');
      const domCount = (counts.AA || 0) + (counts.Aa || 0);
      const barItems = dom === 'complete'
        ? [
          ...(domCount ? [{ label: 'Dominante (A_)', count: domCount }] : []),
          ...(counts.aa ? [{ label: 'Recessivo (aa)', count: counts.aa }] : [])
        ]
        : Object.entries(counts).map(([k, v]) => ({ label: `Fenótipo ${k}`, count: v }));
      renderPhenotypeBars($('mendel-bars'), barItems);
      const domLabels = { incomplete: 'Dominância Incompleta', codominance: 'Codominância' };
      const phenoStr = dom === 'complete'
        ? `Fenótipos: ${(domCount / 4) * 100}% Dominante | ${((counts.aa || 0) / 4) * 100}% Recessivo`
        : `Fenótipos (${domLabels[dom] || dom}): ${genoStr}`;
      $('mendel-summary').textContent = `Genótipos → ${genoStr} · ${phenoStr}`;
    };
    ['mendel-p1', 'mendel-p2', 'mendel-dom'].forEach(id => $(id)?.addEventListener('change', renderMendel));
    renderMendel();

    const renderDihybrid = () => {
      const p1 = $('mendel-di-p1')?.value || 'AaBb';
      const p2 = $('mendel-di-p2')?.value || 'AaBb';
      const { g1, g2, cells, phenoCounts } = computeDihybrid(p1, p2);
      const grid = $('mendel-di-grid');
      if (!grid) return;
      grid.textContent = '';
      const hdr = ['×', ...g2];
      hdr.forEach(h => {
        const c = document.createElement('div');
        c.className = 'punnett-cell punnett-head';
        c.textContent = h;
        grid.appendChild(c);
      });
      g1.forEach((gam, r) => {
        const rh = document.createElement('div');
        rh.className = 'punnett-cell punnett-head';
        rh.textContent = gam;
        grid.appendChild(rh);
        for (let col = 0; col < 4; col++) {
          const geno = cells[r * 4 + col];
          const c = document.createElement('div');
          const hasA = geno.includes('A');
          const hasB = geno.includes('B');
          c.className = `punnett-cell ${hasA && hasB ? 'is-dom' : (hasA || hasB ? 'is-het' : 'is-rec')}`;
          c.textContent = geno;
          grid.appendChild(c);
        }
      });
      renderPhenotypeBars($('mendel-di-bars'), Object.entries(phenoCounts).map(([label, count]) => ({ label, count })));
      $('mendel-di-summary').textContent = Object.entries(phenoCounts).map(([k, v]) => `${k}: ${v}/16 (${((v / 16) * 100).toFixed(1)}%)`).join(' | ');
    };
    ['mendel-di-p1', 'mendel-di-p2'].forEach(id => $(id)?.addEventListener('change', () => { renderDihybrid(); markMissionDone('mendel_cross'); }));
    renderDihybrid();

    const renderAbo = () => {
      const p1 = $('abo-p1')?.value || 'IAi';
      const p2 = $('abo-p2')?.value || 'IBi';
      const { g1, g2, cells, phenos } = computeAbo(p1, p2);
      const grid = $('abo-grid');
      if (!grid) return;
      grid.textContent = '';
      ['×', g2[0], g2[1], g1[0], cells[0], cells[1], g1[1], cells[2], cells[3]].forEach((item, i) => {
        const c = document.createElement('div');
        if (typeof item === 'string') {
          c.className = 'punnett-cell punnett-head';
          c.textContent = item;
        } else {
          const cls = item.ph === 'AB' ? 'is-het' : (item.ph === 'O' ? 'is-rec' : 'is-dom');
          c.className = `punnett-cell ${cls}`;
          c.textContent = item.geno;
          const sm = document.createElement('small');
          sm.textContent = `Tipo ${item.ph}`;
          c.appendChild(sm);
        }
        grid.appendChild(c);
      });
      renderPhenotypeBars($('abo-bars'), Object.entries(phenos).map(([k, v]) => ({ label: `Tipo ${k}`, count: v })));
      $('abo-summary').textContent = Object.entries(phenos).map(([k, v]) => `Tipo ${k}: ${(v / 4) * 100}%`).join(' | ');
    };
    ['abo-p1', 'abo-p2'].forEach(id => $(id)?.addEventListener('change', () => { renderAbo(); markMissionDone('mendel_cross'); }));
    renderAbo();

    const renderEpistasis = () => {
      const key = $('epistasis-select')?.value || 'recessive';
      const res = computeEpistasis(key);
      $('epistasis-desc').textContent = res.scenario.desc;
      const grid = $('epistasis-grid');
      if (!grid) return;
      grid.textContent = '';
      ['×', ...res.g2].forEach(h => {
        const c = document.createElement('div');
        c.className = 'punnett-cell punnett-head';
        c.textContent = h;
        grid.appendChild(c);
      });
      const phenoKeys = Object.keys(res.phenos);
      res.g1.forEach((gam, r) => {
        const rh = document.createElement('div');
        rh.className = 'punnett-cell punnett-head';
        rh.textContent = gam;
        grid.appendChild(rh);
        for (let col = 0; col < 4; col++) {
          const cellObj = res.labeledCells[r * 4 + col];
          const pIdx = phenoKeys.indexOf(cellObj.label);
          const cls = pIdx === 0 ? 'is-dom' : (pIdx === 1 ? 'is-het' : 'is-rec');
          const c = document.createElement('div');
          c.className = `punnett-cell ${cls}`;
          c.textContent = cellObj.geno;
          const sm = document.createElement('small');
          sm.textContent = cellObj.label;
          c.appendChild(sm);
          grid.appendChild(c);
        }
      });
      renderPhenotypeBars($('epistasis-bars'), Object.entries(res.phenos).map(([label, count]) => ({ label, count })));
      $('epistasis-summary').textContent = Object.entries(res.phenos).map(([k, v]) => `${k}: ${v}/16`).join(' | ');
    };
    $('epistasis-select')?.addEventListener('change', renderEpistasis);
    renderEpistasis();

    let unbindCoDrag = null;
    let link3dCtrl = null;
    const getLink3dPayload = () => ({ mode: 'crossover', cmDist: Math.round(Number($('link-r')?.value ?? 0.2) * 100), phase: $('link-phase')?.value || 'coupling' });
    const ensureLinkage3dBtn = () => {
      const host = $('link-crossover-svg');
      if (!host || $('link-view-3d-btn')) return;
      const bar = document.createElement('div');
      bar.className = 'wb-compare-group u-mb-6';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'link-view-3d-btn';
      btn.className = 'beta-btn-mini prot-view-3d-btn';
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>3D</span>';
      bar.appendChild(btn);
      hydrateIcons(bar);
      host.insertAdjacentElement('beforebegin', bar);
      const stg = document.createElement('div');
      stg.id = 'link-stage-3d';
      stg.className = 'three-stage-host is-compact u-mb-8';
      stg.hidden = true;
      host.insertAdjacentElement('afterend', stg);
      mountViewModeSwitch(btn, {
        initialMode: getGlobalViewMode(),
        onSelect: async (m) => {
          if (!link3dCtrl) {
            const [{ createToggleable3dController }, { createMolMaterialBank }, { buildChromosome3dScene, getChromosome3dTopologyKey, updateChromosome3dFrame }] = await Promise.all([
              import('../three/mol_stage_3d.js'), import('../three/mol_materials_3d.js'), import('../three/scene_chromosome_3d.js')
            ]);
            link3dCtrl = createToggleable3dController({ viewBtn: btn, stage3dEl: stg, hideEl: host, prefix: 'link-3d', ariaLabel: 'Crossing-over 3D (Quíasma)', buildScene: buildChromosome3dScene, getTopologyKey: getChromosome3dTopologyKey, onFrame: updateChromosome3dFrame, createMatBank: createMolMaterialBank });
          }
          link3dCtrl.setMode(m, getLink3dPayload(), { persist: true, animate: true });
        }
      });
    };
    const renderLinkage = () => {
      ensureLinkage3dBtn();
      const r = Number($('link-r')?.value ?? 0.2);
      const phase = $('link-phase')?.value || 'coupling';
      const cross = $('link-cross')?.value || 'testcross';
      const res = computeLinkage(r, phase, cross);
      const isUnlinked = r >= 0.499;
      if ($('link-r-val')) {
        $('link-r-val').textContent = isUnlinked ? '50% recomb. (indep.)' : `${res.recombPct}% recomb. (${res.recombPct} u.m. brutas)`;
      }
      renderCrossingOverSvg($('link-crossover-svg'), r, phase);
      if (link3dCtrl?.is3dActive()) link3dCtrl.render(getLink3dPayload());
      unbindCoDrag?.();
      unbindCoDrag = null;
      const coSvg = $('link-crossover-svg')?.querySelector('svg');
      if (coSvg) {
        import('../core/explorable_runtime.js').then(({ makeSvgDraggable }) => {
          if (!coSvg.isConnected) return;
          unbindCoDrag = makeSvgDraggable(coSvg, '[data-co-handle="locusB"]', {
            axis: 'x',
            min: 138,
            max: 224,
            step: 4,
            getCurrent: () => 138 + (Number($('link-r')?.value ?? 0.2) / 0.5) * 86,
            onDrag: (xPos) => {
              const newR = Math.round(((xPos - 138) / 86) * 50) / 100;
              if ($('link-r') && Number($('link-r').value) !== newR) {
                $('link-r').value = newR.toFixed(2);
                renderLinkage();
              }
            }
          });
        }).catch(() => {});
      }
      const grid = $('link-grid');
      if (!grid) return;
      grid.textContent = '';
      if (cross === 'testcross') {
        grid.className = 'punnett-grid-5';
        ['Gameta', ...res.gametes.map(g => `${g.g} (${(g.freq * 100).toFixed(0)}%)`)].forEach((h) => {
          const c = document.createElement('div');
          c.className = 'punnett-cell punnett-head';
          c.textContent = h;
          grid.appendChild(c);
        });
        const rh = document.createElement('div');
        rh.className = 'punnett-cell punnett-head';
        rh.textContent = 'ab (100%)';
        grid.appendChild(rh);
        res.cells.forEach((cell) => {
          const c = document.createElement('div');
          c.className = `punnett-cell ${cell.type === 'Parental' ? 'is-dom' : 'is-het'}`;
          c.textContent = `${cell.geno} · ${cell.pct}%`;
          const sm = document.createElement('small');
          sm.textContent = cell.type;
          c.appendChild(sm);
          grid.appendChild(c);
        });
      } else {
        grid.className = 'punnett-grid-5';
        ['×', ...res.gametes.map(g => g.g)].forEach((h) => {
          const c = document.createElement('div');
          c.className = 'punnett-cell punnett-head';
          c.textContent = h;
          grid.appendChild(c);
        });
        res.gametes.forEach((g1, row) => {
          const rh = document.createElement('div');
          rh.className = 'punnett-cell punnett-head';
          rh.textContent = g1.g;
          grid.appendChild(rh);
          for (let col = 0; col < 4; col++) {
            const cell = res.cells[row * 4 + col];
            const c = document.createElement('div');
            c.className = `punnett-cell ${cell.pk === 'A_B_' ? 'is-dom' : (cell.pk === 'aabb' ? 'is-rec' : 'is-het')}`;
            c.textContent = cell.geno;
            const sm = document.createElement('small');
            sm.textContent = `${cell.pct}%`;
            c.appendChild(sm);
            grid.appendChild(c);
          }
        });
      }
      const barItems = Object.entries(res.phenoFreqs).map(([label, frac]) => ({ label, count: Math.round(frac * 1000) }));
      renderPhenotypeBars($('link-bars'), barItems);
      const indep = isUnlinked
        ? 'Segregação independente (r = 0,50 · d → ∞ · 1:1:1:1 ou 9:3:3:1)'
        : `Genes ligados a ${res.cm}% recomb. (${res.cm} u.m.)`;
      const mapStr = Number.isFinite(res.haldaneCm)
        ? ` · Haldane: ${res.haldaneCm} cM | Kosambi: ${res.kosambiCm} cM`
        : ' · Haldane/Kosambi: ∞ (não ligados)';
      $('link-summary').textContent = `${indep}${mapStr} · Recombinantes: ${(r * 100).toFixed(0)}% | Parentais: ${((1 - r) * 100).toFixed(0)}%`;
    };
    ['link-r', 'link-phase', 'link-cross'].forEach(id => {
      $(id)?.addEventListener('input', () => { renderLinkage(); markMissionDone('mendel_linkage'); });
      $(id)?.addEventListener('change', () => { renderLinkage(); markMissionDone('mendel_linkage'); });
    });
    renderLinkage();

    $('mendel-sim100-btn')?.addEventListener('click', () => {
      const r = Math.max(0, Math.min(0.5, Number($('link-r')?.value ?? 0.2)));
      const pChiasma = Math.min(1, 2 * r);
      let obsPar = 0;
      let obsRec = 0;
      for (let i = 0; i < 100; i++) {
        if (Math.random() < pChiasma) { obsPar += 2; obsRec += 2; }
        else { obsPar += 4; }
      }
      const expPar = 400 * (1 - r);
      const expRec = 400 * r;
      const chi2 = expRec > 0 ? (((obsPar - expPar) ** 2) / expPar + ((obsRec - expRec) ** 2) / expRec) : 0;
      const out = $('link-sim100-out');
      if (out) {
        out.hidden = false;
        out.textContent = `100 Meioses (400 gametas) · Obs: ${obsPar} Par. / ${obsRec} Rec. (${(obsRec / 4).toFixed(1)}%) | Esp: ${expPar.toFixed(0)}/${expRec.toFixed(0)} · χ² = ${chi2.toFixed(2)}`;
      }
    });
    $('mendel-link-png-btn')?.addEventListener('click', () => {
      if (link3dCtrl?.exportPng('crossing-over-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Crossing-Over 3D')) return;
      exportSvgAsPng($('link-crossover-svg')?.querySelector('svg'), 'crossing-over-ligacao-proteinsynthesis.png');
    });
    const renderThreePoint = () => {
      const res = computeThreePointCross({
        nPar: numInput('tp-par', 760),
        nSco1: numInput('tp-sco1', 110),
        nSco2: numInput('tp-sco2', 120),
        nDco: numInput('tp-dco', 10)
      });
      if ($('tp-out')) {
        if (!res.valid) {
          $('tp-out').textContent = 'Informe ao menos 1 descendente (N > 0) nas classes fenotípicas para calcular o mapa de 3 pontos.';
          return;
        }
        const warnR = (res.dAB > 50 || res.dBC > 50) ? ' · ⚠ Recombinação > 50% (loci não ligados / sorteio independente)' : '';
        $('tp-out').textContent = `Total N=${res.total} | d(A–B)=${res.dAB} cM · d(B–C)=${res.dBC} cM | DCO esp.=${res.expDco} | Coincidência c=${res.coc} | Interferência I=${res.interference}${warnR}`;
        let mapHost = $('tp-map-svg');
        if (!mapHost) {
          mapHost = document.createElement('div');
          mapHost.id = 'tp-map-svg';
          mapHost.className = 'atlas-svg-stage u-mt-8';
          $('tp-out').insertAdjacentElement('afterend', mapHost);
        }
        renderThreePointMapSvg(mapHost, res);
      }
    };
    ['tp-par', 'tp-sco1', 'tp-sco2', 'tp-dco'].forEach(id => $(id)?.addEventListener('change', renderThreePoint));
    $('tp-map-png-btn')?.addEventListener('click', () => {
      exportSvgAsPng($('tp-map-svg')?.querySelector('svg'), 'mapa-3-pontos-proteinsynthesis.png');
    });
    renderThreePoint();
  };

  // Genética Populacional (Hardy-Weinberg por p ou q², barras Obs vs Esp, Deriva + Seleção + Melhoramento R=h²S)
  const mountPopgenLab = () => {
    const renderHw = () => {
      const mode = $('hw-input-mode')?.value || 'p';
      const isBasic = document.body.getAttribute('data-layer') === 'basic';
      const obsAAInput = numInput('hw-aa-dom', 70);
      const obsAaInput = numInput('hw-aa-het', 95);
      const obsaa = numInput('hw-aa-rec', 35);
      const totalSlider = Math.max(1, numInput('hw-n', 200));
      const obsSum = obsAAInput + obsAaInput + obsaa;
      const n = mode === 'q2'
        ? (isBasic ? Math.max(obsaa + 1, totalSlider) : Math.max(1, obsSum))
        : (mode === 'counts' ? Math.max(1, obsSum) : totalSlider);
      const pFromQ2 = Math.max(0, 1 - Math.sqrt(Math.max(0, obsaa / n)));
      const p = mode === 'q2' ? pFromQ2 : Math.max(0, Math.min(1, numInput('hw-p', 0.6)));
      const obsAA = isBasic && mode === 'q2' ? Math.round(p * p * n) : obsAAInput;
      const obsAa = isBasic && mode === 'q2' ? Math.max(0, n - obsAA - obsaa) : obsAaInput;
      // Em 'p': respeita p(A) e N total informados; em 'counts' ou 'q2' (Interm/Avançado): usa p̂ MLE válido para χ²₁!
      const useSampleMle = mode === 'counts' || (mode === 'q2' && !isBasic);
      const estimatedFromSample = mode === 'counts' || mode === 'q2';
      const res = computeHardyWeinberg(p, n, obsAA, obsAa, obsaa, { useSampleMle, estimatedFromSample, forceTotalN: mode === 'p' });
      if ($('hw-p') && (mode === 'q2' || mode === 'counts')) $('hw-p').value = Number(res.p).toFixed(3);
      const box = $('hw-results');
      if (!box) return;
      box.textContent = '';
      const chiLabel = mode === 'q2'
        ? (isBasic ? 'Estimativa q = √(aa/N)' : `Teste χ² (gl=${res.df} · MLE)`)
        : `Teste χ² (gl=${res.df})`;
      const pValTxt = res.pValue !== undefined ? ` · p=${res.pValue < 0.001 ? '<0.001' : res.pValue.toFixed(3)}` : '';
      const chiVal = mode === 'q2' && isBasic
        ? 'Dominância completa (requer AA/Aa observados p/ χ²)'
        : `${res.chi2}${pValTxt} (${res.inEquilibrium ? 'Equilíbrio' : 'Desvio sig.'})`;
      const q2Suffix = (mode === 'q2' && !isBasic) ? ` · q√=${(1 - pFromQ2).toFixed(3)}` : '';
      const tiles = [
        ['Alelo p / q (p̂ MLE)', `${res.p} / ${res.q} (${res.pHat})${q2Suffix}`],
        ['p² / 2pq / q²', `${res.p2} / ${res.pq2} / ${res.q2}`],
        [`Esperado (N=${n})`, `${res.expAA} / ${res.expAa} / ${res.expaa}`],
        [chiLabel, chiVal]
      ];
      if (!isBasic) tiles.push(['Coef. Endogamia F_IS', `${res.fIs >= 0 ? '+' : ''}${res.fIs} (${res.fIs > 0.05 ? 'déficit het.' : (res.fIs < -0.05 ? 'excesso het.' : 'panmixia')})`]);
      tiles.forEach(([k, v]) => {
        const tile = document.createElement('div');
        tile.className = 'metric-tile';
        const s = document.createElement('span');
        s.textContent = k;
        const st = document.createElement('strong');
        st.className = 'mono';
        st.textContent = v;
        tile.append(s, st);
        box.appendChild(tile);
      });

      const barsHost = $('hw-bar-chart');
      if (barsHost) {
        barsHost.textContent = '';
        const legend = document.createElement('div');
        legend.className = 'hw-legend';
        legend.innerHTML = '<span class="hw-legend-item"><span class="hw-swatch is-obs" aria-hidden="true"></span> Observado</span><span class="hw-legend-item"><span class="hw-swatch is-exp" aria-hidden="true"></span> Esperado (HW)</span>';
        barsHost.appendChild(legend);
        const maxVal = Math.max(obsAA, obsAa, obsaa, res.expAA, res.expAa, res.expaa, 1);
        [['AA', obsAA, res.expAA], ['Aa', obsAa, res.expAa], ['aa', obsaa, res.expaa]].forEach(([lbl, obs, exp]) => {
          const row = document.createElement('div');
          row.className = 'hw-bar-row mono';
          const l = document.createElement('span');
          l.textContent = lbl;
          const bars = document.createElement('div');
          bars.className = 'hw-bars';
          const b1 = document.createElement('div');
          b1.className = 'hw-bar-obs';
          b1.style.width = `${(obs / maxVal) * 100}%`;
          const b2 = document.createElement('div');
          b2.className = 'hw-bar-exp';
          b2.style.width = `${(exp / maxVal) * 100}%`;
          bars.append(b1, b2);
          const vals = document.createElement('span');
          vals.textContent = `Obs ${obs} / Esp ${exp}`;
          row.append(l, bars, vals);
          barsHost.appendChild(row);
        });
        const axisX = document.createElement('div');
        axisX.className = 'hw-axis-x mono';
        axisX.innerHTML = `<span>0 ind.</span><span>${Math.round(maxVal / 2)} ind.</span><span>${Math.round(maxVal)} ind.</span>`;
        barsHost.appendChild(axisX);
      }
    };
    const renderDrift = () => {
      const p0 = Math.max(0, Math.min(1, numInput('hw-p', 0.6)));
      const ne = Math.max(20, numInput('hw-ne', 200));
      const fitness = {
        wAA: Math.max(0, numInput('hw-w-aa', 1)),
        wAa: Math.max(0, numInput('hw-w-ab', 1.15)),
        waa: Math.max(0, numInput('hw-w-bb', 0.6))
      };
      const migration = Math.max(0, Math.min(0.5, numInput('hw-mig', 0)));
      const pMigrant = Math.max(0, Math.min(1, numInput('hw-p-mig', 0.5)));
      const inbreedingF = Math.max(0, Math.min(1, numInput('hw-inbreed', 0)));
      const bottleneck = Boolean($('hw-bottleneck')?.checked);
      const opts = { migration, pMigrant, inbreedingF, bottleneck };
      const runs = simulateDriftAndSelection(p0, ne, 50, fitness, 5, opts);
      const detSeries = computeDeterministicTrajectory(p0, 50, { fitness, ...opts });
      renderDriftSvg($('hw-drift-chart'), runs, p0, { detSeries, bottleneck });
    };
    const renderBreeding = (source = '') => {
      const vA = Math.max(0, numInput('breed-va', 40));
      const vD = Math.max(0, numInput('breed-vd', 15));
      const vE = Math.max(0, numInput('breed-ve', 45));
      const sigmaP = Math.sqrt(Math.max(0.0001, vA + vD + vE));
      const sEl = $('breed-s');
      const iEl = $('breed-bulmer-i');
      if (source === 'i' || source === 'var') {
        const iVal = Math.max(0.1, Math.min(2.8, numInput('breed-bulmer-i', 1.4)));
        if (sEl) sEl.value = (iVal * sigmaP).toFixed(1);
      } else if (source === 's' && iEl) {
        const sVal = numInput('breed-s', 14);
        const newI = Math.max(0.1, Math.min(2.8, Math.abs(sVal) / sigmaP));
        iEl.value = newI.toFixed(2);
        iEl.dispatchEvent(new Event('change'));
      }
      const res = computeBreedingResponse({
        vA,
        vD,
        vE,
        selectionDiff: numInput('breed-s', 14)
      });
      if ($('breed-h2-badge')) $('breed-h2-badge').textContent = `h² = ${res.h2.toFixed(2)} · H² = ${res.H2.toFixed(2)}`;
      if ($('breed-out')) {
        $('breed-out').textContent = `Vₚ = ${res.vP} (σₚ = ${sigmaP.toFixed(1)}) | h² (restrita) = ${res.h2} | R = h²·S = ${res.R >= 0 ? '+' : ''}${res.R} un./geração → Média em 10 gerações: 100 → ${res.finalMean}`;
      }
    };
    ['breed-va', 'breed-vd', 'breed-ve'].forEach(id => $(id)?.addEventListener('change', () => renderBreeding('var')));
    $('breed-bulmer-i')?.addEventListener('change', () => renderBreeding('i'));
    $('breed-s')?.addEventListener('change', () => renderBreeding('s'));
    renderBreeding('i');
    $('hw-calc-btn')?.addEventListener('click', () => { renderHw(); renderDrift(); markMissionDone('popgen_hw'); });
    $('hw-drift-btn')?.addEventListener('click', () => { renderDrift(); markMissionDone('popgen_hw'); });
    $('hw-drift-png-btn')?.addEventListener('click', () => {
      exportSvgAsPng($('hw-drift-chart')?.querySelector('svg'), 'deriva-selecao-proteinsynthesis.png');
    });
    ['hw-ne', 'hw-w-aa', 'hw-w-ab', 'hw-w-bb', 'hw-mig', 'hw-p-mig', 'hw-inbreed', 'hw-bottleneck'].forEach(id => $(id)?.addEventListener('change', () => { renderDrift(); markMissionDone('popgen_hw'); }));
    ['hw-input-mode', 'hw-n'].forEach(id => $(id)?.addEventListener('change', () => { renderHw(); markMissionDone('popgen_hw'); }));
    renderHw();
    renderDrift();

    // Pool Alélico Wright-Fisher 60fps em <canvas 2D> (Onda 2 · v155)
    const swarmHost = $('hw-swarm-stage');
    if (swarmHost) {
      let swarmPool = null;
      let swarmLayer = null;
      let swarmPlaying = false;
      let genTimer = 0;
      let pendingBottleneck = 0;
      let pendingMigrants = 0;

      const updateSwarmStatus = () => {
        const st = $('hw-swarm-status');
        if (!st || !swarmPool) return;
        const { AA, Aa, aa } = swarmPool.counts;
        st.textContent = `G${swarmPool.gen} · p=${swarmPool.p.toFixed(2)} · AA:${AA} Aa:${Aa} aa:${aa}`;
      };

      const initSwarm = async () => {
        if (swarmLayer) return;
        const [{ createWrightFisherPool, stepWrightFisherPool, prefersReducedMotion }, { mountCanvasFxLayer, drawPopulationSwarm }] = await Promise.all([
          import('../core/explorable_runtime.js'),
          import('../canvas_fx_layer.js')
        ]);
        const p0 = Math.max(0, Math.min(1, numInput('hw-p', 0.6)));
        swarmPool = createWrightFisherPool({ n: 84, p: p0, width: 560, height: 132 });
        updateSwarmStatus();
        swarmLayer = mountCanvasFxLayer(swarmHost, {
          draw: (ctx, w, h, dt, palette) => {
            if (!swarmPool) return;
            const inds = swarmPool.individuals;
            if (swarmPlaying && !prefersReducedMotion()) {
              for (let i = 0; i < inds.length; i++) {
                const it = inds[i];
                it.x += it.vx * dt;
                it.y += it.vy * dt;
                if (it.x < 8 || it.x > w - 8) { it.vx *= -1; it.x = Math.max(8, Math.min(w - 8, it.x)); }
                if (it.y < 8 || it.y > h - 8) { it.vy *= -1; it.y = Math.max(8, Math.min(h - 8, it.y)); }
              }
              genTimer += dt;
              if (genTimer >= 0.65 || pendingBottleneck > 0 || pendingMigrants > 0) {
                genTimer = 0;
                stepWrightFisherPool(swarmPool, {
                  ne: Math.max(20, numInput('hw-ne', 200)),
                  wAA: Math.max(0, numInput('hw-w-aa', 1)),
                  wAa: Math.max(0, numInput('hw-w-ab', 1.15)),
                  waa: Math.max(0, numInput('hw-w-bb', 0.6)),
                  migration: Math.max(0, Math.min(0.5, numInput('hw-mig', 0))),
                  pMigrant: Math.max(0, Math.min(1, numInput('hw-p-mig', 0.5))),
                  bottleneckN: pendingBottleneck,
                  injectMigrants: pendingMigrants
                });
                pendingBottleneck = 0;
                pendingMigrants = 0;
                updateSwarmStatus();
              }
            }
            drawPopulationSwarm(ctx, w, h, inds, palette);
          }
        });
      };

      $('hw-swarm-play-btn')?.addEventListener('click', async () => {
        await initSwarm();
        swarmPlaying = !swarmPlaying;
        if (swarmPlaying) swarmLayer?.start();
        else swarmLayer?.stop();
      });
      $('hw-swarm-bottleneck-btn')?.addEventListener('click', async () => {
        await initSwarm();
        pendingBottleneck = 10;
        if (!swarmPlaying) {
          const { stepWrightFisherPool } = await import('../core/explorable_runtime.js');
          stepWrightFisherPool(swarmPool, { bottleneckN: 10 });
          pendingBottleneck = 0;
          updateSwarmStatus();
          swarmLayer?.renderOnce?.();
        }
      });
      $('hw-swarm-migrant-btn')?.addEventListener('click', async () => {
        await initSwarm();
        pendingMigrants = 20;
        if (!swarmPlaying) {
          const { stepWrightFisherPool } = await import('../core/explorable_runtime.js');
          stepWrightFisherPool(swarmPool, { pMigrant: Math.max(0, Math.min(1, numInput('hw-p-mig', 0.5))), injectMigrants: 20 });
          pendingMigrants = 0;
          updateSwarmStatus();
          swarmLayer?.renderOnce?.();
        }
      });
      initSwarm().then(() => swarmLayer?.renderOnce?.()).catch(() => {});
    }
  };

  // Heredogramas SVG (5 padrões incl. Mitocondrial + Consanguinidade + Bayes + Sub-aba Construtor Editável NSGC)
  const mountPedigreeLab = () => {
    document.querySelectorAll('#pedigree-mode-tabs [data-ped-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.pedTab;
        document.querySelectorAll('#pedigree-mode-tabs [data-ped-tab]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        if ($('pedigree-sub-models')) $('pedigree-sub-models').hidden = tab !== 'models';
        if ($('pedigree-sub-nsgc')) $('pedigree-sub-nsgc').hidden = tab !== 'nsgc';
      });
    });
    bindAccessibleTablist('#pedigree-mode-tabs', '[data-ped-tab]');
    $('pedigree-png-btn')?.addEventListener('click', () => {
      exportSvgAsPng($('pedigree-svg-host')?.querySelector('svg'), 'heredograma-proteinsynthesis.png');
    });
    const renderPedigree = () => {
      const sel = $('pedigree-pattern-select');
      const key = sel?.value || 'AR';
      const blind = Boolean($('pedigree-blind-mode')?.checked);
      const consang = Boolean($('pedigree-consang')?.checked);
      const layer = document.body.getAttribute('data-layer') || 'intermediate';
      const host = $('pedigree-svg-host');
      if (!host) return;
      if (sel) {
        sel.disabled = blind;
        sel.hidden = blind;
      }
      host.textContent = '';
      host.appendChild(renderPedigreeSvg(key, {
        showGenotypes: !blind && layer !== 'basic',
        showCarriers: !blind && layer !== 'basic',
        consang
      }));
      const sonsWrap = $('pedigree-bayes-sons')?.closest('label');
      const qWrap = $('pedigree-bayes-q')?.closest('label');
      if (sonsWrap) sonsWrap.hidden = blind || key !== 'XR';
      if (qWrap) qWrap.hidden = blind || key !== 'AR';
      const pat = PEDIGREE_PATTERNS[key];
      const normalSons = numInput('pedigree-bayes-sons', 0);
      const qFreq = numInput('pedigree-bayes-q', 0.02);
      if ($('pedigree-guess-box')) $('pedigree-guess-box').hidden = !blind;
      if ($('pedigree-guess-fb')) $('pedigree-guess-fb').textContent = '';
      if ($('pedigree-desc')) $('pedigree-desc').textContent = blind ? 'Modo diagnóstico ativo: analise os símbolos e escolha o padrão provável (seletor oculto).' : `${pat.name}: ${pat.desc}`;
      if ($('pedigree-recurrence')) $('pedigree-recurrence').textContent = blind ? 'Faça seu diagnóstico abaixo para revelar a probabilidade condicional.' : `Risco & Probabilidade Condicional (Bayes): ${computeBayesianCarrierRisk(key, { consang, normalSons, qFreq })}`;
      const bayesHost = $('pedigree-bayes-ribbon');
      if (bayesHost) {
        if (!blind && (key === 'AR' || key === 'XR')) {
          import('../clinical_triad_visuals.js').then((m) => m.renderBayesRibbonSvg?.(bayesHost, { patternKey: key, consang, normalSons, qFreq })).catch(() => {});
        } else {
          bayesHost.hidden = true;
          bayesHost.textContent = '';
        }
      }
    };
    document.querySelectorAll('#pedigree-guess-box [data-guess]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const actual = $('pedigree-pattern-select')?.value || 'AR';
        const ok = btn.dataset.guess === actual;
        const fb = $('pedigree-guess-fb');
        if (fb) {
          fb.textContent = ok ? `✓ Correto (${PEDIGREE_PATTERNS[actual].name})!` : `✗ Tente analisar transmissão pai→filho, linhagem materna e portadores.`;
          fb.style.color = ok ? 'var(--success)' : 'var(--danger)';
        }
        if (ok && $('pedigree-recurrence')) {
          $('pedigree-recurrence').textContent = `Risco & Probabilidade Condicional (Bayes): ${computeBayesianCarrierRisk(actual, { consang: Boolean($('pedigree-consang')?.checked), normalSons: numInput('pedigree-bayes-sons', 0), qFreq: numInput('pedigree-bayes-q', 0.02) })}`;
        }
      });
    });
    $('pedigree-pattern-select')?.addEventListener('change', () => { renderPedigree(); markMissionDone('pedigree_bayes'); });
    $('pedigree-consang')?.addEventListener('change', () => { renderPedigree(); markMissionDone('pedigree_bayes'); });
    $('pedigree-bayes-sons')?.addEventListener('change', () => { renderPedigree(); markMissionDone('pedigree_bayes'); });
    $('pedigree-bayes-q')?.addEventListener('change', () => { renderPedigree(); markMissionDone('pedigree_bayes'); });
    $('pedigree-blind-mode')?.addEventListener('change', () => {
      const sel = $('pedigree-pattern-select');
      if ($('pedigree-blind-mode')?.checked && sel) {
        const keys = Object.keys(PEDIGREE_PATTERNS);
        const others = keys.filter(k => k !== sel.value);
        sel.value = others[Math.floor(Math.random() * others.length)] || keys[0];
      }
      renderPedigree();
    });
    $('pedigree-export-btn')?.addEventListener('click', () => {
      const svg = $('pedigree-svg-host')?.querySelector('svg');
      if (!svg) return;
      const { xml } = serializeStandaloneSvg(svg, { withBg: true });
      downloadBlob(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), 'heredograma-proteinsynthesis.svg');
    });
    renderPedigreeFn = renderPedigree;
    renderPedigree();
  };

  // Cariótipo (Classificação de Denver com ideogramas SVG p/q, del(5p) + Meiose SVG)
  const mountKaryotypeLab = () => {
    const renderKaryo = () => {
      const key = $('karyo-select')?.value || 'normal_m';
      const cond = KARYOTYPE_CONDITIONS[key] || KARYOTYPE_CONDITIONS.normal_m;
      if ($('karyo-iscn')) $('karyo-iscn').textContent = cond.iscn;
      if ($('karyo-desc')) $('karyo-desc').textContent = cond.desc;
      const grid = $('karyo-denver-grid');
      if (!grid) return;
      grid.textContent = '';
      DENVER_GROUPS.forEach((grp) => {
        grp.pairs.forEach((pair) => {
          const isRobHost = Array.isArray(cond.robFusion) && cond.robFusion[0] === pair;
          const isRobDonor = Array.isArray(cond.robFusion) && cond.robFusion[1] === pair;
          // Em rob(14;21): par 14 exibe 1× chr14 + 1× der(14;21), par 21 exibe 1× chr21 livre -> 45 cromossomos reais!
          const count = cond.extra === pair ? 3 : (isRobDonor ? 1 : 2);
          const isDel = cond.delPair === pair;
          const isTransloc = Array.isArray(cond.translocPairs) && cond.translocPairs.includes(pair);
          const isAcro = grp.group === 'D' || grp.group === 'G';
          const pairPRatio = pair === 2 ? 0.38 : (pair === 16 ? 0.45 : grp.pRatio);
          const pairMorph = pair === 2 ? 'Submetacêntrico' : (pair === 16 ? 'Metacêntrico' : grp.morph);
          const box = document.createElement('div');
          box.className = 'karyo-pair';
          box.tabIndex = 0;
          box.setAttribute('role', 'group');
          const txNote = isTransloc ? ` · ${cond.translocLabel || 'Translocação estrutural'}` : '';
          box.title = `${pairMorph} (Grupo ${grp.group} · p=${Math.round(pairPRatio * 100)}%)${txNote}`;
          box.setAttribute('aria-label', `Par ${pair} (${grp.group}): ${box.title}`);
          const chroms = document.createElement('div');
          chroms.className = 'karyo-chroms';
          for (let i = 0; i < count; i++) {
            const isFusionChrom = isRobHost && i === 1;
            const anomalous = count === 3 || (isDel && i === 1) || (isTransloc && !cond.robFusion && i === 1) || isFusionChrom;
            const translocMode = (key === 'philadelphia' && i === 1) ? (pair === 9 ? 'longer' : (pair === 22 ? 'shorter' : '')) : '';
            chroms.appendChild(renderChromosomeSvg({
              h: grp.h,
              pRatio: pairPRatio,
              pairNum: pair,
              isAnomaly: anomalous,
              isDeletedP: isDel && i === 1,
              isTranslocated: isTransloc && !cond.robFusion && i === 1,
              translocMode,
              isAcrocentric: isAcro,
              isRobFusion: isFusionChrom
            }));
          }
          if (isRobDonor) {
            const ghost = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            ghost.setAttribute('viewBox', '0 0 16 28');
            ghost.setAttribute('width', '16');
            ghost.setAttribute('height', '28');
            ghost.setAttribute('class', 'chrom-ghost-svg');
            ghost.setAttribute('aria-hidden', 'true');
            ghost.innerHTML = '<rect x="3" y="4" width="10" height="20" rx="5" fill="none" stroke="var(--base-u)" stroke-width="1.3" stroke-dasharray="2.5 2"/>';
            chroms.appendChild(ghost);
          }
          const lbl = document.createElement('span');
          lbl.className = 'mono';
          lbl.textContent = isRobHost ? `${pair} + der(14;21)` : (isRobDonor ? `${pair} (1 livre)` : `${pair} (${grp.group})`);
          box.append(chroms, lbl);
          grid.appendChild(box);
        });
      });
      const sexBox = document.createElement('div');
      sexBox.className = 'karyo-pair';
      sexBox.tabIndex = 0;
      sexBox.setAttribute('role', 'group');
      sexBox.setAttribute('aria-label', `Cromossomos sexuais: ${cond.sex.join('')}`);
      const sexChroms = document.createElement('div');
      sexChroms.className = 'karyo-chroms';
      cond.sex.forEach((s) => {
        sexChroms.appendChild(renderChromosomeSvg({
          h: s === 'X' ? 42 : 22,
          pRatio: s === 'X' ? 0.36 : 0.22,
          pairNum: s,
          isSex: true,
          isAnomaly: cond.sex.length !== 2
        }));
      });
      const sexLbl = document.createElement('span');
      sexLbl.className = 'mono';
      sexLbl.textContent = cond.sex.join('');
      sexBox.append(sexChroms, sexLbl);
      grid.appendChild(sexBox);

      const philaBox = $('karyo-phila-box');
      if (philaBox) {
        const isPhila = key === 'philadelphia';
        const isRob = key === 'robertsonian' || key === 'rob_14_21';
        philaBox.hidden = !(isPhila || isRob);
        if (isPhila || isRob) {
          if (isPhila) import('../clinical_triad_visuals.js').then((m) => m.renderPhiladelphiaTranslocSvg?.($('karyo-phila-stage'), { progress: 1 })).catch(() => {});
          ensurePhila3dBtn();
          if (phila3dCtrl?.is3dActive()) phila3dCtrl.render({ mode: isRob ? 'robertsonian' : 'philadelphia' });
        } else {
          phila3dCtrl?.pause();
        }
      }
    };
    let philaLoop = null;
    let phila3dCtrl = null;
    const ensurePhila3dBtn = () => {
      const host = $('karyo-phila-stage');
      if (!host || $('karyo-phila-3d-btn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'karyo-phila-3d-btn';
      btn.className = 'beta-btn-mini prot-view-3d-btn';
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>3D</span>';
      hydrateIcons(btn);
      $('karyo-phila-anim-btn')?.insertAdjacentElement('afterend', btn);
      const stg = document.createElement('div');
      stg.id = 'karyo-phila-stage-3d';
      stg.className = 'three-stage-host is-compact u-mt-6';
      stg.hidden = true;
      host.insertAdjacentElement('afterend', stg);
      mountViewModeSwitch(btn, {
        initialMode: getGlobalViewMode(),
        onSelect: async (m) => {
          if (!phila3dCtrl) {
            const [{ createToggleable3dController }, { createMolMaterialBank }, { buildChromosome3dScene, getChromosome3dTopologyKey, updateChromosome3dState, updateChromosome3dFrame }] = await Promise.all([
              import('../three/mol_stage_3d.js'), import('../three/mol_materials_3d.js'), import('../three/scene_chromosome_3d.js')
            ]);
            phila3dCtrl = createToggleable3dController({ viewBtn: btn, stage3dEl: stg, hideEl: host, prefix: 'phila-3d', ariaLabel: 'Translocação Cromossômica 3D', buildScene: buildChromosome3dScene, getTopologyKey: getChromosome3dTopologyKey, updateState: updateChromosome3dState, onFrame: updateChromosome3dFrame, createMatBank: createMolMaterialBank });
          }
          const curVal = $('karyo-select')?.value;
          phila3dCtrl.setMode(m, { mode: (curVal === 'robertsonian' || curVal === 'rob_14_21') ? 'robertsonian' : 'philadelphia' }, { persist: true, animate: true });
        }
      });
    };
    $('karyo-phila-anim-btn')?.addEventListener('click', () => {
      Promise.all([import('../core/explorable_runtime.js'), import('../clinical_triad_visuals.js')]).then(([{ createSimLoop, prefersReducedMotion }, { renderPhiladelphiaTranslocSvg }]) => {
        if (philaLoop?.isPlaying()) { philaLoop.pause(); return; }
        if (prefersReducedMotion()) {
          renderPhiladelphiaTranslocSvg($('karyo-phila-stage'), { progress: 1 });
          if (phila3dCtrl?.is3dActive()) phila3dCtrl.render({ mode: 'philadelphia', progress: 1 }, { fit: 'none' });
          return;
        }
        let prog = 0;
        philaLoop?.destroy();
        philaLoop = createSimLoop({
          onStep: (dt) => {
            prog = Math.min(1, prog + dt * 0.62);
            renderPhiladelphiaTranslocSvg($('karyo-phila-stage'), { progress: prog });
            if (phila3dCtrl?.is3dActive()) phila3dCtrl.render({ mode: 'philadelphia', progress: prog }, { fit: 'none' });
            return prog < 1;
          }
        });
        philaLoop.play();
      }).catch(() => {});
    });
    let meiosis3dCtrl = null;
    const ensureMeiosis3dBtn = () => {
      const host = $('karyo-meiosis-svg');
      if (!host || $('karyo-meiosis-3d-btn')) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'karyo-meiosis-3d-btn';
      btn.className = 'beta-btn-mini prot-view-3d-btn';
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>3D</span>';
      hydrateIcons(btn);
      $('karyo-meiosis-png-btn')?.insertAdjacentElement('beforebegin', btn);
      const stg = document.createElement('div');
      stg.id = 'karyo-meiosis-stage-3d';
      stg.className = 'three-stage-host is-compact u-mt-6';
      stg.hidden = true;
      host.insertAdjacentElement('afterend', stg);
      mountViewModeSwitch(btn, {
        initialMode: getGlobalViewMode(),
        onSelect: async (m) => {
          if (!meiosis3dCtrl) {
            const [{ createToggleable3dController }, { createMolMaterialBank }, { buildChromosome3dScene, getChromosome3dTopologyKey, updateChromosome3dFrame }] = await Promise.all([
              import('../three/mol_stage_3d.js'), import('../three/mol_materials_3d.js'), import('../three/scene_chromosome_3d.js')
            ]);
            meiosis3dCtrl = createToggleable3dController({ viewBtn: btn, stage3dEl: stg, hideEl: host, prefix: 'meiosis-3d', ariaLabel: 'Meiose e Não-Disjunção 3D', buildScene: buildChromosome3dScene, getTopologyKey: getChromosome3dTopologyKey, onFrame: updateChromosome3dFrame, createMatBank: createMolMaterialBank });
          }
          const phase = $('karyo-meiosis-phase')?.value || 'meiosis1';
          const origin = $('karyo-meiosis-origin')?.value || 'maternal';
          meiosis3dCtrl.setMode(m, { mode: 'meiosis', phase, origin, nondisjunction: phase === 'meiosis2' ? 'm2' : 'm1' }, { persist: true, animate: true });
        }
      });
    };
    const renderMeiosis = () => {
      ensureMeiosis3dBtn();
      const phase = $('karyo-meiosis-phase')?.value || 'meiosis1';
      const origin = $('karyo-meiosis-origin')?.value || 'maternal';
      const compareSplit = Boolean($('karyo-meiosis-compare')?.checked);
      const sim = simulateNondisjunction(phase, origin);
      if (compareSplit) {
        import('../clinical_triad_visuals.js').then((m) => m.renderMeiosisSplitCompareSvg?.($('karyo-meiosis-svg'), origin)).catch(() => {});
      } else {
        renderMeiosisSvg($('karyo-meiosis-svg'), phase, origin, sim);
      }
      if (meiosis3dCtrl?.is3dActive()) {
        meiosis3dCtrl.render({ mode: 'meiosis', phase, origin, compareSplit, nondisjunction: phase === 'meiosis2' ? 'm2' : 'm1' });
      }
      if ($('karyo-meiosis-out')) {
        $('karyo-meiosis-out').textContent = `Gametas: ${sim.gametes.join(' | ')} → Fecundação (n): ${sim.zygotes}`;
      }
    };
    $('karyo-select')?.addEventListener('change', () => {
      renderKaryo();
      const val = $('karyo-select')?.value || 'normal_m';
      if (val !== 'normal_m' && val !== 'normal_f') markMissionDone('karyo_aneuploidy');
    });
    $('karyo-meiosis-phase')?.addEventListener('change', renderMeiosis);
    $('karyo-meiosis-origin')?.addEventListener('change', renderMeiosis);
    $('karyo-meiosis-compare')?.addEventListener('change', renderMeiosis);
    $('karyo-meiosis-png-btn')?.addEventListener('click', () => {
      if (meiosis3dCtrl?.exportPng('meiose-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Meiose 3D')) return;
      exportSvgAsPng($('karyo-meiosis-svg')?.querySelector('svg'), 'meiose-nao-disjuncao-proteinsynthesis.png');
    });
    renderKaryo();
    renderMeiosis();
  };

  // Corrigir atribuição direta de lastObservedDna se houver dentro do bloco CRISPR
  return {
    mountCrisprLab,
    mountMendelLab,
    mountPopgenLab,
    mountPedigreeLab,
    mountKaryotypeLab,
    getLastCrisprTarget: () => lastCrisprTarget,
    renderPedigree: () => renderPedigreeFn?.()
  };
}
