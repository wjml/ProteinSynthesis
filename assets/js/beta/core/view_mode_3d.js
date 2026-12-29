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
  if (typeof document === 'undefined' || !document.head || document.getElementById('ps-viewmode-css')) return;
  const st = document.createElement('style');
  st.id = 'ps-viewmode-css';
  st.textContent = [
    '.ps-viewmode-seg{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:var(--ctrl-radius);background:var(--bg);border:1px solid var(--border);flex:0 0 auto;vertical-align:middle}',
    '.ps-viewmode-seg .ps-vm-btn{min-height:26px;padding:2px 8px;border-radius:calc(var(--ctrl-radius) - 2px);border:1px solid transparent;background:transparent;color:var(--fg);font-size:var(--text-xs);font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;line-height:1.15;box-shadow:none;transition:background .16s ease,color .16s ease,border-color .16s ease}',
    '.ps-viewmode-seg .ps-vm-btn:hover:not(:disabled):not(.is-active){background:var(--surface-elevated);border-color:var(--border)}',
    '.ps-viewmode-seg .ps-vm-btn.is-active,.ps-viewmode-seg .ps-vm-btn[aria-pressed="true"]{background:var(--accent);color:var(--on-accent);border-color:var(--accent);box-shadow:var(--shadow-sm)}',
    '.ps-viewmode-seg .ps-vm-btn.is-active:hover,.ps-viewmode-seg .ps-vm-btn[aria-pressed="true"]:hover{background:var(--accent);color:var(--on-accent);border-color:var(--accent)}',
    '.ps-viewmode-seg .ps-vm-btn:disabled{opacity:.48;cursor:not-allowed}',
    '@media (forced-colors:active){.ps-viewmode-seg .ps-vm-btn.is-active,.ps-viewmode-seg .ps-vm-btn[aria-pressed="true"]{background:Highlight;color:HighlightText;border-color:Highlight}}',
    '.ps-dual-stage{position:relative;width:100%;flex:1 1 auto;align-self:stretch;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);align-items:stretch;gap:0;container-type:inline-size}',
    '.ps-dual-stage[data-view-mode="2d"]:not(.is-morphing)>.ps-dual-3d{display:none!important}',
    '.ps-dual-stage[data-view-mode="3d"]:not(.is-morphing)>.ps-dual-2d{display:none!important}',
    '.ps-dual-stage[data-view-mode="3d"]>.three-stage-host{height:100%;min-height:310px}',
    '.ps-dual-stage[data-view-mode="both"]{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:stretch}',
    '.ps-dual-stage[data-view-mode="both"].is-stack-both{grid-template-columns:minmax(0,1fr);gap:8px}',
    '.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d,.ps-dual-stage[data-view-mode="both"]>.ps-dual-3d{min-width:0;min-height:240px;border-radius:var(--radius-md)}',
    '.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d{border:1px solid var(--border);background:radial-gradient(ellipse at 50% 42%,var(--surface) 52%,var(--bg));display:flex;align-items:center;justify-content:center;padding:4px;overflow:hidden}',
    '.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d.repl-labels-col{overflow-y:auto;align-items:flex-start;justify-content:flex-start}',
    '.ps-dual-stage[data-view-mode="both"] .repl-fork-scroll{min-height:220px}',
    '.ps-dual-stage[data-view-mode="both"]>.three-stage-host{height:100%;min-height:270px}',
    '.ps-dual-stage[data-view-mode="both"].is-stack-both>.ps-dual-2d{min-height:175px}',
    '.ps-dual-stage[data-view-mode="both"].is-stack-both>.three-stage-host{height:240px;min-height:215px}',
    '.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d.ribo-scene-svg,.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d.prot-struct-svg,.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d.dogma-unified-svg{width:100%;height:100%;max-height:360px;align-self:center}',
    '.beta-dialog-xl .ps-dual-stage[data-view-mode="both"]>.ps-dual-2d{max-height:100%}',
    '.beta-dialog-xl .ps-dual-stage[data-view-mode="both"]>.three-stage-host{min-height:260px}',
    '.beta-dialog-xl .ps-dual-stage[data-view-mode="both"].is-stack-both{grid-template-rows:minmax(180px,46%) minmax(215px,54%);height:100%}',
    '.beta-dialog-xl .ps-dual-stage[data-view-mode="both"].is-stack-both>.three-stage-host{height:100%;min-height:210px}',
    '@container (max-width:739px){.ps-dual-stage[data-view-mode="both"]{grid-template-columns:minmax(0,1fr);gap:8px}.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d{min-height:185px}.ps-dual-stage[data-view-mode="both"]>.three-stage-host{height:280px;min-height:240px}}',
    '.ps-dual-stage.is-morphing{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr)!important;gap:0!important;perspective:1200px}',
    '.ps-dual-stage.is-morphing>.ps-dual-2d,.ps-dual-stage.is-morphing>.ps-dual-3d{grid-area:1/1;width:100%;will-change:transform,opacity}',
    '.ps-dual-stage.is-morph-to-3d>.ps-dual-2d{pointer-events:none;z-index:2;animation:psMorph2dTo3dOut 480ms cubic-bezier(.22,1,.36,1) forwards}',
    '.ps-dual-stage.is-morph-to-3d>.ps-dual-3d{z-index:1;animation:psMorph3dIn 520ms cubic-bezier(.22,1,.36,1) forwards}',
    '.ps-dual-stage.is-morph-to-2d>.ps-dual-3d{pointer-events:none;z-index:2;animation:psMorph3dTo2dOut 420ms cubic-bezier(.22,1,.36,1) forwards}',
    '.ps-dual-stage.is-morph-to-2d>.ps-dual-2d{z-index:1;animation:psMorph2dIn 440ms cubic-bezier(.22,1,.36,1) forwards}',
    '.ps-dual-stage.is-morph-to-both>.ps-dual-3d{animation:psMorphBoth3dIn 380ms cubic-bezier(.22,1,.36,1) forwards}',
    '@keyframes psMorph2dTo3dOut{0%{opacity:1;transform:perspective(1200px) rotateX(0deg) rotateY(0deg) scale(1)}55%{opacity:.45;transform:perspective(1200px) rotateX(10deg) rotateY(-8deg) scale(.975)}100%{opacity:0;transform:perspective(1200px) rotateX(15deg) rotateY(-12deg) scale(.95)}}',
    '@keyframes psMorph3dIn{0%{opacity:0;transform:scale(.985)}35%{opacity:.92}100%{opacity:1;transform:scale(1)}}',
    '@keyframes psMorph3dTo2dOut{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:perspective(1200px) rotateX(-8deg) rotateY(8deg) scale(.96)}}',
    '@keyframes psMorph2dIn{0%{opacity:0;transform:perspective(1200px) rotateX(10deg) rotateY(-8deg) scale(.96)}100%{opacity:1;transform:perspective(1200px) rotateX(0deg) rotateY(0deg) scale(1)}}',
    '@keyframes psMorphBoth3dIn{0%{opacity:0;transform:translateY(8px) scale(.97)}100%{opacity:1;transform:translateY(0) scale(1)}}',
    '@media (max-width:959px){.ps-dual-stage[data-view-mode="both"]{grid-template-columns:minmax(0,1fr);gap:8px}.ps-dual-stage[data-view-mode="both"]>.ps-dual-2d{min-height:185px}.ps-dual-stage[data-view-mode="both"]>.three-stage-host{height:255px;min-height:225px}}',
    '@media (max-width:640px){.ps-viewmode-seg .ps-vm-btn{min-height:38px;padding:4px 8px;font-size:11px}.beta-dialog-xl .ps-dual-stage[data-view-mode="both"]{overflow-y:visible;max-height:none;grid-template-rows:auto auto}.beta-dialog-xl .ps-dual-stage[data-view-mode="both"]>.ps-dual-2d{min-height:200px}.beta-dialog-xl .ps-dual-stage[data-view-mode="both"]>.three-stage-host{height:240px;min-height:220px}.ps-dual-stage[data-view-mode="3d"]>.three-stage-host{height:260px;min-height:220px}}',
    '@media (prefers-reduced-motion:reduce){.ps-dual-stage.is-morphing>*,.ps-dual-stage.is-morph-to-both>*{animation:none!important}}',
    'body.reduce-motion .ps-dual-stage.is-morphing>*,body.reduce-motion .ps-dual-stage.is-morph-to-both>*{animation:none!important}'
  ].join('');
  document.head.appendChild(st);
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
    el3d.hidden = false;
    el3d.removeAttribute?.('hidden');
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
  if (show2d) el2d.removeAttribute?.('hidden');
  else el2d.setAttribute?.('hidden', '');

  el3d.hidden = !show3d;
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
