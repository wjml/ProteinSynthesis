/**
 * assets/js/beta/ribosome_studio.js
 * Estúdio de Tradução (Ribossomo 70S/80S), Composição Química SVG e Modal Estrutural 2D dos Aminoácidos.
 */

import { hydrateIcons } from './icons.js';
import { CODONS, getCodonTable, GENETIC_CODES } from './bio.js';
import { createStudioTransport } from './studio_transport.js';
import { notifyMissionDone } from './workbench/missions_engine.js';
import { getPref, setPref } from './store.js';
import { isReducedMotion, shuffleCheckpointOptions } from './core/dom_utils.js';
import { getGlobalViewMode, mountViewModeSwitch } from './core/view_mode_3d.js';
import { exportSvgAsPng, exportSvgAsFile } from './core/svg_export.js';
import { playCodonChime } from './audio_synth.js';
import {
  RIBO_MODELS,
  getReleaseFactorFor,
  analyzeWobblePair,
  buildRibosomePopoverInfo,
  RIBO_CHECKPOINTS,
  getCheckpointsForLayer
} from './dogma_engine.js';
import {
  AA_DETAILS,
  anticodonFor,
  classColorForType,
  renderCompositionChart,
  openAaDialog
} from './ribosome_aa_meta.js';
import { createRibosomeSceneRenderer } from './ribosome_renderer.js';

export {
  AA_DETAILS,
  anticodonFor,
  classColorForType,
  renderCompositionChart,
  openAaDialog
};

export function initRibosomeController({ getContext, onLoadDemo, onOpenStructure, bindOpenBtn = true }) {
  const dialog = document.getElementById('ribosome-dialog');
  const openBtn = document.getElementById('wb-ribosome-btn');
  if (!dialog || !openBtn) return;

  const openStructBtn = document.getElementById('ribo-open-struct-btn');
  const codonRefBtn = document.getElementById('ribo-codon-ref-btn');
  const codonRefPanel = document.getElementById('ribo-codon-ref-panel');

  const emptyBox = document.getElementById('ribo-empty-box');
  const demoBtn = document.getElementById('ribo-load-demo-btn');
  const stage = document.getElementById('ribo-stage');
  const kickerEl = document.getElementById('ribo-kicker');
  const orgEukBtn = document.getElementById('ribo-org-euk');
  const orgProkBtn = document.getElementById('ribo-org-prok');
  const gameToggle = document.getElementById('ribo-game-toggle');
  const gameBar = document.getElementById('ribo-game-bar');
  const gamePromptEl = document.getElementById('ribo-game-prompt');
  const gameScoreEl = document.getElementById('ribo-game-score');
  const gameOptsEl = document.getElementById('ribo-game-opts');
  const gameFbEl = document.getElementById('ribo-game-fb');
  const polysomeToggle = document.getElementById('ribo-polysome-toggle');
  const hudStepEl = document.getElementById('ribo-hud-step');
  const hudCodeEl = document.getElementById('ribo-hud-code');
  const hudWobbleEl = document.getElementById('ribo-hud-wobble');
  const hudFactorEl = document.getElementById('ribo-hud-factor');
  const svgEl = document.getElementById('ribo-scene-svg');
  const svgWrap = document.getElementById('ribo-svg-wrap');
  const popEl = document.getElementById('ribo-mol-popover');
  const popTitleEl = document.getElementById('ribo-pop-title');
  const popDirEl = document.getElementById('ribo-pop-dir');
  const popBodyEl = document.getElementById('ribo-pop-body');
  const popCloseBtn = document.getElementById('ribo-pop-close');
  const codonsTrack = document.getElementById('ribo-codons');
  const chainHost = document.getElementById('ribo-chain');
  const siteE = document.getElementById('ribo-site-e');
  const siteP = document.getElementById('ribo-site-p');
  const siteA = document.getElementById('ribo-site-a');
  const frameBadge = document.getElementById('ribo-frame-badge');
  const statusEl = document.getElementById('ribo-status');
  const scrubber = document.getElementById('ribo-scrubber');
  const scrubberLabel = document.getElementById('ribo-scrubber-label');
  const playBtn = document.getElementById('ribo-play-btn');
  const backBtn = document.getElementById('ribo-back-btn');
  const stepBtn = document.getElementById('ribo-step-btn');
  const resetBtn = document.getElementById('ribo-reset-btn');
  const challengeBtn = document.getElementById('ribo-challenge-btn');
  const cpCard = document.getElementById('ribo-cp-card');
  const cpCloseBtn = document.getElementById('ribo-cp-close');
  const cpQEl = document.getElementById('ribo-cp-q');
  const cpOptsEl = document.getElementById('ribo-cp-opts');
  const cpFbEl = document.getElementById('ribo-cp-fb');
  const speedSel = document.getElementById('ribo-speed');
  const closeBtn = document.getElementById('ribo-close-btn');

  const ribo = {
    steps: [],
    idx: 0,
    playing: false,
    timers: new Set(),
    raf: 0,
    rejectRaf: 0,
    rejectAnim: null,
    prevAa: null,
    org: 'euk',
    polysome: false,
    gameMode: false,
    gameChoices: [],
    gameRejected: new Set(),
    gameHits: 0,
    gameTotal: 0,
    gameStreak: 0,
    cpIdx: 0,
    cpHits: 0,
    cpTotal: 0,
    subPhase: 0,
    subState: 'idle',
    animTarget: '',
    animStepIdx: -1
  };

  const getModel = () => RIBO_MODELS[ribo.org] || RIBO_MODELS.euk;

  const clearTimers = () => {
    ribo.timers.forEach(clearTimeout);
    ribo.timers.clear();
    if (ribo.raf) {
      cancelAnimationFrame(ribo.raf);
      ribo.raf = 0;
    }
    if (ribo.rejectRaf) {
      cancelAnimationFrame(ribo.rejectRaf);
      ribo.rejectRaf = 0;
    }
    ribo.rejectAnim = null;
    ribo.animTarget = '';
  };

  const addTimer = (fn, ms) => {
    const id = setTimeout(() => {
      ribo.timers.delete(id);
      fn();
    }, ms);
    ribo.timers.add(id);
    return id;
  };

  const closePopover = () => {
    if (popEl) popEl.hidden = true;
  };

  const openPopover = (kind, ctx = {}) => {
    if (!popEl) return;
    const info = buildRibosomePopoverInfo(kind, ribo.org, ctx);
    if (popTitleEl) popTitleEl.textContent = info.title;
    if (popDirEl) popDirEl.textContent = info.dir;
    if (popBodyEl) popBodyEl.textContent = info.body;
    popEl.hidden = false;
  };

  const setPlayUI = (playing) => {
    ribo.playing = playing;
    if (!playBtn) return;
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
    playBtn.title = playing ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)';
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i>'
      : '<i class="fas fa-play" aria-hidden="true"></i>';
    hydrateIcons(playBtn);
  };

  const syncOrgUI = () => {
    const m = getModel();
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (kickerEl) {
      kickerEl.textContent = isBasic
        ? 'Ribossomo · Leitura do RNAm em trincas (códons) → Montagem da proteína'
        : m.kicker;
    }
    if (orgEukBtn) {
      orgEukBtn.classList.toggle('active', ribo.org === 'euk');
      orgEukBtn.setAttribute('aria-pressed', String(ribo.org === 'euk'));
    }
    if (orgProkBtn) {
      orgProkBtn.classList.toggle('active', ribo.org === 'prok');
      orgProkBtn.setAttribute('aria-pressed', String(ribo.org === 'prok'));
    }
  };

  const buildStepsFromContext = () => {
    const { analysis, orfMeta, overrideMrna, overrideLabel } = getContext();
    const activeCode = document.getElementById('wb-genetic-code')?.value || 'standard';
    const codonMap = getCodonTable(activeCode) || CODONS;
    const startSet = GENETIC_CODES[activeCode]?.starts || new Set(['AUG']);
    const findStartIdx = (seq) => {
      const aug = seq.indexOf('AUG');
      if (aug !== -1) return aug;
      for (let i = 0; i + 2 < seq.length; i++) {
        if (startSet.has(seq.slice(i, i + 3))) return i;
      }
      return -1;
    };
    if (overrideMrna) {
      const augIdx = findStartIdx(overrideMrna);
      if (augIdx === -1) return { label: overrideLabel || "Isoforma (5'→3')", steps: [] };
      const steps = [];
      for (let i = augIdx; i + 2 < overrideMrna.length; i += 3) {
        const codon = overrideMrna.slice(i, i + 3);
        const info = codonMap[codon];
        if (!info) continue;
        if (info.abbr === 'STOP') {
          steps.push({ kind: 'stop', codon, aa: null });
          break;
        }
        const initInfo = (steps.length === 0 && startSet.has(codon) && codonMap.AUG) ? { ...codonMap.AUG } : info;
        steps.push({ kind: steps.length === 0 ? 'start' : 'sense', codon, aa: { codon, ...initInfo, position: steps.length + 1 } });
      }
      return { label: overrideLabel || "Isoforma Splicing (5'→3')", steps };
    }
    if (!analysis || !analysis.mrna) return { label: '', steps: [] };

    if (orfMeta && orfMeta.hasOrf) {
      const steps = orfMeta.protein.map(aa => ({
        kind: aa.abbr === 'MET' && aa.position === 1 ? 'start' : 'sense',
        codon: aa.codon,
        aa
      }));
      if (orfMeta.hasStop && orfMeta.mrna.length >= 3) {
        steps.push({ kind: 'stop', codon: orfMeta.mrna.slice(-3), aa: null });
      }
      return { label: `Quadro ${orfMeta.frame} (${orfMeta.isReverse ? 'Reverso' : 'Direto'})`, steps };
    }

    const mrna = analysis.mrna;
    const augIdx = findStartIdx(mrna);
    if (augIdx === -1) return { label: "Tradução (5'→3')", steps: [] };

    const steps = [];
    for (let i = augIdx; i + 2 < mrna.length; i += 3) {
      const codon = mrna.slice(i, i + 3);
      const info = codonMap[codon];
      if (!info) continue;
      if (info.abbr === 'STOP') {
        steps.push({ kind: 'stop', codon, aa: null });
        break;
      }
      const initInfo = (steps.length === 0 && startSet.has(codon) && codonMap.AUG) ? { ...codonMap.AUG } : info;
      steps.push({ kind: steps.length === 0 ? 'start' : 'sense', codon, aa: { codon, ...initInfo, position: steps.length + 1 } });
    }
    const frameNum = (augIdx % 3) + 1;
    return { label: `Quadro +${frameNum} (5'→3')`, steps };
  };

  const hasCanonicalStop = () => ribo.steps.some(s => s.kind === 'stop');

  const aaLabelForStep = (step, stepIndex) => {
    if (!step || step.kind === 'stop') return '';
    if (ribo.org === 'prok' && stepIndex === 0 && step.kind === 'start') return 'fMet';
    return step.aa?.abbr || '';
  };

  const getCompletionStatusText = () => {
    notifyMissionDone('ribo_translate');
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (hasCanonicalStop()) {
      return isBasic
        ? 'Tradução concluída! O códon de parada liberou a cadeia de aminoácidos (proteína) completa.'
        : 'Tradução concluída — códon STOP reconhecido, cadeia polipeptídica liberada e subunidades dissociadas!';
    }
    if (isBasic) {
      return 'Fim do fragmento sem códon STOP: o ribossomo estagna na ponta 3′ (não há liberação canônica sem STOP).';
    }
    return ribo.org === 'prok'
      ? 'Fim do fragmento sem códon STOP (mRNA truncado): ribossomo 70S estagna na ponta 3′ (em bactérias, tmRNA/SmpB resgata via trans-tradução).'
      : 'Fim do fragmento sem códon STOP (Non-Stop Decay · NSD): sem eRF1, o ribossomo 80S estagna na ponta 3′ e Dom34/Hbs1–exossomo recicla o transcrito.';
  };

  const riboRenderer = createRibosomeSceneRenderer({
    svgEl, hudCodeEl, siteE, siteP, siteA, ribo, getModel, hasCanonicalStop, aaLabelForStep
  });
  let ribo3dCtrl = null;
  const getRibo3dPayload = (stepIdx = ribo.idx, subPhase = 1, opts = {}) => ({
    org: ribo.org,
    polysome: ribo.polysome,
    stepIdx,
    subPhase,
    steps: ribo.steps,
    rejectAnim: ribo.rejectAnim,
    hasStop: hasCanonicalStop(),
    done: Boolean(opts?.done || stepIdx >= ribo.steps.length),
    protein: ribo.steps.slice(0, Math.max(0, stepIdx)).filter((s) => s.kind !== 'stop').map((s) => s.aa)
  });
  const ensureRibo3dCtrl = async () => {
    if (ribo3dCtrl) return ribo3dCtrl;
    const [{ createToggleable3dController }, { createMolMaterialBank }, { buildRibosome3dScene, getRibosome3dTopologyKey, updateRibosome3dState, updateRibosome3dFrame }] = await Promise.all([
      import('./three/mol_stage_3d.js'),
      import('./three/mol_materials_3d.js'),
      import('./three/scene_ribosome_3d.js')
    ]);
    ribo3dCtrl = createToggleable3dController({
      viewBtn: document.getElementById('ribo-view-3d-btn'),
      stage3dEl: document.getElementById('ribo-stage-3d'),
      hideEl: svgEl,
      prefix: 'ribo-3d',
      ariaLabel: 'Ribossomo 3D interativo (arraste para girar, rolagem para zoom)',
      statusEl,
      buildScene: buildRibosome3dScene,
      getTopologyKey: getRibosome3dTopologyKey,
      updateState: updateRibosome3dState,
      onFrame: updateRibosome3dFrame,
      onPick: (meta) => {
        const kindMap = {
          trna_e: 'siteE',
          trna_p: 'siteP',
          trna_a: 'siteA',
          eftu: 'factor',
          large: 'largeSub',
          small: 'smallSub',
          ptc: 'ptc'
        };
        const mapped = kindMap[meta?.kind] || meta?.kind;
        if (mapped && typeof openPopover === 'function') openPopover(mapped);
        if (statusEl && meta?.label) statusEl.textContent = meta.label;
      },
      createMatBank: createMolMaterialBank
    });
    return ribo3dCtrl;
  };
  const riboViewSwitch = mountViewModeSwitch(document.getElementById('ribo-view-3d-btn'), {
    initialMode: getGlobalViewMode(),
    onSelect: async (m) => {
      if (!ribo.steps.length) return;
      const ctrl = await ensureRibo3dCtrl();
      ctrl?.setMode(m, getRibo3dPayload(ribo.idx, 1), { persist: true, animate: true });
    }
  });
  const renderRibosomeSvg = (stepIdx, subPhase = 1, opts = {}) => {
    riboRenderer.render(stepIdx, subPhase, opts);
    if (ribo3dCtrl?.is3dActive()) ribo3dCtrl.render(getRibo3dPayload(stepIdx, subPhase, opts));
  };

  // Micro-jogo interativo "Desafio tRNA 2.0": cliques no SVG ou barra + rebote físico de rejeição estérica
  const triggerTrnaReject = (ch) => {
    if (isReducedMotion()) return;
    if (ribo.rejectRaf) cancelAnimationFrame(ribo.rejectRaf);
    const startT = performance.now();
    const dur = 480;
    const stepReject = (now) => {
      const frac = Math.min(1, (now - startT) / dur);
      ribo.rejectAnim = { aa: ch.aa, anti: ch.anti, t: frac };
      renderRibosomeSvg(ribo.idx, 0, { idle: true });
      if (frac < 1) {
        ribo.rejectRaf = requestAnimationFrame(stepReject);
      } else {
        ribo.rejectRaf = 0;
        ribo.rejectAnim = null;
        renderRibosomeSvg(ribo.idx, 0, { idle: true });
      }
    };
    ribo.rejectRaf = requestAnimationFrame(stepReject);
  };

  const handleTrnaChoice = (choiceIdx) => {
    const ch = ribo.gameChoices[choiceIdx];
    const st = ribo.steps[ribo.idx];
    if (!ch || !st || ribo.gameRejected.has(ch.anti)) return;
    const targetCodon = st.codon;
    const btns = gameOptsEl?.querySelectorAll('button') || [];
    const btn = btns[choiceIdx];
    ribo.gameTotal++;
    if (ch.ok) {
      ribo.gameHits++;
      ribo.gameStreak++;
      const prevBest = Number(getPref('proteinSynthesis.trnaBestStreak', '0')) || 0;
      if (ribo.gameStreak > prevBest) {
        setPref('proteinSynthesis.trnaBestStreak', String(ribo.gameStreak));
      }
      btn?.classList.add('is-correct');
      notifyMissionDone('ribo_translate');
      if (gameFbEl) {
        gameFbEl.textContent = `✓ Pareamento Watson-Crick exato! 5'-${targetCodon}-3' ↔ 3'-${ch.anti}-5' (${ch.aa}) acopla no ribossomo.`;
        gameFbEl.hidden = false;
      }
      btns.forEach(b => { b.disabled = true; });
      if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak}`;
      executeStep(false);
    } else {
      ribo.gameStreak = 0;
      ribo.gameRejected.add(ch.anti);
      if (btn) {
        btn.classList.add('is-wrong');
        btn.disabled = true;
      }
      if (gameFbEl) {
        const isBasicGame = document.body?.getAttribute('data-layer') === 'basic';
        gameFbEl.textContent = isBasicGame
          ? `✗ Rejeitado pelo Ribossomo: 3'-${ch.anti}-5' não encaixa com 5'-${targetCodon}-3'. Tente outro tRNA!`
          : `✗ Rejeitado pelo Centro Decodificador (eEF1A/EF-Tu): 3'-${ch.anti}-5' não pareia com 5'-${targetCodon}-3'. Tente outro tRNA!`;
        gameFbEl.hidden = false;
      }
      if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak}`;
      triggerTrnaReject(ch);
    }
  };

  const renderTrnaGameBar = () => {
    if (!gameBar || !gameOptsEl) return;
    if (!ribo.gameMode || ribo.idx >= ribo.steps.length) {
      ribo.gameChoices = [];
      ribo.gameRejected.clear();
      gameBar.hidden = true;
      return;
    }
    const st = ribo.steps[ribo.idx];
    if (!st || st.kind === 'stop') {
      ribo.gameChoices = [];
      ribo.gameRejected.clear();
      gameBar.hidden = true;
      return;
    }
    const activeCode = document.getElementById('wb-genetic-code')?.value || 'standard';
    const codonMap = getCodonTable(activeCode) || CODONS;
    const targetCodon = st.codon;
    const correctAnti = anticodonFor(targetCodon);
    const allSenseCodons = Object.keys(codonMap).filter(c => codonMap[c].abbr !== 'STOP' && anticodonFor(c) !== correctAnti);
    const diffCount = (a, b) => (a[0] !== b[0] ? 1 : 0) + (a[1] !== b[1] ? 1 : 0) + (a[2] !== b[2] ? 1 : 0);
    const nearCognates = allSenseCodons.filter(c => diffCount(c, targetCodon) === 1 && c[2] === targetCodon[2] && codonMap[c].abbr !== st.aa.abbr);
    const d1Codon = nearCognates.length
      ? nearCognates[(ribo.idx * 5 + 1) % nearCognates.length]
      : allSenseCodons[(ribo.idx * 7 + 3) % allSenseCodons.length];
    const nonCognates = allSenseCodons.filter(c => diffCount(c, targetCodon) >= 2 && c !== d1Codon);
    const d2Codon = nonCognates.length
      ? nonCognates[(ribo.idx * 11 + 3) % nonCognates.length]
      : allSenseCodons[(ribo.idx * 13 + 11) % allSenseCodons.length];
    const choices = [
      { anti: correctAnti, aa: st.aa.abbr, ok: true, kind: 'cognato' },
      { anti: anticodonFor(d1Codon), aa: codonMap[d1Codon].abbr, ok: false, kind: 'quase-cognato' },
      { anti: anticodonFor(d2Codon), aa: codonMap[d2Codon].abbr, ok: false, kind: 'não-cognato' }
    ];
    const rot = (ribo.idx + targetCodon.charCodeAt(0)) % 3;
    const ordered = choices.slice(rot).concat(choices.slice(0, rot));
    ribo.gameChoices = ordered;
    ribo.gameRejected.clear();

    if (gamePromptEl) {
      gamePromptEl.textContent = ribo.idx === 0
        ? `Iniciação · Códon 5'-${targetCodon}-3' no Sítio P — clique ou arraste o tRNA iniciador cognato (3'→5'):`
        : `Decodificação · Códon 5'-${targetCodon}-3' no Sítio A — clique ou arraste o aminoacil-tRNA cognato (3'→5'):`;
    }
    const bestStreak = Math.max(ribo.gameStreak, Number(getPref('proteinSynthesis.trnaBestStreak', '0')) || 0);
    if (gameScoreEl) gameScoreEl.textContent = `Acertos: ${ribo.gameHits} / ${ribo.gameTotal} · Combo ×${ribo.gameStreak} (Recorde ×${bestStreak})`;
    if (gameFbEl) gameFbEl.hidden = true;
    gameOptsEl.textContent = '';

    ordered.forEach((ch, choiceIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-secondary ribo-game-opt mono';
      btn.dataset.trnaChoiceIdx = String(choiceIdx);
      btn.draggable = true;
      const keyBadge = document.createElement('span');
      keyBadge.className = 'eval-opt-key mono';
      keyBadge.setAttribute('aria-hidden', 'true');
      keyBadge.textContent = String(choiceIdx + 1);
      const txtSpan = document.createElement('span');
      txtSpan.textContent = `tRNA-${ch.aa} (3'-${ch.anti}-5')`;
      btn.append(keyBadge, txtSpan);
      btn.addEventListener('click', () => handleTrnaChoice(choiceIdx));
      btn.addEventListener('dragstart', (ev) => {
        ev.dataTransfer?.setData('text/plain', String(choiceIdx));
        svgEl?.classList.add('is-trna-drop-ready');
      });
      btn.addEventListener('dragend', () => svgEl?.classList.remove('is-trna-drop-ready'));
      gameOptsEl.appendChild(btn);
    });
    if (svgEl && svgEl.dataset.trnaDropBound !== '1') {
      svgEl.dataset.trnaDropBound = '1';
      svgEl.addEventListener('dragover', (ev) => {
        if (ribo.gameMode) ev.preventDefault();
      });
      svgEl.addEventListener('drop', (ev) => {
        if (!ribo.gameMode) return;
        ev.preventDefault();
        svgEl.classList.remove('is-trna-drop-ready');
        const idx = Number(ev.dataTransfer?.getData('text/plain'));
        if (Number.isInteger(idx) && idx >= 0) handleTrnaChoice(idx);
      });
    }
    gameBar.hidden = false;
  };

  const syncScrubberAndHud = (currentIdx) => {
    const m = getModel();
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    const total = ribo.steps.length;
    if (scrubber) {
      scrubber.max = String(total);
      scrubber.value = String(Math.min(total, Math.max(0, currentIdx)));
    }
    if (scrubberLabel) scrubberLabel.textContent = `Passo ${Math.min(total, currentIdx)} / ${total}`;
    if (hudStepEl) hudStepEl.textContent = `Códon: ${Math.min(total, currentIdx)} / ${total}`;
    const st = ribo.steps[Math.min(Math.max(0, currentIdx), Math.max(0, total - 1))];
    if (hudWobbleEl) {
      if (!st || st.kind === 'stop') {
        hudWobbleEl.textContent = st?.kind === 'stop' ? 'Wobble: STOP (sem tRNA)' : 'Wobble: —';
      } else {
        const activeCode = document.getElementById('wb-genetic-code')?.value || 'standard';
        const w = analyzeWobblePair(st.codon, anticodonFor(st.codon), activeCode);
        hudWobbleEl.textContent = w.badge;
        hudWobbleEl.title = w.note;
      }
    }
    if (hudFactorEl) {
      if (currentIdx === 0) hudFactorEl.textContent = `Iniciação: ${m.initTrna}`;
      else if (st?.kind === 'stop') hudFactorEl.textContent = `Liberação: ${getReleaseFactorFor(st.codon, ribo.org)}`;
      else hudFactorEl.textContent = `Alongamento: ${m.efDecode} / ${m.efTransloc}`;
    }
    if (codonRefPanel && codonRefPanel.dataset.built === '1') {
      const curCodon = st?.codon || '';
      codonRefPanel.querySelectorAll('.codon-cell').forEach((cell) => {
        cell.classList.toggle('is-active-codon', cell.dataset.codon === curCodon);
      });
    }
  };

  const ensureCodonRefTable = () => {
    const activeCode = document.getElementById('wb-genetic-code')?.value || 'standard';
    if (!codonRefPanel || (codonRefPanel.dataset.built === '1' && codonRefPanel.dataset.code === activeCode)) return;
    const codonMap = getCodonTable(activeCode) || CODONS;
    codonRefPanel.textContent = '';
    const bases = ['U', 'C', 'A', 'G'];
    const grid = document.createElement('div');
    grid.className = 'ribo-codon-grid';
    bases.forEach((b1) => {
      const col = document.createElement('div');
      col.className = 'ribo-codon-col';
      const head = document.createElement('div');
      head.className = 'ribo-codon-col-head mono';
      head.textContent = `1ª Base: ${b1}`;
      col.appendChild(head);
      bases.forEach((b2) => {
        bases.forEach((b3) => {
          const cdn = `${b1}${b2}${b3}`;
          const info = codonMap[cdn];
          const cell = document.createElement('span');
          cell.className = `codon-cell mono${cdn === 'AUG' ? ' is-start' : ''}${info?.abbr === 'STOP' ? ' is-stop' : ''}`;
          cell.dataset.codon = cdn;
          cell.title = `${cdn}: ${info?.name || info?.abbr || ''}`;
          cell.textContent = `${cdn} → ${info?.abbr === 'STOP' ? 'STOP' : (info?.abbr || '?')}`;
          col.appendChild(cell);
        });
      });
      grid.appendChild(col);
    });
    codonRefPanel.appendChild(grid);
    codonRefPanel.dataset.built = '1';
    codonRefPanel.dataset.code = activeCode;
  };

  const rebuildChainUpTo = (count) => {
    if (!chainHost) return;
    chainHost.textContent = '';
    ribo.prevAa = null;
    for (let k = 0; k < count; k++) {
      const st = ribo.steps[k];
      if (!st || st.kind === 'stop') continue;
      const aaClr = classColorForType(st.aa.type);
      const bead = document.createElement('span');
      bead.className = 'ribo-chain-aa mono';
      bead.style.borderColor = aaClr;
      bead.style.setProperty('--aa-bead', aaClr);
      bead.title = `${st.aa.name} (${st.codon})`;
      bead.textContent = aaLabelForStep(st, k);
      chainHost.appendChild(bead);
      ribo.prevAa = st.aa;
    }
    const inlineEl = document.getElementById('ribo-chain-inline');
    if (inlineEl) {
      const labels = Array.from(chainHost.querySelectorAll('.ribo-chain-aa')).map(el => el.textContent);
      inlineEl.textContent = labels.length ? `· ${labels.slice(0, 6).join(' → ')}${labels.length > 6 ? ' …' : ''}` : '';
    }
  };

  const jumpToStep = (targetIdx, customStatus = '') => {
    clearTimers();
    setPlayUI(false);
    const total = ribo.steps.length;
    const clamped = Math.max(0, Math.min(total, targetIdx));
    ribo.idx = clamped;
    ribo.subState = 'idle';
    rebuildChainUpTo(clamped);
    if (backBtn) backBtn.disabled = ribo.idx <= 0;

    const pills = codonsTrack?.querySelectorAll('.ribo-codon-pill') || [];
    pills.forEach((p, idx) => {
      p.classList.toggle('is-done', idx < ribo.idx);
      p.classList.toggle('is-current', idx === ribo.idx);
      p.classList.toggle('is-next', idx === ribo.idx + 1);
    });

    const cur = ribo.steps[ribo.idx];
    const prev = ribo.idx > 0 ? ribo.steps[ribo.idx - 1] : null;
    const isAtInit = ribo.idx === 0 && cur?.codon === 'AUG';
    const prevLabel = prev && prev.kind !== 'stop' ? aaLabelForStep(prev, ribo.idx - 1) : '';
    if (siteE) siteE.textContent = ribo.idx > 1 && ribo.steps[ribo.idx - 2]?.aa ? `E · Sai tRNA (${aaLabelForStep(ribo.steps[ribo.idx - 2], ribo.idx - 2)})` : 'E · Vazio';
    if (siteP) siteP.textContent = isAtInit ? `P · ${cur.codon} (iniciação)` : (prevLabel ? `P · ${prevLabel}-peptidil` : 'P · Vazio');
    if (siteA) siteA.textContent = isAtInit ? 'A · Livre' : (cur ? `A · ${cur.codon}` : 'A · Vazio');

    syncScrubberAndHud(ribo.idx);
    renderTrnaGameBar();
    renderRibosomeSvg(ribo.idx, 0, { idle: true });

    if (statusEl) {
      const isBasic = document.body?.getAttribute('data-layer') === 'basic';
      if (customStatus) {
        statusEl.textContent = customStatus;
      } else if (ribo.idx === 0) {
        const m = getModel();
        statusEl.textContent = isBasic
          ? 'Ribossomo pronto no início do RNAm! Ele vai ler 3 letras (códon) por vez para montar a proteína. Clique em Reproduzir ou Passo +1.'
          : `Ribossomo ${m.label} montado no códon de início (${m.startSignal}). Pressione Reproduzir ou Passo +1 (Espaço / →).`;
      } else if (ribo.idx >= total) {
        statusEl.textContent = getCompletionStatusText();
      } else if (prev) {
        statusEl.textContent = prev.kind === 'stop'
          ? `Passo ${ribo.idx}/${total}: códon de parada ${prev.codon} reconhecido — fim da proteína.`
          : `Passo ${ribo.idx}/${total}: códon ${prev.codon} adicionou ${prev.aa.name} (${prev.aa.abbr}) à cadeia.`;
      }
    }
  };

  const animateRibosomeGlide = ({ stepIdx, fromSub, toSub, durationMs = 230, finalIdx, finalSub = 0, finalIdle = true }) => {
    if (ribo.raf) {
      cancelAnimationFrame(ribo.raf);
      ribo.raf = 0;
    }
    if (isReducedMotion() || !ribo.steps.length || stepIdx < 0 || stepIdx >= ribo.steps.length) {
      renderRibosomeSvg(finalIdx, finalSub, { idle: finalIdle });
      return;
    }
    const startT = performance.now();
    const tickGlide = (now) => {
      const frac = Math.min(1, (now - startT) / Math.max(80, durationMs));
      const ease = frac * frac * (3 - 2 * frac);
      const sub = fromSub + (toSub - fromSub) * ease;
      renderRibosomeSvg(stepIdx, sub);
      if (frac < 1) {
        ribo.raf = requestAnimationFrame(tickGlide);
      } else {
        ribo.raf = 0;
        renderRibosomeSvg(finalIdx, finalSub, { idle: finalIdle });
      }
    };
    ribo.raf = requestAnimationFrame(tickGlide);
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    closePopover();
    if (codonsTrack) {
      codonsTrack.textContent = '';
      ribo.steps.forEach((st, i) => {
        const pill = document.createElement('div');
        pill.className = `ribo-codon-pill mono${st.kind === 'stop' ? ' is-stop' : ''}${i === 0 ? ' is-next' : ''}`;
        pill.textContent = st.codon;
        codonsTrack.appendChild(pill);
      });
    }
    jumpToStep(0);
  };

  const executeStep = (autoContinue = false) => {
    if (ribo.raf) {
      cancelAnimationFrame(ribo.raf);
      ribo.raf = 0;
    }
    if (ribo.idx >= ribo.steps.length) {
      setPlayUI(false);
      if (statusEl) statusEl.textContent = getCompletionStatusText();
      return;
    }

    const m = getModel();
    const stepIndex = ribo.idx;
    ribo.animStepIdx = stepIndex;
    const st = ribo.steps[stepIndex];
    const speed = Number(speedSel?.value || 950);
    const pills = codonsTrack?.querySelectorAll('.ribo-codon-pill') || [];
    pills.forEach((p, idx) => {
      p.classList.remove('is-current', 'is-next');
      if (idx === stepIndex) p.classList.add('is-current');
      if (idx === stepIndex + 1) p.classList.add('is-next');
    });
    pills[stepIndex]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

    const activeCode = document.getElementById('wb-genetic-code')?.value || 'standard';
    const anti = anticodonFor(st.codon);
    const aaClr = st.kind === 'stop' ? 'var(--base-u)' : classColorForType(st.aa.type);
    const isInitP = stepIndex === 0 && st.kind === 'start';
    const reduceMotion = isReducedMotion();
    const manualSiteAPause = !autoContinue && !ribo.gameMode && !isInitP && ribo.subState === 'idle';
    const resumingFromSiteA = !autoContinue && !ribo.gameMode && !isInitP && ribo.subState === 'siteA';

    if (siteA) {
      if (isInitP) siteA.textContent = 'A · Livre (próx. códon)';
      else if (st.kind === 'stop') siteA.textContent = `A · ${getReleaseFactorFor(st.codon, ribo.org, activeCode)} (${st.codon})`;
      else if (manualSiteAPause) siteA.textContent = `A · ${st.codon} (${st.aa.abbr} · PTC)`;
      else siteA.textContent = `A · ${st.codon}`;
    }
    const curStepLabel = aaLabelForStep(st, stepIndex);
    if (siteP) siteP.textContent = isInitP ? `P · ${st.codon} (${curStepLabel})` : (ribo.prevAa ? `P · ${ribo.prevAa.abbr}` : 'P · Livre');
    syncScrubberAndHud(stepIndex);

    if (statusEl) {
      const isBasic = document.body?.getAttribute('data-layer') === 'basic';
      if (isInitP) {
        statusEl.textContent = isBasic
          ? `Início: subunidade menor encontra ${st.codon} e ${anti} traz ${ribo.org === 'prok' ? 'Formilmetionina (fMet)' : 'Metionina (MET)'} enquanto a maior se acopla.`
          : (ribo.org === 'prok'
            ? `Iniciação (${m.label}): 30S acopla-se diretamente via Shine-Dalgarno ↔ 16S rRNA posicionando ${st.codon}, ${m.initTrna} (${anti}) pareia no Sítio P e ${m.largeSub} acopla.`
            : `Iniciação (${m.label}): ${m.smallSub} varre 5'→3' até ${st.codon}, ${m.initTrna} (${anti}) pareia no Sítio P e ${m.largeSub} acopla.`);
      } else if (st.kind === 'stop') {
        statusEl.textContent = isBasic
          ? `Fim da receita! O códon de parada ${st.codon} chama o fator de liberação e solta a proteína pronta.`
          : `Códon de parada ${st.codon} no Sítio A: ${getReleaseFactorFor(st.codon, ribo.org, activeCode)} recruta H₂O ao PTC e libera o polipeptídeo.`;
      } else if (manualSiteAPause) {
        const w = analyzeWobblePair(st.codon, anti, document.getElementById('wb-genetic-code')?.value || 'standard');
        statusEl.textContent = isBasic
          ? `Sítio A ocupado: tRNA (${anti}) pareia com ${st.codon} entregando ${st.aa.name} (${st.aa.abbr}). Clique Passo +1 para translocar.`
          : `[Sub-etapa Sítio A] ${m.efDecode} ancora tRNA (${anti}) em ${st.codon} (${w.badge}); ribozima ${m.ptcRna} catalisa ligação peptídica para ${st.aa.name}. Pressione Passo +1 para translocar 3 nt.`;
      } else {
        const w = analyzeWobblePair(st.codon, anti, document.getElementById('wb-genetic-code')?.value || 'standard');
        statusEl.textContent = isBasic
          ? `O ribossomo desliza o RNAm em 1 códon e expulsa o tRNA vazio pelo Sítio E (${st.aa.abbr} alongado).`
          : `${m.efTransloc} transloca o RNAm em ◀ 3 nt (${st.codon}, ${w.badge}), movendo peptidil-tRNA para o Sítio P e ejetando tRNA descarregado no Sítio E.`;
      }
    }

    const fromSub = resumingFromSiteA ? 0.64 : 0;
    const toSub = manualSiteAPause ? 0.64 : 1.0;
    const animDur = manualSiteAPause
      ? 320
      : Math.max(220, autoContinue ? speed * 0.78 : (resumingFromSiteA ? 300 : 500));
    ribo.animTarget = manualSiteAPause ? 'siteA' : 'cycle';

    const commitMidStep = () => {
      pills[stepIndex]?.classList.add('is-done');
      if (st.kind !== 'stop' && chainHost) {
        const chip = document.createElement('span');
        chip.className = 'ribo-chain-aa mono is-pop';
        chip.textContent = curStepLabel;
        chip.title = `${st.aa.name} (${st.codon})`;
        chip.style.borderColor = aaClr;
        chip.style.setProperty('--aa-bead', aaClr);
        chainHost.appendChild(chip);
        if (siteE && ribo.prevAa) siteE.textContent = `E · Sai tRNA (${ribo.prevAa.abbr})`;
        ribo.prevAa = { ...st.aa, abbr: curStepLabel };
        const isBasicMid = document.body?.getAttribute('data-layer') === 'basic';
        if (siteP) siteP.textContent = isBasicMid ? `P · ${curStepLabel} (cadeia)` : `P · ${curStepLabel}-peptidil`;
      } else if (st.kind === 'stop') {
        if (siteP) siteP.textContent = 'P · Peptídeo liberado';
      }
    };

    const finishCycleStep = () => {
      ribo.idx = stepIndex + 1;
      ribo.subState = 'idle';
      ribo.animStepIdx = -1;
      ribo.animTarget = '';
      if (backBtn) backBtn.disabled = ribo.idx <= 0;
      syncScrubberAndHud(ribo.idx);
      renderTrnaGameBar();
      if (ribo.idx >= ribo.steps.length) renderRibosomeSvg(ribo.idx, 1, { idle: true });
      else renderRibosomeSvg(ribo.idx, 0, { idle: true });
      if (autoContinue && ribo.playing) {
        if (ribo.idx >= ribo.steps.length) {
          setPlayUI(false);
          if (statusEl) statusEl.textContent = getCompletionStatusText();
        } else {
          addTimer(() => executeStep(true), Math.max(120, speed * 0.22));
        }
      } else if (ribo.idx >= ribo.steps.length && statusEl) {
        statusEl.textContent = getCompletionStatusText();
      }
    };

    if (reduceMotion) {
      if (manualSiteAPause) {
        ribo.subState = 'siteA';
        ribo.animTarget = '';
        ribo.animStepIdx = -1;
        if (backBtn) backBtn.disabled = false;
        if (scrubberLabel) scrubberLabel.textContent = `Passo ${stepIndex} / ${ribo.steps.length} · Sítio A (PTC)`;
        renderRibosomeSvg(stepIndex, 0.64);
      } else {
        renderRibosomeSvg(stepIndex, 0.82);
        commitMidStep();
        finishCycleStep();
      }
      return;
    }

    // Máquina de estados unificada dentro de um único loop rAF (elimina dessincronia rAF x setTimeout!)
    let committedMid = false;
    const startT = performance.now();
    const tickUnified = (now) => {
      const frac = Math.min(1, (now - startT) / animDur);
      const subPhase = fromSub + (toSub - fromSub) * frac;
      renderRibosomeSvg(stepIndex, subPhase);
      if (!manualSiteAPause && !committedMid && subPhase >= 0.54) {
        committedMid = true;
        commitMidStep();
      }
      if (frac < 1) {
        ribo.raf = requestAnimationFrame(tickUnified);
        return;
      }
      ribo.raf = 0;
      if (manualSiteAPause) {
        ribo.subState = 'siteA';
        ribo.animTarget = '';
        ribo.animStepIdx = -1;
        if (backBtn) backBtn.disabled = false;
        if (scrubberLabel) scrubberLabel.textContent = `Passo ${stepIndex} / ${ribo.steps.length} · Sítio A (PTC)`;
        renderRibosomeSvg(stepIndex, 0.64);
      } else {
        if (!committedMid) commitMidStep();
        finishCycleStep();
      }
    };
    ribo.raf = requestAnimationFrame(tickUnified);
  };

  const openCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const pool = getCheckpointsForLayer(RIBO_CHECKPOINTS, layer);
    const q = shuffleCheckpointOptions(pool[ribo.cpIdx % pool.length]);
    ribo.cpIdx++;
    cpQEl.textContent = q.question;
    cpOptsEl.textContent = '';
    cpFbEl.hidden = true;
    cpFbEl.textContent = '';
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'beta-btn-secondary';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        const hit = i === q.correct;
        ribo.cpTotal++;
        if (hit) ribo.cpHits++;
        cpOptsEl.querySelectorAll('button').forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.correct) b.classList.add('is-correct');
          else if (bi === i) b.classList.add('is-wrong');
        });
        cpFbEl.textContent = `${hit ? '✓ Correto!' : '✗ Revise:'} ${q.explain} (Acertos: ${ribo.cpHits}/${ribo.cpTotal})`;
        cpFbEl.hidden = false;
      });
      cpOptsEl.appendChild(btn);
    });
    cpCard.hidden = false;
  };

  const openModal = () => {
    const built = buildStepsFromContext();
    ribo.steps = built.steps;
    syncOrgUI();
    if (frameBadge) frameBadge.textContent = built.label || "Tradução 5'→3'";
    if (cpCard) cpCard.hidden = true;
    if (codonRefPanel) codonRefPanel.hidden = true;
    if (codonRefBtn) codonRefBtn.setAttribute('aria-expanded', 'false');

    const hasSteps = ribo.steps.length > 0;
    if (emptyBox) emptyBox.hidden = hasSteps;
    if (stage) stage.hidden = !hasSteps;
    riboViewSwitch?.setDisabled(!hasSteps);
    if (!hasSteps) ribo3dCtrl?.setMode('2d', undefined, { persist: false, animate: false });
    if (hasSteps) resetStage();

    if (!dialog.open) dialog.showModal();
    const gm = getGlobalViewMode();
    riboViewSwitch?.sync(gm);
    if (hasSteps && gm !== '2d') {
      ensureRibo3dCtrl().then((c) => c?.syncWithGlobal(getRibo3dPayload(ribo.idx, 1))).catch(() => {});
    }
  };

  if (bindOpenBtn) openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); ribo3dCtrl?.dispose(); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); ribo3dCtrl?.dispose(); });
  popCloseBtn?.addEventListener('click', closePopover);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });
  challengeBtn?.addEventListener('click', openCheckpoint);
  codonRefBtn?.addEventListener('click', () => {
    if (!codonRefPanel) return;
    ensureCodonRefTable();
    const show = codonRefPanel.hidden;
    codonRefPanel.hidden = !show;
    codonRefBtn.setAttribute('aria-expanded', String(show));
    if (show) syncScrubberAndHud(ribo.idx);
  });

  orgEukBtn?.addEventListener('click', () => {
    ribo.org = 'euk';
    syncOrgUI();
    closePopover();
    jumpToStep(ribo.idx);
  });
  orgProkBtn?.addEventListener('click', () => {
    ribo.org = 'prok';
    syncOrgUI();
    closePopover();
    jumpToStep(ribo.idx);
  });
  polysomeToggle?.addEventListener('change', () => {
    ribo.polysome = Boolean(polysomeToggle.checked);
    renderRibosomeSvg(ribo.idx, 0, { idle: true });
  });
  gameToggle?.addEventListener('change', () => {
    ribo.gameMode = Boolean(gameToggle.checked);
    if (ribo.gameMode) {
      clearTimers();
      setPlayUI(false);
    }
    renderTrnaGameBar();
    renderRibosomeSvg(ribo.idx, 0, { idle: true });
  });

  svgWrap?.addEventListener('click', (e) => {
    const trnaChoiceEl = e.target.closest?.('[data-ribo-trna-choice]');
    if (trnaChoiceEl) {
      handleTrnaChoice(Number(trnaChoiceEl.dataset.riboTrnaChoice));
      return;
    }
    const hit = e.target.closest?.('.dogma-svg-hit[data-ribo-hit]');
    if (hit) {
      const cur = ribo.steps[Math.min(ribo.idx, Math.max(0, ribo.steps.length - 1))];
      openPopover(hit.dataset.riboHit, {
        isStop: cur?.kind === 'stop',
        rf: cur?.kind === 'stop' ? getReleaseFactorFor(cur.codon, ribo.org) : ''
      });
      return;
    }
    if (!e.target.closest?.('#ribo-mol-popover')) closePopover();
  });
  svgWrap?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const trnaChoiceEl = e.target.closest?.('[data-ribo-trna-choice]');
    if (trnaChoiceEl) {
      e.preventDefault();
      handleTrnaChoice(Number(trnaChoiceEl.dataset.riboTrnaChoice));
      return;
    }
    const hit = e.target.closest?.('.dogma-svg-hit[data-ribo-hit]');
    if (hit) {
      e.preventDefault();
      const cur = ribo.steps[Math.min(ribo.idx, Math.max(0, ribo.steps.length - 1))];
      openPopover(hit.dataset.riboHit, {
        isStop: cur?.kind === 'stop',
        rf: cur?.kind === 'stop' ? getReleaseFactorFor(cur.codon, ribo.org) : ''
      });
    }
  });

  scrubber?.addEventListener('input', () => {
    const prevIdx = ribo.idx;
    const nextIdx = Number(scrubber.value || 0);
    jumpToStep(nextIdx);
    if (prevIdx !== nextIdx) {
      if (nextIdx < prevIdx) {
        animateRibosomeGlide({ stepIdx: nextIdx, fromSub: 0.92, toSub: 0, durationMs: 180, finalIdx: nextIdx, finalSub: 0 });
      } else {
        const glideStep = Math.max(0, nextIdx - 1);
        const isEnd = nextIdx >= ribo.steps.length;
        animateRibosomeGlide({ stepIdx: glideStep, fromSub: 0.12, toSub: 1.0, durationMs: 180, finalIdx: nextIdx, finalSub: isEnd ? 1 : 0 });
      }
    }
  });

  demoBtn?.addEventListener('click', async () => {
    await onLoadDemo?.();
    openModal();
  });

  backBtn?.addEventListener('click', () => {
    if (ribo.subState === 'siteA') {
      const curIdx = ribo.idx;
      jumpToStep(curIdx, `Sub-etapa revertida: Sítio A livre antes de ${ribo.steps[curIdx]?.codon || ''}.`);
      animateRibosomeGlide({ stepIdx: curIdx, fromSub: 0.64, toSub: 0, durationMs: 210, finalIdx: curIdx, finalSub: 0 });
      return;
    }
    if (ribo.idx <= 0) return;
    const target = ribo.idx - 1;
    const prevSt = target > 0 ? ribo.steps[target - 1] : null;
    const msg = prevSt
      ? (prevSt.kind === 'stop'
        ? `Recuado ao passo ${target}/${ribo.steps.length}: códon de parada ${prevSt.codon}.`
        : `Recuado ao passo ${target}/${ribo.steps.length}: ${prevSt.codon} (${prevSt.aa.name}).`)
      : '';
    jumpToStep(target, msg);
    animateRibosomeGlide({ stepIdx: target, fromSub: 1.0, toSub: 0, durationMs: 240, finalIdx: target, finalSub: 0 });
  });

  playBtn?.addEventListener('click', () => {
    if (ribo.playing) {
      clearTimers();
      setPlayUI(false);
      statusEl?.setAttribute('aria-live', 'polite');
      return;
    }
    ribo.subState = 'idle';
    if (ribo.idx >= ribo.steps.length) resetStage();
    statusEl?.setAttribute('aria-live', 'off');
    setPlayUI(true);
    playCodonChime('polar');
    executeStep(true);
  });

  const stepBtnClick = () => {
    // Se estiver animando para o Sítio A, consolida no Sítio A sem pular a sub-etapa inspecionável!
    if ((ribo.raf || ribo.timers.size > 0) && ribo.animStepIdx >= 0) {
      if (ribo.animTarget === 'siteA') {
        const idx = ribo.animStepIdx;
        clearTimers();
        ribo.subState = 'siteA';
        ribo.animStepIdx = -1;
        if (backBtn) backBtn.disabled = false;
        if (scrubberLabel) scrubberLabel.textContent = `Passo ${idx} / ${ribo.steps.length} · Sítio A (PTC)`;
        renderRibosomeSvg(idx, 0.64);
        return;
      }
      jumpToStep(Math.min(ribo.steps.length, ribo.animStepIdx + 1));
      ribo.animStepIdx = -1;
      return;
    }
    clearTimers();
    setPlayUI(false);
    if (ribo.idx >= ribo.steps.length) resetStage();
    else executeStep(false);
  };
  stepBtn?.addEventListener('click', stepBtnClick);

  resetBtn?.addEventListener('click', resetStage);
  document.getElementById('ribo-export-png-btn')?.addEventListener('click', () => {
    if (ribo3dCtrl?.exportPng('ribossomo-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Ribossomo 3D')) return;
    exportSvgAsPng(svgEl, 'ribossomo-traducao-proteinsynthesis.png', { scale: 2, withBg: true, caption: 'ProteinSynthesis 3.0 · Tradução no Ribossomo' });
  });
  document.getElementById('ribo-export-svg-btn')?.addEventListener('click', () => {
    exportSvgAsFile(svgEl, 'ribossomo-traducao-proteinsynthesis.svg', { withBg: true, caption: 'ProteinSynthesis 3.0 · Tradução no Ribossomo' });
  });

  openStructBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    Promise.resolve(onOpenStructure?.()).finally(() => {
      if (dialog.open) dialog.close();
    });
  });

  dialog.addEventListener('keydown', (e) => {
    if (!ribo.gameMode || !ribo.gameChoices.length) return;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName)) return;
    const k = e.key;
    if (k === '1' || k === '2' || k === '3') {
      e.preventDefault();
      handleTrnaChoice(Number(k) - 1);
    }
  });

  createStudioTransport({
    rootEl: dialog,
    speedSelectEl: speedSel,
    initialSpeedMult: Number(getPref('proteinSynthesis.animSpeedMult', '1')) || 1,
    onTogglePlay: () => playBtn?.click(),
    onStepPrev: () => {
      if (backBtn && !backBtn.disabled) backBtn.click();
      else resetBtn?.click();
    },
    onStepNext: () => stepBtn?.click(),
    onReset: () => resetBtn?.click(),
    onSettingsChange: (detail) => {
      if (detail?.studioDefaultOrg === 'euk' || detail?.studioDefaultOrg === 'prok') {
        ribo.org = detail.studioDefaultOrg;
        if (dialog.open) resetStage();
      }
    }
  });

  return {
    openModal,
    purgeStage: () => {
      clearTimers();
      setPlayUI(false);
      ribo3dCtrl?.dispose();
      riboRenderer.clear();
    }
  };
}

