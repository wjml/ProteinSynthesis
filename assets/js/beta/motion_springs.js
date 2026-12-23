/**
 * assets/js/beta/motion_springs.js
 * Primitivas de microfísica 60fps zero-CDN (lazy, Node-safe):
 * - Molas semi-implícitas de Euler (snappy, organic, heavyEnzyme, criticallyDamped)
 * - Relógio rAF único auto-hibernante com pausa em visibilitychange
 * - Transições FLIP GPU via WAAPI (transform: translate3d) respeitando reduce-motion
 */

import { isReducedMotion } from './core/dom_utils.js';

export const SPRING_PRESETS = Object.freeze({
  snappy: Object.freeze({ stiffness: 340, damping: 28, mass: 1 }),
  organic: Object.freeze({ stiffness: 170, damping: 18, mass: 1 }),
  heavyEnzyme: Object.freeze({ stiffness: 110, damping: 22, mass: 1 }),
  criticallyDamped: Object.freeze({ stiffness: 220, damping: 30, mass: 1 })
});

export function createSpring(initial = 0, presetOrOpts = 'organic') {
  const cfg = typeof presetOrOpts === 'string'
    ? (SPRING_PRESETS[presetOrOpts] || SPRING_PRESETS.organic)
    : { ...SPRING_PRESETS.organic, ...(presetOrOpts || {}) };
  const k = Math.max(10, Number(cfg.stiffness) || 170);
  const c = Math.max(2, Number(cfg.damping) || 18);
  const m = Math.max(0.1, Number(cfg.mass) || 1);
  const eps = 0.001;

  let value = Number.isFinite(initial) ? initial : 0;
  let target = value;
  let velocity = 0;

  return {
    get value() { return value; },
    get target() { return target; },
    get velocity() { return velocity; },
    snap(nextVal) {
      const safe = Number.isFinite(nextVal) ? nextVal : 0;
      value = safe;
      target = safe;
      velocity = 0;
      return value;
    },
    setTarget(nextTarget) {
      const safe = Number.isFinite(nextTarget) ? nextTarget : target;
      target = safe;
      if (isReducedMotion()) {
        value = safe;
        velocity = 0;
      }
      return target;
    },
    isSettled() {
      return Math.abs(velocity) < eps && Math.abs(target - value) < eps;
    },
    step(dtSec = 0.016) {
      if (isReducedMotion()) {
        value = target;
        velocity = 0;
        return value;
      }
      const dt = Math.max(0.001, Math.min(0.032, Number(dtSec) || 0.016));
      const accel = (-k * (value - target) - c * velocity) / m;
      velocity += accel * dt;
      value += velocity * dt;
      if (!Number.isFinite(value) || !Number.isFinite(velocity)) {
        value = target;
        velocity = 0;
      } else if (Math.abs(velocity) < eps && Math.abs(target - value) < eps) {
        value = target;
        velocity = 0;
      }
      return value;
    }
  };
}

export function createStudioClock({ onTick, isActive = () => true } = {}) {
  let rafId = 0;
  let lastTs = 0;
  let running = false;

  const stop = () => {
    running = false;
    if (rafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = 0;
  };

  const loop = (now) => {
    if (!running) return;
    if (typeof document !== 'undefined' && document.hidden) {
      rafId = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.032, Math.max(0.001, (now - lastTs) / 1000)) : 0.016;
    lastTs = now;
    const keepGoing = onTick?.(dt, now);
    if (keepGoing === false || !isActive()) {
      stop();
      return;
    }
    rafId = requestAnimationFrame(loop);
  };

  const start = () => {
    if (running || typeof requestAnimationFrame !== 'function') return;
    running = true;
    lastTs = 0;
    rafId = requestAnimationFrame(loop);
  };

  const onVis = () => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (running && !rafId && isActive()) {
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVis);
  }

  return {
    start,
    stop,
    isRunning: () => running,
    destroy: () => {
      stop();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVis);
      }
    }
  };
}

export function flipChildren(containerEl, keySelector, mutateFn, { durationMs = 240, easing = 'cubic-bezier(0.22, 1, 0.36, 1)' } = {}) {
  if (!containerEl || typeof mutateFn !== 'function') return;
  if (isReducedMotion() || typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') {
    mutateFn();
    return;
  }
  const firstRects = new Map();
  containerEl.querySelectorAll(keySelector).forEach((el) => {
    const key = el.dataset.flipKey || el.dataset.codonIdx || el.id;
    if (key) firstRects.set(key, el.getBoundingClientRect());
  });
  mutateFn();
  containerEl.querySelectorAll(keySelector).forEach((el) => {
    const key = el.dataset.flipKey || el.dataset.codonIdx || el.id;
    const prev = key ? firstRects.get(key) : null;
    if (!prev) return;
    const next = el.getBoundingClientRect();
    const dx = prev.left - next.left;
    const dy = prev.top - next.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    try {
      el.animate(
        [
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)` },
          { transform: 'translate3d(0, 0, 0)' }
        ],
        { duration: durationMs, easing }
      );
    } catch { /* ignore */ }
  });
}
