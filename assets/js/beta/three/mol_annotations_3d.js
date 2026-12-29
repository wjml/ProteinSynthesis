/**
 * assets/js/beta/three/mol_annotations_3d.js
 * Camada didática 3D projetada em tela (Vector3.project):
 * - Header flex unificado (.three-top-bar) evitando colisões entre Legenda e Chips de Foco
 * - Rótulos 3D com layout radial fora da silhueta, anticolisão 2D com largura real, linha líder até a borda
 * - Opacidade baseada em distância relativa ao alvo (nunca ndc.z > 0.96) + dirty-check sem alocações no rAF
 * - Card Inspetor 3D embutido (100% i18n e WCAG AA)
 */

import { translateElementIfNeeded, ensureNamespace } from '../core/i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createAnnotationsLayer(hostEl, { prefix = 'mol', onSelectPin, onFocusPreset } = {}) {
  if (!hostEl) return null;

  const svgEl = document.createElementNS(SVG_NS, 'svg');
  svgEl.setAttribute('class', 'three-leaders-svg');
  svgEl.setAttribute('aria-hidden', 'true');

  const pinsLayer = document.createElement('div');
  pinsLayer.className = 'three-pins-layer';

  const topBar = document.createElement('div');
  topBar.className = 'three-top-bar';
  topBar.hidden = true;

  const legendEl = document.createElement('div');
  legendEl.className = 'three-legend-strip';
  legendEl.hidden = true;

  const focusBar = document.createElement('div');
  focusBar.className = 'three-focus-bar';
  focusBar.hidden = true;

  topBar.append(legendEl, focusBar);

  const inspector = document.createElement('div');
  inspector.className = 'three-inspector-card';
  inspector.setAttribute('role', 'region');
  inspector.setAttribute('aria-live', 'polite');
  inspector.hidden = true;
  inspector.innerHTML = `<div class="three-ins-head"><strong id="${prefix}-3d-ins-title"></strong><button type="button" class="beta-btn-mini" id="${prefix}-3d-ins-close" aria-label="Fechar inspetor">✕</button></div><div class="mono three-ins-sub" id="${prefix}-3d-ins-sub"></div><p class="three-ins-body" id="${prefix}-3d-ins-body"></p>`;
  translateElementIfNeeded(inspector);

  hostEl.append(svgEl, pinsLayer, topBar, inspector);

  const insTitle = inspector.querySelector(`#${prefix}-3d-ins-title`);
  const insSub = inspector.querySelector(`#${prefix}-3d-ins-sub`);
  const insBody = inspector.querySelector(`#${prefix}-3d-ins-body`);
  inspector.querySelector(`#${prefix}-3d-ins-close`)?.addEventListener('click', () => {
    inspector.hidden = true;
  });

  let visible = true;
  let activeItems = [];
  let pinNodes = [];
  let maxPinsCap = 5;
  let dirty = true;
  let lastSig = '';
  let lastMetaSig = '';
  let tmpVec = null;
  let worldVec = null;

  const clearPins = () => {
    pinsLayer.textContent = '';
    svgEl.textContent = '';
    pinNodes = [];
    lastMetaSig = '';
    dirty = true;
  };

  const setMeta = ({ annotations = [], legend = [], focusPresets = [] } = {}, detailLevel = 'intermediate') => {
    maxPinsCap = detailLevel === 'basic' ? 3 : (detailLevel === 'intermediate' ? 5 : 7);
    const maxPrio = detailLevel === 'basic' ? 1 : (detailLevel === 'intermediate' ? 2 : 3);

    const nextActive = (annotations || []).filter((a) => (a.priority ?? 1) <= maxPrio);
    const legItems = (legend || []).filter((l) =>
      !(l.minLevel === 'advanced' && detailLevel !== 'advanced') &&
      !(l.minLevel === 'intermediate' && detailLevel === 'basic')
    );
    const fItems = (focusPresets || []).filter((f) => !(detailLevel === 'basic' && f.advancedOnly));

    const metaSig = [
      detailLevel,
      nextActive.map((a) => `${(detailLevel === 'basic' && a.basicLabel) ? a.basicLabel : (a.label || '')}|${a.colorHex || ''}|${a.priority ?? 1}`).join(';'),
      legItems.map((l) => `${l.label || ''}|${l.colorHex || ''}`).join(';'),
      fItems.map((f) => f.label || '').join(';')
    ].join('||');

    if (metaSig === lastMetaSig && pinNodes.length === nextActive.length) {
      activeItems = nextActive;
      for (let i = 0; i < pinNodes.length; i++) pinNodes[i].item = nextActive[i];
      pinsLayer.hidden = !visible || !pinNodes.length;
      svgEl.style.display = (visible && pinNodes.length) ? '' : 'none';
      dirty = true;
      return;
    }

    clearPins();
    lastMetaSig = metaSig;
    activeItems = nextActive;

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
      line.setAttribute('opacity', '0.82');
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('r', '3.5');
      circle.setAttribute('fill', item.colorHex || 'currentColor');
      svgEl.append(line, circle);
      pinNodes.push({ item, btn, line, circle, halfW: 54 });
    });
    translateElementIfNeeded(pinsLayer);

    legendEl.textContent = '';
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

    focusBar.textContent = '';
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

    topBar.hidden = legendEl.hidden && focusBar.hidden;
    pinsLayer.hidden = !visible || !pinNodes.length;
    svgEl.style.display = (visible && pinNodes.length) ? '' : 'none';
    if (typeof document !== 'undefined') {
      ensureNamespace?.('studios')?.then?.((ok) => {
        if (ok) {
          translateElementIfNeeded(pinsLayer);
          translateElementIfNeeded(topBar);
        }
      });
    }
    dirty = true;
  };

  const project = (camera, width, height, THREE, { target = null, force = false } = {}) => {
    if (!visible || !pinNodes.length || !camera || width < 40 || height < 40) return;
    if (!tmpVec) tmpVec = new THREE.Vector3();
    if (!worldVec) worldVec = new THREE.Vector3();

    const m = camera.matrixWorldInverse.elements;
    let hasDynamicAnchor = false;
    for (let i = 0; i < pinNodes.length; i++) {
      if (pinNodes[i].item.anchor?.getWorldPosition) { hasDynamicAnchor = true; break; }
    }
    const sig = `${width}x${height}|${m[0].toFixed(3)},${m[5].toFixed(3)},${m[10].toFixed(3)},${m[12].toFixed(2)},${m[13].toFixed(2)},${m[14].toFixed(2)}`;
    if (!force && !dirty && !hasDynamicAnchor && sig === lastSig) return;
    lastSig = sig;
    dirty = false;

    svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const hudEl = hostEl.querySelector('.three-stage-hud');
    const topSafe = topBar.hidden ? 16 : Math.ceil(topBar.getBoundingClientRect().height) + 18;
    const bottomSafe = hudEl ? Math.ceil(hudEl.getBoundingClientRect().height) + 22 : 58;
    const minY = Math.min(height - 30, topSafe + 14);
    const maxY = Math.max(minY + 12, height - bottomSafe - 14);
    const centerX = width * 0.5;
    const centerY = (minY + maxY) * 0.5;
    const camDist = target ? camera.position.distanceTo(target) : camera.position.length();
    const maxAllowed = Math.min(maxPinsCap, width < 460 ? 3 : maxPinsCap);
    const placed = [];

    for (let i = 0; i < pinNodes.length; i++) {
      const node = pinNodes[i];
      const { item, btn, line, circle } = node;
      if (placed.length >= maxAllowed || (typeof item.visibleWhen === 'function' && !item.visibleWhen())) {
        btn.hidden = true;
        line.setAttribute('visibility', 'hidden');
        circle.setAttribute('visibility', 'hidden');
        continue;
      }
      if (item.anchor?.getWorldPosition) {
        let vis = true;
        for (let o = item.anchor; o; o = o.parent) {
          if (o.visible === false) { vis = false; break; }
        }
        if (!vis) {
          btn.hidden = true;
          line.setAttribute('visibility', 'hidden');
          circle.setAttribute('visibility', 'hidden');
          continue;
        }
        item.anchor.getWorldPosition(worldVec);
      } else if (item.anchor && typeof item.anchor.x === 'number') {
        worldVec.set(item.anchor.x, item.anchor.y, item.anchor.z);
      } else if (Array.isArray(item.anchor)) {
        worldVec.set(item.anchor[0] || 0, item.anchor[1] || 0, item.anchor[2] || 0);
      } else {
        btn.hidden = true;
        line.setAttribute('visibility', 'hidden');
        circle.setAttribute('visibility', 'hidden');
        continue;
      }
      if (Array.isArray(item.offset)) {
        worldVec.x += item.offset[0] || 0;
        worldVec.y += item.offset[1] || 0;
        worldVec.z += item.offset[2] || 0;
      }
      const ptDist = camera.position.distanceTo(worldVec);
      tmpVec.copy(worldVec).project(camera);
      if (!Number.isFinite(tmpVec.x) || !Number.isFinite(tmpVec.y) || tmpVec.z > 1 || tmpVec.z < -1) {
        btn.hidden = true;
        line.setAttribute('visibility', 'hidden');
        circle.setAttribute('visibility', 'hidden');
        continue;
      }
      btn.hidden = false;
      const measuredW = btn.offsetWidth || 96;
      const halfW = Math.max(38, measuredW * 0.5 + 4);
      node.halfW = halfW;

      const sx = (tmpVec.x * 0.5 + 0.5) * width;
      const sy = (-tmpVec.y * 0.5 + 0.5) * height;
      const vx = sx - centerX;
      const vy = sy - centerY;
      const vLen = Math.hypot(vx, vy);
      const radDirX = vLen > 12 ? (vx / vLen) : (i % 2 === 0 ? -0.85 : 0.85);
      const radDirY = vLen > 12 ? (vy / vLen) : (i < 2 ? -0.75 : 0.75);
      const dx = item.dx ?? (radDirX * Math.min(82, halfW + 24));
      const dy = item.dy ?? (radDirY * 44);
      const lx = Math.max(halfW + 8, Math.min(width - halfW - 8, sx + dx));
      const ly = Math.max(minY, Math.min(maxY, sy + dy));
      const isBack = Number.isFinite(camDist) && ptDist > camDist + 1.8;
      placed.push({ node, sx, sy, lx, ly, halfW, halfH: 13, isBack });
    }

    // 6 passadas de anticolisão 2D usando largura real de cada pílula
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          const minDx = a.halfW + b.halfW + 6;
          const minDy = 28;
          const overlapX = minDx - Math.abs(a.lx - b.lx);
          const overlapY = minDy - Math.abs(a.ly - b.ly);
          if (overlapX > 0 && overlapY > 0) {
            const pushY = overlapY * 0.55;
            if (a.ly <= b.ly) {
              a.ly = Math.max(minY, a.ly - pushY);
              b.ly = Math.min(maxY, b.ly + pushY);
            } else {
              b.ly = Math.max(minY, b.ly - pushY);
              a.ly = Math.min(maxY, a.ly + pushY);
            }
            if (Math.abs(a.ly - b.ly) < 22) {
              const pushX = Math.min(28, overlapX * 0.35);
              if (a.lx <= b.lx) {
                a.lx = Math.max(a.halfW + 8, a.lx - pushX);
                b.lx = Math.min(width - b.halfW - 8, b.lx + pushX);
              } else {
                b.lx = Math.max(b.halfW + 8, b.lx - pushX);
                a.lx = Math.min(width - a.halfW - 8, a.lx + pushX);
              }
            }
          }
        }
      }
    }

    for (const p of placed) {
      const { btn, line, circle } = p.node;
      btn.style.transform = `translate3d(${p.lx.toFixed(1)}px, ${p.ly.toFixed(1)}px, 0) translate(-50%, -50%)`;
      btn.style.opacity = p.isBack ? '0.84' : '1';
      // Termina a linha líder na borda da pílula voltada ao ponto 3D
      const dx = p.sx - p.lx;
      const dy = p.sy - p.ly;
      let ex = p.lx;
      let ey = p.ly;
      if (Math.hypot(dx, dy) > 4) {
        const tx = Math.abs(dx) > 1e-3 ? p.halfW / Math.abs(dx) : Infinity;
        const ty = Math.abs(dy) > 1e-3 ? p.halfH / Math.abs(dy) : Infinity;
        const s = Math.min(1, Math.min(tx, ty));
        ex = p.lx + dx * s;
        ey = p.ly + dy * s;
      }
      line.setAttribute('visibility', 'visible');
      line.setAttribute('x1', p.sx.toFixed(1));
      line.setAttribute('y1', p.sy.toFixed(1));
      line.setAttribute('x2', ex.toFixed(1));
      line.setAttribute('y2', ey.toFixed(1));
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
    if (typeof document !== 'undefined') {
      translateElementIfNeeded(inspector);
      ensureNamespace?.('studios')?.then?.((ok) => { if (ok) translateElementIfNeeded(inspector); });
    }
  };

  return {
    setMeta,
    project,
    markDirty() { dirty = true; },
    setVisible(v) {
      visible = Boolean(v);
      pinsLayer.hidden = !visible || !pinNodes.length;
      svgEl.style.display = (visible && pinNodes.length) ? '' : 'none';
      dirty = true;
    },
    isVisible: () => visible,
    isInspectorOpen: () => !inspector.hidden,
    showInspector,
    hideInspector: () => { inspector.hidden = true; },
    dispose() {
      clearPins();
      svgEl.remove();
      pinsLayer.remove();
      topBar.remove();
      inspector.remove();
    }
  };
}
