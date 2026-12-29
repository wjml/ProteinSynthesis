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
  viewW = 0,
  viewH = 0,
  applyCamera = null,
  filename = 'estrutura-3d-proteinsynthesis.png',
  caption = ''
} = {}) {
  if (!renderer || !scene || !camera || !canvas) return false;
  const wCss = Math.max(1, viewW || canvas.clientWidth || Math.round(canvas.width / Math.max(1, dpr)));
  const hCss = Math.max(1, viewH || canvas.clientHeight || Math.round(canvas.height / Math.max(1, dpr)));
  const exportDpr = Math.min(3, Math.max(dpr, 1600 / Math.max(320, wCss)));
  const needUpscale = exportDpr > dpr + 0.05 && typeof renderer.setPixelRatio === 'function' && typeof renderer.setSize === 'function';

  if (needUpscale) {
    renderer.setPixelRatio(exportDpr);
    renderer.setSize(wCss, hCss, false);
  }
  applyCamera?.();
  renderer.render(scene, camera);

  const pal = readThemePalette3d();
  const isRtl = typeof document !== 'undefined' && document.documentElement?.dir === 'rtl';
  const fontFam = (typeof window !== 'undefined' && typeof document !== 'undefined' && document.body)
    ? (window.getComputedStyle(document.body).fontFamily || 'Inter, system-ui, sans-serif')
    : 'Inter, system-ui, sans-serif';
  const padFooter = caption ? Math.round(38 * Math.max(1, exportDpr * 0.72)) : 0;
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height + padFooter;
  const ctx = out.getContext('2d');
  if (!ctx) {
    if (needUpscale) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(wCss, hCss, false);
      renderer.render(scene, camera);
    }
    return false;
  }
  if ('direction' in ctx) ctx.direction = isRtl ? 'rtl' : 'ltr';

  const grad = ctx.createRadialGradient(
    canvas.width * 0.5, canvas.height * 0.42, canvas.width * 0.08,
    canvas.width * 0.5, canvas.height * 0.5, Math.max(canvas.width, canvas.height) * 0.72
  );
  grad.addColorStop(0, pal.surface);
  grad.addColorStop(1, pal.bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);

  if (needUpscale) {
    renderer.setPixelRatio(dpr);
    renderer.setSize(wCss, hCss, false);
    renderer.render(scene, camera);
  }

  if (overlayHost) {
    const hRect = overlayHost.getBoundingClientRect();
    const sx = hRect.width > 0 ? out.width / hRect.width : exportDpr;
    const sy = hRect.height > 0 ? (out.height - padFooter) / hRect.height : exportDpr;
    if (annotations?.isVisible?.()) {
      ctx.save();
      overlayHost.querySelectorAll('.three-leaders-svg polyline, .three-leaders-svg line').forEach((el) => {
        if (el.getAttribute('visibility') === 'hidden') return;
        const op = Number(el.getAttribute('opacity'));
        ctx.globalAlpha = Number.isFinite(op) ? op : 1;
        ctx.strokeStyle = el.getAttribute('stroke') || pal.accent;
        const sw = Number(el.getAttribute('stroke-width')) || 1.5;
        ctx.lineWidth = Math.max(1.2, sw * sx);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const dash = el.getAttribute('stroke-dasharray');
        ctx.setLineDash(dash ? dash.split(/[\s,]+/).map((n) => Number(n) * sx).filter(Number.isFinite) : []);
        ctx.beginPath();
        if (el.tagName.toLowerCase() === 'polyline') {
          const pts = (el.getAttribute('points') || '').trim().split(/\s+/).map((p) => p.split(',').map(Number));
          pts.forEach((pt, idx) => {
            if (pt.length < 2 || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return;
            if (idx === 0) ctx.moveTo(pt[0] * sx, pt[1] * sy);
            else ctx.lineTo(pt[0] * sx, pt[1] * sy);
          });
        } else {
          ctx.moveTo(Number(el.getAttribute('x1')) * sx, Number(el.getAttribute('y1')) * sy);
          ctx.lineTo(Number(el.getAttribute('x2')) * sx, Number(el.getAttribute('y2')) * sy);
        }
        ctx.stroke();
      });
      ctx.setLineDash([]);
      overlayHost.querySelectorAll('.three-leaders-svg circle').forEach((c) => {
        if (c.getAttribute('visibility') === 'hidden') return;
        const op = Number(c.getAttribute('opacity'));
        ctx.globalAlpha = Number.isFinite(op) ? op : 1;
        const r = (Number(c.getAttribute('r')) || 3.2) * sx;
        ctx.beginPath();
        ctx.fillStyle = c.getAttribute('fill') || pal.accent;
        ctx.arc(Number(c.getAttribute('cx')) * sx, Number(c.getAttribute('cy')) * sy, r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      overlayHost.querySelectorAll('.three-pin-btn').forEach((btn) => {
        if (btn.hidden) return;
        const r = btn.getBoundingClientRect();
        const px = (r.left - hRect.left) * sx;
        const py = (r.top - hRect.top) * sy;
        const pw = r.width * sx;
        const ph = r.height * sy;
        ctx.save();
        ctx.shadowColor = pal.dark ? 'rgba(0,0,0,0.42)' : 'rgba(15,23,42,0.14)';
        ctx.shadowBlur = 8 * sx;
        ctx.shadowOffsetY = 2 * sy;
        ctx.fillStyle = pal.dark ? 'rgba(22,27,34,0.92)' : 'rgba(255,255,255,0.94)';
        ctx.strokeStyle = pal.dark ? 'rgba(148,163,184,0.35)' : 'rgba(28,25,23,0.22)';
        ctx.lineWidth = Math.max(1, sx);
        ctx.beginPath();
        ctx.roundRect?.(px, py, pw, ph, ph * 0.5);
        if (!ctx.roundRect) ctx.rect(px, py, pw, ph);
        ctx.fill();
        ctx.restore();
        ctx.stroke();

        const dot = btn.querySelector('.three-pin-dot');
        if (dot) {
          const dr = dot.getBoundingClientRect();
          const dcx = (dr.left + dr.width * 0.5 - hRect.left) * sx;
          const dcy = (dr.top + dr.height * 0.5 - hRect.top) * sy;
          ctx.beginPath();
          ctx.fillStyle = dot.style?.background || pal.accent;
          ctx.arc(dcx, dcy, Math.max(2.5, dr.width * 0.5) * sx, 0, Math.PI * 2);
          ctx.fill();
        }
        const lbl = btn.querySelector('span:not(.three-pin-dot)');
        const txt = (lbl ? lbl.textContent : btn.textContent).trim();
        ctx.fillStyle = pal.fg;
        ctx.font = `600 ${Math.round(11.5 * sx)}px ${fontFam}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = isRtl ? 'right' : 'left';
        const tx = lbl
          ? ((isRtl ? lbl.getBoundingClientRect().right : lbl.getBoundingClientRect().left) - hRect.left) * sx
          : (isRtl ? px + pw - 18 * sx : px + 18 * sx);
        ctx.fillText(txt, tx, py + ph * 0.52);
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
      ctx.font = `600 ${Math.round(11 * sx)}px ${fontFam}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = isRtl ? 'right' : 'left';
      leg.querySelectorAll('.three-leg-item').forEach((it) => {
        const dot = it.querySelector('.three-pin-dot');
        const lbl = it.querySelector('span:not(.three-pin-dot)');
        if (dot) {
          const dr = dot.getBoundingClientRect();
          ctx.beginPath();
          ctx.fillStyle = dot.style?.background || pal.accent;
          ctx.arc(
            (dr.left + dr.width * 0.5 - hRect.left) * sx,
            (dr.top + dr.height * 0.5 - hRect.top) * sy,
            Math.max(2.5, dr.width * 0.5) * sx,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        const ir = (lbl || it).getBoundingClientRect();
        const tx = ((isRtl ? ir.right : ir.left) - hRect.left) * sx;
        const ty = (ir.top + ir.height * 0.52 - hRect.top) * sy;
        ctx.fillStyle = pal.fg;
        ctx.fillText((lbl ? lbl.textContent : it.textContent).trim(), tx, ty);
      });
      ctx.restore();
    }
  }

  if (caption) {
    ctx.fillStyle = pal.dark ? 'rgba(148,163,184,0.22)' : 'rgba(28,25,23,0.12)';
    ctx.fillRect(0, out.height - padFooter, out.width, 1);
    ctx.fillStyle = pal.muted;
    ctx.font = `600 ${Math.round(13 * Math.max(1, exportDpr * 0.72))}px ${fontFam}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = isRtl ? 'right' : 'left';
    ctx.fillText(caption, isRtl ? out.width - 16 : 16, out.height - padFooter * 0.5);
  }
  const a = document.createElement('a');
  a.download = filename;
  a.href = out.toDataURL('image/png');
  a.click();
  return true;
}
