/**
 * assets/js/beta/core/explorable_runtime.js
 * Runtime leve e 100% Node-safe para Explicações Exploráveis 60fps (Onda 2 · v155):
 * - createSimLoop: loop rAF com pausa automática em document.hidden e suporte a prefers-reduced-motion
 * - makeSvgDraggable: arraste pointer + teclado (setas/Shift) no espaço do viewBox SVG
 * - estimateBpFromRf: calibração log-linear (log10 bp vs Rf) para Régua UV de eletroforese
 * - createWrightFisherPool / stepWrightFisherPool: simulador de pool alélico diploide 60fps
 */

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Loop de simulação 60fps gerenciado com clamp de dt e pausa em background.
 */
export function createSimLoop({ onStep, onStateChange, maxDt = 0.05 } = {}) {
  let playing = false;
  let rafId = 0;
  let lastTs = 0;
  let elapsed = 0;
  let destroyed = false;

  const notify = () => {
    try { onStateChange?.(playing); } catch (_) {}
  };

  const stopRaf = () => {
    if (rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafId);
    rafId = 0;
    lastTs = 0;
  };

  const tick = (ts) => {
    if (!playing || destroyed) return;
    if (typeof document !== 'undefined' && document.hidden) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
      return;
    }
    const rawDt = lastTs ? (ts - lastTs) / 1000 : 0.016;
    lastTs = ts;
    const dt = Math.min(maxDt, Math.max(0.001, rawDt));
    elapsed += dt;
    const keepGoing = onStep?.(dt, elapsed);
    if (keepGoing === false) {
      playing = false;
      stopRaf();
      notify();
      return;
    }
    rafId = requestAnimationFrame(tick);
  };

  const play = () => {
    if (destroyed || playing) return;
    playing = true;
    notify();
    if (typeof requestAnimationFrame === 'function') {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    } else {
      const keep = onStep?.(0.016, (elapsed += 0.016));
      if (keep === false) { playing = false; notify(); }
    }
  };

  const pause = () => {
    if (!playing) return;
    playing = false;
    stopRaf();
    notify();
  };

  const toggle = () => (playing ? pause() : play());

  const reset = () => {
    pause();
    elapsed = 0;
  };

  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) lastTs = 0;
  };
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibility);
  }

  const destroy = () => {
    destroyed = true;
    pause();
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibility);
    }
  };

  return {
    play,
    pause,
    toggle,
    reset,
    destroy,
    isPlaying: () => playing
  };
}

/**
 * Converte coordenadas clientX/clientY para o sistema de coordenadas do viewBox SVG.
 */
function clientToSvgPoint(svgEl, clientX, clientY) {
  if (!svgEl) return { x: 0, y: 0 };
  if (typeof svgEl.getScreenCTM === 'function' && typeof svgEl.createSVGPoint === 'function') {
    const ctm = svgEl.getScreenCTM();
    if (ctm && typeof ctm.inverse === 'function') {
      const pt = svgEl.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const mapped = pt.matrixTransform(ctm.inverse());
      if (Number.isFinite(mapped.x) && Number.isFinite(mapped.y)) return { x: mapped.x, y: mapped.y };
    }
  }
  const rect = svgEl.getBoundingClientRect?.() || { left: 0, top: 0, width: 1, height: 1 };
  const vb = (svgEl.getAttribute?.('viewBox') || '0 0 600 200').split(/\s+/).map(Number);
  const [vx = 0, vy = 0, vw = 600, vh = 200] = vb;
  const x = vx + ((clientX - rect.left) / Math.max(1, rect.width)) * vw;
  const y = vy + ((clientY - rect.top) / Math.max(1, rect.height)) * vh;
  return { x, y };
}

/**
 * Torna um elemento handle dentro de um SVG arrastável por ponteiro e acessível por teclado.
 */
export function makeSvgDraggable(svgEl, handleSelector, {
  axis = 'x',
  min = 0,
  max = 100,
  step = 2,
  getCurrent = null,
  onDrag,
  onEnd
} = {}) {
  if (!svgEl || typeof svgEl.querySelector !== 'function') return () => {};
  const handle = typeof handleSelector === 'string' ? svgEl.querySelector(handleSelector) : handleSelector;
  if (!handle) return () => {};

  const clamp = (v) => Math.max(min, Math.min(max, v));
  let dragging = false;
  let lastVal = typeof getCurrent === 'function' ? clamp(Number(getCurrent()) || min) : min;

  const emit = (val) => {
    const clamped = clamp(val);
    lastVal = clamped;
    onDrag?.(clamped);
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    try { handle.setPointerCapture?.(e.pointerId); } catch (_) {}
    e.preventDefault();
    const pt = clientToSvgPoint(svgEl, e.clientX, e.clientY);
    emit(axis === 'y' ? pt.y : pt.x);
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    const pt = clientToSvgPoint(svgEl, e.clientX, e.clientY);
    emit(axis === 'y' ? pt.y : pt.x);
  };

  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    try { handle.releasePointerCapture?.(e.pointerId); } catch (_) {}
    onEnd?.(lastVal);
  };

  const onKeyDown = (e) => {
    const mult = e.shiftKey ? 5 : 1;
    let delta = 0;
    if (axis === 'x') {
      if (e.key === 'ArrowRight') delta = step * mult;
      else if (e.key === 'ArrowLeft') delta = -step * mult;
    } else {
      if (e.key === 'ArrowDown') delta = step * mult;
      else if (e.key === 'ArrowUp') delta = -step * mult;
    }
    if (!delta) return;
    e.preventDefault();
    const base = typeof getCurrent === 'function' ? Number(getCurrent()) : lastVal;
    emit((Number.isFinite(base) ? base : min) + delta);
    onEnd?.(lastVal);
  };

  handle.addEventListener('pointerdown', onPointerDown);
  handle.addEventListener('pointermove', onPointerMove);
  handle.addEventListener('pointerup', onPointerUp);
  handle.addEventListener('pointercancel', onPointerUp);
  handle.addEventListener('keydown', onKeyDown);

  return () => {
    handle.removeEventListener('pointerdown', onPointerDown);
    handle.removeEventListener('pointermove', onPointerMove);
    handle.removeEventListener('pointerup', onPointerUp);
    handle.removeEventListener('pointercancel', onPointerUp);
    handle.removeEventListener('keydown', onKeyDown);
  };
}

/**
 * Calibração log-linear inversa (Rf → tamanho estimado em pb) usando bandas do Ladder.
 */
export function estimateBpFromRf(rf, ladderBands = []) {
  const targetRf = Math.max(0.02, Math.min(1.05, Number(rf) || 0.5));
  const pts = (Array.isArray(ladderBands) ? ladderBands : [])
    .filter((b) => b && Number.isFinite(b.bp) && b.bp > 0 && Number.isFinite(b.rf))
    .map((b) => ({ rf: Number(b.rf), logBp: Math.log10(Number(b.bp)) }))
    .sort((a, b) => a.rf - b.rf);
  if (pts.length < 2) {
    return Math.round(Math.max(5, Math.min(25000, Math.pow(10, 3.6 - targetRf * 2.1))));
  }
  let lo = pts[0];
  let hi = pts[pts.length - 1];
  for (let i = 0; i < pts.length - 1; i++) {
    if (targetRf >= pts[i].rf && targetRf <= pts[i + 1].rf) {
      lo = pts[i];
      hi = pts[i + 1];
      break;
    }
  }
  if (targetRf < pts[0].rf) {
    lo = pts[0];
    hi = pts[1];
  } else if (targetRf > pts[pts.length - 1].rf) {
    lo = pts[pts.length - 2];
    hi = pts[pts.length - 1];
  }
  const span = Math.abs(hi.rf - lo.rf) < 1e-5 ? 1e-5 : (hi.rf - lo.rf);
  const t = (targetRf - lo.rf) / span;
  const logEst = lo.logBp + t * (hi.logBp - lo.logBp);
  const bp = Math.pow(10, logEst);
  return Math.round(Math.max(5, Math.min(25000, bp)));
}

/**
 * Cria população diploide inicial para simulação Wright-Fisher 60fps em <canvas>.
 */
export function createWrightFisherPool({ n = 84, p = 0.6, width = 560, height = 132 } = {}) {
  const count = Math.max(12, Math.min(240, Math.round(Number(n) || 84)));
  const p0 = Math.max(0, Math.min(1, Number(p) || 0.5));
  const q0 = 1 - p0;
  const nAA = Math.round(p0 * p0 * count);
  const nAa = Math.round(2 * p0 * q0 * count);
  const individuals = [];
  for (let i = 0; i < count; i++) {
    const geno = i < nAA ? 'AA' : (i < nAA + nAa ? 'Aa' : 'aa');
    const angle = (i * 2.39996) % (Math.PI * 2);
    const spd = 12 + (i % 7) * 2.5;
    individuals.push({
      x: 14 + ((i * 37 + 19) % Math.max(20, width - 28)),
      y: 14 + ((i * 53 + 11) % Math.max(20, height - 28)),
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      geno
    });
  }
  return {
    gen: 0,
    p: p0,
    width,
    height,
    individuals,
    counts: { AA: nAA, Aa: nAa, aa: Math.max(0, count - nAA - nAa) }
  };
}

/**
 * Avança 1 geração Wright-Fisher com seleção, migração, gargalo opcional ou injeção de migrantes.
 */
export function stepWrightFisherPool(pool, {
  ne = 200,
  wAA = 1.0,
  wAa = 1.0,
  waa = 1.0,
  migration = 0,
  pMigrant = 0.5,
  bottleneckN = 0,
  injectMigrants = 0
} = {}) {
  if (!pool || !Array.isArray(pool.individuals)) return { gen: 0, p: 0.5, counts: { AA: 0, Aa: 0, aa: 0 } };
  let p = Math.max(0, Math.min(1, Number(pool.p) || 0));
  const q = 1 - p;

  // Seleção natural
  const wBar = p * p * wAA + 2 * p * q * wAa + q * q * waa;
  if (wBar > 1e-9) {
    p = (p * p * wAA + p * q * wAa) / wBar;
  }

  // Migração contínua + injeção pontual de migrantes
  const m = Math.max(0, Math.min(0.5, Number(migration) || 0));
  const pm = Math.max(0, Math.min(1, Number(pMigrant) || 0.5));
  p = (1 - m) * p + m * pm;
  if (injectMigrants > 0) {
    const frac = Math.min(0.5, injectMigrants / Math.max(20, pool.individuals.length + injectMigrants));
    p = (1 - frac) * p + frac * pm;
  }
  p = Math.max(0, Math.min(1, p));

  // Amostragem binomial Wright-Fisher (2 * Ne alelos)
  const effNe = bottleneckN > 0 ? Math.max(4, Math.round(bottleneckN)) : Math.max(10, Math.round(Number(ne) || 200));
  const draws = 2 * effNe;
  let aCount = 0;
  for (let i = 0; i < draws; i++) {
    if (Math.random() < p) aCount++;
  }
  const pNext = aCount / draws;
  const qNext = 1 - pNext;

  // Atualiza genótipos das partículas mantendo posições (continuidade visual 60fps)
  let cAA = 0, cAa = 0, caa = 0;
  const inds = pool.individuals;
  const p2 = pNext * pNext;
  const p2Plus2pq = p2 + 2 * pNext * qNext;
  for (let i = 0; i < inds.length; i++) {
    const u = (i + 0.5) / inds.length;
    const g = u < p2 ? 'AA' : (u < p2Plus2pq ? 'Aa' : 'aa');
    inds[i].geno = g;
    if (g === 'AA') cAA++;
    else if (g === 'Aa') cAa++;
    else caa++;
  }

  pool.gen = (pool.gen || 0) + 1;
  pool.p = Number(pNext.toFixed(4));
  pool.counts = { AA: cAA, Aa: cAa, aa: caa };
  return { gen: pool.gen, p: pool.p, counts: pool.counts };
}
