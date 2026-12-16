/**
 * assets/js/beta/core/dom_utils.js
 * Utilitários mínimos compartilhados (lookup DOM e interpolação smoothstep).
 */

export const $ = (id) => document.getElementById(id);

export function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
}
