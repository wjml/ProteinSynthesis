/**
 * assets/js/beta/three/mol_stage_3d.js
 * Palco WebGL 3D unificado e reutilizável (órbita/zoom/teclado, raycasting,
 * iluminação adaptativa aos 12 temas, pausa automática, export PNG e dispose limpo).
 */

import * as THREE from './three_bridge.js';
import { isWebGLAvailable } from './three_bridge.js';
import { readThemePalette3d, disposeObject3dTree } from './mol_materials_3d.js';
import { isReducedMotion } from '../core/dom_utils.js';
import { hydrateIcons } from '../icons.js';
import { translateElementIfNeeded } from '../core/i18n.js';

export { THREE, isWebGLAvailable };

export function ensureStage3dShell(hostEl, { prefix = 'mol', ariaLabel = 'Palco 3D interativo', showReprColor = false } = {}) {
  if (!hostEl) return null;
  let canvasEl = hostEl.querySelector('.three-canvas-slot');
  if (!canvasEl) {
    const reprHtml = showReprColor
      ? `<select id="${prefix}-3d-repr" class="beta-btn-mini" aria-label="Representação 3D"><option value="cartoon" selected>Ribbon</option><option value="backbone">Backbone</option><option value="cpk">CPK</option></select><select id="${prefix}-3d-color" class="beta-btn-mini" aria-label="Coloração 3D"><option value="chem" selected>Bioquímica</option><option value="chain">Cadeia</option><option value="plddt">pLDDT</option></select>`
      : '';
    hostEl.innerHTML = `<div id="${prefix}-canvas-3d" class="three-canvas-slot" tabindex="0" role="application" aria-label="${ariaLabel}"></div><div class="three-stage-hud" role="toolbar" aria-label="Controles do palco 3D">${reprHtml}<button type="button" class="beta-btn-mini active" id="${prefix}-3d-spin-btn" aria-pressed="true" title="Auto-girar"><i class="fas fa-redo" aria-hidden="true"></i> Auto-girar</button><button type="button" class="beta-btn-mini" id="${prefix}-3d-reset-cam-btn" title="Resetar câmera (R)"><i class="fas fa-undo" aria-hidden="true"></i> Resetar câmera</button></div><div id="${prefix}-3d-tooltip" class="three-tooltip" hidden></div>`;
    hydrateIcons(hostEl);
    translateElementIfNeeded(hostEl);
    canvasEl = hostEl.querySelector('.three-canvas-slot');
  }
  return {
    canvasEl,
    reprSel: hostEl.querySelector(`#${prefix}-3d-repr`),
    colorSel: hostEl.querySelector(`#${prefix}-3d-color`),
    spinBtn: hostEl.querySelector(`#${prefix}-3d-spin-btn`),
    resetBtn: hostEl.querySelector(`#${prefix}-3d-reset-cam-btn`),
    tooltipEl: hostEl.querySelector(`#${prefix}-3d-tooltip`)
  };
}

export function createMolStage3d(hostEl, { onPick, onHover, onFallback, onFrame } = {}) {
  if (!hostEl || !isWebGLAvailable()) {
    onFallback?.('webgl_unavailable');
    return null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
  } catch {
    onFallback?.('webgl_init_failed');
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  const canvas = renderer.domElement;
  canvas.className = 'three-webgl-canvas';
  hostEl.textContent = '';
  hostEl.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 250);
  const contentRoot = new THREE.Group();
  scene.add(contentRoot);

  // Iluminação 3-point + rim light na cor --iridescent-end (assinatura furtacor 3D)
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.95);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
  keyLight.position.set(12, 16, 14);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
  rimLight.position.set(-14, -6, -12);
  const ambLight = new THREE.AmbientLight(0xffffff, 0.28);
  scene.add(hemiLight, keyLight, rimLight, ambLight);

  const orbit = {
    theta: 0.45,
    phi: 1.28,
    radius: 14,
    defaultRadius: 14,
    target: new THREE.Vector3(0, 0, 0),
    autoSpin: !isReducedMotion(),
    dragging: false,
    movedPx: 0,
    lastX: 0,
    lastY: 0,
    pinchDist: 0,
    pointers: new Map()
  };

  let disposed = false;
  let paused = false;
  let rafId = 0;
  let lastTs = performance.now();
  let currentGroup = null;
  let pickTargets = [];

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const updateCamera = () => {
    const sinPhi = Math.sin(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
  };

  const syncTheme = () => {
    const pal = readThemePalette3d();
    rimLight.color.set(pal.iridescentEnd || pal.accent);
    hemiLight.groundColor.set(pal.dark ? '#0f172a' : '#cbd5e1');
    hemiLight.intensity = pal.dark ? 0.9 : 1.05;
    keyLight.intensity = pal.dark ? 1.15 : 0.98;
    scene.fog = new THREE.FogExp2(new THREE.Color(pal.surface), pal.dark ? 0.012 : 0.008);
    return pal;
  };
  syncTheme();

  const resize = () => {
    if (disposed) return;
    const rect = hostEl.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width || hostEl.clientWidth || 640));
    const h = Math.max(200, Math.round(rect.height || hostEl.clientHeight || 340));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(hostEl);

  const pickAt = (clientX, clientY) => {
    if (!pickTargets.length) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (!hits.length) return null;
    const h = hits[0];
    if (h.object.isInstancedMesh && Number.isInteger(h.instanceId)) {
      const metaList = h.object.userData?.instanceMeta;
      return metaList ? metaList[h.instanceId] || null : null;
    }
    return h.object.userData?.pickMeta || null;
  };

  const onPointerDown = (e) => {
    orbit.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture?.(e.pointerId);
    if (orbit.pointers.size === 1) {
      orbit.dragging = true;
      orbit.movedPx = 0;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
    } else if (orbit.pointers.size === 2) {
      const [p1, p2] = [...orbit.pointers.values()];
      orbit.pinchDist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    }
  };

  const onPointerMove = (e) => {
    if (orbit.pointers.has(e.pointerId)) {
      orbit.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (orbit.pointers.size === 2) {
      const [p1, p2] = [...orbit.pointers.values()];
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      if (orbit.pinchDist > 0 && d > 0) {
        orbit.radius = Math.max(3, Math.min(60, orbit.radius * (orbit.pinchDist / d)));
      }
      orbit.pinchDist = d;
      return;
    }
    if (orbit.dragging) {
      const dx = e.clientX - orbit.lastX;
      const dy = e.clientY - orbit.lastY;
      orbit.movedPx += Math.hypot(dx, dy);
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
      orbit.theta -= dx * 0.0085;
      orbit.phi = Math.max(0.18, Math.min(Math.PI - 0.18, orbit.phi - dy * 0.0075));
      return;
    }
    if (onHover) {
      const meta = pickAt(e.clientX, e.clientY);
      canvas.style.cursor = meta ? 'pointer' : 'grab';
      onHover(meta, e.clientX, e.clientY);
    }
  };

  const onPointerUp = (e) => {
    const wasClick = orbit.dragging && orbit.movedPx < 6 && orbit.pointers.size <= 1;
    orbit.pointers.delete(e.pointerId);
    if (orbit.pointers.size === 0) orbit.dragging = false;
    if (wasClick && onPick) {
      const meta = pickAt(e.clientX, e.clientY);
      if (meta) onPick(meta);
    }
  };

  const onPointerLeave = () => {
    onHover?.(null, 0, 0);
  };

  const onWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.1 : 0.91;
    orbit.radius = Math.max(3, Math.min(65, orbit.radius * factor));
  };

  const resetCamera = () => {
    orbit.theta = 0.45;
    orbit.phi = 1.28;
    orbit.radius = orbit.defaultRadius;
    orbit.target.set(0, 0, 0);
  };

  const onDblClick = () => resetCamera();

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') { orbit.theta -= 0.14; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { orbit.theta += 0.14; e.preventDefault(); }
    else if (e.key === 'ArrowUp') { orbit.phi = Math.max(0.2, orbit.phi - 0.12); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { orbit.phi = Math.min(Math.PI - 0.2, orbit.phi + 0.12); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') { orbit.radius = Math.max(3, orbit.radius * 0.88); e.preventDefault(); }
    else if (e.key === '-' || e.key === '_') { orbit.radius = Math.min(65, orbit.radius * 1.14); e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') { resetCamera(); e.preventDefault(); }
  };

  const onContextLost = (e) => {
    e.preventDefault();
    paused = true;
    onFallback?.('webgl_context_lost');
  };

  const onVisChange = () => {
    if (document.hidden) paused = true;
    else if (!disposed) { paused = false; lastTs = performance.now(); }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);
  hostEl.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('webglcontextlost', onContextLost);
  document.addEventListener('visibilitychange', onVisChange);

  const tick = (now) => {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (paused) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (orbit.autoSpin && !orbit.dragging && !isReducedMotion()) {
      orbit.theta += dt * 0.34;
    }
    if (currentGroup && onFrame) {
      onFrame(currentGroup, dt, now);
    }
    updateCamera();
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(tick);

  return {
    THREE,
    setSceneGroup(group, { fit = true } = {}) {
      if (currentGroup) {
        contentRoot.remove(currentGroup);
        disposeObject3dTree(currentGroup);
      }
      currentGroup = group;
      pickTargets = [];
      if (group) {
        contentRoot.add(group);
        group.traverse((obj) => {
          if (obj.userData?.pickable) pickTargets.push(obj);
        });
        if (fit) {
          const box = new THREE.Box3().setFromObject(group);
          const sphere = new THREE.Sphere();
          box.getBoundingSphere(sphere);
          if (Number.isFinite(sphere.radius) && sphere.radius > 0.1) {
            orbit.target.copy(sphere.center);
            const dist = Math.max(5.5, (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 1.18);
            orbit.defaultRadius = Math.min(55, dist);
            orbit.radius = orbit.defaultRadius;
          }
        }
      }
    },
    setAutoSpin(enabled) {
      orbit.autoSpin = Boolean(enabled) && !isReducedMotion();
    },
    resetCamera,
    syncTheme,
    resize,
    pause() { paused = true; },
    resume() { if (!disposed) { paused = false; lastTs = performance.now(); } },
    exportPng(filename = 'estrutura-3d-proteinsynthesis.png', caption = '') {
      if (disposed) return false;
      updateCamera();
      renderer.render(scene, camera);
      const pal = readThemePalette3d();
      const padFooter = caption ? 34 : 0;
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height + padFooter;
      const ctx = out.getContext('2d');
      if (!ctx) return false;
      ctx.fillStyle = pal.surface;
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, 0, 0);
      if (caption) {
        ctx.fillStyle = pal.muted;
        ctx.font = '600 13px Inter, system-ui, sans-serif';
        ctx.fillText(caption, 14, out.height - 12);
      }
      const a = document.createElement('a');
      a.download = filename;
      a.href = out.toDataURL('image/png');
      a.click();
      return true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDblClick);
      hostEl.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      document.removeEventListener('visibilitychange', onVisChange);
      if (currentGroup) {
        contentRoot.remove(currentGroup);
        disposeObject3dTree(currentGroup);
        currentGroup = null;
      }
      renderer.dispose();
      renderer.forceContextLoss?.();
      hostEl.textContent = '';
    }
  };
}

export function createToggleable3dController({
  viewBtn, stage3dEl, hideEl, prefix, ariaLabel, statusEl, buildScene, onFrame, onPick, createMatBank
} = {}) {
  let mode = '2d';
  let autoSpin = true;
  let shell = null;
  let stage = null;
  let matBank = null;
  let lastPayload = null;

  const dispose = () => {
    matBank?.dispose?.();
    matBank = null;
    stage?.dispose?.();
    stage = null;
    if (shell?.tooltipEl) shell.tooltipEl.hidden = true;
  };

  const render = (payload = lastPayload) => {
    lastPayload = payload;
    if (mode !== '3d' || !stage || !buildScene) return;
    if (!matBank) matBank = createMatBank(THREE, readThemePalette3d());
    const grp = buildScene(THREE, payload || {}, matBank);
    stage.setSceneGroup(grp, { fit: true });
    stage.setAutoSpin(autoSpin);
  };

  const setMode = (nextMode, payload) => {
    if (payload !== undefined) lastPayload = payload;
    mode = nextMode === '3d' ? '3d' : '2d';
    const is3d = mode === '3d';
    if (viewBtn) {
      viewBtn.setAttribute('aria-pressed', String(is3d));
      viewBtn.classList.toggle('is-3d-active', is3d);
      const sp = viewBtn.querySelector('span');
      if (sp) sp.textContent = is3d ? '2D SVG' : '3D WebGL';
    }
    if (!is3d) {
      if (stage3dEl) stage3dEl.hidden = true;
      if (hideEl) hideEl.hidden = false;
      stage?.pause();
      if (shell?.tooltipEl) shell.tooltipEl.hidden = true;
      return;
    }
    if (!stage3dEl) return;
    if (hideEl) hideEl.hidden = true;
    stage3dEl.hidden = false;
    if (!shell) {
      shell = ensureStage3dShell(stage3dEl, { prefix, ariaLabel });
      shell.spinBtn?.addEventListener('click', () => {
        autoSpin = !autoSpin;
        shell.spinBtn.classList.toggle('active', autoSpin);
        shell.spinBtn.setAttribute('aria-pressed', String(autoSpin));
        stage?.setAutoSpin(autoSpin);
      });
      shell.resetBtn?.addEventListener('click', () => stage?.resetCamera());
    }
    if (!stage) {
      stage = createMolStage3d(shell.canvasEl, {
        onPick,
        onHover: (meta, cx, cy) => {
          const tip = shell?.tooltipEl;
          if (!tip) return;
          if (!meta?.label) { tip.hidden = true; return; }
          tip.textContent = meta.label;
          const rect = stage3dEl.getBoundingClientRect();
          tip.style.left = `${Math.max(8, Math.min(rect.width - 180, cx - rect.left + 12))}px`;
          tip.style.top = `${Math.max(8, cy - rect.top - 28)}px`;
          tip.hidden = false;
        },
        onFallback: () => {
          setMode('2d');
          if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
        },
        onFrame
      });
    }
    if (!stage) return;
    stage.resume();
    stage.resize();
    render(lastPayload);
  };

  return {
    getMode: () => mode,
    setMode,
    toggle: (payload) => setMode(mode === '3d' ? '2d' : '3d', payload),
    render,
    pause: () => stage?.pause(),
    exportPng: (file, caption) => Boolean(mode === '3d' && stage?.exportPng(file, caption)),
    dispose: () => { dispose(); setMode('2d'); }
  };
}
