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

export function serializeStandaloneSvg(svgEl, { withBg = false } = {}) {
  const clone = svgEl.cloneNode(true);
  const rect = svgEl.getBoundingClientRect();
  const vb = svgEl.viewBox?.baseVal;
  const w = Math.max(300, Math.round(vb?.width || rect.width || 640));
  const h = Math.max(120, Math.round(vb?.height || rect.height || 260));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));

  const cs = getComputedStyle(document.body);
  const fgColor = cs.getPropertyValue('--fg')?.trim() || cs.color || '#18181b';
  const surfaceColor = cs.getPropertyValue('--surface')?.trim() || '#ffffff';

  if (withBg) {
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('x', String(vb?.x || 0));
    bgRect.setAttribute('y', String(vb?.y || 0));
    bgRect.setAttribute('width', String(vb?.width || w));
    bgRect.setAttribute('height', String(vb?.height || h));
    bgRect.setAttribute('fill', surfaceColor);
    clone.insertBefore(bgRect, clone.firstChild);
  }

  let xml = new XMLSerializer().serializeToString(clone);
  const varRe = /var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^()]+))?\s*\)/g;
  for (let pass = 0; pass < 4 && xml.includes('var('); pass++) {
    xml = xml.replace(varRe, (_m, name, fb) => {
      const val = cs.getPropertyValue(name)?.trim();
      return val || (fb ? fb.trim() : fgColor);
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
  return xml.replace(/color-mix\([^)]+\)/g, (expr) => {
    if (cache.has(expr)) return cache.get(expr);
    ctx.fillStyle = '#010203';
    ctx.fillStyle = expr;
    const out = ctx.fillStyle !== '#010203' ? ctx.fillStyle : expr;
    cache.set(expr, out);
    return out;
  });
}

export function exportSvgAsPng(svgEl, filename = 'grafico-proteinsynthesis.png') {
  if (!svgEl) return;
  const { xml, w, h, surfaceColor } = serializeStandaloneSvg(svgEl, { withBg: false });
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = surfaceColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) downloadBlob(pngBlob, filename);
      }, 'image/png');
    }
    URL.revokeObjectURL(svgUrl);
  };
  img.onerror = () => URL.revokeObjectURL(svgUrl);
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
