/**
 * assets/js/beta/workbench/lab_crispr_karyo.js
 * Controladores dos laboratórios CRISPR-Cas9/Cas12a, Heredogramas e Cariótipo + Meiose.
 */

import { convertCodingToTemplate, FALLBACK_DISEASES } from '../bio.js';
import { findPamTargets, simulateCrisprRepair, checkHdrPamPreservation } from '../labs.js';
import {
  PEDIGREE_PATTERNS, computeBayesianCarrierRisk, renderPedigreeSvg,
  KARYOTYPE_CONDITIONS, DENVER_GROUPS, simulateNondisjunction
} from '../labs_extra.js';
import { renderChromosomeSvg, renderMeiosisSvg, renderCrisprMap } from '../visuals_labs.js';
import { exportSvgAsPng, serializeStandaloneSvg, downloadBlob, numInput, showBetaToast } from '../core/svg_export.js';
import { bindAccessibleTablist } from '../a11y_tts.js';
import { enforceUppercaseInput } from './molecular_controller.js';
import { $ } from '../core/dom_utils.js';
import { getGlobalViewMode, mountViewModeSwitch, mountLazyDual3dSlot } from '../core/view_mode_3d.js';
import { hydrateIcons } from '../icons.js';

export function createCrisprKaryoLabs({
  state,
  onApplyEditedDna,
  onMarkMission,
  onRefreshWorkbench,
  onPushUndo
} = {}) {
  let lastCrisprEdited = '';
  let lastCrisprTarget = null;
  let lastCrisprCodingDna = '';
  let renderPedigreeFn = null;

  const pushUndoSnapshot = (v) => onPushUndo?.(v);
  const refreshWorkbench = () => onRefreshWorkbench?.();
  const markMissionDone = (id) => onMarkMission?.(id);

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
        animToggle: true,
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
        if (onApplyEditedDna) {
          onApplyEditedDna(lastCrisprEdited);
        } else {
          pushUndoSnapshot($('wb-dna-input').value);
          $('wb-dna-input').value = lastCrisprEdited;
          markMissionDone('crispr_edit');
          document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
          refreshWorkbench();
        }
      });
    }
  };

  // Genética Mendeliana (Monoíbrido, Diíbrido, ABO, Epistasia, Ligação cM)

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
      const getPhilaPayload = () => {
        const curVal = $('karyo-select')?.value;
        return { mode: (curVal === 'robertsonian' || curVal === 'rob_14_21') ? 'robertsonian' : 'philadelphia' };
      };
      mountLazyDual3dSlot({
        anchorBtn: btn,
        stage3dEl: stg,
        hideEl: host,
        sourceId: 'phila-3d',
        getPayload: getPhilaPayload,
        ensureCtrl: async () => {
          if (!phila3dCtrl) {
            const [{ createToggleable3dController }, { createMolMaterialBank }, { buildChromosome3dScene, getChromosome3dTopologyKey, updateChromosome3dState, updateChromosome3dFrame }] = await Promise.all([
              import('../three/mol_stage_3d.js'), import('../three/mol_materials_3d.js'), import('../three/scene_chromosome_3d.js')
            ]);
            phila3dCtrl = createToggleable3dController({ viewBtn: btn, stage3dEl: stg, hideEl: host, prefix: 'phila-3d', ariaLabel: 'Translocação Cromossômica 3D', buildScene: buildChromosome3dScene, getTopologyKey: getChromosome3dTopologyKey, updateState: updateChromosome3dState, onFrame: updateChromosome3dFrame, createMatBank: createMolMaterialBank });
          }
          return phila3dCtrl;
        }
      });
    };
    $('karyo-phila-anim-btn')?.addEventListener('click', () => {
      Promise.all([import('../core/explorable_runtime.js'), import('../clinical_triad_visuals.js')]).then(([{ createSimLoop, prefersReducedMotion }, { renderPhiladelphiaTranslocSvg }]) => {
        if (philaLoop?.isPlaying()) { philaLoop.pause(); return; }
        const curVal = $('karyo-select')?.value;
        const activeMode = (curVal === 'robertsonian' || curVal === 'rob_14_21') ? 'robertsonian' : 'philadelphia';
        if (prefersReducedMotion()) {
          renderPhiladelphiaTranslocSvg($('karyo-phila-stage'), { progress: 1 });
          if (phila3dCtrl?.is3dActive()) phila3dCtrl.render({ mode: activeMode, progress: 1 }, { fit: 'none' });
          return;
        }
        let prog = 0;
        philaLoop?.destroy();
        philaLoop = createSimLoop({
          onStep: (dt) => {
            prog = Math.min(1, prog + dt * 0.62);
            renderPhiladelphiaTranslocSvg($('karyo-phila-stage'), { progress: prog });
            if (phila3dCtrl?.is3dActive()) phila3dCtrl.render({ mode: activeMode, progress: prog }, { fit: 'none' });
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
      const getMeiosisPayload = () => {
        const rawPhase = $('karyo-meiosis-phase')?.value || 'meiosis1';
        const origin = $('karyo-meiosis-origin')?.value || 'maternal';
        const phase = rawPhase === 'meiosis2' ? 'meiosis2' : 'anaphase';
        return { mode: 'meiosis', phase, origin, nondisjunction: rawPhase === 'meiosis2' ? 'm2' : 'm1' };
      };
      mountLazyDual3dSlot({
        anchorBtn: btn,
        stage3dEl: stg,
        hideEl: host,
        sourceId: 'meiosis-3d',
        getPayload: getMeiosisPayload,
        ensureCtrl: async () => {
          if (!meiosis3dCtrl) {
            const [{ createToggleable3dController }, { createMolMaterialBank }, { buildChromosome3dScene, getChromosome3dTopologyKey, updateChromosome3dState, updateChromosome3dFrame }] = await Promise.all([
              import('../three/mol_stage_3d.js'), import('../three/mol_materials_3d.js'), import('../three/scene_chromosome_3d.js')
            ]);
            meiosis3dCtrl = createToggleable3dController({
              viewBtn: btn, stage3dEl: stg, hideEl: host, prefix: 'meiosis-3d', ariaLabel: 'Meiose e Não-Disjunção 3D',
              buildScene: buildChromosome3dScene, getTopologyKey: getChromosome3dTopologyKey, updateState: updateChromosome3dState, onFrame: updateChromosome3dFrame, createMatBank: createMolMaterialBank,
              animToggle: true
            });
          }
          return meiosis3dCtrl;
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
    mountPedigreeLab,
    mountKaryotypeLab,
    renderPedigree: () => renderPedigreeFn?.(),
    getLastCrisprTarget: () => lastCrisprTarget
  };
}
