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
  inspector.innerHTML = `<div class="three-ins-head"><span class="three-ins-title-wrap"><span class="three-pin-dot" id="${prefix}-3d-ins-dot" hidden></span><strong id="${prefix}-3d-ins-title"></strong></span><button type="button" class="beta-btn-mini" id="${prefix}-3d-ins-close" aria-label="Fechar inspetor">✕</button></div><div class="mono three-ins-sub" id="${prefix}-3d-ins-sub"></div><p class="three-ins-body" id="${prefix}-3d-ins-body"></p><div class="three-ins-actions" id="${prefix}-3d-ins-actions" hidden></div>`;
  translateElementIfNeeded(inspector);

  hostEl.append(svgEl, pinsLayer, topBar, inspector);

  const insDot = inspector.querySelector(`#${prefix}-3d-ins-dot`);
  const insTitle = inspector.querySelector(`#${prefix}-3d-ins-title`);
  const insSub = inspector.querySelector(`#${prefix}-3d-ins-sub`);
  const insBody = inspector.querySelector(`#${prefix}-3d-ins-body`);
  const insActions = inspector.querySelector(`#${prefix}-3d-ins-actions`);
  let lastFocusEl = null;
  let activePinBtn = null;
  const hideInspector = () => {
    inspector.hidden = true;
    if (activePinBtn) {
      activePinBtn.removeAttribute('aria-current');
      activePinBtn = null;
    }
    if (lastFocusEl && lastFocusEl.isConnected) {
      try { lastFocusEl.focus({ preventScroll: true }); } catch {}
    }
    lastFocusEl = null;
  };
  inspector.querySelector(`#${prefix}-3d-ins-close`)?.addEventListener('click', hideInspector);

  let visible = true;
  let activeItems = [];
  let pinNodes = [];
  let maxPinsCap = 5;
  let dirty = true;
  let measuresDirty = true;
  let cachedTopSafe = 16;
  let cachedBottomSafe = 58;
  let lastSizeKey = '';
  let lastSig = '';
  let lastMetaSig = '';
  let tmpVec = null;
  let worldVec = null;

  const clearPins = () => {
    pinsLayer.textContent = '';
    svgEl.textContent = '';
    pinNodes = [];
    activePinBtn = null;
    lastMetaSig = '';
    dirty = true;
    measuresDirty = true;
  };

  const setMeta = ({ annotations = [], legend = [], focusPresets = [] } = {}, detailLevel = 'intermediate') => {
    maxPinsCap = detailLevel === 'basic' ? 3 : (detailLevel === 'intermediate' ? 5 : 7);
    const maxPrio = detailLevel === 'basic' ? 1 : (detailLevel === 'intermediate' ? 2 : 3);

    const nextActive = (annotations || []).filter((a) =>
      (a.priority ?? 1) <= maxPrio &&
      !(a.minLevel === 'advanced' && detailLevel !== 'advanced') &&
      !(a.minLevel === 'intermediate' && detailLevel === 'basic')
    );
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
        const curItem = pinNodes[idx]?.item || item;
        if (activePinBtn && activePinBtn !== btn) activePinBtn.removeAttribute('aria-current');
        activePinBtn = btn;
        btn.setAttribute('aria-current', 'true');
        lastFocusEl = btn;
        if (curItem.cameraFocus) onFocusPreset?.(curItem.cameraFocus);
        if (onSelectPin) onSelectPin(curItem);
        else if (curItem.body || curItem.basicBody || curItem.label) {
          showInspector({
            title: txt.textContent,
            subtitle: curItem.subtitle || '',
            body: (detailLevel === 'basic' && curItem.basicBody) ? curItem.basicBody : (curItem.body || ''),
            colorHex: curItem.colorHex || ''
          });
        }
      });
      pinsLayer.appendChild(btn);

      const haloLine = document.createElementNS(SVG_NS, 'polyline');
      haloLine.setAttribute('fill', 'none');
      haloLine.setAttribute('stroke', 'var(--surface)');
      haloLine.setAttribute('stroke-width', '3.4');
      haloLine.setAttribute('stroke-linecap', 'round');
      haloLine.setAttribute('stroke-linejoin', 'round');
      haloLine.setAttribute('opacity', '0.72');

      const line = document.createElementNS(SVG_NS, 'polyline');
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', item.colorHex || 'currentColor');
      line.setAttribute('stroke-width', '1.5');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-linejoin', 'round');
      line.setAttribute('opacity', '0.92');

      const haloCircle = document.createElementNS(SVG_NS, 'circle');
      haloCircle.setAttribute('r', '5');
      haloCircle.setAttribute('fill', 'var(--surface)');
      haloCircle.setAttribute('opacity', '0.88');

      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('r', '3');
      circle.setAttribute('fill', item.colorHex || 'currentColor');

      svgEl.append(haloLine, line, haloCircle, circle);
      pinNodes.push({
        item,
        btn,
        haloLine,
        line,
        haloCircle,
        circle,
        halfW: 54,
        halfH: 13,
        lastLx: NaN,
        lastLy: NaN,
        lastBack: null
      });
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
        b.setAttribute('aria-pressed', 'false');
        b.textContent = f.label || '';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          focusBar.querySelectorAll('.three-focus-chip').forEach((chip) => {
            const on = chip === b;
            chip.classList.toggle('active', on);
            chip.setAttribute('aria-pressed', String(on));
          });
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
          measuresDirty = true;
          dirty = true;
        }
      });
    }
    measuresDirty = true;
    dirty = true;
  };

  const refreshMeasurements = () => {
    const hudEl = hostEl.querySelector('.three-stage-hud');
    const topH = topBar.hidden ? 0 : Math.ceil(topBar.getBoundingClientRect().height);
    const hudH = hudEl ? Math.ceil(hudEl.getBoundingClientRect().height) : 0;
    cachedTopSafe = topBar.hidden ? 16 : (topH > 6 ? topH : 28) + 18;
    cachedBottomSafe = (hudH > 8 ? hudH : 36) + 22;
    for (let i = 0; i < pinNodes.length; i++) {
      const node = pinNodes[i];
      const wasHidden = node.btn.hidden;
      if (wasHidden) node.btn.hidden = false;
      const w = node.btn.offsetWidth || 96;
      const h = node.btn.offsetHeight || 24;
      node.halfW = Math.max(38, w * 0.5 + 4);
      node.halfH = Math.max(11, h * 0.5 + 1);
      if (wasHidden) node.btn.hidden = true;
    }
    measuresDirty = false;
  };

  const hideNode = (node) => {
    node.btn.hidden = true;
    node.haloLine.setAttribute('visibility', 'hidden');
    node.line.setAttribute('visibility', 'hidden');
    node.haloCircle.setAttribute('visibility', 'hidden');
    node.circle.setAttribute('visibility', 'hidden');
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
    const sizeKey = `${width}x${height}`;
    if (sizeKey !== lastSizeKey) {
      lastSizeKey = sizeKey;
      measuresDirty = true;
    }
    const sig = `${sizeKey}|${m[0].toFixed(3)},${m[1].toFixed(3)},${m[2].toFixed(3)},${m[4].toFixed(3)},${m[5].toFixed(3)},${m[6].toFixed(3)},${m[8].toFixed(3)},${m[9].toFixed(3)},${m[10].toFixed(3)},${m[12].toFixed(2)},${m[13].toFixed(2)},${m[14].toFixed(2)}`;
    if (!force && !dirty && !hasDynamicAnchor && sig === lastSig) return;
    lastSig = sig;
    dirty = false;

    if (measuresDirty) refreshMeasurements();

    svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const minY = Math.min(height - 30, cachedTopSafe + 14);
    const maxY = Math.max(minY + 12, height - cachedBottomSafe - 14);
    const centerX = width * 0.5;
    const centerY = (minY + maxY) * 0.5;
    const camDist = target ? camera.position.distanceTo(target) : camera.position.length();
    const maxAllowed = Math.min(maxPinsCap, width < 460 ? 3 : maxPinsCap);
    const placed = [];

    for (let i = 0; i < pinNodes.length; i++) {
      const node = pinNodes[i];
      const { item, btn } = node;
      if (placed.length >= maxAllowed || (typeof item.visibleWhen === 'function' && !item.visibleWhen())) {
        hideNode(node);
        continue;
      }
      if (item.anchor?.getWorldPosition) {
        let vis = true;
        for (let o = item.anchor; o; o = o.parent) {
          if (o.visible === false) { vis = false; break; }
        }
        if (!vis) {
          hideNode(node);
          continue;
        }
        item.anchor.getWorldPosition(worldVec);
      } else if (item.anchor && typeof item.anchor.x === 'number') {
        worldVec.set(item.anchor.x, item.anchor.y, item.anchor.z);
      } else if (Array.isArray(item.anchor)) {
        worldVec.set(item.anchor[0] || 0, item.anchor[1] || 0, item.anchor[2] || 0);
      } else {
        hideNode(node);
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
        hideNode(node);
        continue;
      }
      btn.hidden = false;
      const halfW = node.halfW;
      const halfH = node.halfH;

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
      placed.push({ node, sx, sy, lx, ly, halfW, halfH, isBack });
    }

    // 6 passadas de anticolisão 2D (pílula × pílula + repulsão contra âncoras alheias)
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 0; i < placed.length; i++) {
        const a = placed[i];
        for (let j = i + 1; j < placed.length; j++) {
          const b = placed[j];
          const minDx = a.halfW + b.halfW + 6;
          const minDy = a.halfH + b.halfH + 4;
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
            if (Math.abs(a.ly - b.ly) < minDy * 0.8) {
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
        // Evitar que a pílula cubra a âncora (sx, sy) de outro pino
        for (let k = 0; k < placed.length; k++) {
          if (k === i) continue;
          const anc = placed[k];
          const ox = (a.halfW + 8) - Math.abs(a.lx - anc.sx);
          const oy = (a.halfH + 8) - Math.abs(a.ly - anc.sy);
          if (ox > 0 && oy > 0) {
            a.ly = Math.max(minY, Math.min(maxY, a.ly + (a.ly <= anc.sy ? -oy * 0.5 : oy * 0.5)));
          }
        }
      }
    }

    for (const p of placed) {
      const { btn, haloLine, line, haloCircle, circle } = p.node;
      const moved = Number.isNaN(p.node.lastLx) || Math.hypot(p.lx - p.node.lastLx, p.ly - p.node.lastLy) >= 0.3;
      if (moved) {
        p.node.lastLx = p.lx;
        p.node.lastLy = p.ly;
        btn.style.transform = `translate3d(${p.lx.toFixed(1)}px, ${p.ly.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
      if (p.node.lastBack !== p.isBack) {
        p.node.lastBack = p.isBack;
        btn.style.opacity = p.isBack ? '0.82' : '1';
      }
      // Termina a linha líder com cotovelo horizontal editorial (10 px) na borda da pílula
      const sideSign = p.sx >= p.lx ? 1 : -1;
      const ex = p.lx + sideSign * p.halfW;
      const ey = p.ly;
      const elbowLen = Math.min(10, Math.abs(p.sx - ex) * 0.45);
      const kx = ex + sideSign * elbowLen;
      const ptsStr = `${p.sx.toFixed(1)},${p.sy.toFixed(1)} ${kx.toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
      const lineOp = p.isBack ? '0.48' : '0.92';
      const haloOp = p.isBack ? '0.38' : '0.72';

      haloLine.setAttribute('visibility', 'visible');
      haloLine.setAttribute('points', ptsStr);
      haloLine.setAttribute('opacity', haloOp);

      line.setAttribute('visibility', 'visible');
      line.setAttribute('points', ptsStr);
      line.setAttribute('opacity', lineOp);

      haloCircle.setAttribute('visibility', 'visible');
      haloCircle.setAttribute('cx', p.sx.toFixed(1));
      haloCircle.setAttribute('cy', p.sy.toFixed(1));
      haloCircle.setAttribute('opacity', p.isBack ? '0.52' : '0.88');

      circle.setAttribute('visibility', 'visible');
      circle.setAttribute('cx', p.sx.toFixed(1));
      circle.setAttribute('cy', p.sy.toFixed(1));
      circle.setAttribute('opacity', p.isBack ? '0.62' : '1');
    }
  };

  const showInspector = ({ title = '', subtitle = '', body = '', colorHex = '', actions = [] } = {}) => {
    if (!title && !body) { hideInspector(); return; }
    if (insDot) {
      insDot.hidden = !colorHex;
      if (colorHex) insDot.style.background = colorHex;
    }
    if (insTitle) insTitle.textContent = title;
    if (insSub) {
      insSub.textContent = subtitle;
      insSub.hidden = !subtitle;
    }
    if (insBody) insBody.textContent = body;
    if (insActions) {
      insActions.textContent = '';
      const list = Array.isArray(actions) ? actions : [];
      if (list.length) {
        for (const act of list) {
          if (act.kind === 'label') {
            const lbl = document.createElement('span');
            lbl.className = 'three-ins-actions-label';
            lbl.textContent = act.label || '';
            insActions.appendChild(lbl);
            continue;
          }
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `beta-btn-mini${act.active ? ' active' : ''}`;
          b.textContent = act.label || '';
          if (act.ariaLabel) b.setAttribute('aria-label', act.ariaLabel);
          if (act.active) b.setAttribute('aria-pressed', 'true');
          b.addEventListener('click', (ev) => {
            ev.stopPropagation();
            act.onClick?.();
          });
          insActions.appendChild(b);
        }
        insActions.hidden = false;
      } else {
        insActions.hidden = true;
      }
    }
    inspector.hidden = false;
    if (typeof document !== 'undefined') {
      translateElementIfNeeded(inspector);
      ensureNamespace?.('studios')?.then?.((ok) => { if (ok) translateElementIfNeeded(inspector); });
    }
  };

  const onLangChanged = () => {
    translateElementIfNeeded(pinsLayer);
    translateElementIfNeeded(topBar);
    if (!inspector.hidden) translateElementIfNeeded(inspector);
    measuresDirty = true;
    dirty = true;
  };
  if (typeof window !== 'undefined') window.addEventListener('ps:lang-changed', onLangChanged);

  return {
    setMeta,
    project,
    markDirty() { dirty = true; },
    invalidateMeasurements() { measuresDirty = true; dirty = true; },
    setVisible(v) {
      visible = Boolean(v);
      pinsLayer.hidden = !visible || !pinNodes.length;
      svgEl.style.display = (visible && pinNodes.length) ? '' : 'none';
      dirty = true;
    },
    isVisible: () => visible,
    isInspectorOpen: () => !inspector.hidden,
    showInspector,
    hideInspector,
    dispose() {
      if (typeof window !== 'undefined') window.removeEventListener('ps:lang-changed', onLangChanged);
      clearPins();
      svgEl.remove();
      pinsLayer.remove();
      topBar.remove();
      inspector.remove();
    }
  };
}
