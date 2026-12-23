/**
 * assets/js/beta/linked_lens_bus.js
 * Barramento de Lentes Conectadas (cross-view brushing DNA ↔ Diff ↔ mRNA ↔ AA ↔ Hidropatia)
 * e transição FLIP de frameshift para cartões de aminoácidos (Onda 3 · v156).
 * 100% Node-safe e lazy-loaded via BETA_LAZY_ASSETS.
 */

let activeCodonIdx = null;
let busBound = false;

function isReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

const TRACK_IDS = [
  'wb-dna-track',
  'wb-diff-track',
  'wb-mrna-track',
  'wb-protein-track',
  'wb-hydropathy-chart'
];

export function getActiveLensCodon() {
  return activeCodonIdx;
}

export function emitLensFocus({ codonIdx = null, source = 'workbench' } = {}) {
  const num = codonIdx === null || codonIdx === undefined || codonIdx === '' ? null : Number(codonIdx);
  const idx = (num !== null && Number.isInteger(num) && num >= 0) ? num : null;
  activeCodonIdx = idx;

  if (typeof document !== 'undefined') {
    const wb = document.getElementById('view-workbench');
    if (wb) {
      wb.querySelectorAll('.is-lens-linked').forEach((el) => el.classList.remove('is-lens-linked'));
      if (idx !== null) {
        wb.querySelectorAll(`[data-codon-idx="${idx}"]`).forEach((el) => el.classList.add('is-lens-linked'));
      }
    }

    const hud = document.getElementById('wb-lens-hud');
    if (hud) {
      if (idx === null) {
        hud.hidden = true;
        hud.textContent = '';
      } else {
        const card = document.querySelector(`#wb-protein-grid .aa-card[data-codon-idx="${idx}"] .aa-card-abbr`);
        const aaTag = card?.textContent?.trim() || '';
        hud.textContent = aaTag ? `Lente #${idx + 1} · ${aaTag}` : `Lente #${idx + 1}`;
        hud.hidden = false;
      }
    }
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('ps:lens-focus', { detail: { codonIdx: idx, source } }));
  }

  return { codonIdx: idx, source };
}

export function clearLensFocus() {
  return emitLensFocus({ codonIdx: null, source: 'clear' });
}

export function captureCodonRects(container) {
  const map = new Map();
  if (!container || typeof container.querySelectorAll !== 'function' || isReducedMotion()) return map;
  container.querySelectorAll('.aa-card[data-codon-idx]').forEach((el) => {
    const key = el.dataset?.codonIdx;
    if (key !== undefined && typeof el.getBoundingClientRect === 'function') {
      map.set(key, el.getBoundingClientRect());
    }
  });
  return map;
}

export function runFrameshiftFlip(container, prevRects, { durationMs = 260 } = {}) {
  if (!container || !(prevRects instanceof Map) || prevRects.size === 0 || isReducedMotion()) return 0;
  if (typeof container.querySelectorAll !== 'function') return 0;
  const moved = [];
  container.querySelectorAll('.aa-card[data-codon-idx]').forEach((el) => {
    const prev = prevRects.get(el.dataset?.codonIdx);
    if (!prev || typeof el.getBoundingClientRect !== 'function') return;
    const next = el.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      el.style.transition = 'none';
      el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      moved.push(el);
    }
  });
  if (!moved.length) return 0;
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => {
      for (const el of moved) {
        el.style.transition = `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        el.style.transform = '';
      }
      setTimeout(() => {
        for (const el of moved) {
          el.style.transition = '';
        }
      }, durationMs + 40);
    });
  }
  return moved.length;
}

export function initLinkedLensBus() {
  if (busBound || typeof document === 'undefined') return false;
  const wb = document.getElementById('view-workbench');
  if (!wb) return false;
  busBound = true;

  const resolveCodon = (target) => {
    const hit = target?.closest?.('[data-codon-idx]');
    if (!hit) return null;
    const idx = Number(hit.dataset?.codonIdx);
    return Number.isInteger(idx) && idx >= 0 ? idx : null;
  };

  wb.addEventListener('pointerover', (e) => {
    const idx = resolveCodon(e.target);
    if (idx !== null && idx !== activeCodonIdx) emitLensFocus({ codonIdx: idx, source: 'pointer' });
  });

  wb.addEventListener('pointerout', (e) => {
    const fromIdx = resolveCodon(e.target);
    if (fromIdx === null) return;
    const toIdx = resolveCodon(e.relatedTarget);
    if (toIdx === null) clearLensFocus();
  });

  wb.addEventListener('focusin', (e) => {
    const idx = resolveCodon(e.target);
    if (idx !== null && idx !== activeCodonIdx) emitLensFocus({ codonIdx: idx, source: 'focus' });
  });

  wb.addEventListener('focusout', (e) => {
    const fromIdx = resolveCodon(e.target);
    if (fromIdx === null) return;
    const toIdx = resolveCodon(e.relatedTarget);
    if (toIdx === null) clearLensFocus();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeCodonIdx !== null) clearLensFocus();
  });

  return true;
}
