/**
 * assets/js/beta/three/mol_export_3d.js
 * Compositor de exportação PNG de alta resolução para palcos WebGL 3D (lazy):
 * compõe fundo radial temático, canvas WebGL, linhas líder SVG, rótulos 3D e legenda cromática.
 */

import { readThemePalette3d } from './mol_materials_3d.js';

export function exportStageCanvasPng({
  renderer,
  scene,
  camera,
  canvas,
  overlayHost = null,
  annotations = null,
  dpr = 1,
  applyCamera = null,
  filename = 'estrutura-3d-proteinsynthesis.png',
  caption = ''
} = {}) {
  if (!renderer || !scene || !camera || !canvas) return false;
  applyCamera?.();
  renderer.render(scene, camera);
  const pal = readThemePalette3d();
  const padFooter = caption ? 38 : 0;
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height + padFooter;
  const ctx = out.getContext('2d');
  if (!ctx) return false;

  const grad = ctx.createRadialGradient(
    canvas.width * 0.5, canvas.height * 0.42, canvas.width * 0.08,
    canvas.width * 0.5, canvas.height * 0.5, Math.max(canvas.width, canvas.height) * 0.72
  );
  grad.addColorStop(0, pal.surface);
  grad.addColorStop(1, pal.bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);

  if (overlayHost) {
    const hRect = overlayHost.getBoundingClientRect();
    const sx = hRect.width > 0 ? canvas.width / hRect.width : dpr;
    const sy = hRect.height > 0 ? canvas.height / hRect.height : dpr;
    if (annotations?.isVisible?.()) {
      ctx.save();
      overlayHost.querySelectorAll('.three-leaders-svg line').forEach((ln) => {
        if (ln.getAttribute('visibility') === 'hidden') return;
        ctx.beginPath();
        ctx.setLineDash([4 * sx, 3 * sx]);
        ctx.strokeStyle = ln.getAttribute('stroke') || pal.accent;
        ctx.lineWidth = Math.max(1.2, 1.4 * sx);
        ctx.moveTo(Number(ln.getAttribute('x1')) * sx, Number(ln.getAttribute('y1')) * sy);
        ctx.lineTo(Number(ln.getAttribute('x2')) * sx, Number(ln.getAttribute('y2')) * sy);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      overlayHost.querySelectorAll('.three-leaders-svg circle').forEach((c) => {
        if (c.getAttribute('visibility') === 'hidden') return;
        ctx.beginPath();
        ctx.fillStyle = c.getAttribute('fill') || pal.accent;
        ctx.arc(Number(c.getAttribute('cx')) * sx, Number(c.getAttribute('cy')) * sy, 3.5 * sx, 0, Math.PI * 2);
        ctx.fill();
      });
      overlayHost.querySelectorAll('.three-pin-btn').forEach((btn) => {
        if (btn.hidden) return;
        const r = btn.getBoundingClientRect();
        const px = (r.left - hRect.left) * sx;
        const py = (r.top - hRect.top) * sy;
        const pw = r.width * sx;
        const ph = r.height * sy;
        ctx.fillStyle = pal.dark ? 'rgba(22,27,34,0.92)' : 'rgba(255,255,255,0.94)';
        ctx.strokeStyle = pal.dark ? 'rgba(148,163,184,0.35)' : 'rgba(28,25,23,0.22)';
        ctx.lineWidth = Math.max(1, sx);
        ctx.beginPath();
        ctx.roundRect?.(px, py, pw, ph, ph * 0.5);
        if (!ctx.roundRect) ctx.rect(px, py, pw, ph);
        ctx.fill();
        ctx.stroke();
        const dot = btn.querySelector('.three-pin-dot');
        const dotCol = dot?.style?.background || pal.accent;
        ctx.beginPath();
        ctx.fillStyle = dotCol;
        ctx.arc(px + 10 * sx, py + ph * 0.5, 3.5 * sx, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.fg;
        ctx.font = `600 ${Math.round(11.5 * sx)}px Inter, system-ui, sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.fillText(btn.textContent.trim(), px + 18 * sx, py + ph * 0.52);
      });
      ctx.restore();
    }
    const leg = overlayHost.querySelector('.three-legend-strip');
    if (leg && !leg.hidden) {
      const lr = leg.getBoundingClientRect();
      const lx = (lr.left - hRect.left) * sx;
      const ly = (lr.top - hRect.top) * sy;
      const lw = lr.width * sx;
      const lh = lr.height * sy;
      ctx.save();
      ctx.fillStyle = pal.dark ? 'rgba(22,27,34,0.92)' : 'rgba(255,255,255,0.94)';
      ctx.strokeStyle = pal.dark ? 'rgba(148,163,184,0.3)' : 'rgba(28,25,23,0.18)';
      ctx.lineWidth = Math.max(1, sx);
      ctx.beginPath();
      ctx.roundRect?.(lx, ly, lw, lh, 6 * sx);
      if (!ctx.roundRect) ctx.rect(lx, ly, lw, lh);
      ctx.fill();
      ctx.stroke();
      let curX = lx + 10 * sx;
      ctx.font = `600 ${Math.round(11 * sx)}px Inter, system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      leg.querySelectorAll('.three-leg-item').forEach((it) => {
        const dCol = it.querySelector('.three-pin-dot')?.style?.background || pal.accent;
        const txt = it.textContent.trim();
        ctx.beginPath();
        ctx.fillStyle = dCol;
        ctx.arc(curX, ly + lh * 0.5, 3.5 * sx, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.fg;
        ctx.fillText(txt, curX + 7 * sx, ly + lh * 0.52);
        curX += ctx.measureText(txt).width + 18 * sx;
      });
      ctx.restore();
    }
  }

  if (caption) {
    ctx.fillStyle = pal.dark ? 'rgba(148,163,184,0.22)' : 'rgba(28,25,23,0.12)';
    ctx.fillRect(0, canvas.height, out.width, 1);
    ctx.fillStyle = pal.muted;
    ctx.font = `600 ${Math.round(13 * Math.max(1, dpr * 0.85))}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, 14, canvas.height + padFooter * 0.5);
  }
  const a = document.createElement('a');
  a.download = filename;
  a.href = out.toDataURL('image/png');
  a.click();
  return true;
}
