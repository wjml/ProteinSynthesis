/**
 * assets/js/beta/app.js
 * Orquestrador principal do Modo Beta 2.0 (3 Modos Cognitivos + 3 Camadas de Visualização).
 * Decomposto em módulos ES coesos (core/* e workbench/*) com init() < 300 linhas.
 */

import { convertCodingToTemplate } from './bio.js';
import { addRecord, listRecords, deleteRecord, getPref, setPref, getJsonPref, saveMastery, saveFlashcardsSrs, notifyProgressCleared } from './store.js';
import { openAaDialog } from './ribosome_aa_meta.js';
import { ATLAS_CHAPTER_META } from './atlas_meta.js';
import { initLocalIcons } from './icons.js';
import { bindTtsButton, cancelAllTts, bindAccessibleTablist, setTtsRate } from './a11y_tts.js';
import { getAppSettings, applyFontScale, applyAnimSpeedToSelects } from './core/app_prefs.js';
import { downloadBlob, serializeStandaloneSvg, exportSvgAsPng, copyTextSafe, showBetaToast } from './core/svg_export.js';
import { hydrateLazyHost, shelveHost, unshelveHost, loadLazyModule, prefetchFragmentPack, ensureStylesheet } from './core/dom_shelf.js';
import { createDisplayController } from './core/projector.js';
import { createRouter, buildShareActivityUrl } from './core/router.js';
import { initSearchPalette } from './core/search_palette.js';
import { initGlossaryTooltips } from './core/glossary_tooltips.js';
import { syncOfflineAuthorizationWithSw, getEphemeralSessionToken } from './core/session_client.js';
import { initTelemetry, getClassCode } from './core/telemetry.js';
import { initI18n } from './core/i18n.js';
import { initMolecularWorkbench } from './workbench/molecular_controller.js';
import { $, isReducedMotion } from './core/dom_utils.js';


const runWithViewTransition = (fn) => {
  if (!isReducedMotion() && typeof document.startViewTransition === 'function') {
    document.startViewTransition(() => fn());
  } else {
    fn();
  }
};

function bindLazyRetryHandler({ ensureLabMounted, views, studios }) {
  document.addEventListener('ps:retry-lazy-host', (ev) => {
    const hostId = String(ev.detail?.hostId || '');
    if (!hostId) return;
    if (hostId.startsWith('lab-panel-')) {
      ev.preventDefault();
      ensureLabMounted(hostId.slice('lab-panel-'.length)).catch(() => {});
    } else if (hostId === 'view-atlas') {
      ev.preventDefault();
      views.ensureAtlasMounted().catch(() => {});
    } else if (hostId === 'view-evaluation') {
      ev.preventDefault();
      views.ensureEvalMounted().catch(() => {});
    } else if (hostId === 'replication-dialog') {
      ev.preventDefault();
      studios.openReplication().catch(() => {});
    } else if (hostId === 'transcription-dialog') {
      ev.preventDefault();
      studios.openTranscription().catch(() => {});
    } else if (hostId === 'ribosome-dialog') {
      ev.preventDefault();
      studios.openRibosome().catch(() => {});
    } else if (hostId === 'protein-structure-dialog') {
      ev.preventDefault();
      studios.openProtein(1).catch(() => {});
    }
  });
}

function applyBootDisplayClasses(bootSettings) {
  applyFontScale(bootSettings.fontScale);
  const isEmbed = window.location.pathname.replace(/\/+$/, '') === '/embed'
    || new URLSearchParams(window.location.search).get('embed') === '1';
  document.body.classList.toggle('embed-mode', isEmbed);
  document.body.classList.toggle('reading-comfort', getPref('proteinSynthesis.readingComfort', '0') === '1');
  if ($('wb-compare-wt')) $('wb-compare-wt').checked = bootSettings.defaultCompareWt;
  if ($('wb-hydro-window')) $('wb-hydro-window').value = String(bootSettings.hydroWindow);
}

function registerServiceWorkerWithPrompt() {
  if (!('serviceWorker' in navigator)) return;
  const okHost = window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  if (!okHost) return;
  let reloading = false;
  const showUpdatePrompt = (waitingWorker) => {
    let bar = $('pwa-update-toast');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'pwa-update-toast';
      bar.className = 'beta-toast';
      bar.setAttribute('role', 'status');
      bar.setAttribute('aria-live', 'polite');
      const msg = document.createElement('span');
      msg.textContent = 'Nova versão do ProteinSynthesis pronta. ';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-mini';
      btn.textContent = 'Recarregar';
      btn.addEventListener('click', () => {
        if (reloading) return;
        reloading = true;
        const target = bar._waitingWorker || waitingWorker;
        if (target && typeof target.postMessage === 'function') {
          navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
          target.postMessage({ type: 'SKIP_WAITING' });
          setTimeout(() => window.location.reload(), 1200);
        } else {
          window.location.reload();
        }
      });
      bar.append(msg, btn);
      document.body.appendChild(bar);
    }
    bar._waitingWorker = waitingWorker;
    bar.hidden = false;
  };
  navigator.serviceWorker.register('/sw.js').then((reg) => {
    navigator.serviceWorker.ready.then(() => syncOfflineAuthorizationWithSw()).catch(() => {});
    if (reg.waiting && navigator.serviceWorker.controller) {
      showUpdatePrompt(reg.waiting);
    }
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          showUpdatePrompt(reg.waiting || nw);
        }
      });
    });
  }).catch(() => { });
}

const LAB_CONTEXT_GUIDES = {
  dogma: { title: 'Dogma Central Integrado', body: 'Acompanhe o fluxo contínuo DNA → RNA → Proteína e alterne entre Eucarioto, Procarioto e Transcrição Reversa.' },
  crispr: { title: 'Edição Gênica (CRISPR-Cas)', body: 'Localize alvos PAM (NGG/TTTV), avalie eficiência e compare reparo NHEJ vs HDR aplicado na bancada.' },
  mendel: { title: 'Genética Mendeliana', body: 'Simule cruzamentos mono/diíbridos, sistema ABO, epistasia e mapeamento de distância genética (cM).' },
  popgen: { title: 'Genética de Populações', body: 'Observe equilíbrio de Hardy-Weinberg, deriva genética (Nₑ), seleção natural e resposta à seleção (Bulmer).' },
  pedigree: { title: 'Heredogramas & Bayes', body: 'Analise padrões de herança clássicos, calcule risco bayesiano e desenhe árvores clínicas no padrão NSGC.' },
  karyotype: { title: 'Citogenética (Denver)', body: 'Explore grupos cromossômicos A–G, cariótipos ISCN e eventos de não-disjunção na Meiose I e II.' },
  research: { title: 'Diagnóstico Molecular', body: 'Execute PCR, eletroforese, eletroferograma Sanger (Phred Q), qPCR, ACMG/ClinVar e alinhamento Needleman-Wunsch / Smith-Waterman (BLOSUM62).' },
  regulation: { title: 'Regulação, Epigenética & NMD', body: 'Controle circuitos lac/trp, letalidade sintética BRCA/PARPi, remodelamento cromatínico e regra NMD de 55 nt.' },
  clinical: { title: 'Genômica Clínica & NGS', body: 'Inspecione variantes VCF 4.2, dosagem farmacogenética CPIC e doenças por expansão dinâmica de trincas.' }
};

const WIDE_INSPECTOR_LABS = new Set(['crispr', 'research', 'clinical', 'karyotype', 'popgen', 'pedigree', 'regulation']);
const RESEARCH_STUDIO_LABS = new Set(['research', 'pedigree', 'crispr', 'mendel', 'popgen', 'karyotype']);

function bindCollapsibleRail({ gridSel, collapsedClass, collapseBtnId, expandBtnId, prefKey }) {
  const grid = document.querySelector(gridSel);
  const boundAttr = `data-bound-${collapsedClass}`;
  if (!grid || grid.getAttribute(boundAttr) === '1') return;
  grid.setAttribute(boundAttr, '1');
  const collapseBtn = $(collapseBtnId);
  const expandBtn = $(expandBtnId);
  const apply = (collapsed, persist = false) => {
    grid.classList.toggle(collapsedClass, collapsed);
    if (collapseBtn) collapseBtn.setAttribute('aria-pressed', String(collapsed));
    if (expandBtn) expandBtn.setAttribute('aria-expanded', String(!collapsed));
    if (persist) setPref(prefKey, collapsed ? '1' : '0');
  };
  apply(getPref(prefKey, '0') === '1', false);
  collapseBtn?.addEventListener('click', () => apply(!grid.classList.contains(collapsedClass), true));
  expandBtn?.addEventListener('click', () => apply(false, true));
}

function bindCollapsibleSections(root = document) {
  if (!root) return;
  const saved = getJsonPref('proteinSynthesis.foldedSections', {});
  const map = saved && typeof saved === 'object' ? { ...saved } : {};
  root.querySelectorAll('[data-section-fold]').forEach((btn) => {
    if (btn.getAttribute('data-fold-bound') === '1') return;
    btn.setAttribute('data-fold-bound', '1');
    const key = btn.getAttribute('data-section-fold');
    const card = btn.closest('.beta-card');
    if (!key || !card) return;
    const apply = (folded, persist = false) => {
      card.classList.toggle('is-section-folded', folded);
      btn.setAttribute('aria-expanded', String(!folded));
      btn.title = folded ? 'Expandir seção' : 'Recolher seção';
      if (persist) {
        const cur = getJsonPref('proteinSynthesis.foldedSections', {});
        const next = cur && typeof cur === 'object' ? { ...cur } : {};
        if (folded) next[key] = true;
        else delete next[key];
        setPref('proteinSynthesis.foldedSections', JSON.stringify(next));
      }
    };
    apply(Boolean(map[key]), false);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      apply(!card.classList.contains('is-section-folded'), true);
    });
  });
}

function createInspectorManager() {
  const wbGridEl = document.querySelector('#view-workbench .workbench-grid');
  let inspectorMode = getPref('proteinSynthesis.inspectorMode', 'always_open') === 'auto' ? 'auto' : 'always_open';

  const applyCollapsed = (collapsed, persist = false) => {
    if (wbGridEl) wbGridEl.classList.toggle('is-inspector-collapsed', collapsed);
    const toggleBtn = $('wb-inspector-toggle');
    const expandBtn = $('wb-inspector-expand-btn');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', String(collapsed));
      toggleBtn.title = collapsed ? 'Exibir barra lateral direita' : 'Recolher barra lateral direita';
    }
    if (expandBtn) expandBtn.setAttribute('aria-expanded', String(!collapsed));
    if (persist) setPref('proteinSynthesis.inspectorCollapsed', collapsed ? '1' : '0');
  };

  const applyForLab = (labId = $('view-workbench')?.dataset.activeLab || 'molecular') => {
    if (inspectorMode === 'always_open') {
      return applyCollapsed(getPref('proteinSynthesis.inspectorCollapsed', '0') === '1', false);
    }
    if (WIDE_INSPECTOR_LABS.has(labId)) return applyCollapsed(true, false);
    applyCollapsed(getPref('proteinSynthesis.inspectorCollapsed', '0') === '1', false);
  };

  const syncContext = (target = $('view-workbench')?.dataset.activeLab || 'molecular') => {
    const bioWrap = $('wb-ins-biochem-wrap');
    const dogmaWrap = $('wb-ins-dogma-wrap');
    const labGuide = $('wb-ins-lab-guide');
    const isMol = target === 'molecular';
    const isDogma = target === 'dogma';
    if (bioWrap) bioWrap.hidden = !isMol;
    if (dogmaWrap) dogmaWrap.hidden = !isDogma;
    if (labGuide) labGuide.hidden = isMol || isDogma;
    const meta = LAB_CONTEXT_GUIDES[target];
    if (meta && !isMol && !isDogma) {
      if ($('wb-ins-lab-title')) $('wb-ins-lab-title').textContent = meta.title;
      if ($('wb-ins-lab-body')) $('wb-ins-lab-body').textContent = meta.body;
    }
  };

  $('wb-inspector-toggle')?.addEventListener('click', () => {
    const next = !wbGridEl?.classList.contains('is-inspector-collapsed');
    const curLab = $('view-workbench')?.dataset.activeLab || 'molecular';
    applyCollapsed(next, inspectorMode === 'always_open' || !WIDE_INSPECTOR_LABS.has(curLab));
  });
  $('wb-inspector-expand-btn')?.addEventListener('click', () => applyCollapsed(false, true));
  bindCollapsibleRail({
    gridSel: '#view-workbench .workbench-grid',
    collapsedClass: 'is-left-collapsed',
    collapseBtnId: 'wb-left-toggle',
    expandBtnId: 'wb-left-expand-btn',
    prefKey: 'proteinSynthesis.wbLeftCollapsed'
  });
  bindCollapsibleSections(document);

  return {
    applyForLab,
    syncContext,
    setMode: (mode) => {
      inspectorMode = mode === 'auto' ? 'auto' : 'always_open';
      setPref('proteinSynthesis.inspectorMode', inspectorMode);
      applyForLab();
    }
  };
}

function createStudioLaunchers({ state, getMol, router, ensureLabMounted }) {
  const apis = { protein: null, ribosome: null, replication: null, transcription: null };
  const boots = { protein: null, ribosome: null, replication: null, transcription: null };

  const attachCloseShelf = (dialog, key, ttsBtnId, ttsStatusId, ttsTitleId) => {
    if (ttsBtnId) {
      bindTtsButton($(ttsBtnId), () => $(ttsStatusId)?.textContent || $(ttsTitleId)?.textContent, '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir');
    }
    dialog?.addEventListener('close', () => {
      cancelAllTts();
      apis[key]?.purgeStage?.();
      shelveHost(dialog);
    });
  };

  const openProtein = async (initialLevel = 1) => {
    if (!state.currentAnalysis?.dna) await getMol().loadCodingDemo();
    const dlg = $('protein-structure-dialog');
    unshelveHost(dlg);
    if (!apis.protein) {
      boots.protein ||= (async () => {
        const [, { initProteinStructureController }] = await Promise.all([
          hydrateLazyHost(dlg),
          loadLazyModule(() => import('./protein_structure_studio.js'), 'protein_structure_studio')
        ]);
        apis.protein = initProteinStructureController({
          getContext: () => ({
            analysis: state.currentAnalysis,
            wildAnalysis: state.wildAnalysis,
            wildDna: state.wildDna,
            activeRef: state.activeRef,
            customTitle: state.customTitle,
            title: state.customTitle || (state.activeRef ? `${state.activeRef.gene} — ${state.activeRef.title}` : (state.currentAnalysis?.header || '')),
            protein: state.currentAnalysis?.protein || []
          }),
          onLevelView: (level, model) => {
            if (level === 4 && getMol().hasMissionDone('hbs_cure') && model && !model.isSickleMode
                && (model.quaternaryKind === 'hba' || state.activeRef?.id === 'sickle')) {
              getMol().markMissionDone('hbs_rbc');
            }
          },
          onInspectAa: openAaDialog,
          onCureHbS: async () => {
            await router.setMode('workbench');
            router.switchLab('molecular');
            if (state.activeRef?.id !== 'sickle') {
              const sickleBtn = document.querySelector('#wb-ref-list .ref-item[data-ref-id="sickle"]')
                || [...document.querySelectorAll('#wb-ref-list .ref-item')].find(b => b.textContent?.includes('Falciforme'));
              sickleBtn?.click();
            }
            const col20 = document.querySelector('#wb-duplex-grid .bp-col:nth-child(20)');
            if (col20) {
              col20.classList.remove('is-guided-target');
              void col20.offsetWidth;
              col20.classList.add('is-guided-target');
              col20.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'center' });
            }
            showBetaToast('Clique na base #20 destacada (A→T) para corrigir HbS → HbA e despolimerizar as fibras!', 'fa-magic');
          }
        });
        attachCloseShelf(dlg, 'protein');
      })().catch((err) => { boots.protein = null; apis.protein = null; throw err; });
      await boots.protein;
    }
    applyAnimSpeedToSelects(getAppSettings().animSpeedMult);
    apis.protein?.openModal(initialLevel);
  };

  const openRibosome = async () => {
    const dlg = $('ribosome-dialog');
    unshelveHost(dlg);
    if (!apis.ribosome) {
      boots.ribosome ||= (async () => {
        const [, { initRibosomeController }] = await Promise.all([
          hydrateLazyHost(dlg),
          loadLazyModule(() => import('./ribosome_studio.js'), 'ribosome_studio')
        ]);
        apis.ribosome = initRibosomeController({
          bindOpenBtn: false,
          getContext: () => {
            const ov = state.ribosomeOverride || null;
            if (ov && ov.matureMrna) {
              return { analysis: state.currentAnalysis, orfMeta: null, overrideMrna: ov.matureMrna, overrideLabel: ov.label };
            }
            const isAdv = document.body.getAttribute('data-layer') === 'advanced';
            const orfMeta = isAdv ? getMol().getActiveOrfMeta() : null;
            return { analysis: state.currentAnalysis, orfMeta };
          },
          onLoadDemo: () => getMol().loadCodingDemo(),
          onOpenStructure: (level) => openProtein(level || 1)
        });
        attachCloseShelf(dlg, 'ribosome', 'ribo-tts-btn', 'ribo-status', 'ribo-title');
      })().catch((err) => { boots.ribosome = null; apis.ribosome = null; throw err; });
      await boots.ribosome;
    }
    applyAnimSpeedToSelects(getAppSettings().animSpeedMult);
    apis.ribosome?.openModal();
  };

  const openReplication = async () => {
    const dlg = $('replication-dialog');
    unshelveHost(dlg);
    if (!apis.replication) {
      boots.replication ||= (async () => {
        const [, { initReplicationController }] = await Promise.all([
          hydrateLazyHost(dlg),
          loadLazyModule(() => import('./replication_studio.js'), 'replication_studio')
        ]);
        apis.replication = initReplicationController({
          bindOpenBtn: false,
          getDna: () => state.currentAnalysis?.dna || '',
          getWildDna: () => state.wildDna || '',
          getPreferredOrg: () => {
            const prefOrg = getPref('proteinSynthesis.studioDefaultOrg', 'auto');
            if (prefOrg === 'euk' || prefOrg === 'prok') return { org: prefOrg, refKey: `pref:${prefOrg}` };
            const ref = state.activeRef;
            const dnaLen = state.currentAnalysis?.dna?.length || 0;
            const isHumanRef = Boolean(ref && dnaLen >= 12
              && (/^(sickle|thalassemia|cftr|hbb_crispr|mt_co1)$/.test(ref.id || '') || /^(HBB|CFTR|MT-CO1)$/i.test(ref.gene || '')));
            return { org: isHumanRef ? 'euk' : null, refKey: isHumanRef ? `${ref.id}:${ref.gene}` : '' };
          },
          onLoadDemo: () => getMol().loadCodingDemo(),
          onOpenTranscription: () => openTranscription()
        });
        attachCloseShelf(dlg, 'replication', 'repl-tts-btn', 'repl-status', 'repl-title');
      })().catch((err) => { boots.replication = null; apis.replication = null; throw err; });
      await boots.replication;
    }
    const cfg = getAppSettings();
    applyAnimSpeedToSelects(cfg.animSpeedMult);
    if ($('repl-checkpoint-toggle') && cfg.autoCheckpoint) $('repl-checkpoint-toggle').checked = true;
    apis.replication?.openModal();
  };

  const openTranscription = async () => {
    const dlg = $('transcription-dialog');
    unshelveHost(dlg);
    if (!apis.transcription) {
      boots.transcription ||= (async () => {
        const [, { initTranscriptionController }] = await Promise.all([
          hydrateLazyHost(dlg),
          loadLazyModule(() => import('./transcription_studio.js'), 'transcription_studio')
        ]);
        apis.transcription = initTranscriptionController({
          bindOpenBtn: false,
          getDna: () => state.currentAnalysis?.dna || '',
          onLoadDemo: () => getMol().loadCodingDemo(),
          onOpenRibosome: (payload) => {
            state.ribosomeOverride = payload?.matureMrna ? payload : null;
            return openRibosome();
          },
          onOpenNmd: async () => {
            await router.setMode('workbench');
            await router.switchLab('regulation');
            await ensureLabMounted('regulation');
            document.querySelector('#reg-mode-tabs [data-reg-tab="nmd"]')?.click();
            $('nmd-summary-out')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
        attachCloseShelf(dlg, 'transcription', 'tx-tts-btn', 'tx-status', 'tx-title');
      })().catch((err) => { boots.transcription = null; apis.transcription = null; throw err; });
      await boots.transcription;
    }
    applyAnimSpeedToSelects(getAppSettings().animSpeedMult);
    apis.transcription?.openModal();
  };

  const onStudioErr = (err) => {
    if (typeof console !== 'undefined') console.error('[ProteinSynthesis] Erro ao abrir estúdio:', err);
    if (err?.reloadingForUpdate) {
      showBetaToast('Nova versão detectada — atualizando aplicação…', 'fa-redo');
      return;
    }
    showBetaToast('Não foi possível abrir o estúdio agora. Tente novamente.', 'fa-exclamation-triangle');
  };
  const withStudioBusy = (btnId, fn) => {
    const btn = $(btnId);
    btn?.setAttribute('aria-busy', 'true');
    const slowTimer = setTimeout(() => showBetaToast('Carregando módulo…', 'fa-redo'), 450);
    return Promise.resolve().then(fn).catch(onStudioErr).finally(() => {
      clearTimeout(slowTimer);
      btn?.removeAttribute('aria-busy');
    });
  };
  $('wb-protein-struct-btn')?.addEventListener('click', () => withStudioBusy('wb-protein-struct-btn', () => openProtein(1)));
  $('wb-ribosome-btn')?.addEventListener('click', () => withStudioBusy('wb-ribosome-btn', () => {
    state.ribosomeOverride = null;
    return openRibosome();
  }));
  $('wb-replication-btn')?.addEventListener('click', () => withStudioBusy('wb-replication-btn', () => openReplication()));
  $('wb-transcription-btn')?.addEventListener('click', () => withStudioBusy('wb-transcription-btn', () => openTranscription()));

  return { openProtein, openRibosome, openReplication, openTranscription, apis };
}

function createLabLoader({ state, getMol, studios, refs, router }) {
  const BASIC_LAB_IDS = new Set(['crispr', 'mendel', 'popgen', 'pedigree', 'karyotype']);
  const mountedLabs = new Set(['molecular']);
  const basicLabPromises = new Map();
  let basicLabsPromise = null;
  let researchMountPromise = null;
  let advGenMountPromise = null;
  let dogmaMountPromise = null;
  let researchTabsBound = false;

  const ensureBasicLabs = () => {
    basicLabsPromise ||= loadLazyModule(() => import('./workbench/basic_labs_controller.js'), 'basic_labs_controller').then(({ createBasicLabsController }) => (
      refs.basicLabsApi = createBasicLabsController({
        state,
        onApplyEditedDna: (d) => getMol().applyEditedDna(d),
        onMarkMission: (id) => getMol().markMissionDone(id),
        onRefreshWorkbench: () => getMol().refreshWorkbench(),
        onPushUndo: (v) => getMol().pushUndoSnapshot(v)
      })
    )).catch((err) => { basicLabsPromise = null; throw err; });
    return basicLabsPromise;
  };

  const ensureLab = async (target) => {
    if (!target) return;
    const firstMount = !mountedLabs.has(target);
    const panelEl = $(`lab-panel-${target}`);
    const hydrateP = firstMount
      ? hydrateLazyHost(panelEl).catch((err) => { mountedLabs.delete(target); throw err; })
      : (panelEl?.querySelector(':scope > template[data-lazy-tpl]') ? hydrateLazyHost(panelEl) : Promise.resolve());
    if (firstMount) mountedLabs.add(target);

    if (BASIC_LAB_IDS.has(target)) {
      if (!basicLabPromises.has(target)) {
        const p = Promise.all([hydrateP, ensureBasicLabs()]).then(([, bl]) => {
          if (target === 'crispr') bl.mountCrisprLab();
          else if (target === 'mendel') { bl.mountMendelLab(); bindAccessibleTablist('#mendel-mode-tabs', '[data-mendel-tab]'); }
          else if (target === 'popgen') bl.mountPopgenLab();
          else if (target === 'pedigree') bl.mountPedigreeLab();
          else if (target === 'karyotype') bl.mountKaryotypeLab();
        }).catch((err) => { basicLabPromises.delete(target); if (firstMount) mountedLabs.delete(target); throw err; });
        basicLabPromises.set(target, p);
      }
      await basicLabPromises.get(target);
    }
    if (target === 'dogma') {
      dogmaMountPromise ||= Promise.all([hydrateP, loadLazyModule(() => import('./dogma_central_studio.js'), 'dogma_central_studio')]).then(([, { initDogmaCentralStudio }]) => {
        refs.dogmaCentralApi = initDogmaCentralStudio({
          getContext: () => ({
            analysis: state.currentAnalysis,
            wildAnalysis: state.wildAnalysis,
            wildDna: state.wildDna,
            activeRef: state.activeRef,
            customTitle: state.customTitle,
            title: state.customTitle || (state.activeRef ? `${state.activeRef.gene} — ${state.activeRef.title}` : (state.currentAnalysis?.header || ''))
          }),
          onOpenModal: async (which) => {
            if (!state.currentAnalysis?.dna) await getMol().loadCodingDemo();
            if (which === 'replication') await studios.openReplication();
            else if (which === 'transcription') await studios.openTranscription();
            else if (which === 'ribosome') await studios.openRibosome();
            else if (which === 'structure') await studios.openProtein(1);
          }
        });
      }).catch((err) => { dogmaMountPromise = null; if (firstMount) mountedLabs.delete(target); throw err; });
      await dogmaMountPromise;
      refs.dogmaCentralApi?.refresh();
      return;
    }
    if (target === 'research') {
      researchMountPromise ||= loadLazyModule(() => import('./research_studio.js'), 'research_studio').then(({ initResearchStudio }) => {
        refs.researchStudioApi = initResearchStudio({
          getContext: () => {
            const isCodingInput = Boolean($('wb-coding-mode')?.checked);
            const rawIn = String($('wb-dna-input')?.value || '').replace(/^>.*$/gm, '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
            const codingDna = state.currentAnalysis?.complementDna || (isCodingInput ? rawIn : convertCodingToTemplate(rawIn));
            return { currentAnalysis: state.currentAnalysis, wildAnalysis: state.wildAnalysis, codingDna, isCodingInput };
          },
          getActiveCrisprTarget: () => refs.basicLabsApi?.getLastCrisprTarget?.() ?? null,
          onApplyEditedDna: (newInputDna) => getMol().applyEditedDna(newInputDna),
          exportSvgAsPng, serializeStandaloneSvg, downloadBlob
        });
      }).catch((err) => { researchMountPromise = null; throw err; });
      await Promise.all([hydrateP, researchMountPromise]);
      if (!researchTabsBound) {
        researchTabsBound = true;
        bindAccessibleTablist('#research-mode-tabs', '[data-res-tab]');
      }
      import('./nextgen_synbio_studio.js').then(({ mountSynbioSubtab, mountEvolutionMsaSection }) => {
        mountSynbioSubtab?.({
          getContext: () => ({
            codingDna: state.currentAnalysis?.complementDna || String($('wb-dna-input')?.value || '').replace(/^>.*$/gm, '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '')
          }),
          onApplyEditedDna: (codingDna) => getMol().applyEditedDna($('wb-coding-mode')?.checked ? codingDna : convertCodingToTemplate(codingDna)),
          exportSvgAsPng,
          downloadBlob,
          showBetaToast
        });
        mountEvolutionMsaSection?.({ exportSvgAsPng, copyTextSafe, showBetaToast });
      }).catch(() => {});
      refs.researchStudioApi?.mountLab('research');
      const curDnaLen = state.currentAnalysis?.lengthNt || 0;
      const ctxEl = $('res-seq-ctx');
      if (ctxEl && curDnaLen) ctxEl.textContent = `DNA: ${(state.customTitle || state.activeRef?.gene || 'Bancada').slice(0, 20)} (${curDnaLen} nt)`;
      return;
    }
    if (RESEARCH_STUDIO_LABS.has(target)) {
      refs.researchExtPromise ||= loadLazyModule(() => import('./research_lab_extensions.js'), 'research_lab_extensions').then(({ initResearchLabExtensions }) => {
        refs.researchExtApi = initResearchLabExtensions({
          getContext: () => {
            const isCodingInput = Boolean($('wb-coding-mode')?.checked);
            const rawIn = String($('wb-dna-input')?.value || '').replace(/^>.*$/gm, '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '');
            const codingDna = state.currentAnalysis?.complementDna || (isCodingInput ? rawIn : convertCodingToTemplate(rawIn));
            return { currentAnalysis: state.currentAnalysis, wildAnalysis: state.wildAnalysis, codingDna, isCodingInput };
          },
          getActiveCrisprTarget: () => refs.basicLabsApi?.getLastCrisprTarget?.() ?? null,
          onApplyEditedDna: (newInputDna) => getMol().applyEditedDna(newInputDna),
          exportSvgAsPng, serializeStandaloneSvg, downloadBlob
        });
      }).catch((err) => { refs.researchExtPromise = null; throw err; });
      await Promise.all([hydrateP, refs.researchExtPromise]);
      refs.researchExtApi?.mountLab(target);
      const curDnaLen = state.currentAnalysis?.lengthNt || 0;
      const ctxEl = target === 'crispr' ? $('crispr-seq-ctx') : null;
      if (ctxEl && curDnaLen) ctxEl.textContent = `DNA: ${(state.customTitle || state.activeRef?.gene || 'Bancada').slice(0, 20)} (${curDnaLen} nt)`;
      return;
    }
    if (target === 'regulation' || target === 'clinical') {
      advGenMountPromise ||= loadLazyModule(() => import('./advanced_genomics_studio.js'), 'advanced_genomics_studio').then(({ initAdvancedGenomicsStudio }) => {
        refs.advancedGenomicsApi = initAdvancedGenomicsStudio({
          exportSvgAsPng,
          downloadBlob,
          showBetaToast,
          onSendToAcmg: async (presetOrCodes, v) => {
            await router.switchLab('research');
            await ensureLab('research');
            refs.researchStudioApi?.openAcmgWithPreset?.(presetOrCodes);
            showBetaToast(`Variante ${v?.gene || v?.id || ''} enviada ao Classificador ACMG 2015.`, 'fa-balance-scale');
          },
          onSendToWorkbench: async (v) => {
            const g = String(v?.gene || '').toUpperCase();
            const map = { HBB: 'sickle', CFTR: 'cftr', 'MT-CO1': 'mt_co1' };
            const ref = (state.diseases || []).find(d => d.id === map[g]);
            await router.switchLab('molecular');
            if (ref) {
              getMol()?.selectDiseaseByObj?.(ref);
              showBetaToast(`Referência ${ref.gene} carregada na Bancada a partir do VCF.`, 'fa-dna');
            } else {
              showBetaToast(`Gene ${g || '—'} sem sequência de referência no catálogo local (edite ou cole FASTA na Bancada).`, 'fa-info-circle');
            }
          }
        });
      }).catch((err) => { advGenMountPromise = null; throw err; });
      await Promise.all([hydrateP, advGenMountPromise]);
      refs.advancedGenomicsApi?.mountLab(target);
      if (target === 'regulation') bindAccessibleTablist('#reg-mode-tabs', '[data-reg-tab]');
      if (target === 'clinical') bindAccessibleTablist('#clin-mode-tabs', '[data-clin-tab]');
      return;
    }
    await hydrateP;
  };
  return ensureLab;
}

function createViewLoaders({ state, getMol, router, studios, refs }) {
  let atlasMountPromise = null;
  let evalMountPromise = null;

  let jumpAtlasDelegated = false;
  const bindJumpAtlasLinks = () => {
    if (jumpAtlasDelegated) return;
    jumpAtlasDelegated = true;
    document.addEventListener('click', async (e) => {
      const btn = e.target?.closest?.('[data-jump-atlas]');
      if (!btn) return;
      const ch = btn.dataset.jumpAtlas;
      await router.setMode('atlas');
      if (ch) await selectAtlasChapter(ch);
    });
  };

  const ensureAtlasMounted = () => {
    atlasMountPromise ||= (async () => {
      const atlasHost = $('view-atlas');
      const [, { initAtlasStudio }] = await Promise.all([
        hydrateLazyHost(atlasHost),
        loadLazyModule(() => import('./atlas_studio.js'), 'atlas_studio')
      ]);
      bindCollapsibleRail({
        gridSel: '#view-atlas .atlas-grid',
        collapsedClass: 'is-left-collapsed',
        collapseBtnId: 'atlas-left-toggle',
        expandBtnId: 'atlas-left-expand-btn',
        prefKey: 'proteinSynthesis.atlasLeftCollapsed'
      });
      bindCollapsibleRail({
        gridSel: '#view-atlas .atlas-grid',
        collapsedClass: 'is-right-collapsed',
        collapseBtnId: 'atlas-right-toggle',
        expandBtnId: 'atlas-right-expand-btn',
        prefKey: 'proteinSynthesis.atlasRightCollapsed'
      });
      bindCollapsibleSections(atlasHost);
      if (atlasHost) bindJumpAtlasLinks(atlasHost);
      refs.atlasStudioApi = initAtlasStudio({
        getDiseases: () => state.diseases,
        getCurrentDna: () => state.currentAnalysis?.dna || '',
        loadSequenceInWorkbench: async (payload) => { await router.setMode('workbench'); await getMol().loadSequenceInWorkbench(payload); },
        setMode: router.setMode,
        loadCodingDemo: () => getMol().loadCodingDemo()
      });
      $('notebook-save-btn')?.addEventListener('click', async () => {
        const text = $('notebook-input').value.trim();
        if (!text) return;
        const ch = refs.atlasStudioApi?.getCurrentChapter() || 'dogma';
        await addRecord('notebook', { text, chapter: ch, chapterTag: ATLAS_CHAPTER_META[ch]?.tag || 'Atlas' });
        $('notebook-input').value = '';
        getMol().renderNotebook();
      });
      $('notebook-export-btn')?.addEventListener('click', async () => {
        const notes = await listRecords('notebook');
        if (!notes.length) return;
        const md = ['# Anotações — ProteinSynthesis Atlas', '', ...notes.map((n, i) => `## ${i + 1}. ${n.chapterTag || 'Nota'}\n${n.text}\n`)].join('\n');
        downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'anotacoes-atlas-proteinsynthesis.md');
      });
      import('./workbench/molecular_editor.js').then(({ bindNotebookCerTools }) => {
        bindNotebookCerTools?.({
          $, listRecords, downloadBlob, showBetaToast,
          getActiveSeqSummary: () => {
            const a = state.currentAnalysis;
            return a ? `${a.dna?.length || 0} nt · ${a.protein?.length || 0} aa · GC ${a.gcPct ?? '—'}%` : '';
          }
        });
      }).catch(() => {});
      getMol()?.renderNotebook();
    })().catch((err) => { atlasMountPromise = null; throw err; });
    return atlasMountPromise;
  };

  const selectAtlasChapter = async (ch) => {
    await ensureAtlasMounted();
    return refs.atlasStudioApi?.selectAtlasChapter(ch);
  };

  const ensureEvalMounted = () => {
    evalMountPromise ||= (async () => {
      const evalHost = $('view-evaluation');
      const [, { initEvaluationStudio }, { initPedagogyHub }] = await Promise.all([
        hydrateLazyHost(evalHost),
        loadLazyModule(() => import('./evaluation_studio.js'), 'evaluation_studio'),
        loadLazyModule(() => import('./pedagogy_studio.js'), 'pedagogy_studio')
      ]);
      bindCollapsibleRail({
        gridSel: '#view-evaluation .eval-shell-grid',
        collapsedClass: 'is-left-collapsed',
        collapseBtnId: 'eval-left-toggle',
        expandBtnId: 'eval-left-expand-btn',
        prefKey: 'proteinSynthesis.evalLeftCollapsed'
      });
      bindCollapsibleSections(evalHost);
      refs.evalStudioApi = initEvaluationStudio({
        setLayer: router.setLayer,
        setMode: router.setMode,
        selectAtlasChapter,
        getSolvedQuizSet: () => refs.atlasStudioApi?.getSolvedQuizSet(),
        getActiveDna: () => state.currentAnalysis?.dna || '',
        downloadBlob,
        showToast: showBetaToast,
        exportMarkdownReport: () => getMol().exportMarkdownReport()
      });
      refs.pedagogyApi = initPedagogyHub({
        setMode: router.setMode,
        selectAtlasChapter,
        openLab: (labId) => router.switchLab(labId),
        onSelectRef: (refId) => {
          const found = (state.diseases || []).find(d => d.id === refId);
          if (found) getMol()?.selectDiseaseByObj(found);
        },
        onOpenStudio: (which) => {
          if (which === 'replication') studios?.openReplication();
          else if (which === 'transcription') studios?.openTranscription();
          else if (which === 'ribosome') studios?.openRibosome();
          else if (which === 'structure') studios?.openProtein(1);
        },
        onStartMission: (mId) => getMol()?.startMission?.(mId),
        showCaseReturnBanner: (caseObj) => {
          unshelveHost($('view-workbench'));
          const banner = $('wb-case-return-banner');
          if (!banner) return;
          if ($('wb-case-return-label') && caseObj?.title) $('wb-case-return-label').textContent = `Investigando: ${caseObj.title}`;
          banner.hidden = false;
        },
        openQuizMistakes: () => { refs.pedagogyApi?.switchEvalTab('core'); refs.evalStudioApi.startMistakesReview?.(); },
        openAtlasFlashcards: async () => {
          await router.setMode('atlas');
          const btn = $('atlas-flashcard-toggle');
          if (btn) {
            btn.dataset.initialScope = 'all';
            if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
          }
        },
        getDocenteItems: refs.evalStudioApi.getDocenteItems,
        ensureDocenteRendered: refs.evalStudioApi.ensureDocenteRendered,
        getCurrentQuizItem: refs.evalStudioApi.getCurrentQuizItem,
        downloadBlob,
        showToast: showBetaToast
      });
      bindAccessibleTablist('#eval-hub-tabs', '[data-eval-tab]');
    })().catch((err) => { evalMountPromise = null; throw err; });
    return evalMountPromise;
  };

  return { bindJumpAtlasLinks, ensureAtlasMounted, selectAtlasChapter, ensureEvalMounted };
}

function bindDialogFocusRestore() {
  const triggerByDialog = new WeakMap();
  let lastInteraction = null;
  const remember = (e) => {
    const focusable = e.target?.closest?.('button, a, input, select, textarea, [tabindex]') || document.activeElement;
    if (focusable && focusable !== document.body) lastInteraction = focusable;
  };
  document.addEventListener('pointerdown', remember, true);
  document.addEventListener('keydown', remember, true);
  const proto = typeof HTMLDialogElement !== 'undefined' ? HTMLDialogElement.prototype : null;
  if (proto && !proto.__psFocusPatched && typeof proto.showModal === 'function') {
    const origShowModal = proto.showModal;
    proto.showModal = function psShowModal(...args) {
      const active = document.activeElement && document.activeElement !== document.body ? document.activeElement : lastInteraction;
      if (active) triggerByDialog.set(this, active);
      return origShowModal.apply(this, args);
    };
    proto.__psFocusPatched = true;
  }
  document.addEventListener('close', (e) => {
    if (e.target?.tagName !== 'DIALOG') return;
    const target = triggerByDialog.get(e.target) || lastInteraction;
    triggerByDialog.delete(e.target);
    if (target && target.isConnected && target.getClientRects?.().length) {
      requestAnimationFrame(() => {
        const openDlgs = [...document.querySelectorAll('dialog[open]')];
        const topDlg = openDlgs[openDlgs.length - 1] || null;
        if (topDlg && target.closest?.('dialog[open]') !== topDlg) return;
        try { target.focus({ preventScroll: true }); } catch { /* noop */ }
      });
    }
  }, true);
}

function createSettingsLauncher({ display, router, inspector, getMol, refs, shareCurrentActivity, onResetTour }) {
  let api = null;
  let promise = null;
  return async (initialTab) => {
    if (!api) {
      promise ||= loadLazyModule(() => import('./settings_modal.js'), 'settings_modal')
        .then(({ initSettingsModal }) => (
          api = initSettingsModal({
            hydrateLazyHost,
            shelveHost,
            unshelveHost,
            applyTheme: display.applyTheme,
            applyThemeFamily: display.applyThemeFamily,
            applyColorblindMode: display.applyColorblindMode,
            applyReduceMotion: display.applyReduceMotion,
            applyProjectorMode: display.applyProjectorMode,
            applyAnswerCurtain: display.applyAnswerCurtain,
            applyLaserMode: display.applyLaserMode,
            setLayer: router.setLayer,
            reactivateBasicTour: onResetTour,
            applyInspectorMode: (mode) => inspector.setMode(mode),
            applyCodingMode: (isCoding) => { const cb = $('wb-coding-mode'); if (cb && cb.checked !== isCoding) { cb.checked = isCoding; cb.dispatchEvent(new Event('change')); } },
            applyGeneticCode: (code) => { const sel = $('wb-genetic-code'); if (sel && sel.value !== code) { sel.value = code; sel.dispatchEvent(new Event('change')); } },
            onShareActivity: shareCurrentActivity,
            downloadBlob,
            showToast: showBetaToast,
            onClearProgress: async () => {
              const mol = getMol();
              mol?.clearMissions();
              ['quizMistakes', 'casesCompleted', 'mockHistory', 'atlasQuizDone'].forEach((k) => setPref(`proteinSynthesis.${k}`, '[]'));
              [['atlasVisited', '["dogma"]'], ['lastUpdatedAxis', ''], ['trnaBestStreak', '0'], ['caseProgressMap', '{}'], ['betaQuizBest', '0']].forEach(([k, v]) => setPref(`proteinSynthesis.${k}`, v));
              await Promise.all([saveMastery({ bestScore: 0, axisStats: {}, atlasSolved: [] }), saveFlashcardsSrs({})]);
              const [snaps, notes] = await Promise.all([listRecords('snapshots'), listRecords('notebook')]);
              await Promise.all([...(snaps || []).map((s) => s?.id !== undefined ? deleteRecord('snapshots', s.id) : null), ...(notes || []).map((n) => n?.id !== undefined ? deleteRecord('notebook', n.id) : null)]);
              await Promise.all([mol?.renderSnapshots(), mol?.renderNotebook()]);
              notifyProgressCleared();
              refs.pedagogyApi?.renderProgressDashboard?.();
            }
          })
        ))
        .catch((err) => { promise = null; throw err; });
      await promise;
    }
    return api?.openModal(initialTab);
  };
}

async function init() {
  initLocalIcons();
  const state = {
    diseases: [],
    activeRef: null,
    customTitle: '',
    wildDna: '',
    selectedOrfFrame: null,
    currentAnalysis: null,
    wildAnalysis: null,
    windowStart: 0,
    ribosomeOverride: null
  };
  const refs = {
    basicLabsApi: null,
    researchStudioApi: null,
    advancedGenomicsApi: null,
    dogmaCentralApi: null,
    atlasStudioApi: null,
    evalStudioApi: null,
    pedagogyApi: null
  };
  let molApi = null;
  let tourClosedSession = false;

  const initialCfg = getAppSettings();
  const display = createDisplayController({
    onColorblindChange: () => refs.researchStudioApi?.refreshPcrAndSanger?.()
  });
  display.applyThemeFamily(initialCfg.themeFamily);
  display.applyTheme(getPref('proteinSynthesis.theme', 'light') === 'dark');
  display.applyColorblindMode(initialCfg.cbSafe);
  display.applyReduceMotion(initialCfg.reduceMotion === 'reduce');
  setTtsRate(initialCfg.ttsRate);
  if ($('wb-coding-mode') && initialCfg.codingMode) $('wb-coding-mode').checked = true;
  if ($('wb-genetic-code') && initialCfg.geneticCode) $('wb-genetic-code').value = initialCfg.geneticCode;
  applyAnimSpeedToSelects(initialCfg.animSpeedMult);
  display.applyProjectorMode(getPref('proteinSynthesis.projectorMode', '0') === '1');
  display.bindTopbarControls();

  const inspector = createInspectorManager();
  const syncBasicTourCard = (layer) => {
    const card = $('wb-basic-tour-card');
    const isHidden = layer !== 'basic' || tourClosedSession || getPref('proteinSynthesis.basicTourDismissed', '0') === '1';
    if (card) card.hidden = isHidden;
    if ($('wb-basic-reopen-tour-btn')) $('wb-basic-reopen-tour-btn').hidden = layer !== 'basic' || !isHidden;
  };

  const lazyHooks = { atlas: null, evaluation: null };
  let ensureLabMounted = () => Promise.resolve();
  const router = createRouter({
    lazyHooks,
    syncBasicTourCard,
    syncInspectorContext: () => inspector.syncContext(),
    onBeforeLeaveMode: (prev) => {
      if (prev === 'evaluation') refs.pedagogyApi?.stopMockTimer?.();
      if (prev === 'workbench') refs.dogmaCentralApi?.pause?.();
    },
    onAfterEnterMode: (mode) => {
      if (mode === 'atlas') molApi?.renderNotebook?.();
      else if (mode === 'workbench') molApi?.renderSnapshots?.();
      else if (mode === 'evaluation') { refs.evalStudioApi?.refreshIfPending?.(); if (!$('eval-tab-progress')?.hidden) refs.pedagogyApi?.renderProgressDashboard?.(); }
    },
    onBeforeLeaveLab: (prevLab) => {
      if (prevLab === 'dogma') {
        refs.dogmaCentralApi?.pause?.();
        refs.dogmaCentralApi?.purgeStage?.();
      }
    },
    onLayerChange: (layer) => {
      molApi?.refreshWorkbench();
      refs.basicLabsApi?.renderPedigree?.();
      studios?.apis.protein?.refresh?.();
      refs.dogmaCentralApi?.refresh?.();
      refs.evalStudioApi?.syncLayer?.(layer);
    },
    onLabSelected: (target) => {
      const mountedP = ensureLabMounted(target);
      inspector.syncContext(target);
      inspector.applyForLab(target);
      molApi?.setMissionsContextLab?.(target);
      const projSel = $('wb-projector-lab-select');
      if (projSel && projSel.value !== target) projSel.value = target;
      if (target === 'molecular') molApi?.refreshIfTracksDirty?.();
      if (target === 'crispr') {
        mountedP?.then(() => {
          if ($('wb-dna-input')?.value.trim() && !$('crispr-targets-list')?.children.length) {
            $('crispr-scan-btn')?.click();
          }
        }).catch(() => {});
      }
      if (target === 'research') mountedP?.then(() => refs.researchStudioApi?.refreshPcrAndSanger()).catch(() => {});
      return mountedP;
    }
  });

  const studios = createStudioLaunchers({ state, getMol: () => molApi, router, ensureLabMounted: (t) => ensureLabMounted(t) });
  ensureLabMounted = createLabLoader({ state, getMol: () => molApi, studios, refs, router });
  const views = createViewLoaders({ state, getMol: () => molApi, router, studios, refs });
  bindLazyRetryHandler({ ensureLabMounted, views, studios });
  lazyHooks.atlas = views.ensureAtlasMounted;
  lazyHooks.evaluation = views.ensureEvalMounted;

  molApi = await initMolecularWorkbench({
    state,
    setMode: router.setMode,
    setLayer: router.setLayer,
    switchLab: router.switchLab,
    onStructuralRefresh: () => { studios.apis.protein?.refresh?.(); refs.dogmaCentralApi?.refresh?.(); },
    onOpenProteinStructure: (lv) => studios.openProtein(lv),
    onOpenEvalTab: (tab) => refs.pedagogyApi?.switchEvalTab(tab),
    onOpenStudio: (which) => {
      if (which === 'replication') return studios.openReplication();
      if (which === 'transcription') return studios.openTranscription();
      if (which === 'ribosome') { state.ribosomeOverride = null; return studios.openRibosome(); }
      if (which === 'structure') return studios.openProtein(1);
    }
  });

  router.bindNavigation();
  router.setLayer(getPref('proteinSynthesis.betaLayer', 'intermediate'));
  inspector.applyForLab('molecular');
  inspector.syncContext('molecular');
  views.bindJumpAtlasLinks(document);

  const bootParams = new URLSearchParams(window.location.search);
  if (bootParams.get('code') === 'mito_vert' && $('wb-genetic-code')) $('wb-genetic-code').value = 'mito_vert';
  if (bootParams.get('coding') === '1' && $('wb-coding-mode')) $('wb-coding-mode').checked = true;
  const cleanUrlSeq = (bootParams.get('seq') || bootParams.get('dna') || '').toUpperCase().replace(/U/g, 'T').replace(/[^ATCG]/g, '').slice(0, 15000);
  if (cleanUrlSeq) await molApi.loadSequenceInWorkbench({ dna: cleanUrlSeq, wildDna: cleanUrlSeq, customTitle: 'Sequência via Link (?seq=)' });
  else await molApi.refreshWorkbench();
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => getEphemeralSessionToken().catch(() => null).then((t) => t && prefetchFragmentPack()), { timeout: 1500 }); else setTimeout(() => getEphemeralSessionToken().catch(() => null).then((t) => t && prefetchFragmentPack()), 150);
  await molApi.renderSnapshots();
  router.setMode(getPref('proteinSynthesis.betaMode', 'workbench'));

  $('wb-tour-load-hbs-btn')?.addEventListener('click', () => document.querySelector('#wb-ref-list .ref-item')?.click());
  $('wb-projector-lab-select')?.addEventListener('change', (e) => router.switchLab(e.target.value));
  $('wb-projector-exit-btn')?.addEventListener('click', () => display.applyProjectorMode(false));
  $('wb-case-return-btn')?.addEventListener('click', async () => {
    const banner = $('wb-case-return-banner');
    if (banner) banner.hidden = true;
    await router.setMode('evaluation');
    refs.pedagogyApi?.switchEvalTab('cases');
  });
  $('wb-case-return-close')?.addEventListener('click', () => {
    const banner = $('wb-case-return-banner');
    if (banner) banner.hidden = true;
  });
  $('wb-tour-dismiss-btn')?.addEventListener('click', () => { setPref('proteinSynthesis.basicTourDismissed', '1'); tourClosedSession = true; syncBasicTourCard(document.body.getAttribute('data-layer')); });
  document.addEventListener('click', async (e) => {
    const sw = e.target.closest?.('[data-studio-switch]');
    if (!sw || sw.classList.contains('active')) return;
    const target = sw.dataset.studioSwitch;
    const prevDialogs = [...document.querySelectorAll('dialog.beta-dialog-xl[open]')];
    const targetId = {
      replication: 'replication-dialog',
      transcription: 'transcription-dialog',
      ribosome: 'ribosome-dialog',
      structure: 'protein-structure-dialog'
    }[target];
    if (target === 'replication') await studios.openReplication();
    else if (target === 'transcription') await studios.openTranscription();
    else if (target === 'ribosome') { state.ribosomeOverride = null; await studios.openRibosome(); }
    else if (target === 'structure') await studios.openProtein(1);
    prevDialogs.forEach((d) => {
      if (d.id !== targetId && d.open) d.close();
    });
  });
  $('wb-tour-close-btn')?.addEventListener('click', () => { tourClosedSession = true; syncBasicTourCard(document.body.getAttribute('data-layer')); });
  $('wb-basic-tour-card')?.addEventListener('click', async (e) => {
    const go = e.target.closest?.('[data-tour-go]')?.dataset.tourGo;
    if (go === 'atlas') await router.setMode('atlas');
    else if (go === 'missions' && $('wb-missions-card')) {
      const wbGrid = document.querySelector('.workbench-grid');
      if (wbGrid?.classList.contains('is-inspector-collapsed')) $('wb-inspector-expand-btn')?.click();
      $('wb-missions-card').open = true;
      $('wb-missions-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    else if (go === 'dogma') router.switchLab('dogma');
    else if (go === 'structure') await studios.openProtein(4);
  });

  initSearchPalette({
    getDiseases: () => state.diseases,
    setMode: router.setMode,
    switchLab: router.switchLab,
    selectAtlasChapter: views.selectAtlasChapter,
    ensureLabMounted,
    onSelectDisease: (d) => molApi.selectDiseaseByObj(d),
    onOpenStudio: async (which) => {
      await router.setMode('workbench');
      router.switchLab('molecular');
      if (which === 'replication') await studios.openReplication();
      else if (which === 'transcription') await studios.openTranscription();
      else if (which === 'ribosome') await studios.openRibosome();
      else if (which === 'structure') await studios.openProtein(1);
    },
    onSwitchEvalTab: (tab) => refs.pedagogyApi?.switchEvalTab(tab),
    onToggleCurtain: () => display.applyAnswerCurtain(!document.body.classList.contains('projector-curtain')),
    onToggleLaser: () => display.applyLaserMode(!document.body.classList.contains('projector-laser')),
    onToggleProjector: () => display.applyProjectorMode(!document.body.classList.contains('projector-mode'))
  });

  const shareCurrentActivity = () => {
    const mode = router?.getActiveMode?.() || 'workbench';
    const url = buildShareActivityUrl({
      mode,
      lab: $('view-workbench')?.dataset.activeLab || router?.getActiveLab?.() || 'molecular',
      chapter: refs.atlasStudioApi?.getCurrentChapter?.() || '',
      seq: state.currentAnalysis?.dna || $('wb-dna-input')?.value || ''
    });
    copyTextSafe(url);
    showBetaToast('Link da atividade copiado! Cole no Classroom, Moodle ou WhatsApp.', 'fa-link');
  };

  applyBootDisplayClasses(getAppSettings());

  const openSettingsModalLazy = createSettingsLauncher({
    display, router, inspector, getMol: () => molApi, refs, shareCurrentActivity,
    onResetTour: () => { setPref('proteinSynthesis.basicTourDismissed', '0'); tourClosedSession = false; syncBasicTourCard(document.body.getAttribute('data-layer')); }
  });
  $('beta-settings-btn')?.addEventListener('click', () => openSettingsModalLazy().catch(() => {}));
  $('wb-mobile-settings-btn')?.addEventListener('click', () => openSettingsModalLazy().catch(() => {}));
  let guidesHubApi = null, guidesHubPromise = null, tourEngineApi = null, tourEnginePromise = null;
  const launchInteractiveTour = async (trackId = 'complete', moduleId = 'molecular') => {
    if (!tourEngineApi) {
      tourEnginePromise ||= import('./tour_engine.js').then(({ createTourEngine }) => (
        tourEngineApi = createTourEngine({ router, ensureLabMounted, studios, molApi, getPedagogyApi: () => refs.pedagogyApi, showToast: showBetaToast })
      )).catch((err) => { tourEnginePromise = null; throw err; });
      await tourEnginePromise;
    }
    tourEngineApi.start(trackId, moduleId);
  };
  const openGuidesHub = async (targetId = 'full') => {
    await ensureStylesheet('/assets/style/beta/guides.css');
    if (!guidesHubApi) {
      guidesHubPromise ||= import('./guides_hub.js').then(({ initGuidesHub }) => (
        guidesHubApi = initGuidesHub({
          hydrateLazyHost, shelveHost, unshelveHost, router, ensureLabMounted, studios, molApi,
          getPedagogyApi: () => refs.pedagogyApi, showToast: showBetaToast, onLaunchTour: launchInteractiveTour,
          onOpenShortcuts: () => openSettingsModalLazy('shortcuts').catch(() => {})
        })
      )).catch((err) => { guidesHubPromise = null; throw err; });
      await guidesHubPromise;
    }
    await guidesHubApi.open(targetId);
  };
  $('beta-guides-btn')?.addEventListener('click', () => openGuidesHub('tour').catch(() => showBetaToast('Não foi possível abrir a Central de Guias.', 'fa-exclamation-triangle')));
  document.addEventListener('click', (e) => {
    const gBtn = e.target.closest?.('[data-guide-open]');
    if (gBtn) { openGuidesHub(gBtn.dataset.guideOpen).catch(() => {}); return; }
    const tBtn = e.target.closest?.('[data-tour-start]');
    if (tBtn) launchInteractiveTour(tBtn.dataset.tourStart, $('view-workbench')?.dataset.activeLab || 'molecular').catch(() => {});
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;
    if (document.querySelector('dialog[open]')) return;
    e.preventDefault();
    openSettingsModalLazy('shortcuts').catch(() => {});
  });

  document.querySelectorAll('i.fas, i.far, i.fab').forEach((ic) => ic.setAttribute('aria-hidden', 'true'));
  initGlossaryTooltips();
  bindDialogFocusRestore();

  const { dlMode, dlLab } = await router.applyDeepLinks({ selectAtlasChapter: views.selectAtlasChapter, ensureLabMounted });
  const savedInitialMode = getPref('proteinSynthesis.betaMode', 'workbench');
  if (savedInitialMode === 'atlas' && !dlMode && !dlLab) await lazyHooks.atlas?.();
  else if (savedInitialMode === 'evaluation' && !dlMode && !dlLab) await lazyHooks.evaluation?.();

  registerServiceWorkerWithPrompt();
}

document.addEventListener('DOMContentLoaded', () => { initTelemetry(); initI18n(); init(); });
