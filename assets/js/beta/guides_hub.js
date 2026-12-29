/**
 * assets/js/beta/guides_hub.js
 * Controlador modular da Central de Guias (lazy-loaded sob demanda):
 * - Guia Completo da Aplicação (4 capítulos)
 * - 17 Mini-Guias Contextuais com busca, filtro por categoria e experimentos 1-clique
 * - Portal dos 4 Roteiros do Tour Guiado Interativo (integrado ao motor de Piloto Automático)
 */

import { APP_COMPLETE_GUIDE, MODULE_MINI_GUIDES, MODULE_MINI_GUIDES_MAP, TOUR_TRACK_CATALOG } from './guides_data.js';
import { hydrateIcons } from './icons.js';
import { bindAccessibleTablist } from './a11y_tts.js';
import { $ } from './core/dom_utils.js';


function el(tag, cls = '', text = '') {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

export function initGuidesHub({
  hydrateLazyHost,
  shelveHost,
  unshelveHost,
  router,
  ensureLabMounted,
  studios,
  molApi,
  getPedagogyApi,
  showToast,
  onLaunchTour,
  onOpenShortcuts
}) {
  const dialog = $('guides-dialog');
  if (!dialog) return { open: () => {}, close: () => {} };

  let mounted = false;
  let activeView = 'full';       // 'full' | 'mini' | 'ultra'
  let activeChapter = 'overview';
  let activeMiniId = 'molecular';
  let activeCat = 'all';         // 'all' | 'Bancada' | 'Estúdio' | 'Setor'
  let searchQuery = '';
  let contextModuleId = 'molecular';

  const detectCurrentContextId = () => {
    const openDlg = document.querySelector('dialog.beta-dialog-xl[open]');
    if (openDlg?.id === 'replication-dialog') return 'studio_replication';
    if (openDlg?.id === 'transcription-dialog') return 'studio_transcription';
    if (openDlg?.id === 'ribosome-dialog') return 'studio_ribosome';
    if (openDlg?.id === 'protein-structure-dialog') return 'studio_structure';
    const mode = document.querySelector('.beta-view.active')?.id;
    if (mode === 'view-atlas') return 'sector_atlas';
    if (mode === 'view-evaluation') return 'sector_evaluation';
    const lab = $('view-workbench')?.dataset.activeLab || 'molecular';
    return MODULE_MINI_GUIDES_MAP[lab] ? lab : 'molecular';
  };

  const closeOtherDialogs = () => {
    document.querySelectorAll('dialog.beta-dialog-xl[open]').forEach((d) => d.close());
  };

  const runProfileTarget = async (profile) => {
    dialog.close();
    closeOtherDialogs();
    await router.setMode('workbench');
    router.switchLab('molecular');
    if (profile === 'em') $('onb-profile-em')?.click();
    else if (profile === 'grad') $('onb-profile-grad')?.click();
    else if (profile === 'prof') $('onb-profile-prof')?.click();
    else if (profile === 'pos') {
      router.setLayer('advanced');
      showToast?.('Perfil Pós / Pesquisa (Nível Avançado) aplicado.', 'fa-microscope');
    }
  };

  const runGuideExperiment = async (actionId) => {
    dialog.close();
    if (actionId === 'load_hbs') {
      closeOtherDialogs();
      await router.setMode('workbench');
      router.switchLab('molecular');
      const sickleBtn = document.querySelector('#wb-ref-list .ref-item[data-ref-id="sickle"]')
        || [...document.querySelectorAll('#wb-ref-list .ref-item')].find(b => b.textContent?.includes('Falciforme'));
      sickleBtn?.click();
      showToast?.('HBB (HbS) carregado! Clique na base #20 (A→T) para observar a reversão.', 'fa-vial');
      return;
    }
    if (actionId === 'exp_crispr_hbb') {
      closeOtherDialogs();
      await router.setMode('workbench');
      router.setLayer('intermediate');
      $('wb-mission-pos-btn')?.click();
      return;
    }
    if (actionId.startsWith('open_lab_')) {
      const lab = actionId.replace('open_lab_', '');
      closeOtherDialogs();
      await router.setMode('workbench');
      if (['research', 'regulation', 'clinical'].includes(lab)) router.setLayer('advanced');
      await ensureLabMounted?.(lab);
      router.switchLab(lab);
      return;
    }
    if (actionId === 'open_studio_replication') { closeOtherDialogs(); await studios.openReplication(); return; }
    if (actionId === 'open_studio_transcription') { closeOtherDialogs(); await studios.openTranscription(); return; }
    if (actionId === 'open_studio_ribosome') { closeOtherDialogs(); await studios.openRibosome(); return; }
    if (actionId === 'open_studio_structure') { closeOtherDialogs(); await studios.openProtein(3); return; }
    if (actionId === 'open_sector_workbench') { closeOtherDialogs(); await router.setMode('workbench'); return; }
    if (actionId === 'open_sector_atlas') { closeOtherDialogs(); await router.setMode('atlas'); return; }
    if (actionId === 'open_sector_evaluation') {
      closeOtherDialogs();
      await router.setMode('evaluation');
      getPedagogyApi?.()?.switchEvalTab?.('progress');
    }
  };

  const jumpToModule = async (id) => {
    if (id === 'sector_workbench') return runGuideExperiment('open_sector_workbench');
    if (id === 'sector_atlas') return runGuideExperiment('open_sector_atlas');
    if (id === 'sector_evaluation') return runGuideExperiment('open_sector_evaluation');
    if (id.startsWith('studio_')) return runGuideExperiment(`open_${id}`);
    return runGuideExperiment(`open_lab_${id}`);
  };

  const renderNav = () => {
    const navList = $('guides-mini-list');
    if (!navList) return;
    navList.textContent = '';

    dialog.querySelectorAll('[data-guide-tab]').forEach((b) => {
      const isAct = b.dataset.guideTab === activeView;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', String(isAct));
    });
    dialog.querySelectorAll('[data-guide-cat]').forEach((b) => {
      const isAct = b.dataset.guideCat === activeCat;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-pressed', String(isAct));
    });
    dialog.querySelectorAll('[data-guide-ch]').forEach((b) => {
      const isAct = activeView === 'full' && b.dataset.guideCh === activeChapter;
      b.classList.toggle('active', isAct);
    });

    const q = searchQuery.trim().toLowerCase();
    const filtered = MODULE_MINI_GUIDES.filter((g) => {
      if (activeCat !== 'all' && g.category !== activeCat) return false;
      if (!q) return true;
      return `${g.title} ${g.subtitle} ${g.category} ${g.level}`.toLowerCase().includes(q);
    });

    if (!filtered.length) {
      navList.appendChild(el('p', 'muted-text u-fs-78 u-m-0', 'Nenhum mini-guia encontrado para esse filtro.'));
      return;
    }

    filtered.forEach((g) => {
      const btn = el('button', `guides-mini-item${activeView === 'mini' && activeMiniId === g.id ? ' active' : ''}`);
      btn.type = 'button';
      btn.dataset.miniPick = g.id;
      const top = el('span', 'guides-mini-item-title', g.id === contextModuleId ? `${g.title} · Atual` : g.title);
      const sub = el('span', 'guides-mini-item-meta mono', `${g.category} · ${g.level}`);
      btn.append(top, sub);
      btn.addEventListener('click', () => {
        activeView = 'mini';
        activeMiniId = g.id;
        renderAll();
      });
      navList.appendChild(btn);
    });
  };

  const renderContextBanner = (stage, forceShow = true) => {
    const ctxGuide = MODULE_MINI_GUIDES_MAP[contextModuleId];
    if (!ctxGuide || (!forceShow && activeMiniId === ctxGuide.id)) return;
    const banner = el('div', 'guide-ctx-banner');
    const txt = el('div', '');
    txt.append(
      el('strong', '', `Você está em: ${ctxGuide.title}`),
      el('span', 'muted-text', ' — quer ver o mini-guia específico deste módulo?')
    );
    const goBtn = el('button', 'beta-btn-mini', 'Abrir Mini-Guia →');
    goBtn.type = 'button';
    goBtn.addEventListener('click', () => {
      activeView = 'mini';
      activeMiniId = ctxGuide.id;
      renderAll();
    });
    banner.append(txt, goBtn);
    stage.appendChild(banner);
  };

  const renderFullGuide = (stage) => {
    renderContextBanner(stage, true);

    const ch = APP_COMPLETE_GUIDE.find((c) => c.id === activeChapter) || APP_COMPLETE_GUIDE[0];
    const head = el('div', 'guide-stage-head');
    head.append(
      el('div', 'card-kicker u-m-0', ch.kicker),
      el('h4', 'guide-stage-title', ch.title),
      el('p', 'muted-text u-m-0', ch.lead)
    );
    stage.appendChild(head);

    if (ch.cards) {
      const grid = el('div', 'guide-cards-grid');
      ch.cards.forEach((c) => {
        const card = el('article', 'guide-info-card');
        const cHead = el('div', 'guide-info-card-head');
        cHead.append(el('strong', '', c.title), el('span', 'orf-frame-badge mono', c.badge));
        card.append(cHead, el('p', 'muted-text u-m-0', c.body));
        grid.appendChild(card);
      });
      stage.appendChild(grid);
    }

    if (ch.profiles) {
      const grid = el('div', 'guide-cards-grid');
      ch.profiles.forEach((p) => {
        const card = el('article', 'guide-info-card');
        const cHead = el('div', 'guide-info-card-head');
        cHead.append(el('strong', '', p.title), el('span', 'badge mono', p.badge));
        const ol = el('ol', 'guide-steps-list');
        p.steps.forEach((s) => ol.appendChild(el('li', '', s)));
        const act = el('button', 'beta-btn-secondary', p.actionLabel);
        act.type = 'button';
        act.addEventListener('click', () => runProfileTarget(p.profileTarget));
        card.append(cHead, el('p', 'muted-text u-m-0', p.summary), ol, act);
        grid.appendChild(card);
      });
      stage.appendChild(grid);
    }

    // Rodapé de navegação rápida entre capítulos
    const idx = APP_COMPLETE_GUIDE.findIndex((c) => c.id === ch.id);
    const foot = el('div', 'guide-stage-foot');
    if (idx > 0) {
      const prev = el('button', 'beta-btn-secondary', `← ${APP_COMPLETE_GUIDE[idx - 1].title}`);
      prev.type = 'button';
      prev.addEventListener('click', () => { activeChapter = APP_COMPLETE_GUIDE[idx - 1].id; renderAll(); });
      foot.appendChild(prev);
    }
    if (idx < APP_COMPLETE_GUIDE.length - 1) {
      const next = el('button', 'beta-btn-primary', `${APP_COMPLETE_GUIDE[idx + 1].title} →`);
      next.type = 'button';
      next.addEventListener('click', () => { activeChapter = APP_COMPLETE_GUIDE[idx + 1].id; renderAll(); });
      foot.appendChild(next);
    } else {
      const tourBtn = el('button', 'beta-btn-primary', 'Explorar Tour Guiado Interativo →');
      tourBtn.type = 'button';
      tourBtn.addEventListener('click', () => { activeView = 'tour'; renderAll(); });
      foot.appendChild(tourBtn);
    }
    stage.appendChild(foot);
  };

  const renderMiniGuide = (stage) => {
    renderContextBanner(stage, false);
    const g = MODULE_MINI_GUIDES_MAP[activeMiniId] || MODULE_MINI_GUIDES[0];
    const head = el('div', 'guide-stage-head');
    const topRow = el('div', 'guide-mini-head-row');
    const badges = el('div', 'wb-compare-group');
    badges.append(
      el('span', 'badge mono', g.category),
      el('span', 'orf-frame-badge mono', g.level)
    );
    const openModBtn = el('button', 'beta-btn-secondary', 'Ir para este módulo →');
    openModBtn.type = 'button';
    openModBtn.addEventListener('click', () => jumpToModule(g.id));
    topRow.append(badges, openModBtn);
    head.append(topRow, el('h4', 'guide-stage-title', g.title), el('p', 'muted-text u-m-0', g.subtitle));
    stage.appendChild(head);

    const purposeBox = el('section', 'guide-section-box');
    purposeBox.append(el('h5', 'guide-sec-kicker', '1. Para que serve'), el('p', 'u-m-0', g.purpose));

    const ctrlBox = el('section', 'guide-section-box');
    ctrlBox.append(el('h5', 'guide-sec-kicker', '2. Controles & parâmetros-chave'));
    const ctrlList = el('ul', 'guide-ctrl-list');
    g.controls.forEach((c) => {
      const li = el('li', '');
      li.append(el('strong', '', `${c.name}: `), document.createTextNode(c.desc));
      ctrlList.appendChild(li);
    });
    ctrlBox.appendChild(ctrlList);

    const obsBox = el('section', 'guide-section-box');
    obsBox.append(el('h5', 'guide-sec-kicker', '3. O que observar & analisar cientificamente'));
    const obsList = el('ul', 'guide-observe-list');
    g.observe.forEach((o) => obsList.appendChild(el('li', '', o)));
    obsBox.appendChild(obsList);

    const expBox = el('section', 'guide-exp-box');
    expBox.append(el('h5', 'guide-sec-kicker', `4. ${g.experiment.title}`));
    const expSteps = el('ol', 'guide-steps-list');
    g.experiment.steps.forEach((s) => expSteps.appendChild(el('li', '', s)));
    const expActions = el('div', 'wb-compare-group u-mt-8');
    const runBtn = el('button', 'beta-btn-primary', g.experiment.actionLabel);
    runBtn.type = 'button';
    runBtn.addEventListener('click', () => runGuideExperiment(g.experiment.actionId));
    const tourBtn = el('button', 'beta-btn-secondary', 'Mini-Tour deste módulo');
    tourBtn.type = 'button';
    tourBtn.addEventListener('click', () => {
      dialog.close();
      if (onLaunchTour) onLaunchTour('module', g.id);
    });
    expActions.append(runBtn, tourBtn);
    expBox.append(expSteps, expActions);

    const twoCol = el('div', 'guide-mini-2col');
    twoCol.append(ctrlBox, obsBox);

    stage.append(purposeBox, twoCol, expBox);
  };

  const renderTourLauncher = (stage) => {
    renderContextBanner(stage, true);
    const head = el('div', 'guide-stage-head');
    head.append(
      el('div', 'card-kicker u-m-0', 'Piloto Automático · Spotlight & Cursor Simulado'),
      el('h4', 'guide-stage-title', 'Tour Guiado Interativo'),
      el('p', 'muted-text u-m-0', 'Acompanhe a aplicação funcionando ao vivo: o Tour move o cursor até cada controle, carrega sequências reais, executa mutações e explica o que observar cientificamente em cada etapa.')
    );
    stage.appendChild(head);

    const grid = el('div', 'guide-cards-grid');
    TOUR_TRACK_CATALOG.forEach((t) => {
      const card = el('article', 'guide-info-card is-ultra-card');
      const cHead = el('div', 'guide-info-card-head');
      cHead.append(el('strong', '', t.title), el('span', 'badge mono', t.badge));
      const ul = el('ul', 'guide-observe-list');
      t.highlights.forEach((h) => ul.appendChild(el('li', '', h)));
      const btn = el('button', 'beta-btn-primary', t.id === 'complete' ? 'Iniciar Tour Completo' : `Iniciar ${t.title.split('—')[0].trim()}`);
      btn.type = 'button';
      btn.dataset.tourLaunch = t.id;
      btn.addEventListener('click', () => {
        dialog.close();
        if (onLaunchTour) {
          onLaunchTour(t.id, contextModuleId);
        } else {
          runGuideExperiment('load_hbs');
        }
      });
      card.append(cHead, el('p', 'muted-text u-m-0', t.desc), ul, btn);
      grid.appendChild(card);
    });
    stage.appendChild(grid);
  };

  const renderAll = () => {
    renderNav();
    const pTour = $('guides-pane-tour');
    const pFull = $('guides-pane-full');
    const pMini = $('guides-pane-mini');
    if (pTour) pTour.hidden = activeView !== 'tour';
    if (pFull) pFull.hidden = activeView !== 'full';
    if (pMini) pMini.hidden = activeView !== 'mini';

    if (activeView === 'tour' && pTour) {
      pTour.textContent = '';
      renderTourLauncher(pTour);
      pTour.scrollTop = 0;
    } else if (activeView === 'mini' && $('guides-mini-stage')) {
      const st = $('guides-mini-stage');
      st.textContent = '';
      renderMiniGuide(st);
      st.scrollTop = 0;
    } else if ($('guides-full-stage')) {
      const st = $('guides-full-stage');
      st.textContent = '';
      renderFullGuide(st);
      st.scrollTop = 0;
    }
  };

  let mountPromise = null;
  const mountModal = async () => {
    if (mounted) return;
    if (mountPromise) return mountPromise;
    mountPromise = (async () => {
      await hydrateLazyHost?.(dialog);
      hydrateIcons(dialog);
      mounted = true;

    $('guides-close-btn')?.addEventListener('click', () => dialog.close());
    $('guides-done-btn')?.addEventListener('click', () => dialog.close());
    $('guides-shortcuts-btn')?.addEventListener('click', () => {
      dialog.close();
      onOpenShortcuts?.();
    });
    dialog.addEventListener('close', () => shelveHost?.(dialog));

    bindAccessibleTablist(dialog.querySelector('.guides-mode-tabs'), '[data-guide-tab]');
    dialog.querySelectorAll('[data-guide-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        activeView = b.dataset.guideTab;
        renderAll();
      });
    });
    dialog.querySelectorAll('[data-guide-ch]').forEach((b) => {
      b.addEventListener('click', () => {
        activeView = 'full';
        activeChapter = b.dataset.guideCh;
        renderAll();
      });
    });
    dialog.querySelectorAll('[data-guide-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        activeCat = b.dataset.guideCat;
        renderNav();
      });
    });
    $('guides-search-input')?.addEventListener('input', (e) => {
      searchQuery = e.target.value || '';
      renderNav();
    });
    })().catch((err) => { mountPromise = null; throw err; });
    return mountPromise;
  };

  const open = async (targetId = 'full') => {
    contextModuleId = detectCurrentContextId();
    unshelveHost?.(dialog);
    await mountModal();
    if (targetId === 'tour' || targetId === 'ultra') {
      activeView = 'tour';
    } else if (targetId && MODULE_MINI_GUIDES_MAP[targetId]) {
      activeView = 'mini';
      activeMiniId = targetId;
    } else {
      activeView = 'full';
      if (targetId && APP_COMPLETE_GUIDE.some((c) => c.id === targetId)) {
        activeChapter = targetId;
      }
    }
    renderAll();
    if (!dialog.open) dialog.showModal();
  };

  return {
    open,
    close: () => { if (dialog.open) dialog.close(); }
  };
}
