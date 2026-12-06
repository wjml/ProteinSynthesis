/**
 * assets/js/beta/visuals_mol.js
 * Barrel de compatibilidade que re-exporta os estúdios modulares de Tradução e Replicação.
 */

export {
  AA_DETAILS,
  anticodonFor,
  classColorForType,
  renderCompositionChart,
  openAaDialog,
  initRibosomeController
} from './ribosome_studio.js';

export {
  computeReplicationStepLimits,
  initReplicationController
} from './replication_studio.js';
