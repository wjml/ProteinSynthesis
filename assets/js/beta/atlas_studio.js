/**
 * assets/js/beta/atlas_studio.js
 * Controlador modular do Atlas Vivo (Capítulos 1 a 11, experimentos embutidos, Roda de Códons,
 * Glossário/Flashcards, Cheque Rápido, DUA Leitura em Voz Alta e navegação sequencial).
 */

import { FALLBACK_DISEASES, CODONS } from './bio.js';
import { getCodonTable } from '../shared/bioinformatics.js';
import { hydrateIcons } from './icons.js';
import { getPref, setPref, getJsonPrefArray } from './store.js';
import { bindTtsButton, cancelAllTts } from './a11y_tts.js';
import { shelveHost, unshelveHost } from './core/dom_shelf.js';
import { getGlobalViewMode, subscribeGlobalViewMode, mountViewModeSwitch } from './core/view_mode_3d.js';
import { CODON_64 } from './labs_extra.js';
import {
  renderDiseaseSvg,
  renderChargaffVisual,
  renderPurinePyrimidineSvg,
  renderSplicingDiagram,
  renderCodonWheel,
  renderAtlasCrisprSvg,
  renderAtlasMendelSvg,
  renderAtlasPopgenSvg,
  renderAtlasCytogenSvg,
  renderAtlasPedigreeSvg,
  renderCentralDogmaVisual,
  renderAtlasRegulationSvg,
  renderAtlasClinicalSvg
} from './visuals_atlas.js';
import {
  ATLAS_CHAPTER_ORDER,
  ATLAS_CHAPTER_META,
  renderChapterGlossary,
  createQuickCheckController
} from './atlas_extras.js';
import { $ } from './core/dom_utils.js';


const ATLAS_DISEASES = {
  sickle: {
    wtBtn: 'GAG (Normal · HbA)',
    mutBtn: 'GUG (Mutante · HbS)',
    wt: ["3'-CTC-5' → 5'-GAG-3'", 'Ácido Glutâmico (Glu · Polar Ácido)', 'Hemácia bicôncava flexível (Normal)', 'Glu possui índice de hidropatia -3.5 (hidrofílico), mantendo a superfície da β-globina solúvel.'],
    mut: ["3'-CAC-5' → 5'-GUG-3'", 'Valina (Val · Apolar Hidrofóbico)', 'Polimerização em desoxi-Hb (Foice)', 'Val possui índice +4.2 (hidrofóbico), criando ponto de adesão entre tetrâmeros.']
  },
  thalassemia: {
    wtBtn: 'UGG (Normal · Trp16)',
    mutBtn: 'UAG (Mutante · Trp16*)',
    wt: ["3'-ACC-5' → 5'-UGG-3'", 'Triptofano (Trp16 · Apolar)', 'Cadeia β-globina íntegra (146 aa)', 'No códon 16 do éxon 1 de HBB, UGG codifica Triptofano (Trp16; Trp15 na cadeia madura pós-Met1), permitindo a tradução completa até o stop fisiológico.'],
    mut: ["3'-ATC-5' → 5'-UAG-3'", 'STOP (Parada Prematura Âmbar)', 'Cadeia truncada (Beta-Talassemia · NMD)', 'Variante clínica real HBB c.47G>A (p.Trp16*): troca C>T na fita molde (nt 47) converte UGG→UAG e aciona degradação via NMD (>55 nt antes da última EJC).']
  },
  cftr: {
    wtBtn: 'UUU (Normal · Phe508)',
    mutBtn: 'ΔUUU (Mutante · ΔF508)',
    wt: ["3'-AAA-5' → 5'-UUU-3'", 'Fenilalanina (Phe508 · Apolar)', 'Canal CFTR dobrado na membrana', 'Transporte normal de íons Cl⁻ através do epitélio respiratório.'],
    mut: ["3'-del(AAA)-5' → ΔUUU", 'Deleção ΔF508 (In-frame)', 'Retenção no Retículo Endoplasmático', 'Perda in-frame de 3 nt remove Phe508, impedindo o dobramento correto do canal CFTR.']
  }
};

export function initAtlasStudio({
  getDiseases,
  getCurrentDna,
  loadSequenceInWorkbench,
  setMode,
  loadCodingDemo
}) {
  let currentAtlasCh = 'dogma';
  let atlas3dBridge = null;

  // Camada Raio-X do Atlas (Macro / Meso / Micro · Onda 3 · v156)
  let currentAtlasPeel = getPref('proteinSynthesis.atlasPeel', 'micro');
  const applyAtlasPeel = (mode = 'micro') => {
    const valid = ['macro', 'meso', 'micro'].includes(mode) ? mode : 'micro';
    currentAtlasPeel = valid;
    document.querySelector('.atlas-article')?.setAttribute('data-peel', valid);
    document.querySelectorAll('#atlas-peel-switch [data-peel-btn]').forEach((b) => {
      const isCur = b.dataset.peelBtn === valid;
      b.classList.toggle('active', isCur);
      b.setAttribute('aria-pressed', String(isCur));
    });
    setPref('proteinSynthesis.atlasPeel', valid);
    atlas3dBridge?.updateAtlas3dIfActive?.('diseases', {
      diseaseKey: $('atlas-disease-select')?.value || 'sickle',
      isMut: document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut',
      deoxy: hbsDeoxy,
      peel: currentAtlasPeel
    });
  };
  document.querySelectorAll('#atlas-peel-switch [data-peel-btn]').forEach((btn) => {
    btn.addEventListener('click', () => applyAtlasPeel(btn.dataset.peelBtn));
  });
  applyAtlasPeel(currentAtlasPeel);

  let hbsDeoxy = true;
  const renderAtlasDisease = () => {
    const dKey = $('atlas-disease-select')?.value || 'sickle';
    const dObj = ATLAS_DISEASES[dKey] || ATLAS_DISEASES.sickle;
    const isMut = document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut';
    const info = dObj[isMut ? 'mut' : 'wt'];
    if ($('atlas-allele-wt')) $('atlas-allele-wt').textContent = dObj.wtBtn;
    if ($('atlas-allele-mut')) $('atlas-allele-mut').textContent = dObj.mutBtn;
    const oxyBar = $('atlas-hbs-oxy-bar');
    if (oxyBar) oxyBar.hidden = !(dKey === 'sickle' && isMut);
    document.querySelectorAll('#atlas-hbs-oxy-bar [data-hbs-oxy]').forEach((b) => {
      const isCur = (b.dataset.hbsOxy === 'deoxy') === hbsDeoxy;
      b.classList.toggle('active', isCur);
      b.setAttribute('aria-pressed', String(isCur));
    });
    if ($('atlas-inline-codon')) $('atlas-inline-codon').textContent = info[0];
    if ($('atlas-inline-aa')) $('atlas-inline-aa').textContent = info[1];
    if ($('atlas-inline-pheno')) $('atlas-inline-pheno').textContent = info[2];
    if ($('atlas-inline-adv')) $('atlas-inline-adv').textContent = info[3];
    renderDiseaseSvg($('atlas-disease-svg'), dKey, isMut, { deoxy: hbsDeoxy });
    atlas3dBridge?.updateAtlas3dIfActive?.('diseases', { diseaseKey: dKey, isMut, deoxy: hbsDeoxy, peel: currentAtlasPeel });
  };
  $('atlas-disease-select')?.addEventListener('change', renderAtlasDisease);
  document.querySelectorAll('#atlas-hbs-oxy-bar [data-hbs-oxy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      hbsDeoxy = btn.dataset.hbsOxy === 'deoxy';
      renderAtlasDisease();
    });
  });
  document.querySelectorAll('.inline-allele-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.inline-allele-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderAtlasDisease();
    });
  });
  $('atlas-send-to-bench')?.addEventListener('click', () => {
    const dKey = $('atlas-disease-select')?.value || 'sickle';
    const isMut = document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut';
    const list = getDiseases?.() || [];
    const catalog = list.length ? list : FALLBACK_DISEASES;
    const found = catalog.find(d => d.id === dKey) || catalog[0];
    if (found) {
      loadSequenceInWorkbench({
        dna: isMut ? found.mutDna : found.wildDna,
        wildDna: found.wildDna,
        activeRef: found,
        customTitle: '',
        compareWt: true
      });
      document.querySelectorAll('#wb-ref-list .ref-item').forEach((el) => {
        el.classList.toggle('active', el.textContent.startsWith(found.gene) && el.textContent.includes(found.title));
      });
    }
    setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
  });
  renderAtlasDisease();

  // Progresso, Glossário, Cheque Rápido & Paginação Sequencial do Atlas (Cap. 1 -> 11)
  const visitedSet = new Set(getJsonPrefArray('proteinSynthesis.atlasVisited', ['dogma']));
  const solvedQuizSet = new Set(getJsonPrefArray('proteinSynthesis.atlasQuizDone', []));
  window.addEventListener('ps:progress-cleared', () => {
    visitedSet.clear();
    visitedSet.add('dogma');
    solvedQuizSet.clear();
  });
  const quickCheck = createQuickCheckController({
    solvedSet: solvedQuizSet,
    onSolved: (chSolved) => {
      solvedQuizSet.add(chSolved);
      setPref('proteinSynthesis.atlasQuizDone', JSON.stringify([...solvedQuizSet]));
    }
  });

  // Cap. 1: Dogma Central da Biologia Molecular (Fluxo Geral + Visão Celular + Atalhos aos 4 Simuladores)
  let dogmaView = 'flow';
  let dogmaStage = 'replication';
  let lastDogmaClick = { stage: '', ts: 0 };
  let lastDogmaOpenTs = 0;
  const openDogmaSimulator = async (st) => {
    const now = Date.now();
    if (now - lastDogmaOpenTs < 350) return;
    lastDogmaOpenTs = now;
    await setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
    if (!getCurrentDna?.()) await loadCodingDemo?.();
    if (st === 'transcription') $('wb-transcription-btn')?.click();
    else if (st === 'translation') $('wb-ribosome-btn')?.click();
    else if (st === 'folding') $('wb-protein-struct-btn')?.click();
    else {
      $('wb-replication-btn')?.click();
      if (st === 'reverse') {
        setTimeout(() => $('repl-euk-telomere')?.click(), 180);
      }
    }
  };
  const renderDogmaChapter = () => {
    $('dogma-view-flow')?.classList.toggle('active', dogmaView === 'flow');
    $('dogma-view-flow')?.setAttribute('aria-pressed', String(dogmaView === 'flow'));
    $('dogma-view-cell')?.classList.toggle('active', dogmaView === 'cell');
    $('dogma-view-cell')?.setAttribute('aria-pressed', String(dogmaView === 'cell'));
    $('dogma-view-prok')?.classList.toggle('active', dogmaView === 'prok');
    $('dogma-view-prok')?.setAttribute('aria-pressed', String(dogmaView === 'prok'));
    renderCentralDogmaVisual($('atlas-dogma-svg'), $('atlas-dogma-detail'), {
      view: dogmaView,
      activeStage: dogmaStage,
      onSelectStage: (st) => {
        const now = Date.now();
        const isDouble = lastDogmaClick.stage === st && (now - lastDogmaClick.ts) <= 450;
        lastDogmaClick = isDouble ? { stage: '', ts: 0 } : { stage: st, ts: now };
        dogmaStage = st;
        renderDogmaChapter();
        if (isDouble) openDogmaSimulator(st);
      },
      onOpenSim: openDogmaSimulator
    });
    const dogmaStageProgress = { replication: 14, transcription: 40, reverse: 42, translation: 74, folding: 95 };
    atlas3dBridge?.updateAtlas3dIfActive?.('dogma', {
      phaseIdx: dogmaStage === 'transcription' || dogmaStage === 'reverse' ? 1 : (dogmaStage === 'translation' ? 3 : (dogmaStage === 'folding' ? 4 : 0)),
      isEuk: dogmaView !== 'prok',
      showRt: dogmaStage === 'reverse',
      progress: dogmaStageProgress[dogmaStage] ?? 14
    });
  };
  $('dogma-view-flow')?.addEventListener('click', () => { dogmaView = 'flow'; renderDogmaChapter(); });
  $('dogma-view-cell')?.addEventListener('click', () => { dogmaView = 'cell'; renderDogmaChapter(); });
  $('dogma-view-prok')?.addEventListener('click', () => { dogmaView = 'prok'; renderDogmaChapter(); });
  renderDogmaChapter();

  let atlasChaptersReady = false;
  const syncAtlasChapterShelf = (activeCh) => {
    document.querySelectorAll('.atlas-article .atlas-chapter').forEach((el) => {
      const isCur = el.id === `atlas-ch-${activeCh}`;
      if (isCur) {
        unshelveHost(el);
        el.hidden = false;
      } else {
        el.hidden = true;
        if (atlasChaptersReady) shelveHost(el);
      }
    });
  };

  const renderPendingChapters = () => {
    const host = $('atlas-pending-chapters');
    if (!host) return;
    host.textContent = '';
    const pending = ATLAS_CHAPTER_ORDER.filter((c) => !visitedSet.has(c));
    if (!pending.length) {
      const done = document.createElement('div');
      done.className = 'atlas-pending-done mono';
      done.textContent = `Todos os ${ATLAS_CHAPTER_ORDER.length} capítulos lidos ✓`;
      host.appendChild(done);
      return;
    }
    const lbl = document.createElement('div');
    lbl.className = 'atlas-pending-label';
    lbl.textContent = 'Continuar leitura (pendentes):';
    host.appendChild(lbl);
    pending.slice(0, 3).forEach((chId) => {
      const chIdx = ATLAS_CHAPTER_ORDER.indexOf(chId) + 1;
      const tabBtn = document.querySelector(`#atlas-chapter-tabs [data-atlas-ch="${chId}"]`);
      const chTitle = tabBtn?.textContent?.trim() || `Cap. ${chIdx}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-mini atlas-pending-btn';
      btn.dataset.pendingCh = chId;
      btn.textContent = chTitle;
      btn.addEventListener('click', () => selectAtlasChapter(chId));
      host.appendChild(btn);
    });
  };

  let chargaffAnimated = true;
  let updateChargaffRef = null;
  let cytoPlaying = false;
  let syncCytoRef = null;
  let crisprPlaying = false;
  let syncCrisprRef = null;
  let syncAtlasChapter3dRef = null;

  const selectAtlasChapter = (ch) => {
    if (!ATLAS_CHAPTER_ORDER.includes(ch)) return;
    atlas3dBridge?.disposeAtlas3d?.();
    currentAtlasCh = ch;
    visitedSet.add(ch);
    setPref('proteinSynthesis.atlasVisited', JSON.stringify([...visitedSet]));
    setPref('proteinSynthesis.atlasLastChapter', ch);

    let activeTab = null;
    document.querySelectorAll('#atlas-chapter-tabs [data-atlas-ch]').forEach((b) => {
      const isCur = b.dataset.atlasCh === ch;
      if (isCur) activeTab = b;
      b.classList.toggle('active', isCur);
      b.setAttribute('aria-selected', isCur ? 'true' : 'false');
      b.setAttribute('tabindex', isCur ? '0' : '-1');
      if (b.dataset.atlasCh) b.setAttribute('aria-controls', `atlas-ch-${b.dataset.atlasCh}`);
      b.classList.toggle('is-visited', visitedSet.has(b.dataset.atlasCh));
    });
    activeTab?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

    cancelAllTts();

    syncAtlasChapterShelf(ch);
    syncAtlasChapter3dRef?.(ch);
    if (atlasChaptersReady && ch === 'dna' && chargaffAnimated) updateChargaffRef?.();
    if (atlasChaptersReady && ch === 'cytogen' && cytoPlaying) syncCytoRef?.();
    if (atlasChaptersReady && ch === 'crispr' && crisprPlaying) syncCrisprRef?.();

    const idx = ATLAS_CHAPTER_ORDER.indexOf(ch);
    const total = ATLAS_CHAPTER_ORDER.length;
    const isLast = idx === total - 1;
    const meta = ATLAS_CHAPTER_META[ch] || ATLAS_CHAPTER_META.dna;
    if ($('atlas-progress-label')) $('atlas-progress-label').textContent = `Capítulo ${idx + 1} de ${total} · ${visitedSet.size}/${total} lidos`;
    if ($('atlas-side-progress')) $('atlas-side-progress').textContent = `${visitedSet.size} / ${total} caps`;
    if ($('atlas-side-prog-fill')) $('atlas-side-prog-fill').style.width = `${Math.round((visitedSet.size / total) * 100)}%`;
    if ($('atlas-prev-btn')) $('atlas-prev-btn').disabled = idx === 0;
    if ($('atlas-rail-prev-btn')) $('atlas-rail-prev-btn').disabled = idx === 0;
    const nextBtn = $('atlas-next-btn');
    if (nextBtn) {
      nextBtn.disabled = false;
      nextBtn.dataset.action = isLast ? 'evaluation' : 'next';
      nextBtn.innerHTML = isLast
        ? 'Ir para Avaliação Completa <i class="fas fa-graduation-cap" aria-hidden="true"></i>'
        : 'Próximo Capítulo <i class="fas fa-arrow-right" aria-hidden="true"></i>';
      hydrateIcons(nextBtn);
    }
    const railNextBtn = $('atlas-rail-next-btn');
    if (railNextBtn) {
      railNextBtn.disabled = false;
      railNextBtn.dataset.action = isLast ? 'evaluation' : 'next';
      railNextBtn.innerHTML = isLast
        ? 'Avaliação <i class="fas fa-graduation-cap" aria-hidden="true"></i>'
        : 'Próximo <i class="fas fa-arrow-right" aria-hidden="true"></i>';
      hydrateIcons(railNextBtn);
    }
    if ($('notebook-ch-tag')) $('notebook-ch-tag').textContent = `Cap. ${idx + 1}`;
    if ($('notebook-prompt-hint')) $('notebook-prompt-hint').textContent = meta.hint;
    const peelSw = $('atlas-peel-switch');
    if (peelSw) peelSw.hidden = ch !== 'diseases';

    renderChapterGlossary(ch);
    quickCheck.renderForChapter(ch);
    renderPendingChapters();
    requestAnimationFrame(() => syncAtlasTabsArrows());
  };

  const tabsShell = $('atlas-tabs-shell');
  const tabsTrack = $('atlas-chapter-tabs');
  const tabsPrevBtn = $('atlas-tabs-prev');
  const tabsNextBtn = $('atlas-tabs-next');
  const syncAtlasTabsArrows = () => {
    if (!tabsTrack) return;
    const hasOverflow = tabsTrack.scrollWidth > tabsTrack.clientWidth + 4;
    const canPrev = hasOverflow && tabsTrack.scrollLeft > 4;
    const canNext = hasOverflow && (tabsTrack.scrollLeft + tabsTrack.clientWidth < tabsTrack.scrollWidth - 4);
    if (tabsPrevBtn) tabsPrevBtn.hidden = !canPrev;
    if (tabsNextBtn) tabsNextBtn.hidden = !canNext;
    tabsShell?.classList.toggle('has-left-fade', canPrev);
    tabsShell?.classList.toggle('has-right-fade', canNext);
  };
  tabsTrack?.addEventListener('scroll', syncAtlasTabsArrows, { passive: true });
  window.addEventListener('resize', syncAtlasTabsArrows);
  tabsPrevBtn?.addEventListener('click', () => tabsTrack?.scrollBy({ left: -220, behavior: 'smooth' }));
  tabsNextBtn?.addEventListener('click', () => tabsTrack?.scrollBy({ left: 220, behavior: 'smooth' }));
  requestAnimationFrame(syncAtlasTabsArrows);

  document.querySelectorAll('#atlas-chapter-tabs [data-atlas-ch]').forEach((btn, i, list) => {
    const isSel = btn.classList.contains('active') || btn.dataset.atlasCh === currentAtlasCh;
    btn.setAttribute('tabindex', isSel ? '0' : '-1');
    if (btn.dataset.atlasCh) btn.setAttribute('aria-controls', `atlas-ch-${btn.dataset.atlasCh}`);
    btn.addEventListener('click', () => selectAtlasChapter(btn.dataset.atlasCh));
    btn.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = list[(i + 1) % list.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = list[(i - 1 + list.length) % list.length];
      else if (e.key === 'Home') next = list[0];
      else if (e.key === 'End') next = list[list.length - 1];
      if (!next) return;
      e.preventDefault();
      selectAtlasChapter(next.dataset.atlasCh);
      next.focus();
    });
  });

  // DUA: Leitura em Voz Alta (SpeechSynthesis pt-BR) sincronizada com controlador global TTS
  bindTtsButton(
    $('atlas-tts-btn'),
    () => {
      const art = document.querySelector(`#atlas-ch-${currentAtlasCh}`);
      if (!art) return '';
      return [...art.querySelectorAll('h1, .atlas-lead, .concept-card:not([hidden])')]
        .filter(el => el.offsetParent !== null)
        .map(el => el.textContent.trim())
        .join('. ');
    },
    '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir Resumo'
  );
  const goPrevChapter = () => {
    const idx = ATLAS_CHAPTER_ORDER.indexOf(currentAtlasCh);
    if (idx > 0) selectAtlasChapter(ATLAS_CHAPTER_ORDER[idx - 1]);
  };
  const goNextChapter = (btn) => {
    if (btn?.dataset.action === 'evaluation') {
      setMode('evaluation');
      return;
    }
    const idx = ATLAS_CHAPTER_ORDER.indexOf(currentAtlasCh);
    if (idx < ATLAS_CHAPTER_ORDER.length - 1) selectAtlasChapter(ATLAS_CHAPTER_ORDER[idx + 1]);
  };
  $('atlas-prev-btn')?.addEventListener('click', goPrevChapter);
  $('atlas-rail-prev-btn')?.addEventListener('click', goPrevChapter);
  $('atlas-next-btn')?.addEventListener('click', () => goNextChapter($('atlas-next-btn')));
  $('atlas-rail-next-btn')?.addEventListener('click', () => goNextChapter($('atlas-rail-next-btn')));
  const hasDeepCh = new URLSearchParams(window.location.search).has('ch');
  const savedLastCh = getPref('proteinSynthesis.atlasLastChapter', '');
  selectAtlasChapter(!hasDeepCh && ATLAS_CHAPTER_ORDER.includes(savedLastCh) ? savedLastCh : 'dogma');

  // Cap. 2 -> Abrir animação da Replicação do DNA diretamente na Bancada Molecular
  $('atlas-open-repl-btn')?.addEventListener('click', async () => {
    await setMode?.('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
    if (!getCurrentDna?.()) {
      const list = getDiseases?.() || [];
      const demo = (list[0] || FALLBACK_DISEASES[0]).wildDna;
      await loadSequenceInWorkbench({ dna: demo, wildDna: demo });
    }
    $('wb-replication-btn')?.click();
  });

  // Capítulos 6 a 11 do Atlas Vivo (CRISPR animado 60fps, Mendel, PopGen HW, Citogenética, Regulação & Genômica Clínica)
  let crisprRepair = 'nhej';
  let crisprStage = 4;
  let crisprEditor = 'cas9';
  const getAtlasCrispr3dPayload = () => {
    const nuc = crisprEditor === 'cas12a' ? 'cas12a' : 'cas9';
    return {
      nuclease: nuc,
      baseEditor: crisprEditor === 'base' ? 'CBE' : null,
      repairMode: crisprRepair,
      stage: crisprStage,
      target: { pam: nuc === 'cas12a' ? 'TTTA' : 'TGG', strand: '+', nuclease: nuc },
      mismatches: []
    };
  };
  const syncCrispr = () => {
    const isBaseEd = crisprEditor === 'base';
    document.querySelectorAll('[data-atlas-crispr]').forEach((b) => {
      b.classList.toggle('active', !isBaseEd && b.dataset.atlasCrispr === crisprRepair);
      b.disabled = isBaseEd;
      b.title = isBaseEd ? 'Base Editing edita a base sem gerar quebra dupla (dispensa NHEJ/HDR)' : '';
    });
    document.querySelectorAll('[data-crispr-stage]').forEach(b => b.classList.toggle('active', Number(b.dataset.crisprStage) === crisprStage));
    document.querySelectorAll('[data-crispr-editor]').forEach(b => b.classList.toggle('active', b.dataset.crisprEditor === crisprEditor));
    const playBtn = $('atlas-crispr-play');
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', String(crisprPlaying));
      playBtn.classList.toggle('active', crisprPlaying);
      playBtn.innerHTML = crisprPlaying
        ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar Etapas'
        : '<i class="fas fa-play" aria-hidden="true"></i> Reproduzir Etapas';
      hydrateIcons(playBtn);
    }
    renderAtlasCrisprSvg($('atlas-crispr-svg'), crisprRepair, {
      stage: crisprStage,
      editor: crisprEditor,
      playing: crisprPlaying,
      onStageChange: (nextStg) => {
        crisprStage = nextStg;
        document.querySelectorAll('[data-crispr-stage]').forEach(b => b.classList.toggle('active', Number(b.dataset.crisprStage) === nextStg));
        atlas3dBridge?.updateAtlas3dIfActive?.('crispr', getAtlasCrispr3dPayload());
      },
      captionHost: $('atlas-crispr-caption')
    });
    atlas3dBridge?.updateAtlas3dIfActive?.('crispr', getAtlasCrispr3dPayload());
  };
  document.querySelectorAll('[data-atlas-crispr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      crisprRepair = btn.dataset.atlasCrispr || 'nhej';
      syncCrispr();
    });
  });
  document.querySelectorAll('[data-crispr-stage]').forEach((btn) => {
    btn.addEventListener('click', () => {
      crisprPlaying = false;
      crisprStage = Number(btn.dataset.crisprStage) || 4;
      syncCrispr();
    });
  });
  document.querySelectorAll('[data-crispr-editor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      crisprEditor = btn.dataset.crisprEditor || 'cas9';
      syncCrispr();
    });
  });
  $('atlas-crispr-play')?.addEventListener('click', () => {
    crisprPlaying = !crisprPlaying;
    syncCrispr();
  });
  syncCrisprRef = syncCrispr;
  syncCrispr();

  const updateAtlasMendel = () => renderAtlasMendelSvg($('atlas-mendel-svg'), $('atlas-mendel-select')?.value || 'complete');
  $('atlas-mendel-select')?.addEventListener('change', updateAtlasMendel);
  updateAtlasMendel();

  const updateAtlasPopgen = () => {
    const pVal = Number($('atlas-hw-p')?.value || 0.5);
    const sVal = Number($('atlas-hw-s')?.value || 0);
    if ($('atlas-hw-p-val')) $('atlas-hw-p-val').textContent = pVal.toFixed(2);
    if ($('atlas-hw-s-val')) $('atlas-hw-s-val').textContent = sVal.toFixed(2);
    renderAtlasPopgenSvg($('atlas-popgen-svg'), pVal, sVal, $('atlas-popgen-summary'), {
      onPickP: (nextP) => {
        const pSlider = $('atlas-hw-p');
        if (!pSlider) return;
        const snapped = Math.min(0.95, Math.max(0.05, Math.round(nextP * 20) / 20));
        pSlider.value = snapped.toFixed(2);
        updateAtlasPopgen();
      }
    });
  };
  $('atlas-hw-p')?.addEventListener('input', updateAtlasPopgen);
  $('atlas-hw-s')?.addEventListener('input', updateAtlasPopgen);
  document.querySelectorAll('#atlas-hw-presets [data-hw-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#atlas-hw-presets [data-hw-preset]').forEach(b => b.classList.toggle('active', b === btn));
      const key = btn.dataset.hwPreset;
      if (key === 'rare') {
        if ($('atlas-hw-p')) $('atlas-hw-p').value = '0.95';
        if ($('atlas-hw-s')) $('atlas-hw-s').value = '0';
      } else if (key === 'selection') {
        if ($('atlas-hw-p')) $('atlas-hw-p').value = '0.50';
        if ($('atlas-hw-s')) $('atlas-hw-s').value = '0.60';
      } else {
        if ($('atlas-hw-p')) $('atlas-hw-p').value = '0.50';
        if ($('atlas-hw-s')) $('atlas-hw-s').value = '0';
      }
      updateAtlasPopgen();
    });
  });
  updateAtlasPopgen();

  let cytoMode = 'normal';
  let cytoPhase = 'meiosis2';
  const getAtlasCyto3dPayload = () => {
    const mode = cytoMode === 'philadelphia' ? 'philadelphia' : (cytoMode === 'robertsonian' ? 'robertsonian' : (cytoMode === 'mitosis' ? 'mitosis' : 'meiosis'));
    const nondisjunction = (cytoMode === 'm1' || cytoMode === 'ndj1') ? 'm1' : ((cytoMode === 'm2' || cytoMode === 'ndj2') ? 'm2' : false);
    return { mode, phase: cytoPhase, nondisjunction };
  };
  const syncCyto = () => {
    document.querySelectorAll('[data-atlas-cyto]').forEach(b => b.classList.toggle('active', b.dataset.atlasCyto === cytoMode));
    document.querySelectorAll('[data-cyto-phase]').forEach((b) => {
      b.classList.toggle('active', b.dataset.cytoPhase === cytoPhase);
      if (b.dataset.cytoPhase === 'meiosis2') {
        b.textContent = cytoMode === 'mitosis' ? 'Células-Filhas (2n)' : 'Meiose II / Gametas';
      }
    });
    const playBtn = $('atlas-cyto-play');
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', String(cytoPlaying));
      playBtn.classList.toggle('active', cytoPlaying);
      playBtn.innerHTML = cytoPlaying
        ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar'
        : '<i class="fas fa-play" aria-hidden="true"></i> Animar Fases';
      hydrateIcons(playBtn);
    }
    renderAtlasCytogenSvg($('atlas-cytogen-svg'), cytoMode, {
      phase: cytoPhase,
      playing: cytoPlaying,
      onPhaseChange: (nextPhase) => {
        cytoPhase = nextPhase;
        document.querySelectorAll('[data-cyto-phase]').forEach(b => b.classList.toggle('active', b.dataset.cytoPhase === nextPhase));
        atlas3dBridge?.updateAtlas3dIfActive?.('cytogen', getAtlasCyto3dPayload());
      },
      captionHost: $('atlas-cyto-caption')
    });
    atlas3dBridge?.updateAtlas3dIfActive?.('cytogen', getAtlasCyto3dPayload());
  };
  document.querySelectorAll('[data-atlas-cyto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cytoMode = btn.dataset.atlasCyto || 'normal';
      syncCyto();
    });
  });
  document.querySelectorAll('[data-cyto-phase]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cytoPlaying = false;
      cytoPhase = btn.dataset.cytoPhase || 'meiosis2';
      syncCyto();
    });
  });
  $('atlas-cyto-play')?.addEventListener('click', () => {
    cytoPlaying = !cytoPlaying;
    syncCyto();
  });
  syncCytoRef = syncCyto;
  syncCyto();

  // Cap. 10: Mini-Estúdio de Regulação, Epigenética (Imprinting 15q) & NMD
  let atlasRegTab = 'lac';
  const syncAtlasReg = () => {
    document.querySelectorAll('#atlas-reg-tabs [data-atlas-reg]').forEach(b => b.classList.toggle('active', b.dataset.atlasReg === atlasRegTab));
    if ($('atlas-reg-lac-opts')) $('atlas-reg-lac-opts').hidden = atlasRegTab !== 'lac';
    if ($('atlas-reg-chr-opts')) $('atlas-reg-chr-opts').hidden = atlasRegTab !== 'chromatin';
    if ($('atlas-reg-trp-opts')) $('atlas-reg-trp-opts').hidden = atlasRegTab !== 'trp';
    if ($('atlas-reg-parp-opts')) $('atlas-reg-parp-opts').hidden = atlasRegTab !== 'parp';
    if ($('atlas-reg-imp-opts')) $('atlas-reg-imp-opts').hidden = atlasRegTab !== 'imprinting';
    renderAtlasRegulationSvg($('atlas-reg-svg'), {
      tab: atlasRegTab,
      lactose: Boolean($('atlas-lac-lactose')?.checked),
      glucose: Boolean($('atlas-lac-glucose')?.checked),
      acetylated: Boolean($('atlas-chrom-acet')?.checked),
      ptcBeforeEjc: Boolean($('atlas-nmd-ptc')?.checked),
      trpHigh: Boolean($('atlas-trp-high')?.checked),
      brcaMut: Boolean($('atlas-parp-brca')?.checked),
      parpInhib: Boolean($('atlas-parp-drug')?.checked),
      imprintOrigin: $('atlas-imp-maternal')?.checked ? 'maternal' : 'paternal',
      captionHost: $('atlas-reg-caption')
    });
    const isAcet = Boolean($('atlas-chrom-acet')?.checked);
    const lactose = Boolean($('atlas-lac-lactose')?.checked);
    const glucose = Boolean($('atlas-lac-glucose')?.checked);
    atlas3dBridge?.updateAtlas3dIfActive?.('regulation', {
      atlasRegTab,
      repressorBound: !lactose,
      capActive: !glucose,
      levelPct: lactose ? (!glucose ? 100 : 12) : 0,
      trpHigh: Boolean($('atlas-trp-high')?.checked),
      brcaMut: Boolean($('atlas-parp-brca')?.checked),
      parpInhib: Boolean($('atlas-parp-drug')?.checked),
      meth: isAcet ? 15 : 85,
      acet: isAcet ? 85 : 15,
      opennessPct: isAcet ? 82 : 22,
      impKey: atlasRegTab === 'imprinting' ? ($('atlas-imp-maternal')?.checked ? 'angelman' : 'prader_willi') : 'normal_15q'
    });
  };
  document.querySelectorAll('#atlas-reg-tabs [data-atlas-reg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      atlasRegTab = btn.dataset.atlasReg || 'lac';
      syncAtlasReg();
    });
  });
  ['atlas-lac-lactose', 'atlas-lac-glucose', 'atlas-chrom-acet', 'atlas-nmd-ptc', 'atlas-trp-high', 'atlas-parp-brca', 'atlas-parp-drug', 'atlas-imp-maternal'].forEach((id) => {
    $(id)?.addEventListener('change', syncAtlasReg);
  });
  syncAtlasReg();

  // Cap. 11: Pipeline Clínico Interativo
  let clinCase = 'hbs';
  const syncAtlasClinical = () => {
    document.querySelectorAll('#atlas-clin-cases [data-clin-case]').forEach(b => b.classList.toggle('active', b.dataset.clinCase === clinCase));
    renderAtlasClinicalSvg($('atlas-clin-svg'), clinCase, $('atlas-clin-caption'));
  };
  document.querySelectorAll('#atlas-clin-cases [data-clin-case]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clinCase = btn.dataset.clinCase || 'hbs';
      syncAtlasClinical();
    });
  });
  syncAtlasClinical();

  const updateAtlasPedigree = () => {
    renderAtlasPedigreeSvg($('atlas-pedigree-svg'), $('atlas-pedigree-desc'), $('atlas-pedigree-select')?.value || 'AR', {
      showGenotypes: Boolean($('atlas-pedigree-geno')?.checked ?? true),
      consang: Boolean($('atlas-pedigree-consang')?.checked)
    });
  };
  $('atlas-pedigree-select')?.addEventListener('change', updateAtlasPedigree);
  $('atlas-pedigree-geno')?.addEventListener('change', updateAtlasPedigree);
  $('atlas-pedigree-consang')?.addEventListener('change', updateAtlasPedigree);
  updateAtlasPedigree();

  document.querySelectorAll('[data-open-lab]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetLab = btn.dataset.openLab;
      const mSel = targetLab === 'mendel' ? $('atlas-mendel-select')?.value : null;
      const curLayer = document.body?.getAttribute('data-layer') || 'intermediate';
      const needsAdv = targetLab === 'regulation' || targetLab === 'clinical' || mSel === 'epistasis';
      const needsInter = mSel === 'dihybrid' || mSel === 'abo';
      if (curLayer === 'basic' && (needsAdv || needsInter)) {
        const nextLayer = needsAdv ? 'advanced' : 'intermediate';
        document.querySelector(`#beta-layer-switch [data-layer="${nextLayer}"]`)?.click();
      }
      await setMode('workbench');
      document.querySelector(`#beta-lab-switcher [data-lab="${targetLab}"]`)?.click();
      const applySub = () => {
        if (targetLab === 'regulation') {
          const subMap = { lac: 'operon', trp: 'operon', parp: 'repair', chromatin: 'epigenetics', imprinting: 'epigenetics' };
          const sub = subMap[atlasRegTab];
          const el = sub ? document.querySelector(`#reg-mode-tabs [data-reg-tab="${sub}"]`) : null;
          if (!el) return false;
          el.click();
          return true;
        }
        if (targetLab === 'clinical') {
          const subMap = { cyp2c19: 'pgx', fmr1: 'repeats', artifact: 'ngs', hbs: 'ngs', brca1: 'ngs', tp53: 'ngs' };
          const sub = subMap[clinCase];
          const el = sub ? document.querySelector(`#clin-mode-tabs [data-clin-tab="${sub}"]`) : null;
          if (!el) return false;
          el.click();
          return true;
        }
        if (targetLab === 'crispr') {
          const nuc = $('crispr-nuclease');
          if (!nuc) return false;
          if (crisprEditor === 'cas9' || crisprEditor === 'cas12a') {
            nuc.value = crisprEditor;
            nuc.dispatchEvent(new Event('change', { bubbles: true }));
          }
          return true;
        }
        if (targetLab === 'mendel') {
          const mendelMap = { dihybrid: 'di', abo: 'abo', epistasis: 'epistasis' };
          const mTab = mendelMap[mSel] || null;
          if (!mTab) return true;
          const el = document.querySelector(`#mendel-mode-tabs [data-mendel-tab="${mTab}"]`);
          if (!el) return false;
          el.click();
          return true;
        }
        if (targetLab === 'pedigree') {
          const pPat = $('atlas-pedigree-select')?.value;
          const pSel = $('pedigree-pattern-select');
          if (!pSel) return false;
          if (pPat) { pSel.value = pPat; pSel.dispatchEvent(new Event('change', { bubbles: true })); }
          return true;
        }
        return true;
      };
      let tries = 0;
      const poll = () => {
        if (applySub() || ++tries >= 20) return;
        requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    });
  });

  // Cap. 2: Regra de Chargaff + B-DNA 3D + Comparador Purina/Pirimidina
  let activeDnaForm = 'B';
  window.addEventListener('ps:atlas-dna-form', (ev) => {
    if (['B', 'A', 'Z'].includes(ev?.detail?.form)) activeDnaForm = ev.detail.form;
  });
  const updateChargaff = () => {
    const a = Number($('chargaff-a')?.value || 28);
    if ($('chargaff-a-val')) $('chargaff-a-val').textContent = `${a}%`;
    const t = a;
    const gc = (100 - 2 * a) / 2;
    const out = $('chargaff-output');
    if (out) {
      out.textContent = '';
      [['A', `${a}%`], ['T', `${t}%`], ['C', `${gc}%`], ['G', `${gc}%`]].forEach(([k, v]) => {
        const tile = document.createElement('div');
        tile.className = 'metric-tile';
        tile.innerHTML = `<span>${k}</span><strong class="mono">${v}</strong>`;
        out.appendChild(tile);
      });
    }
    renderChargaffVisual($('chargaff-bar'), $('chargaff-helix-svg'), a, { animated: chargaffAnimated });
    atlas3dBridge?.updateAtlas3dIfActive?.('dna', { pctA: a, form: activeDnaForm, animated: chargaffAnimated });
  };
  $('chargaff-a')?.addEventListener('input', updateChargaff);
  $('chargaff-anim-toggle')?.addEventListener('click', () => {
    chargaffAnimated = !chargaffAnimated;
    const tog = $('chargaff-anim-toggle');
    const helixHost = $('chargaff-helix-svg');
    if (chargaffAnimated && helixHost && !helixHost._isLoopAlive?.()) {
      updateChargaff();
    } else {
      helixHost?._setPaused?.(!chargaffAnimated);
      atlas3dBridge?.updateAtlas3dIfActive?.('dna', { pctA: Number($('chargaff-a')?.value || 28), form: activeDnaForm, animated: chargaffAnimated });
    }
    if (tog) {
      tog.classList.toggle('active', chargaffAnimated);
      tog.setAttribute('aria-pressed', String(chargaffAnimated));
      tog.innerHTML = chargaffAnimated
        ? '<i class="fas fa-pause" aria-hidden="true"></i> Pausar Hélice'
        : '<i class="fas fa-play" aria-hidden="true"></i> Animar Hélice';
      hydrateIcons(tog);
    }
  });
  document.querySelectorAll('#chargaff-pair-tabs [data-pair]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#chargaff-pair-tabs [data-pair]').forEach(b => b.classList.toggle('active', b === btn));
      renderPurinePyrimidineSvg($('chargaff-pair-svg'), btn.dataset.pair, $('chargaff-pair-caption'));
    });
  });
  renderPurinePyrimidineSvg($('chargaff-pair-svg'), 'AT', $('chargaff-pair-caption'));
  updateChargaffRef = updateChargaff;
  updateChargaff();

  // Cap. 3: Splicing (3 Etapas) & Splicing Alternativo
  let spliceStep = 3;
  const getAtlasRna3dPayload = () => {
    const spliced = Boolean($('atlas-splicing-toggle')?.checked);
    const stepMap = { 1: 3, 2: 5.8, 3: 10 };
    return {
      org: 'euk',
      step: spliced ? (stepMap[spliceStep] ?? 10) : 3,
      phases: { cap5: 2, spliceInit: 4, spliceLariat: 6, polyA: 8, done: 10 },
      altSplice: spliced && Boolean($('atlas-splicing-alt')?.checked),
      rnaLen: 24
    };
  };
  const updateSplicing = () => {
    const spliced = Boolean($('atlas-splicing-toggle')?.checked);
    const skipExon2 = spliced && Boolean($('atlas-splicing-alt')?.checked);
    if ($('atlas-splicing-alt')) $('atlas-splicing-alt').disabled = !spliced;
    document.querySelectorAll('#atlas-splice-steps [data-splice-step]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.spliceStep) === spliceStep);
    });
    renderSplicingDiagram($('atlas-splicing-diagram'), { spliced, skipExon2, step: spliceStep });
    atlas3dBridge?.updateAtlas3dIfActive?.('rna', getAtlasRna3dPayload());
    const view = $('atlas-splicing-view');
    if (view) {
      const isBasic = document.body?.getAttribute('data-layer') === 'basic';
      if (spliceStep === 1 || !spliced) {
        view.textContent = "Pré-RNAm: 5'-[Éxon 1: AUG GUG]--[Íntron 1]--[Éxon 2: CAC CUG]--[Íntron 2]--[Éxon 3: GAG UAA]-3'";
      } else if (spliceStep === 2) {
        view.textContent = isBasic
          ? (skipExon2
            ? 'Recorte Alternativo: os íntrons e o Éxon 2 são dobrados em laço para sair da receita'
            : 'Recorte de Íntrons: os trechos não codificantes formam um laço para serem removidos')
          : (skipExon2
            ? "Intermediário Lariat (ΔÉxon 2): ataque 2'-OH inclui Íntrons 1–2 + Éxon 2 no laço excisado"
            : "Intermediário Lariat: ataque 2'-OH da Adenina (A) fecha ligação 2'-5' + cauda 3'-AG");
      } else if (skipExon2) {
        view.textContent = isBasic
          ? "RNAm Alternativo (sem Éxon 2): 5'-[Éxon 1: AUG GUG]-[Éxon 3: GAG UAA]-3' (3 aa)"
          : "Isoforma Alternativa (ΔÉxon 2): 5'-[Éxon 1: AUG GUG]-[Éxon 3: GAG UAA]-3' (3 aa · +EJC)";
      } else {
        view.textContent = isBasic
          ? "RNAm Maduro: 5'-[Éxon 1: AUG GUG]-[Éxon 2: CAC CUG]-[Éxon 3: GAG UAA]-3' (5 aa)"
          : "RNAm Maduro: 5'-[Éxon 1: AUG GUG]-[Éxon 2: CAC CUG]-[Éxon 3: GAG UAA]-3' (5 aa · +EJC)";
      }
    }
  };
  $('atlas-splicing-toggle')?.addEventListener('change', () => {
    spliceStep = $('atlas-splicing-toggle')?.checked ? 3 : 1;
    updateSplicing();
  });
  $('atlas-splicing-alt')?.addEventListener('change', () => {
    updateSplicing();
  });
  let spliceLoop = null;
  document.querySelectorAll('#atlas-splice-steps [data-splice-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      spliceLoop?.pause();
      spliceStep = Number(btn.dataset.spliceStep) || 3;
      if ($('atlas-splicing-toggle')) $('atlas-splicing-toggle').checked = spliceStep >= 2;
      updateSplicing();
    });
  });
  $('atlas-splice-play-btn')?.addEventListener('click', () => {
    import('./core/explorable_runtime.js').then(({ createSimLoop, prefersReducedMotion }) => {
      if (spliceLoop?.isPlaying()) { spliceLoop.pause(); return; }
      if (prefersReducedMotion()) {
        spliceStep = (spliceStep % 3) + 1;
        if ($('atlas-splicing-toggle')) $('atlas-splicing-toggle').checked = spliceStep >= 2;
        updateSplicing();
        return;
      }
      spliceStep = 1;
      if ($('atlas-splicing-toggle')) $('atlas-splicing-toggle').checked = false;
      updateSplicing();
      let acc = 0;
      spliceLoop?.destroy();
      spliceLoop = createSimLoop({
        onStep: (dt) => {
          acc += dt;
          if (acc >= 1.15) {
            acc = 0;
            spliceStep = spliceStep >= 3 ? 1 : spliceStep + 1;
            if ($('atlas-splicing-toggle')) $('atlas-splicing-toggle').checked = spliceStep >= 2;
            updateSplicing();
          }
          return true;
        }
      });
      spliceLoop.play();
    }).catch(() => {});
  });
  $('atlas-splicing-send-btn')?.addEventListener('click', async () => {
    const spliced = Boolean($('atlas-splicing-toggle')?.checked) && spliceStep >= 2;
    const skipExon2 = spliced && Boolean($('atlas-splicing-alt')?.checked);
    // Fita molde autêntica: Éxon 1 (TACCAC) + Íntron 10 nt (CATATTCATC → RNAm 5'-GUAUAAGUAG-3' com GU, PTC UAA, branchpoint A, AG e frameshift) + Éxon 2 (GTGGAC) + Éxon 3 (CTCATT)
    const dna = !spliced
      ? 'TACCACCATATTCATCGTGGACCTCATT'
      : (skipExon2 ? 'TACCACCTCATT' : 'TACCACGTGGACCTCATT');
    await setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
    await loadSequenceInWorkbench({
      dna,
      wildDna: 'TACCACGTGGACCTCATT',
      activeRef: null,
      customTitle: !spliced
        ? 'Pré-RNAm com Retenção Intrônica (GU·A·AG → PTC UAA)'
        : (skipExon2 ? 'Isoforma Splicing Alternativo (ΔÉxon 2)' : 'RNAm Maduro (Éxons 1–3)')
    });
  });
  updateSplicing();

  // Cap. 4: Roda de Códons SVG & Matriz 64 Códons (100% sincronizada com NCBI #1 e Mitocondrial #2)
  const sendCodonToBench = async (codon) => {
    const codeKey = $('atlas-codon-code')?.value || 'standard';
    const table = getCodonTable(codeKey) || CODONS;
    const info = table[codon] || CODONS[codon];
    const rnaToDna = { A: 'T', U: 'A', C: 'G', G: 'C' };
    const dnaTrip = codon.split('').map(x => rnaToDna[x]).join('');
    const isStopCodon = info?.abbr === 'STOP';
    const dna = codon === 'AUG' ? 'TACAAAGGG' : (isStopCodon ? `TACCTG${dnaTrip}` : `TAC${dnaTrip}`);
    await setMode('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
    const wbCodeSel = $('wb-genetic-code');
    if (wbCodeSel && wbCodeSel.value !== codeKey) {
      wbCodeSel.value = codeKey;
    }
    await loadSequenceInWorkbench({
      dna,
      wildDna: dna,
      activeRef: null,
      geneticCode: codeKey,
      customTitle: `Códon ${codon} (${info?.abbr || CODON_64[codon] || ''}${codeKey === 'mito_vert' ? ' · mtDNA #2' : ''})`
    });
  };

  const syncCodonMatrixHighlight = (selectedCodon, info) => {
    if (info?.prefix && !selectedCodon) {
      document.querySelectorAll('#atlas-codon-quickgrid .codon-64-btn').forEach((btn) => {
        btn.classList.remove('is-active', 'is-synonym');
        btn.classList.toggle('is-prefix', Boolean(btn.dataset.codon?.startsWith(info.prefix)));
      });
      return;
    }
    const abbr = String(info?.abbr || '').replace('*', '').toUpperCase();
    document.querySelectorAll('#atlas-codon-quickgrid .codon-64-btn').forEach((btn) => {
      const c = btn.dataset.codon;
      btn.classList.remove('is-prefix');
      btn.classList.toggle('is-active', c === selectedCodon);
      btn.classList.toggle('is-synonym', Boolean(abbr && c !== selectedCodon && btn.dataset.aa === abbr));
    });
  };

  let wheelCtrl = renderCodonWheel($('atlas-codon-wheel-svg'), $('atlas-codon-detail'), sendCodonToBench, syncCodonMatrixHighlight, {
    geneticCode: $('atlas-codon-code')?.value || 'standard'
  });

  const codonGrid = $('atlas-codon-quickgrid');
  if (codonGrid) {
    let lockedCodon = 'AUG';
    const MITO_REASSIGNED = new Set(['UGA', 'AUA', 'AGA', 'AGG']);
    const codonClassCss = (type = '', aaTxt = '') => {
      if (aaTxt === 'STOP' || type === 'Término') return 'codon-cls-stop';
      if (type.includes('Ácido')) return 'codon-cls-acid';
      if (type.includes('Básico')) return 'codon-cls-basic';
      if (type.includes('Polar')) return 'codon-cls-polar';
      return 'codon-cls-apolar';
    };
    const renderCodonQuickGrid = (codeKey = 'standard') => {
      const table = getCodonTable(codeKey);
      const isMito = codeKey === 'mito_vert';
      const noteEl = $('atlas-codon-code-note');
      if (noteEl) {
        noteEl.textContent = isMito
          ? 'mtDNA #2: UGA→Trp · AUA→Met · AGA/AGG→STOP'
          : 'UGA=STOP · AUA=Ile · AGA/AGG=Arg';
      }
      wheelCtrl = renderCodonWheel($('atlas-codon-wheel-svg'), $('atlas-codon-detail'), sendCodonToBench, syncCodonMatrixHighlight, { geneticCode: codeKey });
      codonGrid.textContent = '';
      Object.entries(CODON_64).forEach(([codon, stdAa]) => {
        const info = table[codon] || CODONS[codon];
        const aaLabel = info?.abbr === 'STOP' ? 'STOP' : (info?.abbr ? info.abbr[0] + info.abbr.slice(1).toLowerCase() : stdAa);
        const b = document.createElement('button');
        b.type = 'button';
        const chemCls = codonClassCss(info?.type || '', aaLabel);
        const mitoMark = isMito && MITO_REASSIGNED.has(codon) ? ' is-mito-reassigned' : '';
        b.className = `codon-64-btn ${chemCls}${mitoMark}`;
        b.dataset.codon = codon;
        b.dataset.aa = aaLabel.replace('*', '').toUpperCase();
        b.textContent = `${codon} · ${aaLabel}`;
        if (mitoMark) b.title = `Códon reatribuído no Código Mitocondrial (#2): ${codon} → ${aaLabel}`;
        b.addEventListener('mouseenter', () => wheelCtrl?.selectCodon(codon));
        b.addEventListener('focus', () => wheelCtrl?.selectCodon(codon));
        b.addEventListener('click', () => {
          lockedCodon = codon;
          wheelCtrl?.selectCodon(codon);
        });
        b.addEventListener('dblclick', () => sendCodonToBench(codon));
        codonGrid.appendChild(b);
      });
      wheelCtrl?.selectCodon(lockedCodon);
    };
    renderCodonQuickGrid($('atlas-codon-code')?.value || 'standard');
    $('atlas-codon-code')?.addEventListener('change', (e) => renderCodonQuickGrid(e.target.value));
    codonGrid.addEventListener('mouseleave', () => wheelCtrl?.selectCodon(lockedCodon));
  }

  // Re-renderiza o capítulo ativo do Atlas e o Cheque Rápido quando a camada pedagógica muda
  window.addEventListener('beta:settings-changed', (ev) => {
    if (!ev?.detail || !('layer' in ev.detail)) return;
    if (ev.detail.layer === 'basic') {
      if ($('atlas-splicing-alt')) $('atlas-splicing-alt').checked = false;
      if ($('atlas-hw-s')) $('atlas-hw-s').value = '0';
    }
    if (currentAtlasCh === 'dogma') renderDogmaChapter();
    else if (currentAtlasCh === 'dna') {
      updateChargaff();
      const activePair = document.querySelector('#chargaff-pair-tabs [data-pair].active')?.dataset.pair || 'AT';
      renderPurinePyrimidineSvg($('chargaff-pair-svg'), activePair, $('chargaff-pair-caption'));
    } else if (currentAtlasCh === 'rna') updateSplicing();
    else if (currentAtlasCh === 'diseases') renderAtlasDisease();
    else if (currentAtlasCh === 'crispr') syncCrispr();
    else if (currentAtlasCh === 'mendel') updateAtlasMendel();
    else if (currentAtlasCh === 'popgen') updateAtlasPopgen();
    else if (currentAtlasCh === 'cytogen') { syncCyto(); updateAtlasPedigree(); }
    else if (currentAtlasCh === 'regulation') syncAtlasReg();
    else if (currentAtlasCh === 'clinical') syncAtlasClinical();
    quickCheck.renderForChapter(currentAtlasCh);
  });

  $('atlas-side-srs-btn')?.addEventListener('click', () => {
    const stage = $('atlas-flashcard-stage');
    if (stage?.hidden) {
      $('atlas-flashcard-toggle')?.click();
    }
    const target = stage && !stage.hidden ? stage : ($('atlas-glossary-box') || stage);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.querySelector('button')?.focus?.({ preventScroll: true });
    }
  });
  $('atlas-side-wb-btn')?.addEventListener('click', async () => {
    await setMode?.('workbench');
    document.querySelector('#beta-lab-switcher [data-lab="molecular"]')?.click();
  });

  // Palcos "Explorar em 3D" sob demanda nos 7 capítulos moleculares do Atlas (v163–v178)
  const mountAtlas3dTriggers = () => {
    const specs = [
      { ch: 'dogma', hostId: 'atlas-dogma-svg', getPayload: () => ({ phaseIdx: dogmaStage === 'transcription' || dogmaStage === 'reverse' ? 1 : (dogmaStage === 'translation' ? 3 : (dogmaStage === 'folding' ? 4 : 0)), isEuk: dogmaView !== 'prok', showRt: dogmaStage === 'reverse', progress: ({ replication: 14, transcription: 40, reverse: 42, translation: 74, folding: 95 }[dogmaStage] ?? 14) }) },
      { ch: 'dna', hostId: 'chargaff-helix-svg', getPayload: () => ({ pctA: Number($('chargaff-a')?.value || 28), form: activeDnaForm, animated: chargaffAnimated }) },
      { ch: 'rna', hostId: 'atlas-splicing-diagram', getPayload: getAtlasRna3dPayload },
      { ch: 'diseases', hostId: 'atlas-disease-svg', getPayload: () => ({ diseaseKey: $('atlas-disease-select')?.value || 'sickle', isMut: document.querySelector('.inline-allele-btn.active')?.dataset.allele === 'mut', deoxy: hbsDeoxy, peel: currentAtlasPeel }) },
      { ch: 'crispr', hostId: 'atlas-crispr-svg', getPayload: getAtlasCrispr3dPayload },
      { ch: 'cytogen', hostId: 'atlas-cytogen-svg', getPayload: getAtlasCyto3dPayload },
      { ch: 'regulation', hostId: 'atlas-reg-svg', getPayload: () => {
        const isAcet = Boolean($('atlas-chrom-acet')?.checked);
        const lactose = Boolean($('atlas-lac-lactose')?.checked);
        const glucose = Boolean($('atlas-lac-glucose')?.checked);
        return {
          atlasRegTab,
          repressorBound: !lactose,
          capActive: !glucose,
          levelPct: lactose ? (!glucose ? 100 : 12) : 0,
          trpHigh: Boolean($('atlas-trp-high')?.checked),
          brcaMut: Boolean($('atlas-parp-brca')?.checked),
          parpInhib: Boolean($('atlas-parp-drug')?.checked),
          meth: isAcet ? 15 : 85,
          acet: isAcet ? 85 : 15,
          opennessPct: isAcet ? 82 : 22,
          impKey: atlasRegTab === 'imprinting' ? ($('atlas-imp-maternal')?.checked ? 'angelman' : 'prader_willi') : 'normal_15q'
        };
      } }
    ];
    const atlas3dEntries = new Map();
    const applyAtlasMode = async (ch, mode, { persist = true, animate = true } = {}) => {
      const ent = atlas3dEntries.get(ch);
      if (!ent) return;
      if (!atlas3dBridge) atlas3dBridge = await import('./three/atlas_3d_bridge.js');
      await atlas3dBridge.setAtlas3dMode({
        chapterId: ch,
        mode,
        viewBtn: ent.btn,
        stage3dEl: ent.stageEl,
        hideEl: ent.host,
        payload: ent.getPayload(),
        persist,
        animate
      });
    };
    specs.forEach(({ ch, hostId, getPayload }) => {
      const host = $(hostId);
      if (!host || $(`atlas-3d-btn-${ch}`)) return;
      const bar = document.createElement('div');
      bar.className = 'wb-compare-group u-mb-6';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `atlas-3d-btn-${ch}`;
      btn.className = 'beta-btn-mini prot-view-3d-btn atlas-view-3d-btn';
      btn.setAttribute('aria-pressed', 'false');
      btn.title = '3D';
      btn.innerHTML = '<i class="fas fa-cubes" aria-hidden="true"></i> <span>3D</span>';
      bar.appendChild(btn);
      hydrateIcons(bar);
      host.insertAdjacentElement('beforebegin', bar);
      const stageEl = document.createElement('div');
      stageEl.id = `atlas-3d-stage-${ch}`;
      stageEl.className = 'three-stage-host u-mb-10';
      stageEl.hidden = true;
      host.insertAdjacentElement('afterend', stageEl);
      const sw = mountViewModeSwitch(btn, {
        initialMode: getGlobalViewMode(),
        onSelect: (m) => { applyAtlasMode(ch, m, { persist: true, animate: true }); }
      });
      atlas3dEntries.set(ch, { btn, stageEl, host, getPayload, sw });
    });
    syncAtlasChapter3dRef = (ch) => {
      const gm = getGlobalViewMode();
      atlas3dEntries.forEach((e) => e.sw?.sync(gm));
      if (atlasChaptersReady && gm !== '2d' && atlas3dEntries.has(ch) && !$('view-atlas')?.hidden) {
        applyAtlasMode(ch, gm, { persist: false, animate: false });
      }
    };
    subscribeGlobalViewMode(({ mode, sourceId }) => {
      atlas3dEntries.forEach((e) => e.sw?.sync(mode));
      if (sourceId && sourceId.startsWith('atlas-3d-')) return;
      if (!$('view-atlas')?.hidden && atlas3dEntries.has(currentAtlasCh)) {
        applyAtlasMode(currentAtlasCh, mode, { persist: false, animate: true });
      }
    });
  };
  mountAtlas3dTriggers();

  // Após todos os listeners dos 11 capítulos estarem vinculados, guarda os 10 inativos na prateleira (<2500 nós DOM)
  atlasChaptersReady = true;
  syncAtlasChapterShelf(currentAtlasCh);
  syncAtlasChapter3dRef?.(currentAtlasCh);

  return {
    selectAtlasChapter,
    getCurrentChapter: () => currentAtlasCh,
    getSolvedQuizSet: () => solvedQuizSet
  };
}
