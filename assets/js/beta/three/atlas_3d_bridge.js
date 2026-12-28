/**
 * assets/js/beta/three/atlas_3d_bridge.js
 * Ponte lazy para palcos "Explorar em 3D" sob demanda no Atlas (Cap. 1, 2, 3, 6 e 10).
 * Garante no máximo 1 contexto WebGL ativo no Atlas, liberando o anterior ao trocar de capítulo.
 */

import { createToggleable3dController } from './mol_stage_3d.js';
import { createMolMaterialBank } from './mol_materials_3d.js';

const SCENE_LOADERS = {
  dogma: async () => {
    const m = await import('./scene_dogma_3d.js');
    return {
      buildScene: m.buildDogma3dScene,
      onFrame: m.updateDogma3dFrame,
      ariaLabel: 'Dogma Central 3D interativo no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  dna: async () => {
    const m = await import('./scene_dna_helix_3d.js');
    return {
      buildScene: m.buildReplication3dScene,
      onFrame: m.updateReplication3dFrame,
      ariaLabel: 'Dupla-hélice B-DNA 3D interativa no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  rna: async () => {
    const m = await import('./scene_transcription_3d.js');
    return {
      buildScene: m.buildTranscription3dScene,
      onFrame: m.updateTranscription3dFrame,
      ariaLabel: 'Transcrição e Splicing 3D interativo no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  crispr: async () => {
    const m = await import('./scene_crispr_3d.js');
    return {
      buildScene: m.buildCrispr3dScene,
      onFrame: m.updateCrispr3dFrame,
      ariaLabel: 'Complexo CRISPR-Cas9 / Cas12a 3D interativo no Atlas (arraste para girar, rolagem para zoom)'
    };
  },
  regulation: async () => {
    const m = await import('./scene_chromatin_3d.js');
    return {
      buildScene: m.buildChromatin3dScene,
      onFrame: m.updateChromatin3dFrame,
      ariaLabel: 'Cromatina e nucleossomos 3D interativos no Atlas (arraste para girar, rolagem para zoom)'
    };
  }
};

let activeChapter = '';
let activeCtrl = null;
let activeBtn = null;

export function disposeAtlas3d() {
  if (activeCtrl) {
    activeCtrl.dispose();
    activeCtrl = null;
  }
  if (activeBtn) {
    const sp = activeBtn.querySelector('span');
    if (sp) sp.textContent = 'Explorar em 3D';
    activeBtn = null;
  }
  activeChapter = '';
}

export function updateAtlas3dIfActive(chapterId, payload) {
  if (activeChapter === chapterId && activeCtrl?.getMode() === '3d') {
    activeCtrl.render(payload, { fit: 'none' });
  }
}

export async function toggleAtlas3dStage({ chapterId, viewBtn, stage3dEl, hideEl, payload = {} } = {}) {
  const loader = SCENE_LOADERS[chapterId];
  if (!loader || !stage3dEl) return;

  if (activeChapter === chapterId && activeCtrl) {
    disposeAtlas3d();
    return;
  }

  disposeAtlas3d();
  const spec = await loader();
  activeChapter = chapterId;
  activeBtn = viewBtn || null;
  activeCtrl = createToggleable3dController({
    viewBtn,
    stage3dEl,
    hideEl,
    prefix: `atlas-3d-${chapterId}`,
    ariaLabel: spec.ariaLabel,
    buildScene: spec.buildScene,
    onFrame: spec.onFrame,
    createMatBank: createMolMaterialBank,
    preserveBtnText: true,
    btnText3d: 'Explorar em 3D',
    btnText2d: 'Voltar ao 2D'
  });
  activeCtrl.setMode('3d', payload);
}
