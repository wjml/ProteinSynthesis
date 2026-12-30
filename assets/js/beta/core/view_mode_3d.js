/**
 * assets/js/beta/core/view_mode_3d.js
 * Sistema unificado de modos de visualização (2D | 2D+3D | 3D):
 * - Preferência global persistente (localStorage) + sincronização em tempo real
 * - Controle segmentado acessível preservando IDs legados (#*-view-3d-btn)
 * - Layout dual split-view responsivo (lado a lado desktop / empilhado mobile)
 * - Transição cinemática in-place 2D <-> 3D (respeitando prefers-reduced-motion)
 */

import { getPref, setPref } from '../store.js';
import { isReducedMotion } from './dom_utils.js';
import { ensureStylesheet } from './dom_shelf.js';
import { translateElementIfNeeded } from './i18n.js';

export const VIEW_MODE_STORAGE_KEY = 'proteinSynthesis.viewMode3d';
export const VIEW_MODE_EVENT = 'ps:viewmode-changed';

export function normalizeViewMode(v) {
  if (v === '3d' || v === 'both' || v === '2d') return v;
  return '2d';
}

export function is2dVisible(mode) {
  const m = normalizeViewMode(mode);
  return m === '2d' || m === 'both';
}

export function is3dVisible(mode) {
  const m = normalizeViewMode(mode);
  return m === '3d' || m === 'both';
}

export function getGlobalViewMode() {
  return normalizeViewMode(getPref(VIEW_MODE_STORAGE_KEY, '2d'));
}

export function setGlobalViewMode(mode, { sourceId = '' } = {}) {
  const next = normalizeViewMode(mode);
  setPref(VIEW_MODE_STORAGE_KEY, next);
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VIEW_MODE_EVENT, { detail: { mode: next, sourceId } }));
  }
  return next;
}

export function subscribeGlobalViewMode(handler) {
  if (typeof window === 'undefined' || typeof handler !== 'function') return () => {};
  const listener = (ev) => {
    const mode = normalizeViewMode(ev?.detail?.mode ?? getGlobalViewMode());
    handler({ mode, sourceId: ev?.detail?.sourceId || '' });
  };
  window.addEventListener(VIEW_MODE_EVENT, listener);
  return () => window.removeEventListener(VIEW_MODE_EVENT, listener);
}

export function isElementEffectivelyVisible(el) {
  if (!el || !el.isConnected) return false;
  const dlg = el.closest?.('dialog');
  if (dlg && !dlg.open) return false;
  if (el.closest?.('[hidden]')) return false;
  return el.offsetParent !== null || Boolean(dlg && dlg.open);
}

export function ensureViewModeCss() {
  ensureStylesheet('/assets/style/beta/three_view_mode.css');
}

const switchRegistry = new WeakMap();

export function mountViewModeSwitch(anchorBtn, { initialMode = '2d', onSelect, overrideHandler = true } = {}) {
  if (!anchorBtn || typeof document === 'undefined') return null;
  ensureViewModeCss();

  const existing = switchRegistry.get(anchorBtn);
  if (existing) {
    if (overrideHandler && typeof onSelect === 'function') existing._onSelect = onSelect;
    existing.sync(initialMode);
    return existing;
  }

  const groupEl = document.createElement('div');
  groupEl.className = 'ps-viewmode-seg';
  groupEl.setAttribute('role', 'group');
  groupEl.setAttribute('aria-label', 'Modo de visualização 2D / 3D');

  const btn2d = document.createElement('button');
  btn2d.type = 'button';
  btn2d.className = 'ps-vm-btn';
  btn2d.dataset.vm = '2d';
  btn2d.title = 'Visualização 2D';
  btn2d.setAttribute('aria-label', 'Visualização 2D');
  btn2d.textContent = '2D';

  const btnBoth = document.createElement('button');
  btnBoth.type = 'button';
  btnBoth.className = 'ps-vm-btn';
  btnBoth.dataset.vm = 'both';
  btnBoth.title = 'Visualização dividida 2D + 3D';
  btnBoth.setAttribute('aria-label', 'Visualização dividida 2D + 3D');
  btnBoth.textContent = '2D+3D';

  anchorBtn.parentNode?.insertBefore(groupEl, anchorBtn);
  anchorBtn.classList.add('ps-vm-btn');
  anchorBtn.dataset.vm = '3d';
  anchorBtn.title = 'Visualização 3D';
  anchorBtn.setAttribute('aria-label', 'Visualização 3D');
  const sp = anchorBtn.querySelector('span');
  if (sp) sp.textContent = '3D';
  else anchorBtn.textContent = '3D';

  groupEl.append(btn2d, btnBoth, anchorBtn);
  translateElementIfNeeded?.(groupEl);

  const handle = {
    groupEl,
    btn2d,
    btnBoth,
    btn3d: anchorBtn,
    _onSelect: typeof onSelect === 'function' ? onSelect : null,
    sync(mode) {
      const m = normalizeViewMode(mode);
      btn2d.classList.toggle('is-active', m === '2d');
      btn2d.setAttribute('aria-pressed', String(m === '2d'));
      btnBoth.classList.toggle('is-active', m === 'both');
      btnBoth.setAttribute('aria-pressed', String(m === 'both'));
      anchorBtn.classList.toggle('is-active', m === '3d');
      anchorBtn.classList.toggle('is-3d-active', m === '3d' || m === 'both');
      anchorBtn.setAttribute('aria-pressed', String(m === '3d'));
      const labelSpan = anchorBtn.querySelector('span');
      if (labelSpan) labelSpan.textContent = '3D';
    },
    setDisabled(disabled) {
      const dis = Boolean(disabled);
      btn2d.disabled = dis;
      btnBoth.disabled = dis;
      anchorBtn.disabled = dis;
    }
  };

  btn2d.addEventListener('click', () => handle._onSelect?.('2d'));
  btnBoth.addEventListener('click', () => handle._onSelect?.('both'));
  anchorBtn.addEventListener('click', () => handle._onSelect?.('3d'));

  handle.sync(initialMode);
  switchRegistry.set(anchorBtn, handle);
  return handle;
}

const pairRegistry = new WeakMap();

export function wrapDualStagePair(el2d, el3d, { stackBoth = false } = {}) {
  if (!el2d || !el3d || typeof document === 'undefined') return null;
  ensureViewModeCss();

  const existing = pairRegistry.get(el3d);
  if (existing && existing.el2d === el2d && existing.wrap?.isConnected) {
    existing.wrap.classList.toggle('is-stack-both', Boolean(stackBoth));
    return existing;
  }

  const wrap = document.createElement('div');
  wrap.className = 'ps-dual-stage' + (stackBoth ? ' is-stack-both' : '');
  wrap.dataset.viewMode = '2d';

  el2d.parentNode?.insertBefore(wrap, el2d);
  el2d.classList.add('ps-dual-2d');
  el3d.classList.add('ps-dual-3d');
  wrap.append(el2d, el3d);

  const pair = {
    wrap,
    el2d,
    el3d,
    _morphToken: 0,
    _morphTimer: 0
  };
  pairRegistry.set(el3d, pair);
  return pair;
}

export function cancelDualStageMorph(pair) {
  if (!pair || !pair.wrap) return;
  pair._morphToken = (pair._morphToken || 0) + 1;
  if (pair._morphTimer) {
    clearTimeout(pair._morphTimer);
    pair._morphTimer = 0;
  }
  pair.wrap.classList.remove('is-morphing', 'is-morph-to-3d', 'is-morph-to-2d', 'is-morph-to-both');
  pair.wrap.style.minHeight = '';
  if (pair.el2d) {
    pair.el2d.inert = false;
    pair.el2d.removeAttribute?.('aria-hidden');
  }
  if (pair.el3d) {
    pair.el3d.inert = false;
    pair.el3d.removeAttribute?.('aria-hidden');
  }
}

export function applyDualStageMode(pair, prevMode, nextMode, {
  animate = true,
  onBeforeShow3d,
  onMorph3dFrom2d,
  onMorph3dTo2d,
  onAfterHide3d,
  onResize3d
} = {}) {
  if (!pair || !pair.wrap) return;
  const prev = normalizeViewMode(prevMode);
  const next = normalizeViewMode(nextMode);
  const { wrap, el2d, el3d } = pair;

  cancelDualStageMorph(pair);
  const token = pair._morphToken;
  wrap.dataset.viewMode = next;

  const canAnim = Boolean(animate && prev !== next && !isReducedMotion() && typeof window !== 'undefined');

  const scheduleResize = () => {
    if (typeof onResize3d !== 'function') return;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => { if (pair._morphToken === token) onResize3d(); });
    }
    setTimeout(() => { if (pair._morphToken === token) onResize3d(); }, 70);
  };

  if (canAnim && prev === '2d' && next === '3d') {
    const startH = wrap.getBoundingClientRect?.().height || 0;
    if (startH > 120) wrap.style.minHeight = `${Math.round(startH)}px`;
    el2d.hidden = false;
    el2d.removeAttribute?.('hidden');
    el3d.hidden = false;
    el3d.removeAttribute?.('hidden');
    el3d.inert = false;
    el3d.removeAttribute?.('aria-hidden');
    Promise.resolve(onBeforeShow3d?.()).then(() => {
      if (pair._morphToken !== token) return;
      el2d.inert = true;
      el2d.setAttribute?.('aria-hidden', 'true');
      wrap.classList.add('is-morphing', 'is-morph-to-3d');
      onResize3d?.();
      onMorph3dFrom2d?.();
      pair._morphTimer = setTimeout(() => {
        if (pair._morphToken !== token) return;
        wrap.classList.remove('is-morphing', 'is-morph-to-3d');
        wrap.style.minHeight = '';
        if (typeof document !== 'undefined' && el2d.contains(document.activeElement)) {
          (el3d.querySelector?.('.three-canvas-slot') || el3d)?.focus?.();
        }
        el2d.hidden = true;
        el2d.setAttribute?.('hidden', '');
        el2d.inert = false;
        el2d.removeAttribute?.('aria-hidden');
        onResize3d?.();
      }, 520);
    }).catch(() => {});
    return;
  }

  if (canAnim && prev === '3d' && next === '2d') {
    el2d.hidden = false;
    el2d.removeAttribute?.('hidden');
    el2d.inert = false;
    el2d.removeAttribute?.('aria-hidden');
    el3d.hidden = false;
    el3d.removeAttribute?.('hidden');
    el3d.inert = true;
    el3d.setAttribute?.('aria-hidden', 'true');
    wrap.classList.add('is-morphing', 'is-morph-to-2d');
    onMorph3dTo2d?.();
    pair._morphTimer = setTimeout(() => {
      if (pair._morphToken !== token) return;
      wrap.classList.remove('is-morphing', 'is-morph-to-2d');
      if (typeof document !== 'undefined' && el3d.contains(document.activeElement)) {
        el2d?.focus?.();
      }
      el3d.hidden = true;
      el3d.setAttribute?.('hidden', '');
      el3d.inert = false;
      el3d.removeAttribute?.('aria-hidden');
      onAfterHide3d?.();
    }, 430);
    return;
  }

  if (next === 'both') {
    el2d.hidden = false;
    el2d.removeAttribute?.('hidden');
    el2d.inert = false;
    el2d.removeAttribute?.('aria-hidden');
    el3d.hidden = false;
    el3d.removeAttribute?.('hidden');
    el3d.inert = false;
    el3d.removeAttribute?.('aria-hidden');
    if (canAnim && prev === '2d') {
      wrap.classList.add('is-morph-to-both');
      pair._morphTimer = setTimeout(() => {
        if (pair._morphToken === token) wrap.classList.remove('is-morph-to-both');
      }, 400);
    }
    Promise.resolve(onBeforeShow3d?.()).then(() => {
      if (pair._morphToken !== token) return;
      scheduleResize();
      if (canAnim && prev === '2d') onMorph3dFrom2d?.();
    }).catch(() => {});
    return;
  }

  // Non-animated or direct transitions (both -> 2d, both -> 3d, reduced-motion, initial mount)
  const show2d = is2dVisible(next);
  const show3d = is3dVisible(next);
  el2d.hidden = !show2d;
  el2d.inert = false;
  el2d.removeAttribute?.('aria-hidden');
  if (show2d) el2d.removeAttribute?.('hidden');
  else el2d.setAttribute?.('hidden', '');

  el3d.hidden = !show3d;
  el3d.inert = false;
  el3d.removeAttribute?.('aria-hidden');
  if (show3d) el3d.removeAttribute?.('hidden');
  else el3d.setAttribute?.('hidden', '');

  if (show3d) {
    Promise.resolve(onBeforeShow3d?.()).then(() => {
      if (pair._morphToken !== token) return;
      scheduleResize();
    }).catch(() => {});
  } else {
    onAfterHide3d?.();
  }
}

export function mountLazyDual3dSlot({ anchorBtn, stage3dEl, hideEl, sourceId = '', ensureCtrl, getPayload } = {}) {
  if (!anchorBtn || typeof ensureCtrl !== 'function') return null;
  let ctrlPromise = null;
  let mounted = false;
  const loadCtrl = () => {
    if (!ctrlPromise) ctrlPromise = Promise.resolve().then(() => ensureCtrl());
    return ctrlPromise;
  };
  const sw = mountViewModeSwitch(anchorBtn, {
    initialMode: getGlobalViewMode(),
    onSelect: async (m) => {
      const c = await loadCtrl();
      mounted = true;
      c?.setMode(m, getPayload?.(), { persist: true, animate: true });
    }
  });
  const syncIfNeeded = (gMode) => {
    sw?.sync(gMode);
    if (mounted) return;
    if (gMode !== '2d' && isElementEffectivelyVisible(stage3dEl?.parentElement || hideEl || anchorBtn)) {
      loadCtrl().then((c) => {
        mounted = true;
        c?.syncWithGlobal?.(getPayload?.());
      }).catch(() => {});
    }
  };
  const unsub = subscribeGlobalViewMode(({ mode: gMode, sourceId: src }) => {
    if (src && sourceId && src === sourceId) return;
    syncIfNeeded(gMode);
  });
  syncIfNeeded(getGlobalViewMode());
  return { sw, sync: () => syncIfNeeded(getGlobalViewMode()), unsub };
}
