/**
 * assets/js/beta/canvas_fx_layer.js
 * Camada <canvas 2D> 60fps theme-aware e acessível (aria-hidden="true", pointer-events: none)
 * para física Browniana de solvente, brilho UV em gel, enxames de deriva genética e esferas 3D AO.
 * Zero CDNs, Node-safe e 100% lazy (+0 KB no BETA_CORE_ASSETS).
 */

import { isReducedMotion } from './core/dom_utils.js';

const PALETTE_TOKENS = [
  '--surface', '--surface-alt', '--fg', '--muted', '--accent',
  '--danger', '--success', '--warn', '--strand-lead',
  '--base-a', '--base-t', '--base-c', '--base-g', '--base-u',
  '--gel-bg', '--gel-band-wt', '--gel-band-mut', '--gel-ladder'
];

export function createThemePaletteReader() {
  let cache = null;
  const invalidate = () => { cache = null; };
  if (typeof window !== 'undefined') {
    window.addEventListener('beta:settings-changed', invalidate);
  }
  const read = () => {
    if (cache) return cache;
    const out = {};
    if (typeof getComputedStyle === 'function' && typeof document !== 'undefined' && document.body) {
      const cs = getComputedStyle(document.body);
      for (const tok of PALETTE_TOKENS) {
        out[tok] = cs.getPropertyValue(tok)?.trim() || '';
      }
    }
    cache = out;
    return out;
  };
  return {
    get: read,
    invalidate,
    destroy: () => {
      if (typeof window !== 'undefined') window.removeEventListener('beta:settings-changed', invalidate);
    }
  };
}

export function createBrownianParticles(count = 72, { width = 640, height = 360 } = {}) {
  const n = Math.max(8, Math.min(200, Math.round(count)));
  const out = [];
  for (let i = 0; i < n; i++) {
    // Distribuição determinística inicial (golden ratio) para evitar clusters
    const gx = ((i * 0.61803398875) % 1) * width;
    const gy = ((i + 0.5) / n) * height;
    const angle = i * 2.3999632;
    out.push({
      x: gx,
      y: gy,
      vx: Math.cos(angle) * 14,
      vy: Math.sin(angle) * 14,
      r: 1.6 + (i % 3) * 0.65,
      kind: i % 5 === 0 ? 'ion' : 'h2o'
    });
  }
  return out;
}

export function drawBrownianField(ctx, particles, dt, tempC = 37, { width = 640, height = 360 } = {}, palette = {}) {
  if (!ctx || !particles?.length) return;
  const heat = Math.max(0.25, Math.min(4.2, 0.45 + Math.max(0, (tempC - 20) / 22)));
  const safeDt = Math.min(0.032, Math.max(0.001, dt || 0.016));
  const h2oCol = palette['--accent'] || '#0f766e';
  const ionCol = palette['--base-t'] || '#d97706';
  const hotCol = palette['--danger'] || '#dc2626';

  ctx.clearRect(0, 0, width, height);
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (safeDt > 0) {
      p.vx += (Math.sin(i * 1.7 + p.y * 0.03) * 18 * heat) * safeDt;
      p.vy += (Math.cos(i * 1.3 + p.x * 0.03) * 18 * heat) * safeDt;
      const damp = 0.96;
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * heat * safeDt * 1.8;
      p.y += p.vy * heat * safeDt * 1.8;
      if (p.x < 4) p.x = width - 4;
      if (p.x > width - 4) p.x = 4;
      if (p.y < 4) p.y = height - 4;
      if (p.y > height - 4) p.y = 4;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.globalAlpha = tempC > 50 ? 0.22 : 0.13;
    ctx.fillStyle = tempC > 58 && p.kind === 'ion' ? hotCol : (p.kind === 'ion' ? ionCol : h2oCol);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawShadedSphereAO(ctx, x, y, r, color = '#0f766e', aoFactor = 0.22) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y) || r <= 0) return;
  ctx.save();
  // Sombra de contato / AO suave
  ctx.beginPath();
  ctx.arc(x, y + r * 0.16, r * 1.08, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(9, 13, 22, ${Math.max(0, Math.min(0.45, aoFactor))})`;
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.08, x, y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.32, color);
  grad.addColorStop(1, 'rgba(9, 13, 22, 0.85)');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
}

export function drawUvGelBand(ctx, x, y, w, h, color = '#38bdf8', diffusion = 6, intensity = 0.85) {
  if (!ctx || w <= 0 || h <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0.1, Math.min(1, intensity));
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(2, Math.min(18, diffusion));
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, Math.min(3, h / 2)) : ctx.fillRect(x, y, w, h);
  ctx.fill();
  ctx.restore();
}

export function drawPopulationSwarm(ctx, agents = [], palette = {}) {
  if (!ctx || !agents.length) return;
  const colA = palette['--accent'] || '#0f766e';
  const colHet = palette['--base-t'] || '#d97706';
  const colRec = palette['--strand-lead'] || '#2563eb';
  for (const ag of agents) {
    ctx.beginPath();
    ctx.arc(ag.x, ag.y, ag.r || 3.2, 0, Math.PI * 2);
    ctx.fillStyle = ag.geno === 'AA' ? colA : (ag.geno === 'Aa' ? colHet : colRec);
    ctx.globalAlpha = ag.alpha ?? 0.86;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function mountCanvasFxLayer(hostEl, { dprCap = 2, onDraw } = {}) {
  if (!hostEl || typeof document === 'undefined') return null;
  hostEl.classList.add('fx-stage-host');
  let canvas = hostEl.querySelector(':scope > canvas.fx-canvas-layer');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'fx-canvas-layer';
    canvas.setAttribute('aria-hidden', 'true');
    hostEl.insertBefore(canvas, hostEl.firstChild);
  }
  const ctx = canvas.getContext('2d');
  const paletteReader = createThemePaletteReader();
  let width = 640;
  let height = 360;
  let rafId = 0;
  let running = false;
  let visible = true;
  let lastTs = 0;

  const resize = () => {
    const rect = hostEl.getBoundingClientRect();
    width = Math.max(200, Math.round(rect.width || 640));
    height = Math.max(120, Math.round(rect.height || 360));
    const dpr = Math.min(dprCap, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const scheduleNext = () => {
    if (!running || rafId || !visible || (typeof document !== 'undefined' && document.hidden)) return;
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  ro?.observe(hostEl);
  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) scheduleNext();
      else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    }, { threshold: 0.05 })
    : null;
  io?.observe(hostEl);
  const onVisChange = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    } else {
      scheduleNext();
    }
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisChange);
  resize();

  const drawOnce = (dt = 0) => {
    if (!ctx) return;
    onDraw?.(ctx, { width, height, dt, palette: paletteReader.get() });
  };

  function tick(now) {
    rafId = 0;
    if (!running || !visible || (typeof document !== 'undefined' && document.hidden)) return;
    const dt = lastTs ? Math.min(0.032, Math.max(0.001, (now - lastTs) / 1000)) : 0.016;
    lastTs = now;
    drawOnce(dt);
    if (running && visible && !(typeof document !== 'undefined' && document.hidden)) {
      rafId = requestAnimationFrame(tick);
    }
  }

  const start = () => {
    resize();
    if (isReducedMotion()) {
      drawOnce(0);
      return;
    }
    if (running) return;
    running = true;
    scheduleNext();
  };

  const stop = () => {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  };

  return {
    canvas,
    start,
    stop,
    drawOnce,
    getPalette: () => paletteReader.get(),
    destroy: () => {
      stop();
      ro?.disconnect();
      io?.disconnect();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisChange);
      paletteReader.destroy();
      canvas.remove();
    }
  };
}
