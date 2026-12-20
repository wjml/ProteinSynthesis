/**
 * assets/js/beta/core/dom_utils.js
 * Utilitários mínimos compartilhados (lookup DOM e interpolação smoothstep).
 */

export const $ = (id) => document.getElementById(id);

export function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function isReducedMotion() {
  if (typeof document !== 'undefined' && document.body?.classList?.contains('reduce-motion')) return true;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return true;
  return false;
}

export function shuffleCheckpointOptions(q) {
  const opts = Array.isArray(q?.options) ? q.options.slice() : [];
  const tagged = opts.map((text, idx) => ({ text, isCorrect: idx === Number(q?.correct) }));
  for (let i = tagged.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  return {
    ...(q || {}),
    options: tagged.map(t => t.text),
    correct: Math.max(0, tagged.findIndex(t => t.isCorrect))
  };
}

const CSV_FORMULA_RE = /^[=+\-@\t\r]/;
export function csvSafeCell(val = '') {
  let s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (CSV_FORMULA_RE.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
