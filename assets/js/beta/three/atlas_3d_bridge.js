/**
 * assets/js/beta/three/atlas_3d_bridge.js
 * Ponte lazy para palcos "Explorar em 3D" sob demanda no Atlas (Cap. 1, 2, 3, 6 e 10).
 * Garante no máximo 1 contexto WebGL ativo no Atlas, liberando o anterior ao trocar de capítulo.
 */

import { createToggleable3dController } from './mol_stage_3d.js';
import { createMolMaterialBank } from './mol_materials_3d.js';
import { setGlobalViewMode } from '../core/view_mode_3d.js';

const SCENE_LOADERS = {
  dogma: async () => {
    const m = await import('./scene_dogma_3d.js');
    return {
      buildScene: m.buildDogma3dScene,
      getTopologyKey: m.getDogma3dTopologyKey,
      updateState: m.updateDogma3dState,
      onFrame: m.updateDogma3dFrame,
      ariaLabel: 'Dogma Central 3D interativo no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  dna: async () => {
    const m = await import('./scene_bdna_canon_3d.js');
    return {
      buildScene: m.buildBdnaCanon3dScene,
      getTopologyKey: m.getBdnaCanon3dTopologyKey,
      updateState: m.updateBdnaCanon3dState,
      onFrame: m.updateBdnaCanon3dFrame,
      ariaLabel: 'Dupla-hélice B-DNA canônica 3D interativa no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  diseases: async () => {
    const m = await import('./scene_pathology_3d.js');
    return {
      buildScene: m.buildPathology3dScene,
      getTopologyKey: m.getPathology3dTopologyKey,
      updateState: m.updatePathology3dState,
      onFrame: m.updatePathology3dFrame,
      ariaLabel: 'Patologia Molecular 3D interativa no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  rna: async () => {
    const m = await import('./scene_transcription_3d.js');
    return {
      buildScene: m.buildTranscription3dScene,
      getTopologyKey: m.getTranscription3dTopologyKey,
      updateState: m.updateTranscription3dState,
      onFrame: m.updateTranscription3dFrame,
      ariaLabel: 'Transcrição e Splicing 3D interativo no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  crispr: async () => {
    const m = await import('./scene_crispr_3d.js');
    return {
      buildScene: m.buildCrispr3dScene,
      getTopologyKey: m.getCrispr3dTopologyKey,
      updateState: m.updateCrispr3dState,
      onFrame: m.updateCrispr3dFrame,
      ariaLabel: 'Complexo CRISPR-Cas9 / Cas12a 3D interativo no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  cytogen: async () => {
    const m = await import('./scene_chromosome_3d.js');
    return {
      buildScene: m.buildChromosome3dScene,
      getTopologyKey: m.getChromosome3dTopologyKey,
      updateState: m.updateChromosome3dState,
      onFrame: m.updateChromosome3dFrame,
      ariaLabel: 'Citogenética e Cromossomos 3D interativos no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  regulation: async () => {
    const [chrMod, opMod, repMod] = await Promise.all([
      import('./scene_chromatin_3d.js'),
      import('./scene_operon_3d.js'),
      import('./scene_dna_repair_3d.js')
    ]);
    return {
      buildScene: (THREE, opts = {}, matBank) => {
        if (opts.atlasRegTab === 'lac' || opts.atlasRegTab === 'trp') return opMod.buildOperon3dScene(THREE, { ...opts, mode: opts.atlasRegTab }, matBank);
        if (opts.atlasRegTab === 'parp') {
          const pw = opts.brcaMut && !opts.parpInhib ? 'BER' : 'HR';
          return repMod.buildDnaRepair3dScene(THREE, { pathway: pw, brcaStatus: opts.brcaMut ? 'hom' : 'wt', parpi: Boolean(opts.parpInhib), detailLevel: opts.detailLevel }, matBank);
        }
        return chrMod.buildChromatin3dScene(THREE, opts, matBank);
      },
      getTopologyKey: (opts = {}) => {
        const tab = opts.atlasRegTab || 'chromatin';
        if (tab === 'lac' || tab === 'trp') return `${tab}|${opMod.getOperon3dTopologyKey({ ...opts, mode: tab })}`;
        if (tab === 'parp') {
          const pw = opts.brcaMut && !opts.parpInhib ? 'BER' : 'HR';
          return `parp|${repMod.getDnaRepair3dTopologyKey({ pathway: pw, brcaStatus: opts.brcaMut ? 'hom' : 'wt', parpi: Boolean(opts.parpInhib), detailLevel: opts.detailLevel })}`;
        }
        return `${tab}|${chrMod.getChromatin3dTopologyKey(opts)}`;
      },
      updateState: (g, opts = {}, THREE) => {
        const tab = opts.atlasRegTab || 'chromatin';
        if (tab === 'chromatin' || tab === 'imprinting') {
          chrMod.updateChromatin3dState(g, opts, THREE);
        } else if (tab === 'lac' || tab === 'trp') {
          opMod.updateOperon3dState?.(g, opts, THREE);
        }
      },
      onFrame: (g, dt, now) => {
        chrMod.updateChromatin3dFrame(g, dt, now);
        opMod.updateOperon3dFrame(g, dt, now);
        repMod.updateDnaRepair3dFrame(g, dt, now);
      },
      ariaLabel: 'Regulação Gênica, Operons, Reparo e Cromatina 3D interativos no Atlas'
    };
  }
};

let activeChapter = '';
let activeCtrl = null;
let latestPayload = {};
let bridgeSeq = 0;

export function disposeAtlas3d() {
  bridgeSeq++;
  if (activeCtrl) {
    activeCtrl.destroy?.() || activeCtrl.dispose?.();
    activeCtrl = null;
  }
  activeChapter = '';
  latestPayload = {};
}

export function updateAtlas3dIfActive(chapterId, payload) {
  if (activeChapter === chapterId && activeCtrl?.is3dActive?.()) {
    latestPayload = { ...latestPayload, ...(payload || {}) };
    activeCtrl.render(latestPayload, { fit: 'none' });
  }
}

export async function setAtlas3dMode({ chapterId, mode = '3d', viewBtn, stage3dEl, hideEl, payload = {}, persist = true, animate = true } = {}) {
  const loader = SCENE_LOADERS[chapterId];
  if (!loader || !stage3dEl) return;

  if (persist) setGlobalViewMode(mode, { sourceId: `atlas-3d-${chapterId}` });

  if (mode === '2d') {
    if (activeChapter === chapterId && activeCtrl) {
      activeCtrl.setMode('2d', payload, { persist: false, animate });
    }
    return;
  }

  if (activeChapter === chapterId && activeCtrl) {
    latestPayload = { ...latestPayload, ...(payload || {}) };
    activeCtrl.setMode(mode, latestPayload, { persist: false, animate });
    return;
  }

  disposeAtlas3d();
  const seq = ++bridgeSeq;
  stage3dEl.setAttribute('aria-busy', 'true');
  let spec = null;
  try {
    spec = await loader();
  } finally {
    if (seq === bridgeSeq) stage3dEl.removeAttribute('aria-busy');
  }
  if (seq !== bridgeSeq || !stage3dEl.isConnected) return;
  activeChapter = chapterId;
  latestPayload = { ...(payload || {}) };
  let atlasAnimRaf = 0;
  const stopAtlasAnim = () => {
    if (atlasAnimRaf) { cancelAnimationFrame(atlasAnimRaf); atlasAnimRaf = 0; }
    activeCtrl?.syncAnimBtn?.();
  };
  const dogmaAnimToggle = chapterId === 'dogma'
    ? {
      getPlaying: () => Boolean(atlasAnimRaf),
      onToggle: () => {
        if (atlasAnimRaf) { stopAtlasAnim(); return; }
        let lastTs = performance.now();
        let curP = Number(latestPayload?.progress || 0);
        if (curP >= 98) curP = 0;
        const tick = (ts) => {
          if (!activeCtrl?.is3dActive?.() || activeChapter !== 'dogma') { stopAtlasAnim(); return; }
          const dt = Math.min(0.05, (ts - lastTs) / 1000);
          lastTs = ts;
          curP = (curP + dt * 6.5) % 100;
          const phaseIdx = curP < 24 ? 0 : (curP < 52 ? 1 : (curP < 64 ? 2 : (curP < 84 ? 3 : 4)));
          latestPayload = { ...latestPayload, progress: curP, phaseIdx };
          activeCtrl.render(latestPayload, { fit: 'none' });
          atlasAnimRaf = requestAnimationFrame(tick);
        };
        atlasAnimRaf = requestAnimationFrame(tick);
        activeCtrl?.syncAnimBtn?.();
      }
    }
    : null;
  const chapterAnimToggle = chapterId === 'dogma'
    ? dogmaAnimToggle
    : (['dna', 'diseases', 'crispr', 'cytogen', 'regulation'].includes(chapterId) ? true : null);
  activeCtrl = createToggleable3dController({
    viewBtn,
    stage3dEl,
    hideEl,
    syncGlobal: false,
    stackBoth: true,
    prefix: `atlas-3d-${chapterId}`,
    ariaLabel: spec.ariaLabel,
    buildScene: spec.buildScene,
    getTopologyKey: spec.getTopologyKey || null,
    updateState: spec.updateState || null,
    onFrame: spec.onFrame,
    animToggle: chapterAnimToggle,
    onFocusPresetCustom: (preset) => {
      if (preset?.dnaForm && chapterId === 'dna') {
        latestPayload = { ...latestPayload, form: preset.dnaForm };
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ps:atlas-dna-form', { detail: { form: preset.dnaForm } }));
        }
        activeCtrl?.render(latestPayload, { fit: 'always' });
        return true;
      }
      if (Number.isFinite(preset?.dogmaProgress) && chapterId === 'dogma') {
        const p = preset.dogmaProgress;
        const phaseIdx = p < 24 ? 0 : (p < 52 ? 1 : (p < 64 ? 2 : (p < 84 ? 3 : 4)));
        latestPayload = { ...latestPayload, progress: p, phaseIdx };
        activeCtrl?.render(latestPayload, { fit: 'none' });
        activeCtrl?.focusOn({ target: preset.target, radius: preset.radius });
        return true;
      }
      if (preset?.operonMode && chapterId === 'regulation') {
        latestPayload = { ...latestPayload, atlasRegTab: preset.operonMode, mode: preset.operonMode };
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ps:atlas-reg-tab', { detail: { tab: preset.operonMode } }));
        }
        activeCtrl?.render(latestPayload, { fit: 'always' });
        return true;
      }
      return false;
    },
    createMatBank: createMolMaterialBank
  });
  activeCtrl.setMode(mode, latestPayload, { persist: false, animate });
}

export async function toggleAtlas3dStage({ chapterId, viewBtn, stage3dEl, hideEl, payload = {} } = {}) {
  const next = (activeChapter === chapterId && activeCtrl?.is3dActive?.()) ? '2d' : '3d';
  return setAtlas3dMode({ chapterId, mode: next, viewBtn, stage3dEl, hideEl, payload, persist: true, animate: true });
}
