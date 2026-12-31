/**
 * assets/js/beta/core/router.js
 * Roteamento de Modos Cognitivos (Atlas / Bancada / Avaliação), Camadas Progressivas
 * (Básica / Intermediária / Avançada), Labs da Bancada, Deep-Links e cleanupInactiveStages.
 */

import { getPref, setPref } from '../store.js';
import { cancelAllTts } from '../a11y_tts.js';
import { ATLAS_CHAPTER_META } from '../atlas_meta.js';
import { shelveHost, unshelveHost } from './dom_shelf.js';
import { $ } from './dom_utils.js';
import { trackEvent, getClassCode } from './telemetry.js';

export function buildShareActivityUrl({
  mode = 'workbench',
  lab = 'molecular',
  chapter = '',
  seq = '',
  studio = '',
  mut = '',
  layer = '',
  lang = '',
  poe = '',
  vm = ''
} = {}) {
  const params = new URLSearchParams();
  params.set('mode', mode);
  const resolvedLayer = layer || (typeof document !== 'undefined' ? document.body?.getAttribute('data-layer') : '') || 'intermediate';
  params.set('layer', resolvedLayer);
  const resolvedLang = lang || (typeof document !== 'undefined' ? document.documentElement?.lang : '') || 'pt-BR';
  if (resolvedLang && resolvedLang !== 'pt-BR') params.set('lang', resolvedLang);
  if (mode === 'workbench') {
    const activeLabDom = typeof document !== 'undefined' ? $('view-workbench')?.dataset?.activeLab : '';
    params.set('lab', lab || activeLabDom || 'molecular');
    const shareCode = typeof document !== 'undefined' ? ($('wb-genetic-code')?.value || 'standard') : 'standard';
    if (shareCode === 'mito_vert') params.set('code', 'mito_vert');
    if (typeof document !== 'undefined' && $('wb-coding-mode')?.checked) params.set('coding', '1');
    if (studio && ['replication', 'transcription', 'ribosome', 'structure'].includes(studio)) {
      params.set('studio', studio);
    }
    if (mut) {
      params.set('mut', String(mut).trim().slice(0, 32));
    } else {
      const rawSeq = seq || (typeof document !== 'undefined' ? $('wb-dna-input')?.value : '') || '';
      const cleanSeq = String(rawSeq).trim().toUpperCase().replace(/[^ATCG]/g, '').slice(0, 600);
      if (cleanSeq) params.set('seq', cleanSeq);
    }
  } else if (mode === 'atlas' && chapter) {
    params.set('ch', chapter);
  }
  if (poe === 'on' || poe === 'off') params.set('poe', poe);
  if (vm === '2d' || vm === 'both' || vm === '3d') params.set('vm', vm);
  const turma = getClassCode();
  if (turma) params.set('turma', turma);
  const origin = globalThis.window?.location?.origin || 'https://proteinsynthesis.local';
  const pathname = globalThis.window?.location?.pathname || '/beta';
  return `${origin}${pathname}?${params.toString()}`;
}

const LAYER_GUIDES = {
  basic: 'Nível Básico: exibe o fluxo essencial DNA → RNAm → Proteína, ideal para introdução ao código genético.',
  intermediate: 'Nível Intermediário: adiciona fita complementar antiparalela (5\'→3\'), classes bioquímicas dos aminoácidos e comparação com Wild-Type.',
  advanced: 'Nível Avançado: ativa os 6 quadros de leitura (Frames), alinhamento nt-a-nt, massa molecular (kDa), pI estimado, carga em pH 7.4 e gráfico de hidropatia Kyte-Doolittle.'
};

const ALL_LAB_IDS = [
  'molecular', 'dogma', 'crispr', 'mendel', 'popgen',
  'pedigree', 'karyotype', 'research', 'regulation', 'clinical'
];

export const MOL_HEAVY_TRACK_IDS = [
  'wb-duplex-grid', 'wb-track-rna', 'wb-track-diff', 'wb-protein-grid', 'wb-hydropathy-chart'
];

export function createRouter({
  lazyHooks,
  onBeforeLeaveMode,
  onBeforeLeaveLab,
  onAfterEnterMode,
  onLayerChange,
  onLabSelected,
  syncBasicTourCard,
  syncInspectorContext
} = {}) {
  let activeMode = 'workbench';
  let activeLab = 'molecular';
  let isPoppingHistory = false;
  let historyReady = false;
  document.body?.setAttribute('data-active-mode', activeMode);

  const syncBrowserHistory = ({ replace = false } = {}) => {
    if (typeof window === 'undefined' || !window.history?.pushState || isPoppingHistory || !historyReady) return;
    try {
      const url = new URL(window.location.href);
      const stateObj = { mode: activeMode, lab: activeLab, layer: document.body?.getAttribute('data-layer') || 'intermediate' };
      if (replace && !window.location.search) {
        window.history.replaceState(stateObj, '', `${url.pathname}${url.hash}`);
        return;
      }
      url.searchParams.set('mode', activeMode);
      url.searchParams.set('layer', stateObj.layer);
      if (activeMode === 'workbench') url.searchParams.set('lab', activeLab);
      else url.searchParams.delete('lab');
      const nextHref = `${url.pathname}${url.search}${url.hash}`;
      if (replace) window.history.replaceState(stateObj, '', nextHref);
      else if (nextHref !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
        window.history.pushState(stateObj, '', nextHref);
      }
    } catch { /* ignore */ }
  };

  const ensureLabVisibleInDom = (labId) => {
    const panel = $(`lab-panel-${labId}`);
    if (panel) unshelveHost(panel);
    if (labId === 'molecular') {
      MOL_HEAVY_TRACK_IDS.forEach((tid) => unshelveHost($(tid)));
    }
    return panel;
  };

  const cleanupInactiveLabs = (keepLab) => {
    ALL_LAB_IDS.forEach((id) => {
      if (id === keepLab) return;
      const panel = $(`lab-panel-${id}`);
      if (!panel) return;
      panel.hidden = true;
      // Mantém #lab-panel-molecular no DOM enquanto na Bancada para que #wb-dna-input/#wb-coding-mode
      // fiquem sempre acessíveis aos demais Labs, mas arquiva as 5 trilhas pesadas fora do DOM ativo.
      if (id === 'molecular') {
        MOL_HEAVY_TRACK_IDS.forEach((tid) => shelveHost($(tid)));
      } else {
        shelveHost(panel);
      }
    });
  };

  const cleanupInactiveViews = (keepMode) => {
    ['atlas', 'workbench', 'evaluation'].forEach((m) => {
      if (m === keepMode) return;
      const el = $(`view-${m}`);
      if (!el) return;
      el.classList.remove('active');
      el.hidden = true;
      shelveHost(el);
    });
  };

  const setLayer = (layer) => {
    document.body.setAttribute('data-layer', layer);
    setPref('proteinSynthesis.betaLayer', layer);
    document.querySelectorAll('.layer-btn').forEach((btn) => {
      const active = btn.dataset.layerTarget === layer;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    const guide = $('wb-layer-guide');
    if (guide) guide.textContent = LAYER_GUIDES[layer] || LAYER_GUIDES.intermediate;
    if (layer === 'basic') {
      const mCard = $('wb-missions-card');
      const hasSeq = Boolean($('wb-dna-input')?.value?.trim());
      if (mCard) mCard.open = hasSeq;
    }
    const labsMore = $('wb-labs-more');
    if (labsMore) {
      const curLab = $('view-workbench')?.dataset.activeLab || activeLab || 'molecular';
      const isBasicLab = curLab === 'molecular' || curLab === 'dogma' || curLab === 'mendel';
      labsMore.open = layer !== 'basic' || !isBasicLab;
    }
    syncBasicTourCard?.(layer);
    syncInspectorContext?.();
    const activeMendelTab = document.querySelector('#mendel-mode-tabs .active[data-visible-layers]');
    if (activeMendelTab) {
      const allowed = String(activeMendelTab.getAttribute('data-visible-layers') || '').split(/\s+/);
      if (!allowed.includes(layer)) {
        document.querySelector('#mendel-mode-tabs [data-mendel-tab="mono"]')?.click();
      }
    }
    onLayerChange?.(layer);
    syncBrowserHistory();
    trackEvent('layer_change', { layer, target: layer });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('beta:settings-changed', { detail: { layer } }));
    }
  };

  const setMode = (mode) => {
    cancelAllTts();
    const prevMode = activeMode;
    if (prevMode !== mode) {
      onBeforeLeaveMode?.(prevMode, mode);
    }
    activeMode = mode;
    document.body?.setAttribute('data-active-mode', mode);
    setPref('proteinSynthesis.betaMode', mode);
    if (prevMode !== mode) trackEvent('mode_view', { mode, target: mode });
    syncBrowserHistory();

    // Restaura o host de destino da prateleira antes de exibir ou hidratar
    const targetEl = $(`view-${mode}`);
    if (targetEl) {
      unshelveHost(targetEl);
      targetEl.hidden = false;
      targetEl.classList.add('active');
    }
    if (mode === 'workbench') {
      ensureLabVisibleInDom(activeLab);
    }

    // Guarda views inativas na prateleira para manter DOM ativo < 2.500 nós
    cleanupInactiveViews(mode);

    document.querySelectorAll('.beta-mode-btn').forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const pending = mode === 'atlas'
      ? lazyHooks?.atlas?.()
      : (mode === 'evaluation' ? lazyHooks?.evaluation?.() : null);

    if (pending && typeof pending.then === 'function') {
      return pending.then(() => onAfterEnterMode?.(mode));
    }
    onAfterEnterMode?.(mode);
    return pending;
  };

  const switchLab = (target) => {
    if (!target) return;
    const prevLab = activeLab;
    if (prevLab !== target) {
      onBeforeLeaveLab?.(prevLab, target);
    }
    activeLab = target;
    if (prevLab !== target) trackEvent('lab_view', { mode: 'workbench', target });
    syncBrowserHistory();

    // Restaura o lab alvo da prateleira antes de montar/exibir
    const targetPanel = ensureLabVisibleInDom(target);
    if (targetPanel) targetPanel.hidden = false;

    // Guarda labs inativos na prateleira
    cleanupInactiveLabs(target);

    if ($('view-workbench')) $('view-workbench').dataset.activeLab = target;
    document.querySelectorAll('#beta-lab-switcher [data-lab]').forEach((b) => {
      const isAct = b.dataset.lab === target;
      b.classList.toggle('active', isAct);
      if (isAct) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    const labsMore = $('wb-labs-more');
    const activeBtn = document.querySelector(`#beta-lab-switcher [data-lab="${target}"]`);
    if (labsMore && activeBtn && labsMore.contains(activeBtn)) labsMore.open = true;

    return onLabSelected?.(target);
  };

  const bindNavigation = () => {
    document.querySelectorAll('.layer-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLayer(btn.dataset.layerTarget));
    });
    document.querySelectorAll('.beta-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => { Promise.resolve(setMode(btn.dataset.mode)).catch(() => {}); });
    });
    document.querySelectorAll('#beta-lab-switcher [data-lab]').forEach((btn) => {
      if (btn.classList.contains('active')) btn.setAttribute('aria-current', 'page');
      btn.addEventListener('click', () => { Promise.resolve(switchLab(btn.dataset.lab)).catch(() => {}); });
    });
    if (typeof window !== 'undefined' && !window._psPopstateBound) {
      window._psPopstateBound = true;
      window.addEventListener('popstate', async (ev) => {
        const st = ev.state;
        const sp = new URLSearchParams(window.location.search);
        const targetLayer = st?.layer || sp.get('layer');
        const targetMode = st?.mode || sp.get('mode') || 'workbench';
        const targetLab = st?.lab || sp.get('lab') || 'molecular';
        isPoppingHistory = true;
        try {
          if (['basic', 'intermediate', 'advanced'].includes(targetLayer)) setLayer(targetLayer);
          if (['atlas', 'workbench', 'evaluation'].includes(targetMode)) await setMode(targetMode);
          if (targetMode === 'workbench' && ALL_LAB_IDS.includes(targetLab)) await switchLab(targetLab);
        } finally {
          isPoppingHistory = false;
        }
      });
    }
  };

  const applyDeepLinks = async ({ selectAtlasChapter, ensureLabMounted, studios, molApi } = {}) => {
    const dl = new URLSearchParams(window.location.search);
    const dlPoe = dl.get('poe');
    if (dlPoe === 'on' || dlPoe === 'off') {
      setPref('proteinSynthesis.poeMode', dlPoe);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('beta:settings-changed', { detail: { poeMode: dlPoe } }));
      }
    }
    const dlVm = dl.get('vm');
    if (dlVm === '2d' || dlVm === 'both' || dlVm === '3d') {
      setPref('proteinSynthesis.viewMode3d', dlVm);
    }
    const dlLayer = dl.get('layer');
    if (['basic', 'intermediate', 'advanced'].includes(dlLayer)) setLayer(dlLayer);
    const dlMode = dl.get('mode');
    if (['atlas', 'workbench', 'evaluation'].includes(dlMode)) await setMode(dlMode);
    const dlCh = dl.get('ch');
    if (dlCh && ATLAS_CHAPTER_META[dlCh]) {
      if (!dlMode) await setMode('atlas');
      await selectAtlasChapter?.(dlCh);
    }
    const dlLab = dl.get('lab');
    if (dlLab && ALL_LAB_IDS.includes(dlLab)) {
      if (!dlMode) await setMode('workbench');
      await switchLab(dlLab);
      await ensureLabMounted?.(dlLab);
      const dlTab = dl.get('tab');
      if (dlLab === 'pedigree' && dlTab === 'nsgc') {
        document.querySelector('#pedigree-mode-tabs [data-ped-tab="nsgc"]')?.click();
      }
    }
    const dlMut = String(dl.get('mut') || '').trim();
    if (dlMut && molApi) {
      if (/^(sickle|cftr|thalassemia)$/i.test(dlMut)) {
        const refBtn = document.querySelector(`#wb-ref-list .ref-item[data-ref-id="${dlMut.toLowerCase()}"]`);
        if (refBtn) {
          refBtn.click();
          await new Promise((r) => setTimeout(r, 60));
        }
      } else if (/^\d+:[ATCG]$/i.test(dlMut)) {
        const [idxStr, base] = dlMut.split(':');
        await molApi.mutateBaseAt?.(Number(idxStr), base.toUpperCase());
      }
    }
    const dlStudio = dl.get('studio');
    if (dlStudio && studios) {
      if (dlStudio === 'replication') await studios.openReplication?.();
      else if (dlStudio === 'transcription') await studios.openTranscription?.();
      else if (dlStudio === 'ribosome') await studios.openRibosome?.();
      else if (dlStudio === 'structure') await studios.openProtein?.(dlMut ? 4 : 1);
    }
    if (dl.get('blind') === '1' && $('pedigree-blind-mode')) {
      $('pedigree-blind-mode').checked = true;
      $('pedigree-blind-mode').dispatchEvent(new Event('change'));
    }
    historyReady = true;
    syncBrowserHistory({ replace: true });
    return { dlMode, dlLab };
  };

  return {
    getActiveMode: () => activeMode,
    getActiveLab: () => activeLab,
    setLayer,
    setMode,
    switchLab,
    ensureLabVisibleInDom,
    cleanupInactiveLabs,
    cleanupInactiveViews,
    bindNavigation,
    applyDeepLinks
  };
}
