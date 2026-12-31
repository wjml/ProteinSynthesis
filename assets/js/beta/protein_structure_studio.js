/**
 * assets/js/beta/protein_structure_studio.js
 * Estúdio Interativo 3D Esquematizado dos 4 Níveis Estruturais Polipeptídicos:
 * - Morphing geométrico contínuo dos mesmos resíduos (1ª linear → 2ª hélice 3D → 3ª glóbulo 3D → 4ª oligômero)
 * - 1ª Primária (plano amida isométrico 3D trans ω≈180°, φ/ψ e sequência N→C)
 * - 2ª Secundária (α-hélice ribbon 3D z-ordered, folha-β pregueada antiparalela/paralela, Chou-Fasman & Ramachandran)
 * - 3ª Terciária (glóbulo volumétrico 3D, agitação térmica Browniana >42 °C e renaturação animada de Anfinsen)
 * - 4ª Quaternária (Colágeno em trança 3D z-ordered, Insulina A+B e Hemoglobina HbA/HbS β₁→β₂ com Mini-Inset Hemácia)
 */

import { hydrateIcons } from './icons.js';
import { translateElementIfNeeded } from './core/i18n.js';
import { bindTtsButton, cancelAllTts, bindAccessibleTablist } from './a11y_tts.js';
import {
  resolveStructureModel,
  predictSecondaryStructure,
  analyzeTertiaryForces
} from './protein_structure_engine.js';
import { PROT_CHECKPOINTS, getCheckpointsForLayer } from './dogma_engine.js';
import { createStudioTransport } from './studio_transport.js';
import { getPref } from './store.js';
import { createMemoCache } from './svg_scene_pool.js';
import { isReducedMotion, shuffleCheckpointOptions } from './core/dom_utils.js';
import {
  getGlobalViewMode,
  setGlobalViewMode,
  subscribeGlobalViewMode,
  normalizeViewMode,
  is2dVisible,
  is3dVisible,
  mountViewModeSwitch,
  wrapDualStagePair,
  applyDualStageMode,
  cancelDualStageMorph
} from './core/view_mode_3d.js';
import { exportSvgAsPng, exportSvgAsFile } from './core/svg_export.js';
import { playFoldingChord, playScrubDetent } from './audio_synth.js';
import { createProteinStructureRenderer } from './protein_structure_renderer.js';
import {
  emitLensFocusFrom3d,
  emitLiveMutationRequest,
  buildMutationCascadeSummary
} from './linked_lens_bus.js';

export function initProteinStructureController({ getContext, onCureHbS, onLevelView, onInspectAa } = {}) {
  const dialog = document.getElementById('protein-structure-dialog');
  if (!dialog) return null;

  const kickerEl = document.getElementById('prot-struct-kicker');
  const presetSel = document.getElementById('prot-preset-select');
  const speedSel = document.getElementById('prot-speed');
  const closeBtn = document.getElementById('prot-close-btn');
  const ttsBtn = document.getElementById('prot-tts-btn');
  const tabsRoot = document.getElementById('prot-level-tabs');
  const hudModelEl = document.getElementById('prot-hud-model');
  const hudBondsEl = document.getElementById('prot-hud-bonds');
  const hudFoldEl = document.getElementById('prot-hud-fold');
  const svgEl = document.getElementById('prot-struct-svg');
  const view3dBtn = document.getElementById('prot-view-3d-btn');
  const stage3dEl = document.getElementById('prot-stage-3d');
  const protDualPair = wrapDualStagePair(svgEl, stage3dEl);
  let protViewSwitch = null;
  let shell3d = null;
  const denatBox = document.getElementById('prot-denat-box');
  const tempSlider = document.getElementById('prot-temp-slider');
  const tempValEl = document.getElementById('prot-temp-val');
  const phSlider = document.getElementById('prot-ph-slider');
  const phValEl = document.getElementById('prot-ph-val');
  const dttToggle = document.getElementById('prot-dtt-toggle');
  const ureaToggle = document.getElementById('prot-urea-toggle');
  const renatureBtn = document.getElementById('prot-renature-btn');
  const poeCard = document.getElementById('prot-poe-card');
  const poeFbEl = document.getElementById('prot-poe-fb');
  const hbBox = document.getElementById('prot-hb-box');
  const hbaBtn = document.getElementById('prot-hba-btn');
  const hbsBtn = document.getElementById('prot-hbs-btn');
  const cureHbsBtn = document.getElementById('prot-cure-hbs-btn');
  const hbsPoeCard = document.getElementById('prot-hbs-poe');
  const hbsPoeFb = document.getElementById('prot-hbs-poe-fb');
  const cpCard = document.getElementById('prot-cp-card');
  const cpCloseBtn = document.getElementById('prot-cp-close');
  const cpQEl = document.getElementById('prot-cp-q');
  const cpOptsEl = document.getElementById('prot-cp-opts');
  const cpFbEl = document.getElementById('prot-cp-fb');
  const challengeBtn = document.getElementById('prot-challenge-btn');
  const statusEl = document.getElementById('prot-status');
  const scrubber = document.getElementById('prot-scrubber');
  const scrubberLabel = document.getElementById('prot-scrubber-label');
  const playBtn = document.getElementById('prot-play-btn');
  const prevBtn = document.getElementById('prot-prev-btn');
  const nextBtn = document.getElementById('prot-next-btn');
  const resetBtn = document.getElementById('prot-reset-btn');

  const st = {
    preset: 'workbench',
    level: 1,
    progress: 0, // 0..300 (1ª=0, 2ª=100, 3ª=200, 4ª=300)
    playing: false,
    rafId: 0,
    thermalRaf: 0,
    thermalPhase: 0,
    betaMode: 'anti', // 'anti' | 'para'
    tempC: 37,
    pH: 7.4,
    hasDtt: false,
    hasUrea: false,
    insulinMisfolded: false,
    forceHbS: false,
    cpIdx: 0,
    cpHits: 0,
    cpTotal: 0,
    renatureNote: '',
    lastStatusText: '',
    allostericT: 1,
    allostericRaf: 0,
    lastResidues: [],
    viewMode: '2d',
    repr3d: 'cartoon',
    color3d: 'chem',
    autoSpin3d: false,
    loadedPdb: null
  };

  let stage3d = null;
  let threeMods = null;
  let matBank3d = null;
  let thermal3dPhase = 0;
  let lastTopoKey3d = '';
  let beta3dBtn = null;
  let lastFitKey3d = '';
  let protEnsureToken = 0;

  const levelTargets = { 1: 0, 2: 100, 3: 200, 4: 300 };

  const dataMemo = createMemoCache();
  let solventFx = null;
  let solventParticles = null;
  let lastDetentBucket = 0;

  const ensureSolventFx = () => {
    const host = svgEl?.parentElement;
    if (!host || solventFx) {
      solventFx?.start();
      return;
    }
    import('./canvas_fx_layer.js').then(({ mountCanvasFxLayer, createBrownianParticles, drawBrownianField }) => {
      if (!dialog.open || solventFx) return;
      solventFx = mountCanvasFxLayer(host, {
        dprCap: 2,
        onDraw: (ctx, { width, height, dt, palette }) => {
          if (!solventParticles) solventParticles = createBrownianParticles(68, { width, height });
          drawBrownianField(ctx, solventParticles, dt, st.tempC, { width, height }, palette);
        }
      });
      solventFx?.start();
    }).catch(() => {});
  };

  const resetDenatState = () => {
    st.tempC = 37;
    st.pH = 7.4;
    st.hasDtt = false;
    st.hasUrea = false;
    st.insulinMisfolded = false;
    st.renatureNote = '';
    if (tempSlider) tempSlider.value = '37';
    if (tempValEl) tempValEl.textContent = '37 °C';
    if (phSlider) phSlider.value = '7.4';
    if (phValEl) phValEl.textContent = '7.4';
    if (dttToggle) dttToggle.checked = false;
    if (ureaToggle) ureaToggle.checked = false;
  };

  const stopAllosteric = () => {
    if (st.allostericRaf) {
      cancelAnimationFrame(st.allostericRaf);
      st.allostericRaf = 0;
    }
  };

  const stopThermal = () => {
    if (st.thermalRaf) {
      cancelAnimationFrame(st.thermalRaf);
      st.thermalRaf = 0;
    }
    psRenderer.setTransform('morphBack', null);
    psRenderer.setTransform('morphFront', null);
  };

  const stopAnim = () => {
    st.playing = false;
    statusEl?.setAttribute('aria-live', 'polite');
    if (st.rafId) {
      cancelAnimationFrame(st.rafId);
      st.rafId = 0;
    }
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.setAttribute('aria-label', 'Animar dobramento 1ª→4ª');
      playBtn.title = 'Animar dobramento 1ª→4ª (Espaço)';
      playBtn.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
      hydrateIcons(playBtn);
    }
  };

  const syncThermalLoop = () => {
    const shouldRun = dialog.open && st.level === 3 && st.tempC > 42 && !isReducedMotion() && !st.playing && !st.rafId;
    if (!shouldRun) {
      stopThermal();
      return;
    }
    if (st.thermalRaf) return;
    let lastTs = performance.now();
    let lastDrawTs = lastTs;
    const stepThermal = (now) => {
      if (!dialog.open || st.level !== 3 || st.tempC <= 42 || st.playing || st.rafId) {
        stopThermal();
        return;
      }
      const dt = Math.min(64, now - lastTs);
      lastTs = now;
      st.thermalPhase += dt * (0.008 + ((st.tempC - 42) / 55) * 0.014);
      // Agitação térmica Browniana individual por resíduo + ondas térmicas (throttle ~30 fps)
      if (now - lastDrawTs >= 33) {
        lastDrawTs = now;
        psRenderer.setTransform('morphBack', null);
        psRenderer.setTransform('morphFront', null);
        renderSvg();
      }
      st.thermalRaf = requestAnimationFrame(stepThermal);
    };
    st.thermalRaf = requestAnimationFrame(stepThermal);
  };

  const computeCurrentData = () => {
    const ctx = getContext?.() || {};
    const analysis = ctx.analysis || null;
    const dnaKey = analysis?.dna || '';
    const wildKey = ctx.wildAnalysis?.dna || '';
    const memoKey = `${st.preset}|${st.forceHbS ? 1 : 0}|${dnaKey}|${wildKey}|${ctx.activeRef?.id || ''}|${st.tempC}|${st.pH}|${st.hasDtt ? 1 : 0}|${st.hasUrea ? 1 : 0}|${st.insulinMisfolded ? 1 : 0}`;
    return dataMemo.get(memoKey, () => {
      const model = resolveStructureModel(st.preset, analysis, {
        forceSickleVariant: st.forceHbS,
        title: ctx.title || ctx.customTitle || '',
        activeRef: ctx.activeRef || null,
        wildAnalysis: ctx.wildAnalysis || null
      });
      const wildRes = model.key === 'workbench' && ctx.wildAnalysis?.protein
        ? ctx.wildAnalysis.protein.filter(r => r && r.aa !== '*')
        : [];
      const ss = predictSecondaryStructure(model.residues);
      const forces = analyzeTertiaryForces(model.residues, {
        tempC: st.tempC,
        pH: st.pH,
        hasDtt: st.hasDtt,
        hasUrea: st.hasUrea,
        presetKey: model.key,
        irreversibleMisfold: st.insulinMisfolded
      });
      return { model, ss, forces, wildRes };
    });
  };

  const psRenderer = createProteinStructureRenderer({
    svgEl, dialog, st, computeCurrentData, onLevelView, syncThermalLoop,
    ui: { kickerEl, tabsRoot, denatBox, hbBox, cureHbsBtn, hbaBtn, hbsBtn, hudModelEl, hudBondsEl, hudFoldEl, scrubber, scrubberLabel, statusEl }
  });

  const disposeStage3d = () => {
    matBank3d?.dispose?.();
    matBank3d = null;
    stage3d?.dispose?.();
    stage3d = null;
    lastFitKey3d = '';
    lastTopoKey3d = '';
    if (shell3d?.tooltipEl) shell3d.tooltipEl.hidden = true;
  };

  const render3dScene = () => {
    if (!is3dVisible(st.viewMode) || !stage3d || !threeMods) return;
    const { THREE, createMolMaterialBank, readThemePalette3d, buildProtein3dScene, getProtein3dTopologyKey, buildPdb3dScene, getPdb3dTopologyKey, updatePdb3dState } = threeMods;
    if (!matBank3d) {
      matBank3d = createMolMaterialBank(THREE, readThemePalette3d());
      matBank3d.setClipPlane?.(stage3d.getCutawayPlane?.());
    }
    const curDetail = threeMods.readDetailLevel3d ? threeMods.readDetailLevel3d() : 'intermediate';
    if (beta3dBtn) {
      beta3dBtn.hidden = Boolean(st.loadedPdb || st.level !== 2);
      beta3dBtn.textContent = st.betaMode === 'para' ? 'β: Paralela' : 'β: Antiparalela';
    }
    let group;
    let fitKey;
    if (st.loadedPdb) {
      const pdbOpts = { repr: st.repr3d, colorMode: st.color3d, detailLevel: curDetail };
      const topoKey = getPdb3dTopologyKey ? `pdb:${getPdb3dTopologyKey(st.loadedPdb, pdbOpts)}` : '';
      const curGrp = stage3d.getSceneGroup?.();
      if (curGrp && updatePdb3dState && topoKey && topoKey === lastTopoKey3d) {
        updatePdb3dState(curGrp, st.loadedPdb, pdbOpts, THREE, matBank3d);
        stage3d.refreshAnnotations?.(curDetail);
        return;
      }
      lastTopoKey3d = topoKey;
      fitKey = `pdb:${st.loadedPdb.title || ''}:${st.loadedPdb.residueCount || 0}`;
      group = buildPdb3dScene(THREE, st.loadedPdb, pdbOpts, matBank3d);
    } else {
      const { model, ss, forces, wildRes } = computeCurrentData();
      const protOpts = {
        model,
        ss,
        forces,
        wildRes,
        level: st.level,
        progress: st.progress,
        betaMode: st.betaMode,
        tempC: st.tempC,
        pH: st.pH,
        hasDtt: st.hasDtt,
        hasUrea: st.hasUrea,
        allostericT: st.allostericT,
        repr: st.repr3d,
        colorMode: st.color3d,
        detailLevel: curDetail
      };
      const topoKey = getProtein3dTopologyKey ? `prot:${getProtein3dTopologyKey(protOpts)}` : '';
      const curGrp = stage3d.getSceneGroup?.();
      if (topoKey && topoKey === lastTopoKey3d && curGrp) {
        threeMods.updateProtein3dState?.(curGrp, protOpts, THREE, matBank3d);
        stage3d.markAnnotationsDirty?.();
        return;
      }
      lastTopoKey3d = topoKey;
      fitKey = `model:${model?.key || 'wb'}:L${st.level}:${model?.isSickleMode ? 'hbs' : 'wt'}:${st.hasDtt ? 'dtt' : 'ok'}`;
      group = buildProtein3dScene(THREE, protOpts, matBank3d);
    }
    const fitMode = fitKey !== lastFitKey3d ? 'always' : 'none';
    lastFitKey3d = fitKey;
    stage3d.setSceneGroup(group, { fit: fitMode, detailLevel: curDetail });
    stage3d.setAutoSpin(st.autoSpin3d);
  };

  const ensureProtStageAndRender = async () => {
    if (!stage3dEl) return;
    const token = ++protEnsureToken;
    try {
      if (!threeMods) {
        const [stageMod, matMod, protMod, pdbMod] = await Promise.all([
          import('./three/mol_stage_3d.js'),
          import('./three/mol_materials_3d.js'),
          import('./three/scene_protein_3d.js'),
          import('./three/scene_pdb_3d.js')
        ]);
        if (token !== protEnsureToken || !dialog.open || !is3dVisible(st.viewMode)) return;
        threeMods = {
          THREE: stageMod.THREE,
          createMolStage3d: stageMod.createMolStage3d,
          ensureStage3dShell: stageMod.ensureStage3dShell,
          createMolMaterialBank: matMod.createMolMaterialBank,
          readThemePalette3d: matMod.readThemePalette3d,
          readDetailLevel3d: matMod.readDetailLevel3d,
          buildProtein3dScene: protMod.buildProtein3dScene,
          updateProtein3dState: protMod.updateProtein3dState,
          getProtein3dTopologyKey: protMod.getProtein3dTopologyKey,
          updateThermalVibration: protMod.updateThermalVibration,
          buildPdb3dScene: pdbMod.buildPdb3dScene,
          getPdb3dTopologyKey: pdbMod.getPdb3dTopologyKey,
          updatePdb3dState: pdbMod.updatePdb3dState,
          highlightPdbResidue: pdbMod.highlightPdbResidue
        };
      }
      if (!shell3d) {
        shell3d = threeMods.ensureStage3dShell(stage3dEl, {
          prefix: 'prot',
          ariaLabel: 'Palco 3D interativo de estrutura proteica — arraste para girar ou use as setas do teclado',
          showReprColor: true
        });
        const hudEl = stage3dEl.querySelector('.three-stage-hud');
        if (hudEl && !beta3dBtn) {
          beta3dBtn = document.createElement('button');
          beta3dBtn.type = 'button';
          beta3dBtn.id = 'prot-3d-beta-btn';
          beta3dBtn.className = 'beta-btn-mini';
          beta3dBtn.hidden = true;
          beta3dBtn.textContent = 'β: Antiparalela';
          beta3dBtn.addEventListener('click', () => {
            st.betaMode = st.betaMode === 'anti' ? 'para' : 'anti';
            renderSvg();
          });
          hudEl.insertBefore(beta3dBtn, shell3d.labelsBtn || null);
        }
        shell3d.reprSel?.addEventListener('change', () => { st.repr3d = shell3d.reprSel.value || 'cartoon'; render3dScene(); });
        shell3d.colorSel?.addEventListener('change', () => { st.color3d = shell3d.colorSel.value || 'chem'; render3dScene(); });
        shell3d.labelsBtn?.addEventListener('click', () => {
          const next = shell3d.labelsBtn.getAttribute('aria-pressed') !== 'true';
          shell3d.labelsBtn.classList.toggle('active', next);
          shell3d.labelsBtn.setAttribute('aria-pressed', String(next));
          stage3d?.setLabelsVisible(next);
        });
        shell3d.cutBtn?.addEventListener('click', () => {
          stage3d?.setCutaway(!stage3d.isCutaway());
        });
        shell3d.spinBtn?.addEventListener('click', () => {
          st.autoSpin3d = !st.autoSpin3d;
          shell3d.spinBtn.classList.toggle('active', st.autoSpin3d);
          shell3d.spinBtn.setAttribute('aria-pressed', String(st.autoSpin3d));
          stage3d?.setAutoSpin(st.autoSpin3d);
        });
        shell3d.resetBtn?.addEventListener('click', () => { stage3d?.resetCamera(); });
      }
      if (!stage3d) {
        stage3d = threeMods.createMolStage3d(shell3d.canvasEl, {
          overlayHost: stage3dEl,
          prefix: 'prot',
          onLabelsChange: (vis) => {
            shell3d?.labelsBtn?.classList.toggle('active', Boolean(vis));
            shell3d?.labelsBtn?.setAttribute('aria-pressed', String(Boolean(vis)));
          },
          onThemeOrLevelChange: () => {
            matBank3d?.dispose?.();
            matBank3d = null;
            lastTopoKey3d = '';
            render3dScene();
          },
          onPick: (meta) => {
            if (!meta) return;
            emitLensFocusFrom3d(meta, '3d-protein');
            if (meta.kind === 'residue' && Number.isInteger(meta.resIdx)) {
              const aa = st.lastResidues[meta.resIdx];
              if (aa) {
                const ntIdx = meta.resIdx * 3 + 1;
                const ctx = getContext?.() || {};
                const curDna = String(ctx.analysis?.dna || '');
                const curBase = curDna[ntIdx] || '';
                const actions = curDna.length > ntIdx
                  ? [
                    { kind: 'label', label: 'Mutar base ao vivo:' },
                    ...['A', 'T', 'C', 'G'].map((b) => ({
                      label: b,
                      ariaLabel: `Mutar base ${ntIdx + 1} para ${b}`,
                      active: curBase === b,
                      onClick: () => {
                        emitLiveMutationRequest({ ntIdx, codonIdx: meta.resIdx, newBase: b, source: '3d-protein' });
                      }
                    }))
                  ]
                  : [];
                if (onInspectAa) {
                  actions.push({
                    label: 'Ver Aminoácido',
                    onClick: () => onInspectAa({
                      position: meta.resIdx + 1,
                      abbr: aa.abbr || aa.code3 || aa.aa,
                      aa: aa.aa,
                      name: aa.name || aa.aa,
                      type: aa.type || 'Apolar',
                      kd: aa.kd ?? 0,
                      mw: aa.mw ?? 110,
                      codon: aa.codon || ''
                    })
                  });
                }
                stage3d?.showInspector?.({
                  title: `${aa.abbr || aa.aa} #${meta.resIdx + 1} (${aa.name || aa.aa})`,
                  subtitle: `${aa.type || 'Apolar'}${aa.codon ? ` · ${aa.codon}` : ''}`,
                  body: curDna.length > ntIdx
                    ? 'Clique em A/T/C/G para mutar ao vivo este códon na Bancada e observar o impacto em cascata (DNA → mRNA → Dobra 3D).'
                    : (meta.body || meta.label || ''),
                  actions
                });
                return;
              }
            }
            if (meta.kind === 'pdb' && Number.isInteger(meta.resIdx)) {
              threeMods?.highlightPdbResidue?.(stage3d?.getSceneGroup?.(), meta.resIdx);
            }
            stage3d?.showInspector?.({
              title: meta.title || meta.label || '',
              subtitle: meta.subtitle || '',
              body: meta.body || meta.basicBody || ''
            });
          },
          onHover: (meta, cx, cy) => {
            const tip = shell3d?.tooltipEl;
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
            setViewMode('2d', { persist: false, animate: false });
            if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
          },
          onFrame: (group, dt) => {
            if (st.level === 3 && st.tempC > 42 && !st.loadedPdb) {
              thermal3dPhase += dt * (2.2 + ((st.tempC - 42) / 55) * 3.8);
              threeMods.updateThermalVibration(group, thermal3dPhase, st.tempC);
            }
          }
        });
      }
      if (!stage3d) return;
      stage3d.resume();
      stage3d.resize();
      render3dScene();
    } catch {
      setViewMode('2d', { persist: false, animate: false });
      if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
    }
  };

  const setViewMode = async (mode, { persist = false, animate = true } = {}) => {
    const prevMode = st.viewMode;
    const next = normalizeViewMode(mode);
    st.viewMode = next;
    protViewSwitch?.sync(next);
    if (persist) setGlobalViewMode(next, { sourceId: 'prot-studio' });
    if (is2dVisible(next) && st.level === 3 && dialog.open) ensureSolventFx();
    else if (!is2dVisible(next)) solventFx?.stop();
    if (!protDualPair) return;
    applyDualStageMode(protDualPair, prevMode, next, {
      animate,
      onBeforeShow3d: ensureProtStageAndRender,
      onMorph3dFrom2d: () => stage3d?.playMorphFrom2d?.(),
      onMorph3dTo2d: () => stage3d?.playMorphTo2d?.(),
      onAfterHide3d: () => {
        stage3d?.pause();
        if (shell3d?.tooltipEl) shell3d.tooltipEl.hidden = true;
      },
      onResize3d: () => stage3d?.resize?.()
    });
  };

  protViewSwitch = mountViewModeSwitch(view3dBtn, {
    initialMode: getGlobalViewMode(),
    onSelect: (m) => { setViewMode(m, { persist: true, animate: true }); }
  });
  subscribeGlobalViewMode(({ mode: gMode, sourceId }) => {
    if (sourceId === 'prot-studio') return;
    protViewSwitch?.sync(gMode);
    if (dialog.open) setViewMode(gMode, { persist: false, animate: true });
  });

  const cascadeCard = document.getElementById('prot-cascade-card');
  const cascadeSiteEl = document.getElementById('prot-cascade-site');
  const cascadeDnaEl = document.getElementById('prot-cascade-dna');
  const cascadeMrnaEl = document.getElementById('prot-cascade-mrna');
  const cascadeProtEl = document.getElementById('prot-cascade-protein');
  const cascadePhenoEl = document.getElementById('prot-cascade-pheno');

  const syncCascadeCard = () => {
    if (!cascadeCard) return;
    const ctx = getContext?.() || {};
    const { model } = computeCurrentData();
    const summary = buildMutationCascadeSummary({
      wildAnalysis: ctx.wildAnalysis || null,
      curAnalysis: ctx.analysis || null,
      activeRef: ctx.activeRef || null,
      model
    });
    cascadeCard.classList.toggle('is-mutated', Boolean(summary.hasMutation));
    if (cascadeSiteEl) cascadeSiteEl.textContent = summary.siteLabel;
    if (cascadeDnaEl) cascadeDnaEl.textContent = summary.dnaStage;
    if (cascadeMrnaEl) cascadeMrnaEl.textContent = summary.mrnaStage;
    if (cascadeProtEl) cascadeProtEl.textContent = summary.proteinStage;
    if (cascadePhenoEl) cascadePhenoEl.textContent = summary.phenotypeStage;
    translateElementIfNeeded(cascadeCard);
  };

  cascadeCard?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-prot-clinical-cmp]');
    if (!btn) return;
    const target = btn.dataset.protClinicalCmp;
    if (target === 'wt') {
      st.preset = 'workbench';
      if (presetSel) presetSel.value = 'workbench';
      st.forceSickleVariant = false;
      onCureHbS?.();
      document.getElementById('wb-revert-wt-btn')?.click();
      setTimeout(() => renderSvg(), 60);
      return;
    }
    if (target === 'sickle' || target === 'cftr' || target === 'thalassemia') {
      st.preset = 'workbench';
      if (presetSel) presetSel.value = 'workbench';
      st.forceSickleVariant = target === 'sickle';
      const refBtn = document.querySelector(`#wb-ref-list .ref-item[data-ref-id="${target}"]`);
      if (refBtn) refBtn.click();
      st.progress = 300;
      setTimeout(() => renderSvg(), 80);
    }
  });

  const renderSvg = () => {
    psRenderer.render();
    syncCascadeCard();
    if (is3dVisible(st.viewMode)) render3dScene();
  };

  const animateToProgress = (targetP, { durationMs = null } = {}) => {
    stopAnim();
    stopThermal();
    const fromP = st.progress;
    const clamped = Math.max(0, Math.min(300, targetP));
    if (isReducedMotion() || Math.abs(clamped - fromP) < 1) {
      st.progress = clamped;
      renderSvg();
      return;
    }
    const dur = durationMs ?? Math.min(2600, Math.max(420, Math.abs(clamped - fromP) * 8.5));
    const startT = performance.now();
    const tick = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      const ease = f * f * (3 - 2 * f);
      st.progress = fromP + (clamped - fromP) * ease;
      renderSvg();
      if (f < 1) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        st.rafId = 0;
        st.progress = clamped;
        renderSvg();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  const togglePlay = () => {
    if (st.loadedPdb && stage3d) {
      st.pdbSpin = !st.pdbSpin;
      stage3d.setAutoSpin(st.pdbSpin);
      if (playBtn) {
        playBtn.setAttribute('aria-pressed', String(st.pdbSpin));
        playBtn.setAttribute('aria-label', st.pdbSpin ? 'Pausar' : 'Reproduzir');
        playBtn.innerHTML = st.pdbSpin ? '<i class="fas fa-pause" aria-hidden="true"></i>' : '<i class="fas fa-play" aria-hidden="true"></i>';
        hydrateIcons(playBtn);
      }
      return;
    }
    if (st.playing) {
      stopAnim();
      syncThermalLoop();
      return;
    }
    stopThermal();
    if (st.progress >= 298) st.progress = 0;
    st.playing = true;
    statusEl?.setAttribute('aria-live', 'off');
    playFoldingChord(100);
    if (playBtn) {
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.setAttribute('aria-label', 'Pausar');
      playBtn.title = 'Pausar (Espaço)';
      playBtn.innerHTML = '<i class="fas fa-pause" aria-hidden="true"></i>';
      hydrateIcons(playBtn);
    }
    const startP = st.progress;
    const startT = performance.now();
    const speedMult = Number(speedSel?.value || getPref('proteinSynthesis.animSpeedMult', '1')) || 1;
    const totalMs = 5400 / Math.max(0.5, Math.min(2, speedMult));
    const tick = (now) => {
      if (!st.playing) return;
      const frac = (now - startT) / (totalMs * ((300 - startP) / 300 || 1));
      st.progress = Math.min(300, startP + (300 - startP) * frac);
      renderSvg();
      if (st.progress < 300) {
        st.rafId = requestAnimationFrame(tick);
      } else {
        stopAnim();
        syncThermalLoop();
      }
    };
    st.rafId = requestAnimationFrame(tick);
  };

  tabsRoot?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-prot-level]');
    if (!btn) return;
    st.loadedPdb = null;
    const lv = Number(btn.dataset.protLevel) || 1;
    stopAnim();
    stopThermal();
    st.renatureNote = '';
    const targetP = levelTargets[lv] ?? 0;
    if (isReducedMotion()) {
      st.progress = targetP;
      renderSvg();
      return;
    }
    // Inicia dentro da janela visual do nível (incl. 4ª Ordem) para controles imediatos + morphing suave
    const settleFrom = Math.max(0, Math.min(300, targetP + (st.progress > targetP ? 14 : -14)));
    st.progress = settleFrom;
    renderSvg();
    animateToProgress(targetP, { durationMs: 280 });
  });
  bindAccessibleTablist(tabsRoot, '[data-prot-level]');

  // Toggle interativo no SVG da Folha-β (Antiparalela ↔ Paralela)
  svgEl?.addEventListener('click', (e) => {
    const hit = e.target.closest?.('[data-prot-beta-mode]');
    if (hit) {
      st.betaMode = st.betaMode === 'anti' ? 'para' : 'anti';
      renderSvg();
    }
  });
  svgEl?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const hit = e.target.closest?.('[data-prot-beta-mode]');
    if (hit) {
      e.preventDefault();
      st.betaMode = st.betaMode === 'anti' ? 'para' : 'anti';
      renderSvg();
    }
  });

  presetSel?.addEventListener('change', () => {
    st.loadedPdb = null;
    st.preset = presetSel.value || 'workbench';
    resetDenatState();
    if (st.preset === 'hemoglobin') { st.forceHbS = false; st.allostericT = 0; }
    renderSvg();
  });

  tempSlider?.addEventListener('input', () => {
    st.tempC = Number(tempSlider.value);
    st.renatureNote = '';
    if (tempValEl) tempValEl.textContent = `${st.tempC} °C`;
    renderSvg();
  });
  phSlider?.addEventListener('input', () => {
    st.pH = Number(phSlider.value);
    st.renatureNote = '';
    if (phValEl) phValEl.textContent = st.pH.toFixed(1);
    renderSvg();
  });
  dttToggle?.addEventListener('change', () => {
    st.hasDtt = Boolean(dttToggle.checked);
    st.renatureNote = '';
    renderSvg();
  });
  ureaToggle?.addEventListener('change', () => {
    st.hasUrea = Boolean(ureaToggle.checked);
    st.renatureNote = '';
    renderSvg();
  });

  renatureBtn?.addEventListener('click', () => {
    const hadDtt = st.hasDtt;
    const hadUrea = st.hasUrea;
    const startTemp = st.tempC;
    const startPh = st.pH;
    st.insulinMisfolded = (st.preset === 'insulin' && hadDtt);
    st.renatureNote = st.insulinMisfolded
      ? '(Nota: insulina madura sem peptídeo C não renatura eficientemente in vitro após DTT, ao contrário da RNase A de Anfinsen.)'
      : '';
    const tempOrPhChanged = Math.abs(startTemp - 37) >= 0.5 || Math.abs(startPh - 7.4) >= 0.1;

    if (isReducedMotion() || (!tempOrPhChanged && !hadUrea && !hadDtt)) {
      st.hasDtt = false;
      st.hasUrea = false;
      if (dttToggle) dttToggle.checked = false;
      if (ureaToggle) ureaToggle.checked = false;
      st.tempC = 37;
      st.pH = 7.4;
      if (tempSlider) tempSlider.value = '37';
      if (tempValEl) tempValEl.textContent = '37 °C';
      if (phSlider) phSlider.value = '7.4';
      if (phValEl) phValEl.textContent = '7.4';
      renderSvg();
      return;
    }

    stopAnim();
    stopThermal();
    if (tempOrPhChanged) {
      st.hasDtt = false;
      st.hasUrea = false;
      if (dttToggle) dttToggle.checked = false;
      if (ureaToggle) ureaToggle.checked = false;
    }
    const startT = performance.now();
    const dur = 800;
    const tickRefold = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      const ease = f * f * (3 - 2 * f);
      if (!tempOrPhChanged && f >= 0.35 && (st.hasUrea || st.hasDtt)) {
        st.hasDtt = false;
        st.hasUrea = false;
        if (dttToggle) dttToggle.checked = false;
        if (ureaToggle) ureaToggle.checked = false;
      }
      st.tempC = Math.round(startTemp + (37 - startTemp) * ease);
      st.pH = Number((startPh + (7.4 - startPh) * ease).toFixed(1));
      if (tempSlider) tempSlider.value = String(st.tempC);
      if (tempValEl) tempValEl.textContent = `${st.tempC} °C`;
      if (phSlider) phSlider.value = String(st.pH);
      if (phValEl) phValEl.textContent = st.pH.toFixed(1);
      renderSvg();
      if (f < 1) {
        st.rafId = requestAnimationFrame(tickRefold);
      } else {
        st.rafId = 0;
        st.hasDtt = false;
        st.hasUrea = false;
        if (dttToggle) dttToggle.checked = false;
        if (ureaToggle) ureaToggle.checked = false;
        st.tempC = 37;
        st.pH = 7.4;
        if (tempSlider) tempSlider.value = '37';
        if (tempValEl) tempValEl.textContent = '37 °C';
        if (phSlider) phSlider.value = '7.4';
        if (phValEl) phValEl.textContent = '7.4';
        renderSvg();
      }
    };
    st.rafId = requestAnimationFrame(tickRefold);
  });

  hbaBtn?.addEventListener('click', () => {
    stopAllosteric();
    const curModel = computeCurrentData().model;
    st.forceHbS = false;
    st.allostericT = 0;
    if (st.preset === 'workbench' && !curModel.isHemoglobinLike) st.preset = 'hemoglobin';
    if (presetSel) presetSel.value = st.preset;
    renderSvg();
  });
  hbsBtn?.addEventListener('click', () => {
    const curModel = computeCurrentData().model;
    st.forceHbS = true;
    if (st.preset === 'workbench' && !curModel.isHemoglobinLike) st.preset = 'hemoglobin';
    if (presetSel) presetSel.value = st.preset;
    st.allostericT = 0;
    animateAllostericRT();
  });

  cureHbsBtn?.addEventListener('click', () => {
    stopAnim();
    stopThermal();
    cancelAllTts();
    if (dialog.open) dialog.close();
    onCureHbS?.();
  });

  // Micro-predição POE (antes de aquecer a 85 °C)
  poeCard?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-prot-poe]');
    if (!btn) return;
    const ans = btn.dataset.protPoe;
    const ok = ans === 'intact';
    poeCard.querySelectorAll('[data-prot-poe]').forEach((b) => {
      b.disabled = true;
      b.classList.toggle('is-correct', b.dataset.protPoe === 'intact');
      if (!ok && b === btn) b.classList.add('is-wrong');
    });
    if (poeFbEl) {
      poeFbEl.textContent = ok
        ? '✓ Exato! Veja a 85 °C: o glóbulo agita e desdobra, enquanto as ligações peptídicas (1ª) ficam 100% intactas.'
        : '✗ Quase! Observe agora a 85 °C: apenas a forma 3D desdobra; o calor não quebra as ligações peptídicas da 1ª ordem!';
      poeFbEl.hidden = false;
    }
    st.tempC = 85;
    if (tempSlider) tempSlider.value = '85';
    if (tempValEl) tempValEl.textContent = '85 °C';
    renderSvg();
  });

  // Mini-POE 4ª Ordem (Alosteria R→T na HbS com animação R→T ao responder)
  const animateAllostericRT = () => {
    stopAllosteric();
    if (isReducedMotion()) {
      st.allostericT = 1;
      renderSvg();
      return;
    }
    const startT = performance.now();
    const dur = 560;
    const stepRT = (now) => {
      const f = Math.min(1, (now - startT) / dur);
      st.allostericT = f * f * (3 - 2 * f);
      renderSvg();
      if (f < 1) st.allostericRaf = requestAnimationFrame(stepRT);
      else st.allostericRaf = 0;
    };
    renderSvg();
    st.allostericRaf = requestAnimationFrame(stepRT);
  };
  hbsPoeCard?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-prot-hbs-poe]');
    if (!btn) return;
    const ans = btn.dataset.protHbsPoe;
    const ok = ans === 'rt';
    hbsPoeCard.querySelectorAll('[data-prot-hbs-poe]').forEach((b) => {
      b.disabled = true;
      b.classList.toggle('is-correct', b.dataset.protHbsPoe === 'rt');
      if (!ok && b === btn) b.classList.add('is-wrong');
    });
    if (hbsPoeFb) {
      hbsPoeFb.textContent = ok
        ? '✓ Correto! Sem O₂, a HbS assume o estado T (desoxi), expondo o bolso Ala70/Phe85/Leu88 em β₂ para o encaixe hidrofóbico de Val6.'
        : '✗ Não: ligações peptídicas permanecem intactas. A hipóxia favorece o estado T (desoxi-HbS), expondo o bolso hidrofóbico na subunidade β vizinha!';
      hbsPoeFb.hidden = false;
    }
    st.allostericT = 0;
    animateAllostericRT();
  });

  // Resíduos clicáveis na Estrutura Proteica → abre modal 2D do Aminoácido (openAaDialog)
  const inspectResidueFromEvent = (target) => {
    const hit = target?.closest?.('[data-prot-res-idx]');
    if (!hit || !onInspectAa) return false;
    const idx = Number(hit.dataset.protResIdx);
    const aa = st.lastResidues?.[idx];
    if (!aa) return false;
    onInspectAa({
      position: aa.position || (idx + 1),
      aa: aa.aa,
      abbr: aa.abbr,
      name: aa.name || aa.abbr,
      type: aa.type || 'Apolar',
      kd: aa.kd ?? 0,
      mw: aa.mw ?? 110,
      codon: aa.codon || ''
    });
    return true;
  };
  svgEl?.addEventListener('click', (e) => inspectResidueFromEvent(e.target));
  svgEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (inspectResidueFromEvent(e.target)) e.preventDefault();
    }
  });

  const openProtCheckpoint = () => {
    if (!cpCard || !cpQEl || !cpOptsEl || !cpFbEl) return;
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    const pool = getCheckpointsForLayer(PROT_CHECKPOINTS, layer);
    const q = shuffleCheckpointOptions(pool[st.cpIdx % pool.length]);
    st.cpIdx++;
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
        st.cpTotal++;
        if (hit) st.cpHits++;
        cpOptsEl.querySelectorAll('button').forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.correct) b.classList.add('is-correct');
          else if (bi === i) b.classList.add('is-wrong');
        });
        cpFbEl.textContent = `${hit ? '✓ Correto!' : '✗ Revise:'} ${q.explain} (Acertos: ${st.cpHits}/${st.cpTotal})`;
        cpFbEl.hidden = false;
      });
      cpOptsEl.appendChild(btn);
    });
    cpCard.hidden = false;
  };
  challengeBtn?.addEventListener('click', openProtCheckpoint);
  cpCloseBtn?.addEventListener('click', () => { if (cpCard) cpCard.hidden = true; });

  scrubber?.addEventListener('input', () => {
    stopAnim();
    st.renatureNote = '';
    st.progress = Number(scrubber.value) || 0;
    const bucket = Math.floor(st.progress / 100);
    if (bucket !== lastDetentBucket) {
      lastDetentBucket = bucket;
      playScrubDetent();
    }
    renderSvg();
  });
  playBtn?.addEventListener('click', togglePlay);
  prevBtn?.addEventListener('click', () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.max(1, st.level - 1)]); });
  nextBtn?.addEventListener('click', () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.min(4, st.level + 1)]); });
  resetBtn?.addEventListener('click', () => { st.renatureNote = ''; animateToProgress(0); });
  document.getElementById('prot-export-png-btn')?.addEventListener('click', () => {
    if (is3dVisible(st.viewMode) && stage3d) {
      stage3d.exportPng('estrutura-proteica-3d-proteinsynthesis.png', 'ProteinSynthesis 3.0 · Estrutura Polipeptídica 3D (WebGL)');
      return;
    }
    exportSvgAsPng(svgEl, 'estrutura-proteica-proteinsynthesis.png', { scale: 2, withBg: true, caption: 'ProteinSynthesis 3.0 · Estrutura Polipeptídica (1ª–4ª Ordem)' });
  });
  document.getElementById('prot-export-svg-btn')?.addEventListener('click', () => {
    exportSvgAsFile(svgEl, 'estrutura-proteica-proteinsynthesis.svg', { withBg: true, caption: 'ProteinSynthesis 3.0 · Estrutura Polipeptídica (1ª–4ª Ordem)' });
  });
  const pdbFileInput = document.getElementById('prot-pdb-file');
  document.getElementById('prot-import-pdb-btn')?.addEventListener('click', () => {
    pdbFileInput?.click();
  });
  pdbFileInput?.addEventListener('change', async () => {
    const file = pdbFileInput.files?.[0];
    pdbFileInput.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      if (statusEl) statusEl.textContent = 'Arquivo excede o limite de 2 MB para visualização 3D local.';
      return;
    }
    try {
      const rawText = await file.text();
      const { parsePdbOrCif, renderPdbBackboneSvg } = await import('./pdb_ramachandran_engine.js');
      const parsed = parsePdbOrCif(rawText);
      if (!parsed.residueCount) {
        if (statusEl) statusEl.textContent = 'Nenhum átomo Cα encontrado no arquivo .pdb/.cif selecionado.';
        return;
      }
      stopAnim();
      stopThermal();
      stopAllosteric();
      st.loadedPdb = parsed;
      const res = renderPdbBackboneSvg(svgEl, parsed);
      if (is3dVisible(st.viewMode)) render3dScene();
      const r = res?.rama;
      st.lastStatusText = `Estrutura 3D carregada (${parsed.format.toUpperCase()}): ${parsed.title} · ${parsed.residueCount} resíduos (${parsed.chains.length} cadeia(s)) · Ramachandran α ${r?.alphaPct ?? 0}% / β ${r?.betaPct ?? 0}% / Fav ${r?.favoredPct ?? 0}%.`;
      if (statusEl) statusEl.textContent = st.lastStatusText;
    } catch {
      if (statusEl) statusEl.textContent = 'Falha ao interpretar arquivo .pdb/.cif.';
    }
  });

  createStudioTransport({
    rootEl: dialog,
    speedSelectEl: speedSel,
    initialSpeedMult: Number(getPref('proteinSynthesis.animSpeedMult', '1')) || 1,
    onTogglePlay: togglePlay,
    onStepPrev: () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.max(1, st.level - 1)]); },
    onStepNext: () => { st.renatureNote = ''; animateToProgress(levelTargets[Math.min(4, st.level + 1)]); },
    onReset: () => { st.renatureNote = ''; animateToProgress(0); }
  });

  bindTtsButton(ttsBtn, () => st.lastStatusText);
  const onDialogClosed = () => {
    protEnsureToken++;
    cancelDualStageMorph(protDualPair);
    stopAnim();
    stopThermal();
    stopAllosteric();
    disposeStage3d();
    setViewMode('2d', { persist: false, animate: false });
    protViewSwitch?.sync(getGlobalViewMode());
    solventFx?.stop();
    cancelAllTts();
  };
  closeBtn?.addEventListener('click', () => { if (dialog.open) dialog.close(); else onDialogClosed(); });
  dialog.addEventListener('close', onDialogClosed);

  return {
    openModal: (initialLevel = 1) => {
      stopAnim();
      stopThermal();
      stopAllosteric();
      st.loadedPdb = null;
      st.preset = 'workbench';
      st.forceHbS = false;
      st.allostericT = 1;
      resetDenatState();
      if (presetSel) presetSel.value = 'workbench';
      st.progress = levelTargets[initialLevel] ?? 0;
      lastDetentBucket = Math.floor(st.progress / 100);
      if (poeCard) {
        poeCard.querySelectorAll('[data-prot-poe]').forEach((b) => {
          b.disabled = false;
          b.classList.remove('is-correct', 'is-wrong');
        });
      }
      if (poeFbEl) { poeFbEl.hidden = true; poeFbEl.textContent = ''; }
      if (hbsPoeCard) {
        hbsPoeCard.querySelectorAll('[data-prot-hbs-poe]').forEach((b) => {
          b.disabled = false;
          b.classList.remove('is-correct', 'is-wrong');
        });
      }
      if (hbsPoeFb) { hbsPoeFb.hidden = true; hbsPoeFb.textContent = ''; }
      if (cpCard) cpCard.hidden = true;
      if (!dialog.open) dialog.showModal();
      renderSvg();
      setViewMode(getGlobalViewMode(), { persist: false, animate: false });
    },
    refresh: () => {
      if (dialog.open) renderSvg();
    },
    purgeStage: () => {
      protEnsureToken++;
      cancelDualStageMorph(protDualPair);
      stopAnim();
      stopThermal();
      stopAllosteric();
      disposeStage3d();
      solventFx?.destroy();
      solventFx = null;
      solventParticles = null;
      cancelAllTts();
      psRenderer.clear();
      dataMemo.invalidate();
    }
  };
}

