/**
 * assets/js/beta/three/mol_annotations_3d.js
 * Camada didática 3D projetada em tela (Vector3.project):
 * - Rótulos 3D ancorados com linhas líder SVG, anticolisão e filtro por Nível (basic/intermediate/advanced)
 * - Legenda cromática contextual sincronizada à cena
 * - Chips de Foco Guiado (fly-to suave da câmera)
 * - Card Inspetor 3D embutido ao clicar em estruturas/pins (100% i18n e WCAG AA)
 */

import { translateElementIfNeeded } from '../core/i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createAnnotationsLayer(hostEl, { prefix = 'mol', onSelectPin, onFocusPreset } = {}) {
  if (!hostEl) return null;

  const svgEl = document.createElementNS(SVG_NS, 'svg');
  svgEl.setAttribute('class', 'three-leaders-svg');
  svgEl.setAttribute('aria-hidden', 'true');

  const pinsLayer = document.createElement('div');
  pinsLayer.className = 'three-pins-layer';

  const legendEl = document.createElement('div');
  legendEl.className = 'three-legend-strip';
  legendEl.hidden = true;

  const focusBar = document.createElement('div');
  focusBar.className = 'three-focus-bar';
  focusBar.hidden = true;

  const inspector = document.createElement('div');
  inspector.className = 'three-inspector-card';
  inspector.setAttribute('role', 'region');
  inspector.setAttribute('aria-live', 'polite');
  inspector.hidden = true;
  inspector.innerHTML = `<div class="three-ins-head"><strong id="${prefix}-3d-ins-title"></strong><button type="button" class="beta-btn-mini" id="${prefix}-3d-ins-close" aria-label="Fechar inspetor">✕</button></div><div class="mono three-ins-sub" id="${prefix}-3d-ins-sub"></div><p class="three-ins-body" id="${prefix}-3d-ins-body"></p>`;
  translateElementIfNeeded(inspector);

  hostEl.append(svgEl, pinsLayer, legendEl, focusBar, inspector);

  const insTitle = inspector.querySelector(`#${prefix}-3d-ins-title`);
  const insSub = inspector.querySelector(`#${prefix}-3d-ins-sub`);
  const insBody = inspector.querySelector(`#${prefix}-3d-ins-body`);
  inspector.querySelector(`#${prefix}-3d-ins-close`)?.addEventListener('click', () => {
    inspector.hidden = true;
  });

  let visible = true;
  let activeItems = [];
  let pinNodes = [];

  const clearPins = () => {
    pinsLayer.textContent = '';
    svgEl.textContent = '';
    pinNodes = [];
  };

  const setMeta = ({ annotations = [], legend = [], focusPresets = [] } = {}, detailLevel = 'intermediate') => {
    clearPins();
    const maxPins = detailLevel === 'basic' ? 3 : (detailLevel === 'intermediate' ? 5 : 7);
    const maxPrio = detailLevel === 'basic' ? 1 : (detailLevel === 'intermediate' ? 2 : 3);

    activeItems = (annotations || [])
      .filter((a) => (a.priority ?? 1) <= maxPrio)
      .slice(0, maxPins);

    activeItems.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'three-pin-btn';
      btn.dataset.pinIdx = String(idx);
      const dot = document.createElement('span');
      dot.className = 'three-pin-dot';
      if (item.colorHex) dot.style.background = item.colorHex;
      const txt = document.createElement('span');
      txt.textContent = (detailLevel === 'basic' && item.basicLabel) ? item.basicLabel : (item.label || '');
      btn.append(dot, txt);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (item.cameraFocus) onFocusPreset?.(item.cameraFocus);
        if (onSelectPin) onSelectPin(item);
        else if (item.body || item.basicBody || item.label) {
          showInspector({
            title: txt.textContent,
            subtitle: item.subtitle || '',
            body: (detailLevel === 'basic' && item.basicBody) ? item.basicBody : (item.body || '')
          });
        }
      });
      pinsLayer.appendChild(btn);

      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('stroke', item.colorHex || 'currentColor');
      line.setAttribute('stroke-width', '1.4');
      line.setAttribute('stroke-dasharray', '3 2');
      line.setAttribute('opacity', '0.78');
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('r', '3.5');
      circle.setAttribute('fill', item.colorHex || 'currentColor');
      svgEl.append(line, circle);
      pinNodes.push({ item, btn, line, circle });
    });
    translateElementIfNeeded(pinsLayer);

    // Legenda cromática
    legendEl.textContent = '';
    const legItems = (legend || []).filter((l) => (l.minLevel !== 'advanced' || detailLevel === 'advanced'));
    if (legItems.length) {
      legItems.forEach((l) => {
        const sp = document.createElement('span');
        sp.className = 'three-leg-item';
        const sw = document.createElement('i');
        sw.className = 'three-pin-dot';
        if (l.colorHex) sw.style.background = l.colorHex;
        const tx = document.createElement('span');
        tx.textContent = l.label || '';
        sp.append(sw, tx);
        legendEl.appendChild(sp);
      });
      translateElementIfNeeded(legendEl);
      legendEl.hidden = false;
    } else {
      legendEl.hidden = true;
    }

    // Chips de foco guiado
    focusBar.textContent = '';
    const fItems = (focusPresets || []).filter((f) => !(detailLevel === 'basic' && f.advancedOnly));
    if (fItems.length) {
      fItems.forEach((f) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'beta-btn-mini three-focus-chip';
        b.textContent = f.label || '';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          onFocusPreset?.(f);
        });
        focusBar.appendChild(b);
      });
      translateElementIfNeeded(focusBar);
      focusBar.hidden = false;
    } else {
      focusBar.hidden = true;
    }

    pinsLayer.hidden = !visible || !pinNodes.length;
    svgEl.style.display = (visible && pinNodes.length) ? '' : 'none';
  };

  const project = (camera, width, height, THREE) => {
    if (!visible || !pinNodes.length || !camera || width < 40 || height < 40) return;
    svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const tmp = new THREE.Vector3();
    const placed = [];

    for (const node of pinNodes) {
      const { item, btn, line, circle } = node;
      if (item.anchor?.getWorldPosition) {
        item.anchor.getWorldPosition(tmp);
      } else if (item.anchor && typeof item.anchor.x === 'number') {
        tmp.set(item.anchor.x, item.anchor.y, item.anchor.z);
      } else if (Array.isArray(item.anchor)) {
        tmp.set(item.anchor[0] || 0, item.anchor[1] || 0, item.anchor[2] || 0);
      } else {
        btn.hidden = true;
        line.setAttribute('visibility', 'hidden');
        circle.setAttribute('visibility', 'hidden');
        continue;
      }
      if (Array.isArray(item.offset)) {
        tmp.x += item.offset[0] || 0;
        tmp.y += item.offset[1] || 0;
        tmp.z += item.offset[2] || 0;
      }
      tmp.project(camera);
      if (!Number.isFinite(tmp.x) || !Number.isFinite(tmp.y) || tmp.z > 1 || tmp.z < -1) {
        btn.hidden = true;
        line.setAttribute('visibility', 'hidden');
        circle.setAttribute('visibility', 'hidden');
        continue;
      }
      const sx = (tmp.x * 0.5 + 0.5) * width;
      const sy = (-tmp.y * 0.5 + 0.5) * height;
      const dx = item.dx ?? (sx < width * 0.5 ? -36 : 36);
      const dy = item.dy ?? (sy < height * 0.5 ? -26 : 26);
      const lx = Math.max(58, Math.min(width - 58, sx + dx));
      const ly = Math.max(34, Math.min(height - 54, sy + dy));
      placed.push({ node, sx, sy, lx, ly, z: tmp.z });
    }

    // 2 passadas leves de anticolisão vertical
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          if (Math.abs(a.lx - b.lx) < 118 && Math.abs(a.ly - b.ly) < 26) {
            const push = (26 - Math.abs(a.ly - b.ly)) * 0.55;
            if (a.ly <= b.ly) {
              a.ly = Math.max(30, a.ly - push);
              b.ly = Math.min(height - 52, b.ly + push);
            } else {
              b.ly = Math.max(30, b.ly - push);
              a.ly = Math.min(height - 52, a.ly + push);
            }
          }
        }
      }
    }

    for (const p of placed) {
      const { btn, line, circle } = p.node;
      btn.hidden = false;
      btn.style.transform = `translate3d(${p.lx.toFixed(1)}px, ${p.ly.toFixed(1)}px, 0) translate(-50%, -50%)`;
      btn.style.opacity = p.z > 0.96 ? '0.52' : '1';
      line.setAttribute('visibility', 'visible');
      line.setAttribute('x1', p.sx.toFixed(1));
      line.setAttribute('y1', p.sy.toFixed(1));
      line.setAttribute('x2', p.lx.toFixed(1));
      line.setAttribute('y2', p.ly.toFixed(1));
      circle.setAttribute('visibility', 'visible');
      circle.setAttribute('cx', p.sx.toFixed(1));
      circle.setAttribute('cy', p.sy.toFixed(1));
    }
  };

  const showInspector = ({ title = '', subtitle = '', body = '' } = {}) => {
    if (!title && !body) { inspector.hidden = true; return; }
    if (insTitle) insTitle.textContent = title;
    if (insSub) {
      insSub.textContent = subtitle;
      insSub.hidden = !subtitle;
    }
    if (insBody) insBody.textContent = body;
    inspector.hidden = false;
    translateElementIfNeeded(inspector);
  };

  return {
    setMeta,
    project,
    setVisible(v) {
      visible = Boolean(v);
      pinsLayer.hidden = !visible || !pinNodes.length;
      svgEl.style.display = (visible && pinNodes.length) ? '' : 'none';
    },
    isVisible: () => visible,
    showInspector,
    hideInspector: () => { inspector.hidden = true; },
    dispose() {
      clearPins();
      svgEl.remove();
      pinsLayer.remove();
      legendEl.remove();
      focusBar.remove();
      inspector.remove();
    }
  };
}
