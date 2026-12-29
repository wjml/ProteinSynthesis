/**
 * assets/js/beta/workbench/basic_labs_controller.js
 * Fachada leve que delega os 5 laboratórios da Bancada aos submódulos coesos
 * lab_mendel_popgen.js e lab_crispr_karyo.js.
 */

import { createMendelPopgenLabs } from './lab_mendel_popgen.js';
import { createCrisprKaryoLabs } from './lab_crispr_karyo.js';

export function createBasicLabsController(opts = {}) {
  const mp = createMendelPopgenLabs(opts);
  const ck = createCrisprKaryoLabs(opts);
  return {
    mountCrisprLab: ck.mountCrisprLab,
    mountMendelLab: mp.mountMendelLab,
    mountPopgenLab: mp.mountPopgenLab,
    mountPedigreeLab: ck.mountPedigreeLab,
    mountKaryotypeLab: ck.mountKaryotypeLab,
    renderPedigree: ck.renderPedigree,
    getLastCrisprTarget: ck.getLastCrisprTarget
  };
}
