/**
 * assets/js/beta/core/svg_export.js
 * Utilitários compartilhados de exportação SVG/PNG, clipboard, feedback e toast.
 */

import { hydrateIcons } from '../icons.js';
import { $ } from './dom_utils.js';
const SVG_NS = 'http://www.w3.org/2000/svg';

export function elSvg(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text !== null && text !== undefined && text !== '') node.textContent = String(text);
  return node;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function serializeStandaloneSvg(svgEl, { withBg = false, caption = '', scaleBar = '' } = {}) {
  const clone = svgEl.cloneNode(true);
  const rect = svgEl.getBoundingClientRect ? svgEl.getBoundingClientRect() : { width: 640, height: 260 };
  const vb = svgEl.viewBox?.baseVal;
  const vbX = vb?.x || 0;
  const vbY = vb?.y || 0;
  const baseW = Math.max(300, Math.round(vb?.width || rect.width || 640));
  const baseH = Math.max(120, Math.round(vb?.height || rect.height || 260));
  const hasFooter = Boolean(caption || scaleBar);
  const footerH = hasFooter ? 26 : 0;
  const w = baseW;
  const h = baseH + footerH;

  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  if (hasFooter || !clone.getAttribute('viewBox')) {
    clone.setAttribute('viewBox', `${vbX} ${vbY} ${baseW} ${baseH + footerH}`);
  }

  const cs = typeof getComputedStyle === 'function' && typeof document !== 'undefined' && document.body
    ? getComputedStyle(document.body)
    : null;
  const fgColor = cs?.getPropertyValue('--fg')?.trim() || cs?.color || '#18181b';
  const surfaceColor = cs?.getPropertyValue('--surface')?.trim() || '#ffffff';

  if (withBg) {
    const bgRect = clone.ownerDocument.createElementNS(SVG_NS, 'rect');
    bgRect.setAttribute('x', String(vbX));
    bgRect.setAttribute('y', String(vbY));
    bgRect.setAttribute('width', String(baseW));
    bgRect.setAttribute('height', String(baseH + footerH));
    bgRect.setAttribute('fill', surfaceColor);
    clone.insertBefore(bgRect, clone.firstChild);
  }

  if (hasFooter) {
    const yLine = vbY + baseH + 4;
    const line = clone.ownerDocument.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', String(vbX + 12));
    line.setAttribute('x2', String(vbX + baseW - 12));
    line.setAttribute('y1', String(yLine));
    line.setAttribute('y2', String(yLine));
    line.setAttribute('stroke', cs?.getPropertyValue('--border')?.trim() || '#cbd5e1');
    line.setAttribute('stroke-width', '1');
    clone.appendChild(line);

    if (caption) {
      const capEl = clone.ownerDocument.createElementNS(SVG_NS, 'text');
      capEl.setAttribute('x', String(vbX + 14));
      capEl.setAttribute('y', String(vbY + baseH + 19));
      capEl.setAttribute('font-size', '10');
      capEl.setAttribute('font-family', 'Inter, system-ui, sans-serif');
      capEl.setAttribute('fill', fgColor);
      capEl.textContent = String(caption);
      clone.appendChild(capEl);
    }
    if (scaleBar) {
      const barEl = clone.ownerDocument.createElementNS(SVG_NS, 'text');
      barEl.setAttribute('x', String(vbX + baseW - 14));
      barEl.setAttribute('y', String(vbY + baseH + 19));
      barEl.setAttribute('text-anchor', 'end');
      barEl.setAttribute('font-size', '9.5');
      barEl.setAttribute('font-family', 'IBM Plex Mono, monospace');
      barEl.setAttribute('fill', fgColor);
      barEl.textContent = String(scaleBar);
      clone.appendChild(barEl);
    }
  }

  let xml = new XMLSerializer().serializeToString(clone);
  const varRe = /var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^()]+))?\s*\)/g;
  for (let pass = 0; pass < 4 && xml.includes('var('); pass++) {
    xml = xml.replace(varRe, (_m, name, fb) => {
      const val = cs?.getPropertyValue(name)?.trim();
      const resolved = val || (fb ? fb.trim() : fgColor);
      // Evita aspas duplas dentro de atributos XML (ex.: --font-mono: "IBM Plex Mono", monospace)
      return resolved.replace(/"/g, "'");
    });
  }
  xml = resolveColorMixInSvg(xml);
  xml = xml.replace(/\bcurrentColor\b/g, fgColor);
  return { xml, w, h, surfaceColor };
}

function resolveColorMixInSvg(xml) {
  if (!xml.includes('color-mix(') || typeof document === 'undefined') return xml;
  let ctx = null;
  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    ctx = c.getContext('2d');
  } catch { /* ignore */ }
  if (!ctx) return xml;
  const cache = new Map();
  let out = '';
  let i = 0;
  while (i < xml.length) {
    const idx = xml.indexOf('color-mix(', i);
    if (idx < 0) { out += xml.slice(i); break; }
    out += xml.slice(i, idx);
    let depth = 0;
    let end = idx;
    for (; end < xml.length; end++) {
      if (xml[end] === '(') depth++;
      else if (xml[end] === ')') {
        depth--;
        if (depth === 0) { end++; break; }
      }
    }
    const expr = xml.slice(idx, end);
    let resolved = cache.get(expr);
    if (resolved === undefined) {
      ctx.fillStyle = '#010203';
      ctx.fillStyle = expr;
      resolved = ctx.fillStyle !== '#010203' ? ctx.fillStyle : expr;
      cache.set(expr, resolved);
    }
    out += resolved;
    i = end;
  }
  return out;
}

export function exportSvgAsFile(svgEl, filename = 'figura-proteinsynthesis.svg', opts = {}) {
  if (!svgEl) return;
  const { xml } = serializeStandaloneSvg(svgEl, { withBg: true, ...opts });
  downloadBlob(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }), filename);
}

export function exportSvgAsPng(svgEl, filename = 'grafico-proteinsynthesis.png', { scale = 2, withBg = true, caption = '', scaleBar = '' } = {}) {
  if (!svgEl) return;
  const { xml, w, h, surfaceColor } = serializeStandaloneSvg(svgEl, { withBg, caption, scaleBar });
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const safeScale = Math.max(1, Math.min(4, Number(scale) || 2));
    const canvas = document.createElement('canvas');
    canvas.width = w * safeScale;
    canvas.height = h * safeScale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = surfaceColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(safeScale, safeScale);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) downloadBlob(pngBlob, filename);
        else showBetaToast('Não foi possível exportar a imagem PNG.', 'fa-exclamation-triangle');
      }, 'image/png');
    }
    URL.revokeObjectURL(svgUrl);
  };
  img.onerror = () => {
    URL.revokeObjectURL(svgUrl);
    showBetaToast('Não foi possível exportar a imagem PNG.', 'fa-exclamation-triangle');
  };
  img.src = svgUrl;
}

export function flashButtonFeedback(btn, html, ms = 1400) {
  if (!btn) return;
  if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
  if (btn._flashTimer) clearTimeout(btn._flashTimer);
  btn.innerHTML = html;
  hydrateIcons(btn);
  btn._flashTimer = setTimeout(() => {
    btn.innerHTML = btn.dataset.origHtml;
    hydrateIcons(btn);
    btn._flashTimer = 0;
  }, ms);
}

let toastTimer = null;
export function showBetaToast(msg, iconCls = 'fa-check-circle') {
  const el = $('beta-toast');
  if (!el || !msg) return;
  el.textContent = '';
  const ico = document.createElement('i');
  ico.className = `fas ${iconCls}`;
  ico.setAttribute('aria-hidden', 'true');
  el.append(ico, document.createTextNode(` ${msg}`));
  hydrateIcons(el);
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4200);
}

export async function copyTextSafe(text, btn, toastMsg = null) {
  if (!text) return false;
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch { /* fallback */ }
  if (!copied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      copied = document.execCommand('copy');
      ta.remove();
    } catch { /* noop */ }
  }
  if (copied) {
    if (btn) flashButtonFeedback(btn, '<i class="fas fa-check" aria-hidden="true"></i> Copiado!');
    const msg = toastMsg || (String(text).startsWith('http')
      ? 'Link copiado para a área de transferência.'
      : 'Conteúdo copiado para a área de transferência.');
    showBetaToast(msg, 'fa-copy');
  } else {
    showBetaToast('Não foi possível copiar automaticamente.', 'fa-exclamation-triangle');
  }
  return copied;
}

export function numInput(id, fallback) {
  const el = $(id);
  if (!el || el.value === '') return fallback;
  const n = Number(el.value);
  return Number.isFinite(n) ? n : fallback;
}
