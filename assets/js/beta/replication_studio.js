/**
 * assets/js/beta/replication_studio.js
 * Controlador do Estúdio 3D de Replicação Semiconservativa do DNA (playback, checkpoints, mismatch e modal).
 * Motor de renderização SVG e modelos de organismo residem em replication_renderer.js.
 */

import { hydrateIcons } from './icons.js';
import { createStudioTransport } from './studio_transport.js';
import { notifyMissionDone } from './workbench/missions_engine.js';
import { getPref } from './store.js';
import { build3dDefs } from './svg_3d_defs.js';
import { isReducedMotion } from './core/dom_utils.js';
import {
  getGlobalViewMode,
  setGlobalViewMode,
  subscribeGlobalViewMode,
  normalizeViewMode,
  is3dVisible,
  mountViewModeSwitch,
  wrapDualStagePair,
  applyDualStageMode
} from './core/view_mode_3d.js';
import { translateElementIfNeeded } from './core/i18n.js';
import { exportSvgAsPng, exportSvgAsFile } from './core/svg_export.js';
import { playReplicationTick } from './audio_synth.js';
import {
  computeReplicationStepLimits,
  findMismatchBase,
  buildMolecularPopoverInfo,
  buildReplicationCheckpoints,
  formatReplicationStatus
} from './replication_engine.js';
import { REPL_ORG_MODELS, createReplicationSceneRenderer } from './replication_renderer.js';

export { computeReplicationStepLimits };

const SVG_NS = 'http://www.w3.org/2000/svg';
const COMP_DNA = { A: 'T', T: 'A', C: 'G', G: 'C' };

/**
 * Controlador da animação interativa "Replicação Semiconservativa do DNA".
 */
export function initReplicationController({ getDna, getWildDna, getPreferredOrg, onLoadDemo, onOpenTranscription, bindOpenBtn = true }) {
  const dialog = document.getElementById('replication-dialog');
  const openBtn = document.getElementById('wb-replication-btn');
  if (!dialog || !openBtn) return;

  const openTxBridgeBtn = document.getElementById('repl-open-tx-btn');

  const emptyBox = document.getElementById('repl-empty-box');
  const demoBtn = document.getElementById('repl-load-demo-btn');
  const stage = document.getElementById('repl-stage');
  const trackFrame = document.getElementById('repl-track-frame');
  const forkTrack = document.getElementById('repl-fork-scroll');
  const statusEl = document.getElementById('repl-status');
  const hudPosEl = document.getElementById('repl-hud-pos');
  const hudFragEl = document.getElementById('repl-hud-frag');
  const hudEnzEl = document.getElementById('repl-hud-enzymes');
  const bidirMiniEl = document.getElementById('repl-bidir-mini');
  const forkDirNoteEl = document.getElementById('repl-fork-dir-note');
  const molPopoverEl = document.getElementById('repl-mol-popover');
  const popTitleEl = document.getElementById('repl-pop-title');
  const popDirEl = document.getElementById('repl-pop-dir');
  const popBodyEl = document.getElementById('repl-pop-body');
  const popCloseBtn = document.getElementById('repl-pop-close');
  const scrubberEl = document.getElementById('repl-scrubber');
  const tromboneToggle = document.getElementById('repl-trombone-toggle');
  const eukCtxWrap = document.getElementById('repl-euk-ctx-wrap');
  const eukInternalBtn = document.getElementById('repl-euk-internal');
  const eukTelomereBtn = document.getElementById('repl-euk-telomere');
  const playBtn = document.getElementById('repl-play-btn');
  const backBtn = document.getElementById('repl-back-btn');
  const stepBtn = document.getElementById('repl-step-btn');
  const resetBtn = document.getElementById('repl-reset-btn');
  const mismatchBtn = document.getElementById('repl-mismatch-btn');
  const speedSel = document.getElementById('repl-speed');
  const closeBtn = document.getElementById('repl-close-btn');
  const prokBtn = document.getElementById('repl-org-prok');
  const eukBtn = document.getElementById('repl-org-euk');
  const kickerEl = document.getElementById('repl-kicker');
  const legHelEl = document.getElementById('repl-leg-hel');
  const legTopoEl = document.getElementById('repl-leg-topo');
  const legSsbEl = document.getElementById('repl-leg-ssb');
  const legLeadEl = document.getElementById('repl-leg-lead');
  const legLagEl = document.getElementById('repl-leg-lag');
  const legLigEl = document.getElementById('repl-leg-lig');
  const legMutPill = document.getElementById('repl-leg-mut-pill');
  const subLagEl = document.getElementById('repl-sub-lag');
  const subForkEl = document.getElementById('repl-sub-fork');
  const subLeadEl = document.getElementById('repl-sub-lead');
  const cpCard = document.getElementById('repl-checkpoint-card');
  const cpScoreEl = document.getElementById('repl-cp-score');
  const cpQEl = document.getElementById('repl-cp-q');
  const cpOptsEl = document.getElementById('repl-cp-opts');
  const cpFbEl = document.getElementById('repl-cp-fb');
  const cpNextBtn = document.getElementById('repl-cp-next');
  const cpToggle = document.getElementById('repl-checkpoint-toggle');
  const challengeBtn = document.getElementById('repl-challenge-btn');

  const ORG_MODELS = REPL_ORG_MODELS;

  const repl = {
    dna: '', wildDna: '', comp: '', idx: 0, animP: 0, rafId: 0,
    playing: false, timers: new Set(), sceneSvg: null, org: 'prok', eukCtx: 'internal', forkDir: 'right',
    userPickedOrg: false, lastAutoRefKey: '',
    mismatchCol: -1, mismatchPhase: 0, mismatchRaf: 0, mismatchCtx: null,
    cpHits: 0, cpTotal: 0, askedSteps: new Set(), resumeAfterCp: false, manualIdx: 0
  };
  const getOrg = () => ORG_MODELS[repl.org] || ORG_MODELS.prok;

  const openMolPopover = (kind, meta = {}) => {
    const info = buildMolecularPopoverInfo(kind, getOrg(), meta);
    if (!info) return;
    if (statusEl) statusEl.textContent = `${info.title} (${info.dir}): ${info.body}`;
    if (!molPopoverEl) return;
    if (popTitleEl) popTitleEl.textContent = info.title;
    if (popDirEl) popDirEl.textContent = info.dir;
    if (popBodyEl) popBodyEl.textContent = info.body;
    molPopoverEl.hidden = false;
  };
  const closeMolPopover = () => {
    if (molPopoverEl) molPopoverEl.hidden = true;
  };

  const applyOrganismMeta = () => {
    const o = getOrg();
    if (prokBtn) {
      prokBtn.classList.toggle('active', o.key === 'prok');
      prokBtn.setAttribute('aria-pressed', String(o.key === 'prok'));
    }
    if (eukBtn) {
      eukBtn.classList.toggle('active', o.key === 'euk');
      eukBtn.setAttribute('aria-pressed', String(o.key === 'euk'));
    }
    if (eukCtxWrap) eukCtxWrap.hidden = o.key !== 'euk';
    if (eukInternalBtn) {
      const isInt = repl.eukCtx === 'internal';
      eukInternalBtn.classList.toggle('active', isInt);
      eukInternalBtn.setAttribute('aria-pressed', String(isInt));
    }
    if (eukTelomereBtn) {
      const isTel = repl.eukCtx === 'telomere';
      eukTelomereBtn.classList.toggle('active', isTel);
      eukTelomereBtn.setAttribute('aria-pressed', String(isTel));
    }
    const isBasic = document.body?.getAttribute('data-layer') === 'basic';
    if (kickerEl) {
      kickerEl.textContent = isBasic
        ? 'Replicação Semiconservativa · Abertura da dupla-hélice e cópia das duas fitas'
        : o.kicker;
    }
    if (legHelEl) legHelEl.textContent = isBasic ? 'Helicase (abre o zíper)' : `${o.hel} + ${o.primase}`;
    if (legTopoEl) legTopoEl.textContent = o.key === 'prok' ? `${o.topoFull} (Alívio −)` : `${o.topoFull} (Relaxamento)`;
    if (legSsbEl) legSsbEl.textContent = o.ssbLeg;
    if (legLeadEl) legLeadEl.textContent = isBasic ? 'Fita Líder (contínua)' : o.polLeadLeg;
    if (legLagEl) legLagEl.textContent = isBasic ? 'Fita Tardia (em blocos)' : `Okazaki (${o.polLag})`;
    if (legLigEl) legLigEl.textContent = `${o.primerFix} + ${o.ligase} (L)`;
    if (legMutPill) legMutPill.hidden = !(repl.wildDna && repl.wildDna !== repl.dna);
    if (subLagEl) subLagEl.textContent = o.subLag;
    if (subForkEl) subForkEl.textContent = o.subFork;
    if (subLeadEl) subLeadEl.textContent = o.subLead;
  };

  const clearTimers = () => {
    repl.timers.forEach(clearTimeout);
    repl.timers.clear();
    if (repl.rafId) {
      cancelAnimationFrame(repl.rafId);
      repl.rafId = 0;
    }
    if (repl.mismatchWaitTimer) {
      clearTimeout(repl.mismatchWaitTimer);
      repl.mismatchWaitTimer = 0;
    }
    if (repl.mismatchRaf) {
      cancelAnimationFrame(repl.mismatchRaf);
      repl.mismatchRaf = 0;
    }
    repl.mismatchCol = -1;
    repl.mismatchPhase = 0;
    repl.mismatchCtx = null;
  };

  const setPlayUI = (playing) => {
    repl.playing = playing;
    if (!playBtn) return;
    playBtn.setAttribute('aria-pressed', String(playing));
    playBtn.setAttribute('aria-label', playing ? 'Pausar' : 'Reproduzir');
    playBtn.title = playing ? 'Pausar (Espaço)' : 'Reproduzir (Espaço)';
    playBtn.innerHTML = playing
      ? '<i class="fas fa-pause" aria-hidden="true"></i>'
      : '<i class="fas fa-play" aria-hidden="true"></i>';
    hydrateIcons(playBtn);
  };


  const getStepLimits = (n, okLen) => computeReplicationStepLimits(n, okLen);

  const ensureSceneSvg = () => {
    if (!forkTrack) return null;
    if (!repl.sceneSvg || !forkTrack.contains(repl.sceneSvg)) {
      forkTrack.textContent = '';
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.id = 'repl-scene-svg';
      svg.setAttribute('class', 'repl-scene-svg');
      svg.setAttribute('role', 'region');
      svg.setAttribute('aria-label', 'Forquilha de replicação semiconservativa do DNA');

      // Gradientes 3D estáticos declarados uma única vez (usam variáveis CSS para reagir ao tema escuro)
      const defs = document.createElementNS(SVG_NS, 'defs');
      defs.innerHTML = [
        build3dDefs('rp3d'),
        '<linearGradient id="repl-grad-topo" x1="0" y1="0" x2="0" y2="1">',
        '  <stop offset="0%" stop-color="var(--enz-topo)" stop-opacity="0.80"/>',
        '  <stop offset="50%" stop-color="var(--surface)" stop-opacity="0.48"/>',
        '  <stop offset="100%" stop-color="var(--enz-topo)" stop-opacity="0.90"/>',
        '</linearGradient>',
        '<linearGradient id="repl-grad-hel" x1="0" y1="0" x2="1" y2="1">',
        '  <stop offset="0%" stop-color="var(--enz-hel)" stop-opacity="0.82"/>',
        '  <stop offset="100%" stop-color="var(--enz-hel)" stop-opacity="0.54"/>',
        '</linearGradient>',
        '<filter id="repl-enz-shadow" x="-15%" y="-15%" width="130%" height="130%">',
        '  <feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.22"/>',
        '</filter>'
      ].join('');
      svg.appendChild(defs);

      const rootG = document.createElementNS(SVG_NS, 'g');
      rootG.id = 'repl-scene-root';
      const layers = [
        'origin', 'back', 'enz-back', 'rungs-back', 'halo', 'rungs',
        'front', 'enz-front', 'cols', 'callouts-top', 'callouts-bot'
      ];
      repl.layerEls = {};
      layers.forEach((name) => {
        const g = document.createElementNS(SVG_NS, 'g');
        g.id = `repl-layer-${name}`;
        rootG.appendChild(g);
        repl.layerEls[`repl-layer-${name}`] = g;
      });
      svg.appendChild(rootG);
      repl.sceneRoot = rootG;
      forkTrack.appendChild(svg);
      repl.sceneSvg = svg;
    }
    return repl.sceneSvg;
  };

  const { renderReplicationScene: renderReplSvg } = createReplicationSceneRenderer({
    repl, getOrg, getStepLimits, ensureSceneSvg, trackFrame,
    tromboneToggle, hudPosEl, hudFragEl, hudEnzEl, bidirMiniEl
  });

  const view3dBtn = document.getElementById('repl-view-3d-btn');
  const stage3dEl = document.getElementById('repl-stage-3d');
  const labelsColEl = trackFrame?.closest('.repl-labels-col');
  const replDualPair = wrapDualStagePair(labelsColEl, stage3dEl, { stackBoth: true });
  let replViewMode = '2d';
  let replAutoSpin3d = false;
  let replLabelsVisible = true;
  let replLastTopoKey = '';
  let replShell3d = null;
  let replStage3d = null;
  let replThreeMods = null;
  let replMatBank = null;

  const disposeRepl3d = () => {
    replMatBank?.dispose?.();
    replMatBank = null;
    replStage3d?.dispose?.();
    replStage3d = null;
    replLastTopoKey = '';
    if (replShell3d?.tooltipEl) replShell3d.tooltipEl.hidden = true;
  };

  const renderRepl3d = (p = repl.animP) => {
    if (!is3dVisible(replViewMode) || !replStage3d || !replThreeMods) return;
    const { THREE, createMolMaterialBank, readThemePalette3d, readDetailLevel3d, buildReplication3dScene, getReplication3dTopologyKey, updateReplication3dState } = replThreeMods;
    if (!replMatBank) {
      replMatBank = createMolMaterialBank(THREE, readThemePalette3d());
      replMatBank.setClipPlane?.(replStage3d.getCutawayPlane?.());
    }
    const detailLevel = readDetailLevel3d();
    const fullPayload = {
      dna: repl.dna,
      wildDna: repl.wildDna,
      progress: p,
      org: repl.org,
      eukCtx: repl.eukCtx,
      trombone: Boolean(tromboneToggle?.checked),
      forkDir: repl.forkDir,
      mismatchCol: repl.mismatchCol,
      mismatchPhase: repl.mismatchPhase,
      detailLevel
    };
    const topoKey = getReplication3dTopologyKey ? getReplication3dTopologyKey(fullPayload) : '';
    const curGrp = replStage3d.getSceneGroup?.();
    if (curGrp && updateReplication3dState && topoKey && topoKey === replLastTopoKey) {
      updateReplication3dState(curGrp, fullPayload, THREE, replMatBank);
      replStage3d.markAnnotationsDirty?.();
      return;
    }
    replLastTopoKey = topoKey;
    const group = buildReplication3dScene(THREE, fullPayload, replMatBank);
    replStage3d.setSceneGroup(group, { fit: 'initial', detailLevel });
    replStage3d.setAutoSpin(replAutoSpin3d);
  };

  const renderReplicationScene = (p) => {
    renderReplSvg(p);
    if (is3dVisible(replViewMode)) renderRepl3d(p);
  };

  let replViewSwitch = null;
  const ensureReplStageAndRender = async () => {
    if (!stage3dEl) return;
    try {
      if (!replThreeMods) {
        const [stageMod, matMod, dnaMod] = await Promise.all([
          import('./three/mol_stage_3d.js'),
          import('./three/mol_materials_3d.js'),
          import('./three/scene_dna_helix_3d.js')
        ]);
        replThreeMods = {
          THREE: stageMod.THREE,
          createMolStage3d: stageMod.createMolStage3d,
          ensureStage3dShell: stageMod.ensureStage3dShell,
          createMolMaterialBank: matMod.createMolMaterialBank,
          readThemePalette3d: matMod.readThemePalette3d,
          readDetailLevel3d: matMod.readDetailLevel3d,
          buildReplication3dScene: dnaMod.buildReplication3dScene,
          getReplication3dTopologyKey: dnaMod.getReplication3dTopologyKey,
          updateReplication3dState: dnaMod.updateReplication3dState,
          updateReplication3dFrame: dnaMod.updateReplication3dFrame
        };
      }
      if (!replShell3d) {
        replShell3d = replThreeMods.ensureStage3dShell(stage3dEl, {
          prefix: 'repl',
          ariaLabel: 'Palco 3D interativo da forquilha de replicação — arraste para girar ou use as setas do teclado'
        });
        replShell3d.labelsBtn?.addEventListener('click', () => {
          replLabelsVisible = !replLabelsVisible;
          replShell3d.labelsBtn.classList.toggle('active', replLabelsVisible);
          replShell3d.labelsBtn.setAttribute('aria-pressed', String(replLabelsVisible));
          replStage3d?.setLabelsVisible(replLabelsVisible);
        });
        replShell3d.cutBtn?.addEventListener('click', () => {
          replStage3d?.setCutaway(!replStage3d.isCutaway());
        });
        replShell3d.spinBtn?.addEventListener('click', () => {
          replAutoSpin3d = !replAutoSpin3d;
          replShell3d.spinBtn.classList.toggle('active', replAutoSpin3d);
          replShell3d.spinBtn.setAttribute('aria-pressed', String(replAutoSpin3d));
          replStage3d?.setAutoSpin(replAutoSpin3d);
        });
        replShell3d.resetBtn?.addEventListener('click', () => replStage3d?.resetCamera());
      }
      if (!replStage3d) {
        replStage3d = replThreeMods.createMolStage3d(replShell3d.canvasEl, {
          overlayHost: stage3dEl,
          prefix: 'repl',
          onLabelsChange: (vis) => {
            replLabelsVisible = Boolean(vis);
            replShell3d?.labelsBtn?.classList.toggle('active', replLabelsVisible);
            replShell3d?.labelsBtn?.setAttribute('aria-pressed', String(replLabelsVisible));
          },
          onThemeOrLevelChange: () => {
            replMatBank?.dispose?.();
            replMatBank = null;
            replLastTopoKey = '';
            renderRepl3d(repl.animP);
          },
          onPick: (meta) => {
            if (meta?.kind === 'exo-fix') {
              if (typeof startMismatchFixPhase === 'function') startMismatchFixPhase(true);
              return;
            }
            const kindMap = {
              helicase: 'hel',
              pol_lead: 'pol',
              pol_lag: 'pol',
              clamp_loader: 'tau',
              telomerase: 'tert',
              mismatch: 'mut',
              phosphate: 'dntp'
            };
            const mapped = kindMap[meta?.kind] || meta?.kind;
            if (mapped) openMolPopover(mapped);
            else if (meta?.title || meta?.body || meta?.label) {
              replStage3d?.showInspector?.({ title: meta.title || meta.label || '', subtitle: meta.subtitle || '', body: meta.body || '' });
            }
          },
          onHover: (meta, cx, cy) => {
            const tip = replShell3d?.tooltipEl;
            if (!tip) return;
            if (!meta?.label) { tip.hidden = true; return; }
            if (tip.dataset.lastRaw !== meta.label) {
              tip.dataset.lastRaw = meta.label;
              tip.textContent = meta.label;
              translateElementIfNeeded(tip);
            }
            const rect = stage3dEl.getBoundingClientRect();
            tip.style.left = `${Math.max(8, Math.min(rect.width - 180, cx - rect.left + 12))}px`;
            tip.style.top = `${Math.max(8, cy - rect.top - 28)}px`;
            tip.hidden = false;
          },
          onFallback: () => {
            setReplViewMode('2d', { persist: false, animate: false });
            if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
          },
          onFrame: (grp, dt, now) => replThreeMods.updateReplication3dFrame(grp, dt, now)
        });
      }
      if (!replStage3d) return;
      replStage3d.resume();
      replStage3d.resize();
      renderRepl3d(repl.animP);
    } catch {
      setReplViewMode('2d', { persist: false, animate: false });
      if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
    }
  };

  const setReplViewMode = async (mode, { persist = false, animate = true } = {}) => {
    const prevMode = replViewMode;
    replViewMode = normalizeViewMode(mode);
    replViewSwitch?.sync(replViewMode);
    if (persist) setGlobalViewMode(replViewMode, { sourceId: 'repl-studio' });
    if (!replDualPair) return;
    applyDualStageMode(replDualPair, prevMode, replViewMode, {
      animate,
      onBeforeShow3d: ensureReplStageAndRender,
      onMorph3dFrom2d: () => replStage3d?.playMorphFrom2d?.(),
      onMorph3dTo2d: () => replStage3d?.playMorphTo2d?.(),
      onAfterHide3d: () => {
        replStage3d?.pause();
        if (replShell3d?.tooltipEl) replShell3d.tooltipEl.hidden = true;
      },
      onResize3d: () => replStage3d?.resize?.()
    });
  };

  replViewSwitch = mountViewModeSwitch(view3dBtn, {
    initialMode: getGlobalViewMode(),
    onSelect: (m) => { setReplViewMode(m, { persist: true, animate: true }); }
  });
  subscribeGlobalViewMode(({ mode: gMode, sourceId }) => {
    if (sourceId === 'repl-studio') return;
    replViewSwitch?.sync(gMode);
    if (dialog.open && repl.dna.length > 0) setReplViewMode(gMode, { persist: false, animate: true });
  });

  const animateToTarget = (targetPos) => {
    const fromP = repl.animP;
    if (repl.rafId) {
      cancelAnimationFrame(repl.rafId);
      repl.rafId = 0;
    }
    if (isReducedMotion() || Math.abs(targetPos - fromP) < 0.01) {
      repl.animP = targetPos;
      renderReplicationScene(repl.animP);
      return;
    }
    const speed = Number(speedSel?.value || 650);
    const n = repl.dna.length;
    const limits = getStepLimits(n, getOrg().okazakiLen);
    const dur = Math.min(speed * 0.88, targetPos >= limits.maxPos || targetPos === 1 ? 680 : 620);
    const startT = performance.now();
    const tickAnim = (now) => {
      const raw = Math.min(1, (now - startT) / dur);
      const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - ((-2 * raw + 2) ** 3) / 2;
      repl.animP = fromP + (targetPos - fromP) * eased;
      renderReplicationScene(repl.animP);
      if (raw < 1) {
        repl.rafId = requestAnimationFrame(tickAnim);
      } else {
        repl.animP = targetPos;
        repl.rafId = 0;
        renderReplicationScene(repl.animP);
      }
    };
    renderReplicationScene(fromP);
    repl.rafId = requestAnimationFrame(tickAnim);
  };

  const scrollForkToFocus = (instant = false) => {
    if (!forkTrack || forkTrack.scrollWidth <= forkTrack.clientWidth + 4) return;
    const n = repl.dna.length;
    const focusCol = Math.min(Math.max(0, n - 1), Math.max(0, repl.idx - 1));
    const totalW = Number(repl.sceneSvg?.getAttribute('width') || 820);
    const rawX = repl.idx === 0 ? 0 : (48 + focusCol * 29);
    const visualX = repl.forkDir === 'left' ? Math.max(0, totalW - rawX) : rawX;
    const target = Math.max(0, visualX - forkTrack.clientWidth * 0.42);
    forkTrack.scrollTo({ left: target, behavior: (instant || isReducedMotion()) ? 'auto' : 'smooth' });
  };

  const hideCheckpoint = () => {
    if (!cpCard) return;
    cpCard.hidden = true;
    const shouldResume = repl.resumeAfterCp;
    repl.resumeAfterCp = false;
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (shouldResume && repl.idx < limits.maxPos) {
      setPlayUI(true);
      tickPlay();
    }
  };

  const buildCheckpointPool = () => buildReplicationCheckpoints(getOrg(), document.body?.getAttribute('data-layer') || 'intermediate');

  const openCheckpoint = (idxOrId, fromAuto = false) => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const pool = buildCheckpointPool();
    const item = typeof idxOrId === 'string'
      ? (pool.find(p => p.id === idxOrId) || pool[0])
      : pool[idxOrId % pool.length];
    if (fromAuto) {
      clearTimers();
      setPlayUI(false);
      repl.resumeAfterCp = true;
    } else {
      repl.resumeAfterCp = false;
    }
    cpQEl.textContent = item.q;
    cpFbEl.textContent = 'Selecione uma alternativa para validar seu raciocínio.';
    if (cpNextBtn) cpNextBtn.textContent = fromAuto ? 'Continuar Reprodução' : 'Fechar Desafio';
    cpOptsEl.textContent = '';

    // Embaralha ordem de apresentação mantendo rastreamento exato da resposta correta
    const indexed = item.opts.map((txt, idx) => ({ txt, isRight: idx === item.ok }));
    const shift = (repl.idx + item.id.length) % indexed.length;
    const rotated = indexed.slice(shift).concat(indexed.slice(0, shift));

    let answered = false;
    rotated.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'repl-cp-opt';
      btn.textContent = opt.txt;
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        repl.cpTotal++;
        if (opt.isRight) {
          repl.cpHits++;
          btn.classList.add('is-correct');
          cpFbEl.textContent = item.why;
        } else {
          btn.classList.add('is-wrong');
          cpFbEl.textContent = `Revise: ${item.why}`;
          cpOptsEl.querySelectorAll('.repl-cp-opt').forEach((b, k) => {
            if (rotated[k].isRight) b.classList.add('is-correct');
          });
        }
        cpOptsEl.querySelectorAll('.repl-cp-opt').forEach((b) => { b.disabled = true; });
        if (cpScoreEl) cpScoreEl.textContent = `Acertos: ${repl.cpHits} / ${repl.cpTotal}`;
      });
      cpOptsEl.appendChild(btn);
    });
    if (cpScoreEl) cpScoreEl.textContent = `Acertos: ${repl.cpHits} / ${repl.cpTotal}`;
    cpCard.hidden = false;
  };

  const updateStatusForPos = (pos) => {
    const n = repl.dna.length;
    const o = getOrg();
    const okLen = o.okazakiLen;
    const limits = getStepLimits(n, okLen);
    if (backBtn) backBtn.disabled = pos <= 0;
    if (scrubberEl) {
      scrubberEl.max = String(limits.maxPos);
      scrubberEl.value = String(pos);
      const openShown = pos <= 0 ? 0 : Math.min(n, pos - 1);
      const phaseTxt = pos <= 0 ? 'Origem' : (pos >= limits.maxPos ? 'Concluído' : (openShown >= n ? 'Maturação pós-forquilha' : 'Forquilha ativa'));
      scrubberEl.setAttribute('aria-valuetext', `Passo ${pos} de ${limits.maxPos} (${phaseTxt}, ${openShown}/${n} pb)`);
    }
    if (!statusEl) return;

    if (pos >= limits.maxPos && limits.maxPos > 0) {
      notifyMissionDone('repl_complete');
    }
    statusEl.textContent = formatReplicationStatus(pos, {
      dna: repl.dna,
      comp: repl.comp,
      org: o,
      limits,
      isBasic: document.body?.getAttribute('data-layer') === 'basic',
      eukCtx: repl.eukCtx,
      compMap: COMP_DNA
    });
  };

  const resetStage = () => {
    clearTimers();
    setPlayUI(false);
    repl.idx = 0;
    repl.animP = 0;
    repl.askedSteps.clear();
    repl.resumeAfterCp = false;
    if (cpCard) cpCard.hidden = true;
    applyOrganismMeta();
    renderReplicationScene(0);
    scrollForkToFocus();
    updateStatusForPos(0);
  };

  const advanceOne = () => {
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) {
      setPlayUI(false);
      return false;
    }
    repl.idx++;
    animateToTarget(repl.idx);
    scrollForkToFocus();
    updateStatusForPos(repl.idx);
    return repl.idx < limits.maxPos;
  };

  const stepBackOne = () => {
    if (repl.idx <= 0) return false;
    repl.idx--;
    animateToTarget(repl.idx);
    scrollForkToFocus();
    updateStatusForPos(repl.idx);
    return true;
  };

  const maybeAutoCheckpoint = () => {
    if (!cpToggle?.checked) return false;
    const o = getOrg();
    const openCount = repl.idx - 1;
    let kind = null;
    if (repl.idx === 1) kind = 'hel';
    else if (openCount === o.okazakiLen) kind = 'pol';
    else if (repl.idx === o.okazakiLen + 3) kind = 'topo';
    else if (openCount === o.okazakiLen * 2) kind = 'fix';
    if (!kind || repl.askedSteps.has(kind)) return false;
    repl.askedSteps.add(kind);
    openCheckpoint(kind, true);
    return true;
  };

  // Máquina de estados contínua em um único loop rAF (elimina movimento aos soluços setTimeout × rAF)
  const tickPlay = () => {
    if (!repl.playing || !repl.dna.length) return;
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) {
      setPlayUI(false);
      return;
    }
    if (repl.rafId) cancelAnimationFrame(repl.rafId);
    const reduce = isReducedMotion();
    let lastTs = performance.now();
    let lastInt = repl.idx;
    const stepLoop = (now) => {
      if (!repl.playing) {
        repl.rafId = 0;
        return;
      }
      const speed = Math.max(160, Number(speedSel?.value || 650));
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;
      repl.animP = Math.min(limits.maxPos, repl.animP + (dt / speed));
      const curInt = Math.floor(repl.animP);
      if (curInt > lastInt) {
        lastInt = curInt;
        repl.idx = curInt;
        scrollForkToFocus();
        updateStatusForPos(curInt);
        if (maybeAutoCheckpoint()) {
          repl.rafId = 0;
          return;
        }
      }
      renderReplicationScene(reduce ? repl.idx : repl.animP);
      if (repl.animP >= limits.maxPos - 0.0001) {
        repl.animP = limits.maxPos;
        repl.idx = limits.maxPos;
        renderReplicationScene(repl.idx);
        scrollForkToFocus();
        updateStatusForPos(repl.idx);
        repl.rafId = 0;
        setPlayUI(false);
      } else {
        repl.rafId = requestAnimationFrame(stepLoop);
      }
    };
    repl.rafId = requestAnimationFrame(stepLoop);
  };

  const switchOrganism = (orgKey, isManual = true) => {
    if (isManual) repl.userPickedOrg = true;
    if (repl.org === orgKey) return;
    repl.org = orgKey;
    resetStage();
  };

  const jumpToPos = (targetPos) => {
    if (!repl.dna.length) return;
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    const clamped = Math.max(0, Math.min(limits.maxPos, Math.round(targetPos)));
    clearTimers();
    setPlayUI(false);
    if (cpCard) cpCard.hidden = true;
    repl.idx = clamped;
    repl.animP = clamped;
    renderReplicationScene(clamped);
    scrollForkToFocus(true);
    updateStatusForPos(clamped);
  };

  prokBtn?.addEventListener('click', () => switchOrganism('prok', true));
  eukBtn?.addEventListener('click', () => switchOrganism('euk', true));
  eukInternalBtn?.addEventListener('click', () => {
    repl.eukCtx = 'internal';
    applyOrganismMeta();
    renderReplicationScene(repl.animP);
    updateStatusForPos(repl.idx);
  });
  eukTelomereBtn?.addEventListener('click', () => {
    repl.eukCtx = 'telomere';
    applyOrganismMeta();
    renderReplicationScene(repl.animP);
    updateStatusForPos(repl.idx);
  });
  tromboneToggle?.addEventListener('change', () => renderReplicationScene(repl.animP));
  scrubberEl?.addEventListener('input', () => jumpToPos(Number(scrubberEl.value)));

  dialog.querySelectorAll('.repl-leg-pill[data-focus]').forEach((pill) => {
    const f = pill.dataset.focus;
    pill.addEventListener('click', () => {
      const note = getOrg().focusNotes?.[f];
      if (note && statusEl) statusEl.textContent = note;
    });
    const setHover = (on) => {
      if (!repl.sceneSvg) return;
      if (on && f) repl.sceneSvg.dataset.focusHover = f;
      else delete repl.sceneSvg.dataset.focusHover;
    };
    pill.addEventListener('mouseenter', () => setHover(true));
    pill.addEventListener('mouseleave', () => setHover(false));
    pill.addEventListener('focus', () => setHover(true));
    pill.addEventListener('blur', () => setHover(false));
  });
  bidirMiniEl?.addEventListener('click', () => {
    repl.forkDir = repl.forkDir === 'right' ? 'left' : 'right';
    if (forkDirNoteEl) forkDirNoteEl.hidden = repl.forkDir !== 'left';
    renderReplicationScene(repl.animP);
    scrollForkToFocus(true);
  });
  const startMismatchFixPhase = (byUser = false) => {
    const ctx = repl.mismatchCtx;
    if (!ctx || ctx.phase !== 'wait') return;
    ctx.phase = 'fix';
    ctx.resolvedByUser = byUser;
    repl.proofTotal = (repl.proofTotal || 0) + 1;
    if (byUser) repl.proofHits = (repl.proofHits || 0) + 1;
    if (repl.mismatchWaitTimer) {
      clearTimeout(repl.mismatchWaitTimer);
      repl.mismatchWaitTimer = 0;
    }
    if (repl.mismatchWaitRaf) {
      cancelAnimationFrame(repl.mismatchWaitRaf);
      repl.mismatchWaitRaf = 0;
    }
    if (repl.mismatchRaf) {
      cancelAnimationFrame(repl.mismatchRaf);
      repl.mismatchRaf = 0;
    }
    const { tmplB, okB, wrongB } = ctx;
    const fidelityStr = byUser
      ? `Fidelidade: 10⁻⁷ (Exo 3'→5' ativa · ${repl.proofHits}/${repl.proofTotal} acertos)`
      : `Fidelidade: 10⁻⁷ (Exo 3'→5' automática · ${repl.proofHits || 0}/${repl.proofTotal} acertos manuais)`;
    if (statusEl) {
      statusEl.textContent = byUser
        ? `✓ Reflexo Exonucleásico! Você acionou Exo 3'→5': clivando dNMP (${wrongB}) e restaurando ${tmplB}=${okB} · ${fidelityStr}`
        : `[Fase 2/3 · Proofreading] DNA Polimerase recua 3'→5': domínio exonucleásico (Exo 3'→5') cliva dNMP (${wrongB}) · ${fidelityStr}`;
    }
    if (isReducedMotion()) {
      repl.mismatchCol = -1;
      repl.mismatchPhase = 0;
      repl.mismatchCtx = null;
      renderReplicationScene(repl.animP);
      if (statusEl) {
        statusEl.textContent = byUser
          ? `✓ Revisão manual Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado por você e substituído por ${tmplB}=${okB}!`
          : `Revisão Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado e substituído pelo par correto ${tmplB}=${okB} ✓`;
      }
      return;
    }
    const startT = performance.now();
    const fixDur = 1800;
    let enteredStage3 = false;
    const tickFix = (now) => {
      const f = Math.min(1, (now - startT) / fixDur);
      const p = 0.38 + f * 0.62;
      repl.mismatchPhase = p;
      if (p >= 0.70 && !enteredStage3 && statusEl) {
        enteredStage3 = true;
        statusEl.textContent = `[Fase 3/3 · Correção] Sítio ativo recebe dNTP cognato (${okB}), libera PPi e restaura pareamento Watson-Crick ${tmplB}=${okB}.`;
      }
      renderReplicationScene(repl.animP);
      if (f < 1) {
        repl.mismatchRaf = requestAnimationFrame(tickFix);
      } else {
        repl.mismatchRaf = 0;
        repl.mismatchCol = -1;
        repl.mismatchPhase = 0;
        repl.mismatchCtx = null;
        renderReplicationScene(repl.animP);
        if (statusEl) {
          statusEl.textContent = byUser
            ? `✓ Revisão manual Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado por você e substituído por ${tmplB}=${okB}!`
            : `Revisão Exo 3'→5' concluída: erro ${tmplB}·${wrongB} excisado e substituído pelo par correto ${tmplB}=${okB} ✓`;
        }
      }
    };
    repl.mismatchRaf = requestAnimationFrame(tickFix);
  };

  popCloseBtn?.addEventListener('click', closeMolPopover);
  mismatchBtn?.addEventListener('click', () => {
    if (!repl.dna.length) return;
    clearTimers();
    setPlayUI(false);
    const n = repl.dna.length;
    if (repl.idx < 3 || repl.idx > n) {
      const target = Math.min(n, Math.max(2, 4));
      repl.idx = target;
      repl.animP = target;
      updateStatusForPos(target);
      scrollForkToFocus(true);
    }
    repl.mismatchCol = Math.min(n - 1, Math.max(0, repl.idx - 2));
    const tmplB = repl.dna[repl.mismatchCol];
    const okB = COMP_DNA[tmplB] || repl.comp[repl.mismatchCol];
    const wrongB = findMismatchBase(okB);
    repl.mismatchCtx = { tmplB, okB, wrongB, resolvedByUser: false, phase: 'wait' };
    closeMolPopover();
    if (statusEl) {
      statusEl.textContent = `[Fase 1/3 · Reflexo Exo 3'→5'] Posição ${repl.mismatchCol + 1}: erro ${tmplB}·${wrongB}! Clique na base vermelha para excisar (ou aguarde revisão automática).`;
    }
    repl.mismatchPhase = 0.24;
    repl.mismatchWaitFrac = 1;
    renderReplicationScene(repl.animP);
    if (isReducedMotion()) {
      repl.mismatchWaitTimer = setTimeout(() => {
        repl.mismatchWaitTimer = 0;
        if (repl.mismatchCtx?.phase === 'wait') startMismatchFixPhase(false);
      }, 1800);
      return;
    }
    const waitStart = performance.now();
    const waitDur = 3200;
    const tickWaitRing = (now) => {
      if (repl.mismatchCtx?.phase !== 'wait') {
        repl.mismatchWaitRaf = 0;
        return;
      }
      const remFrac = Math.max(0, 1 - (now - waitStart) / waitDur);
      repl.mismatchWaitFrac = remFrac;
      const ringEl = repl.sceneSvg?.querySelector('.repl-reflex-ring');
      if (ringEl) {
        const circ = 2 * Math.PI * 21;
        ringEl.setAttribute('stroke-dashoffset', (circ * (1 - remFrac)).toFixed(1));
      }
      if (remFrac > 0) {
        repl.mismatchWaitRaf = requestAnimationFrame(tickWaitRing);
      } else {
        repl.mismatchWaitRaf = 0;
      }
    };
    repl.mismatchWaitRaf = requestAnimationFrame(tickWaitRing);
    const waitTimer = setTimeout(() => {
      repl.timers.delete(waitTimer);
      if (repl.mismatchCtx?.phase === 'wait') {
        startMismatchFixPhase(false);
      }
    }, waitDur);
    repl.timers.add(waitTimer);
  });

  forkTrack?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('.repl-svg-enz-hit[data-enz]');
    if (hit) {
      if (hit.dataset.enz === 'exo-fix' && repl.mismatchCtx?.phase === 'wait') {
        startMismatchFixPhase(true);
        return;
      }
      openMolPopover(hit.dataset.enz);
      return;
    }
    closeMolPopover();
  });
  forkTrack?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target.closest?.('.repl-svg-enz-hit[data-enz]');
    if (hit) {
      e.preventDefault();
      if (hit.dataset.enz === 'exo-fix' && repl.mismatchCtx?.phase === 'wait') {
        startMismatchFixPhase(true);
        return;
      }
      openMolPopover(hit.dataset.enz);
    }
  });
  challengeBtn?.addEventListener('click', () => {
    const wasResume = repl.resumeAfterCp || repl.playing;
    clearTimers();
    setPlayUI(false);
    const o = getOrg();
    const openCount = Math.max(0, repl.idx - 1);
    const kind = repl.idx === 0 || repl.idx === 1
      ? 'hel'
      : (openCount >= o.okazakiLen * 2 ? 'fix' : (openCount >= o.okazakiLen ? 'pol' : 'topo'));
    const chosen = cpCard && !cpCard.hidden ? repl.manualIdx++ : kind;
    openCheckpoint(chosen, false);
    if (wasResume) repl.resumeAfterCp = true;
  });
  cpNextBtn?.addEventListener('click', hideCheckpoint);

  const openModal = () => {
    const dna = getDna();
    repl.dna = dna;
    repl.wildDna = getWildDna?.() || '';
    repl.comp = dna.split('').map(b => COMP_DNA[b] || b).join('');
    const pref = getPreferredOrg?.();
    const nextRefKey = pref?.refKey || '';
    if (nextRefKey !== repl.lastAutoRefKey) {
      repl.lastAutoRefKey = nextRefKey;
      repl.userPickedOrg = false;
    }
    if (!repl.userPickedOrg && pref?.org) {
      repl.org = pref.org;
    }
    applyOrganismMeta();
    closeMolPopover();
    const hasDna = dna.length > 0;
    if (emptyBox) emptyBox.hidden = hasDna;
    if (stage) stage.hidden = !hasDna;
    if (hasDna) resetStage();
    if (!dialog.open) dialog.showModal();
    if (hasDna) setReplViewMode(getGlobalViewMode(), { persist: false, animate: false });
  };

  if (bindOpenBtn) openBtn.addEventListener('click', openModal);
  closeBtn?.addEventListener('click', () => { clearTimers(); setPlayUI(false); disposeRepl3d(); setReplViewMode('2d', { persist: false, animate: false }); replViewSwitch?.sync(getGlobalViewMode()); dialog.close(); });
  dialog.addEventListener('close', () => { clearTimers(); setPlayUI(false); disposeRepl3d(); setReplViewMode('2d', { persist: false, animate: false }); replViewSwitch?.sync(getGlobalViewMode()); });

  demoBtn?.addEventListener('click', async () => {
    await onLoadDemo?.();
    openModal();
  });

  playBtn?.addEventListener('click', () => {
    if (repl.playing) {
      clearTimers();
      setPlayUI(false);
      statusEl?.setAttribute('aria-live', 'polite');
      return;
    }
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) resetStage();
    statusEl?.setAttribute('aria-live', 'off');
    setPlayUI(true);
    playReplicationTick('at');
    tickPlay();
  });

  backBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    stepBackOne();
  });

  stepBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    const limits = getStepLimits(repl.dna.length, getOrg().okazakiLen);
    if (repl.idx >= limits.maxPos) resetStage();
    else advanceOne();
  });

  resetBtn?.addEventListener('click', resetStage);
  document.getElementById('repl-export-png-btn')?.addEventListener('click', () => {
    if (is3dVisible(replViewMode) && replStage3d) {
      replStage3d.exportPng('replicacao-dna-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Replicação 3D (WebGL)');
      return;
    }
    const svg = repl.sceneSvg || forkTrack?.querySelector('svg');
    exportSvgAsPng(svg, 'replicacao-dna-proteinsynthesis.png', { scale: 2, withBg: true, caption: 'ProteinSynthesis 3.0 · Replicação Semiconservativa', scaleBar: '2,0 nm B-DNA' });
  });
  document.getElementById('repl-export-svg-btn')?.addEventListener('click', () => {
    const svg = repl.sceneSvg || forkTrack?.querySelector('svg');
    exportSvgAsFile(svg, 'replicacao-dna-proteinsynthesis.svg', { withBg: true, caption: 'ProteinSynthesis 3.0 · Replicação Semiconservativa', scaleBar: '2,0 nm B-DNA' });
  });

  openTxBridgeBtn?.addEventListener('click', () => {
    clearTimers();
    setPlayUI(false);
    Promise.resolve(onOpenTranscription?.()).finally(() => {
      if (dialog.open) dialog.close();
    });
  });

  createStudioTransport({
    rootEl: dialog,
    speedSelectEl: speedSel,
    initialSpeedMult: Number(getPref('proteinSynthesis.animSpeedMult', '1')) || 1,
    onTogglePlay: () => playBtn?.click(),
    onStepPrev: () => {
      if (backBtn && !backBtn.disabled) backBtn.click();
    },
    onStepNext: () => stepBtn?.click(),
    onReset: () => resetBtn?.click(),
    onSettingsChange: (detail) => {
      if (detail?.studioDefaultOrg === 'euk' || detail?.studioDefaultOrg === 'prok') {
        repl.org = detail.studioDefaultOrg;
        if (dialog.open) {
          applyOrganismMeta();
          resetStage();
        }
      }
    }
  });

  return {
    openModal,
    purgeStage: () => {
      clearTimers();
      setPlayUI(false);
      disposeRepl3d();
      setReplViewMode('2d', { persist: false, animate: false });
      if (repl.layerEls) {
        Object.values(repl.layerEls).forEach((el) => {
          if (el) {
            el.innerHTML = '';
            el._lastPoolHtml = '';
          }
        });
      }
      repl.scenePool?.clear();
    }
  };
}

