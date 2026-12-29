/**
 * assets/js/beta/three/mol_stage_3d.js
 * Palco WebGL 3D de estúdio científico (v165):
 * - ACESFilmicToneMapping + SRGBColorSpace + PMREM light-box procedural (0 assets externos)
 * - Rig 3-point + PCFSoftShadowMap + ShadowMaterial catcher + localClippingEnabled
 * - Câmera inercial suave (órbita, pan, zoom proporcional, focusOn fly-to, fit:'initial')
 * - Sincronização automática aos 12 temas, cb-safe e Nível (basic/intermediate/advanced)
 * - Camada didática projetada (rótulos 3D, linhas líder, legenda, foco guiado, inspetor)
 */

import * as THREE from './three_bridge.js';
import { isWebGLAvailable } from './three_bridge.js';
import { readThemePalette3d, readDetailLevel3d, disposeObject3dTree } from './mol_materials_3d.js';
import { createAnnotationsLayer } from './mol_annotations_3d.js';
import { exportStageCanvasPng } from './mol_export_3d.js';
import { isReducedMotion } from '../core/dom_utils.js';
import {
  getGlobalViewMode,
  setGlobalViewMode,
  subscribeGlobalViewMode,
  normalizeViewMode,
  is3dVisible,
  isElementEffectivelyVisible,
  mountViewModeSwitch,
  wrapDualStagePair,
  applyDualStageMode
} from '../core/view_mode_3d.js';
import { hydrateIcons } from '../icons.js';
import { translateElementIfNeeded, ensureNamespace } from '../core/i18n.js';

export { THREE, isWebGLAvailable, readDetailLevel3d };

const stageStack = [];
function pushActiveStage(activeStage) {
  const idx = stageStack.indexOf(activeStage);
  if (idx !== -1) stageStack.splice(idx, 1);
  stageStack.push(activeStage);
  for (const s of stageStack) {
    if (s !== activeStage) s._pauseByRegistry?.();
  }
}
function popOrResumeParentStage(leavingStage, removeFromStack = false) {
  const idx = stageStack.indexOf(leavingStage);
  if (removeFromStack && idx !== -1) stageStack.splice(idx, 1);
  for (let i = stageStack.length - 1; i >= 0; i--) {
    const candidate = stageStack[i];
    if (candidate !== leavingStage && candidate._canAutoResume?.()) {
      candidate._resumeByRegistry?.();
      break;
    }
  }
}

export function ensureLazy3dCss() {
  if (typeof document === 'undefined' || !document.head || document.getElementById('ps-three-lazy-css')) return;
  const st = document.createElement('style');
  st.id = 'ps-three-lazy-css';
  st.textContent = [
    '.three-stage-host{position:relative;width:100%;height:340px;min-height:280px;border-radius:var(--radius-md);overflow:hidden;border:1px solid var(--border);background:radial-gradient(ellipse at 50% 42%,var(--surface) 45%,var(--bg))}',
    '.three-stage-host.is-dogma-tall{height:400px}',
    '.three-stage-host.is-aa-modal{height:260px;min-height:220px}',
    '.three-stage-host.is-compact{height:290px;min-height:240px}',
    '.three-canvas-slot,.three-webgl-canvas{width:100%;height:100%;display:block;outline:0}',
    '.three-webgl-canvas{cursor:grab;touch-action:none}',
    '.three-webgl-canvas.is-dragging{cursor:grabbing}',
    '.three-leaders-svg,.three-pins-layer{position:absolute;inset:0;pointer-events:none;z-index:var(--z-subtle)}',
    '.three-pin-btn{position:absolute;left:0;top:0;pointer-events:auto;display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:999px;background:var(--surface-elevated);color:var(--fg);border:1px solid var(--border);font-size:var(--text-xs);font-weight:600;white-space:nowrap;cursor:pointer;box-shadow:var(--shadow-sm)}',
    '.three-pin-dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--accent);box-shadow:0 0 0 1px color-mix(in srgb,var(--fg) 22%,transparent)}',
    '.three-top-bar{position:absolute;top:8px;left:8px;right:8px;display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:6px;pointer-events:none;z-index:var(--z-subtle)}',
    '.three-legend-strip,.three-focus-bar{display:flex;flex-wrap:wrap;gap:4px;pointer-events:auto;max-width:100%}',
    '.three-legend-strip{padding:3px 7px;border-radius:var(--ctrl-radius-sm);background:var(--surface-elevated);border:1px solid var(--border-subtle);font-size:var(--text-xs)}',
    '.three-leg-item{display:inline-flex;align-items:center;gap:4px;font-weight:600}',
    '.three-focus-bar{justify-content:flex-end}',
    '.three-inspector-card{position:absolute;right:8px;bottom:48px;width:min(280px,calc(100% - 16px));padding:8px 10px;border-radius:var(--radius-md);background:var(--surface-elevated);border:1px solid var(--iridescent-border);font-size:var(--text-xs);z-index:var(--z-card)}',
    '.three-ins-head{display:flex;align-items:center;justify-content:space-between;gap:6px}',
    '.three-ins-sub{color:var(--muted);font-size:11px;margin:2px 0 4px}',
    '.three-ins-body{margin:0;line-height:1.4}',
    '.three-stage-hud{position:absolute;left:8px;right:8px;bottom:8px;display:flex;flex-wrap:nowrap;align-items:center;gap:4px;padding:4px 6px;border-radius:var(--ctrl-radius);background:color-mix(in srgb,var(--surface) 84%,transparent);border:1px solid var(--border-subtle);z-index:var(--z-subtle);overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}',
    '.three-stage-hud::-webkit-scrollbar{display:none}',
    '.three-stage-hud .beta-btn-mini,.three-stage-hud select.beta-btn-mini{flex:0 0 auto;white-space:nowrap;padding:2px 6px;font-size:10.5px}',
    '.three-tooltip{position:absolute;pointer-events:none;padding:4px 8px;border-radius:var(--ctrl-radius-sm);background:var(--surface-elevated);color:var(--fg);border:1px solid var(--iridescent-border);box-shadow:var(--shadow-sm);font-size:var(--text-xs);font-weight:600;white-space:nowrap;z-index:var(--z-card)}',
    '.three-aa-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0}',
    '.three-aa-ph-wrap{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;color:var(--muted)}',
    '.three-aa-ph-wrap input[type="range"]{width:84px;accent-color:var(--accent)}',
    '#aa-dialog.is-aa-3d{width:min(760px,95vw)}',
    '#aa-dialog.is-aa-3d .aa-dlg-grid{grid-template-columns:minmax(320px,1.35fr) 1fr}',
    '#aa-dialog.is-aa-3d .three-stage-host.is-aa-modal{height:290px;min-height:260px}',
    'svg[hidden],.three-stage-host[hidden]{display:none!important}',
    '@media (max-width:720px){#aa-dialog.is-aa-3d .aa-dlg-grid{grid-template-columns:1fr}}',
    '@media (max-width:640px){dialog .three-stage-host{height:256px;min-height:220px;margin-bottom:8px}.three-top-bar,.three-stage-hud{left:6px;right:6px;gap:3px}.three-pin-btn,.three-legend-strip{font-size:10px;padding:2px 5px}.three-focus-bar{justify-content:flex-start;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;max-width:100%}.three-focus-bar .three-focus-chip{flex:0 0 auto;white-space:nowrap}}'
  ].join('');
  document.head.appendChild(st);
}

function createStudioEnvMap(renderer, pal) {
  if (!THREE.PMREMGenerator || !THREE.BoxGeometry || !THREE.MeshBasicMaterial) return null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const boxGeo = new THREE.BoxGeometry(22, 16, 22);
    const boxMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(pal.dark ? '#0b1222' : '#dfe7f2'),
      side: THREE.BackSide
    });
    envScene.add(new THREE.Mesh(boxGeo, boxMat));

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const tempMats = [boxMat];
    const addPanel = (pos, scale, hex, mult) => {
      const col = new THREE.Color(hex).multiplyScalar(mult);
      const m = new THREE.MeshBasicMaterial({ color: col });
      tempMats.push(m);
      const mesh = new THREE.Mesh(unitBox, m);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.scale.set(scale[0], scale[1], scale[2]);
      envScene.add(mesh);
    };
    addPanel([0, 6.6, 2.4], [9.5, 0.2, 4.6], '#fff7ed', pal.dark ? 3.5 : 2.8);
    addPanel([-8.8, 1.6, 4.0], [0.2, 6.2, 7.2], '#e0f2fe', pal.dark ? 1.9 : 1.5);
    addPanel([7.8, 3.0, -7.8], [6.2, 4.0, 0.2], pal.iridescentEnd || pal.accent, pal.dark ? 2.7 : 2.1);
    addPanel([0, -6.6, 0], [12, 0.2, 12], pal.dark ? '#1e293b' : '#cbd5e1', 0.72);

    const envRT = pmrem.fromScene(envScene, 0.04);
    boxGeo.dispose();
    unitBox.dispose();
    tempMats.forEach((m) => m.dispose());
    pmrem.dispose();
    return envRT;
  } catch {
    return null;
  }
}

export function ensureStage3dShell(hostEl, { prefix = 'mol', ariaLabel = 'Palco 3D interativo', showReprColor = false } = {}) {
  if (!hostEl) return null;
  ensureLazy3dCss();
  let canvasEl = hostEl.querySelector('.three-canvas-slot');
  if (!canvasEl) {
    const reprHtml = showReprColor
      ? `<select id="${prefix}-3d-repr" class="beta-btn-mini" aria-label="Representação 3D"><option value="cartoon" selected>Ribbon</option><option value="backbone">Backbone</option><option value="cpk">CPK</option></select><select id="${prefix}-3d-color" class="beta-btn-mini" aria-label="Coloração 3D"><option value="chem" selected>Bioquímica</option><option value="chain">Cadeia</option><option value="plddt">pLDDT</option></select>`
      : '';
    hostEl.innerHTML = `<div id="${prefix}-canvas-3d" class="three-canvas-slot" tabindex="0" role="application" aria-label="${ariaLabel}"></div><div class="three-stage-hud" role="toolbar" aria-label="Controles do palco 3D">${reprHtml}<button type="button" class="beta-btn-mini active" id="${prefix}-3d-labels-btn" aria-pressed="true" title="Alternar rótulos 3D (L)"><i class="fas fa-eye" aria-hidden="true"></i> Rótulos</button><button type="button" class="beta-btn-mini" id="${prefix}-3d-cut-btn" aria-pressed="false" title="Corte transversal (C)" hidden><i class="fas fa-cut" aria-hidden="true"></i> Corte</button><button type="button" class="beta-btn-mini" id="${prefix}-3d-spin-btn" aria-pressed="false" title="Auto-girar"><i class="fas fa-redo" aria-hidden="true"></i> Auto-girar</button><button type="button" class="beta-btn-mini" id="${prefix}-3d-reset-cam-btn" title="Resetar câmera (R)"><i class="fas fa-undo" aria-hidden="true"></i> Resetar câmera</button></div><div id="${prefix}-3d-tooltip" class="three-tooltip" hidden></div>`;
    hydrateIcons(hostEl);
    translateElementIfNeeded(hostEl);
    ensureNamespace?.('studios')?.then?.((ok) => { if (ok) translateElementIfNeeded(hostEl); });
    canvasEl = hostEl.querySelector('.three-canvas-slot');
  }
  return {
    canvasEl,
    reprSel: hostEl.querySelector(`#${prefix}-3d-repr`),
    colorSel: hostEl.querySelector(`#${prefix}-3d-color`),
    labelsBtn: hostEl.querySelector(`#${prefix}-3d-labels-btn`),
    cutBtn: hostEl.querySelector(`#${prefix}-3d-cut-btn`),
    spinBtn: hostEl.querySelector(`#${prefix}-3d-spin-btn`),
    resetBtn: hostEl.querySelector(`#${prefix}-3d-reset-cam-btn`),
    tooltipEl: hostEl.querySelector(`#${prefix}-3d-tooltip`)
  };
}

export function createMolStage3d(hostEl, { onPick, onHover, onFallback, onFrame, onThemeOrLevelChange, onLabelsChange, onCutawayChange, onFocusPresetCustom = null, overlayHost = null, prefix = 'mol' } = {}) {
  if (!hostEl || !isWebGLAvailable()) {
    onFallback?.('webgl_unavailable');
    return null;
  }
  ensureLazy3dCss();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false
    });
  } catch {
    onFallback?.('webgl_init_failed');
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  if (THREE.PCFSoftShadowMap) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;

  const canvas = renderer.domElement;
  canvas.className = 'three-webgl-canvas';
  hostEl.textContent = '';
  hostEl.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 260);
  const contentRoot = new THREE.Group();
  scene.add(contentRoot);

  // Rig 3-point calibrado (sem AmbientLight lavando sulcos)
  const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.34);
  const keyLight = new THREE.DirectionalLight(0xfff9f0, 1.75);
  keyLight.position.set(10, 15, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.032;
  keyLight.shadow.radius = 3;
  const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.46);
  fillLight.position.set(-12, 3, 9);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
  rimLight.position.set(-9, 7, -14);
  scene.add(hemiLight, keyLight, fillLight, rimLight);

  // Shadow catcher discreto ancorando a molécula no espaço
  let shadowCatcher = null;
  if (THREE.PlaneGeometry && THREE.ShadowMaterial) {
    shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 44),
      new THREE.ShadowMaterial({ opacity: 0.22, transparent: true, depthWrite: false })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = -3;
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);
  }

  let envRT = null;
  let hasFittedOnce = false;
  let sceneRadius = 6;
  let viewW = 640;
  let viewH = 340;

  const cam = {
    cur: { theta: 0.42, phi: 1.24, radius: 14, target: new THREE.Vector3(0, 0, 0) },
    dst: { theta: 0.42, phi: 1.24, radius: 14, target: new THREE.Vector3(0, 0, 0) },
    def: { theta: 0.42, phi: 1.24, radius: 14, target: new THREE.Vector3(0, 0, 0) },
    autoSpin: false,
    inFocus: false,
    dragging: false,
    dragMode: 'rotate',
    movedPx: 0,
    lastX: 0,
    lastY: 0,
    pinchDist: 0,
    pointers: new Map()
  };

  let disposed = false;
  let paused = false;
  let hiddenByIo = false;
  let rafId = 0;
  let lastTs = performance.now();
  let currentGroup = null;
  let pickTargets = [];
  const cutawayPlane = THREE.Plane ? new THREE.Plane(new THREE.Vector3(0, 0, -1), 999) : null;
  let cutawayEnabled = false;
  let cutawayOffset = 0.22;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const panRight = new THREE.Vector3();
  const panUp = new THREE.Vector3();

  const annotations = overlayHost
    ? createAnnotationsLayer(overlayHost, {
      prefix,
      onSelectPin: (pin) => {
        if (onPick) onPick({ kind: pin.detailKey, label: pin.label, title: pin.label, subtitle: pin.subtitle, body: pin.body, basicBody: pin.basicBody });
      },
      onFocusPreset: (f) => {
        if (onFocusPresetCustom && onFocusPresetCustom(f) === true) return;
        focusOn(f);
      }
    })
    : null;

  const applyCamera = () => {
    const sinPhi = Math.sin(cam.cur.phi);
    camera.position.set(
      cam.cur.target.x + cam.cur.radius * sinPhi * Math.sin(cam.cur.theta),
      cam.cur.target.y + cam.cur.radius * Math.cos(cam.cur.phi),
      cam.cur.target.z + cam.cur.radius * sinPhi * Math.cos(cam.cur.theta)
    );
    camera.lookAt(cam.cur.target);
    camera.updateMatrixWorld();
  };

  const syncTheme = () => {
    const pal = readThemePalette3d();
    renderer.toneMappingExposure = pal.dark ? 1.12 : 1.04;
    rimLight.color.set(pal.iridescentEnd || pal.accent);
    rimLight.intensity = pal.dark ? 1.32 : 0.90;
    hemiLight.groundColor.set(pal.dark ? '#0f172a' : '#cbd5e1');
    hemiLight.intensity = pal.dark ? 0.30 : 0.42;
    keyLight.intensity = pal.dark ? 1.82 : 1.58;
    fillLight.intensity = pal.dark ? 0.42 : 0.50;
    if (shadowCatcher?.material) shadowCatcher.material.opacity = pal.dark ? 0.34 : 0.16;
    const baseDens = pal.dark ? 0.014 : 0.008;
    scene.fog = new THREE.FogExp2(new THREE.Color(pal.surface), baseDens * (14 / Math.max(9, cam.def.radius)));
    if (envRT) { envRT.dispose(); envRT = null; }
    envRT = createStudioEnvMap(renderer, pal);
    if (envRT) {
      scene.environment = envRT.texture;
      scene.environmentIntensity = pal.dark ? 0.90 : 0.76;
    }
    return pal;
  };
  syncTheme();

  const resize = () => {
    if (disposed) return;
    const rect = hostEl.getBoundingClientRect();
    viewW = Math.max(240, Math.floor(rect.width || hostEl.clientWidth || 640));
    viewH = Math.max(220, Math.floor(rect.height || hostEl.clientHeight || 340));
    camera.aspect = viewW / viewH;
    camera.updateProjectionMatrix();
    renderer.setSize(viewW, viewH, false);
    annotations?.markDirty?.();
  };
  resize();

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  ro?.observe(hostEl);

  const io = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
      const vis = entries.some((en) => en.isIntersecting && en.intersectionRatio > 0);
      hiddenByIo = !vis;
      if (vis && !paused && !disposed) {
        lastTs = performance.now();
        annotations?.markDirty?.();
      }
    }, { threshold: 0.01 })
    : null;
  io?.observe(hostEl);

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
    const ud = h.object.userData || {};
    if (ud.pickItems && typeof h.instanceId === 'number') {
      return ud.pickItems[h.instanceId] || null;
    }
    return ud.pickMeta || null;
  };

  const clampPanTarget = () => {
    const maxPan = Math.max(6, sceneRadius * 1.6);
    const offset = cam.dst.target.clone().sub(cam.def.target);
    if (offset.length() > maxPan) {
      offset.setLength(maxPan);
      cam.dst.target.copy(cam.def.target).add(offset);
    }
  };

  const applyPanDelta = (dx, dy) => {
    const vFov = (camera.fov * Math.PI) / 180;
    const scale = (2 * cam.cur.radius * Math.tan(vFov * 0.5)) / Math.max(120, viewH);
    panRight.setFromMatrixColumn(camera.matrix, 0).multiplyScalar(-dx * scale);
    panUp.setFromMatrixColumn(camera.matrix, 1).multiplyScalar(dy * scale);
    cam.dst.target.add(panRight).add(panUp);
    clampPanTarget();
  };

  const onContextMenu = (e) => e.preventDefault();

  const onPointerDown = (e) => {
    cam.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture?.(e.pointerId);
    cam.inFocus = false;
    cam.autoSpin = false;
    if (cam.pointers.size === 1) {
      cam.dragging = true;
      cam.dragMode = (e.button === 2 || e.button === 1 || e.shiftKey) ? 'pan' : 'rotate';
      cam.movedPx = 0;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      canvas.classList.add('is-dragging');
    } else if (cam.pointers.size === 2) {
      const pts = [...cam.pointers.values()];
      cam.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  const onPointerMove = (e) => {
    if (cam.pointers.has(e.pointerId)) {
      cam.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (cam.pointers.size === 2) {
      const pts = [...cam.pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (cam.pinchDist > 0 && d > 0) {
        const minR = Math.max(2.2, sceneRadius * 0.45);
        const maxR = Math.max(45, sceneRadius * 5.2);
        cam.dst.radius = Math.max(minR, Math.min(maxR, cam.dst.radius * (cam.pinchDist / d)));
      }
      cam.pinchDist = d;
      return;
    }
    if (cam.dragging) {
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.movedPx += Math.hypot(dx, dy);
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      if (cam.dragMode === 'pan') {
        applyPanDelta(dx, dy);
      } else {
        cam.dst.theta -= dx * 0.0085;
        cam.dst.phi = Math.max(0.18, Math.min(Math.PI - 0.18, cam.dst.phi - dy * 0.0075));
      }
      return;
    }
    if (onHover) {
      const meta = pickAt(e.clientX, e.clientY);
      canvas.style.cursor = meta ? 'pointer' : 'grab';
      onHover(meta, e.clientX, e.clientY);
    }
  };

  const onPointerUp = (e) => {
    const wasClick = cam.dragging && cam.movedPx < 6 && cam.pointers.size <= 1;
    cam.pointers.delete(e.pointerId);
    if (cam.pointers.size === 0) {
      cam.dragging = false;
      canvas.classList.remove('is-dragging');
    }
    if (wasClick) {
      const meta = pickAt(e.clientX, e.clientY);
      if (meta) {
        if (onPick) onPick(meta);
        else annotations?.showInspector({ title: meta.title || meta.label || '', subtitle: meta.subtitle || '', body: meta.body || '' });
      }
    }
  };

  const onPointerLeave = () => onHover?.(null, 0, 0);

  const onWheel = (e) => {
    e.preventDefault();
    cam.inFocus = false;
    const factor = e.deltaY > 0 ? 1.1 : 0.91;
    const minR = Math.max(2.2, sceneRadius * 0.45);
    const maxR = Math.max(45, sceneRadius * 5.2);
    cam.dst.radius = Math.max(minR, Math.min(maxR, cam.dst.radius * factor));
  };

  const focusOn = ({ target = null, radius = null, theta = null, phi = null, immediate = false } = {}) => {
    cam.inFocus = true;
    cam.autoSpin = false;
    if (Array.isArray(target)) cam.dst.target.set(target[0] || 0, target[1] || 0, target[2] || 0);
    else if (target && typeof target.x === 'number') cam.dst.target.copy(target);
    if (Number.isFinite(radius)) cam.dst.radius = Math.max(2.2, Math.min(60, radius));
    if (Number.isFinite(theta)) {
      const diff = ((theta - cam.cur.theta + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      cam.dst.theta = cam.cur.theta + diff;
    }
    if (Number.isFinite(phi)) cam.dst.phi = Math.max(0.18, Math.min(Math.PI - 0.18, phi));
    if (immediate || isReducedMotion()) {
      cam.cur.target.copy(cam.dst.target);
      cam.cur.radius = cam.dst.radius;
      cam.cur.theta = cam.dst.theta;
      cam.cur.phi = cam.dst.phi;
      cam.inFocus = false;
    }
  };

  const resetCamera = (immediate = false) => {
    focusOn({
      target: cam.def.target,
      radius: cam.def.radius,
      theta: cam.def.theta,
      phi: cam.def.phi,
      immediate
    });
  };

  const onDblClick = () => resetCamera(false);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (annotations?.isInspectorOpen?.()) {
        e.preventDefault();
        e.stopPropagation();
        annotations.hideInspector();
      }
      return;
    }
    if (e.key === 'l' || e.key === 'L') {
      if (annotations) {
        const nextVis = !annotations.isVisible();
        annotations.setVisible(nextVis);
        onLabelsChange?.(nextVis);
      }
      return;
    }
    if (e.key === 'c' || e.key === 'C') {
      if (currentGroup?.userData?.supportsCutaway) {
        api.setCutaway(!cutawayEnabled);
      }
      return;
    }
    if (e.shiftKey && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      applyPanDelta(e.key === 'ArrowLeft' ? 28 : (e.key === 'ArrowRight' ? -28 : 0), e.key === 'ArrowUp' ? 28 : (e.key === 'ArrowDown' ? -28 : 0));
      return;
    }
    if (e.key === 'ArrowLeft') { cam.dst.theta -= 0.16; e.preventDefault(); }
    else if (e.key === 'ArrowRight') { cam.dst.theta += 0.16; e.preventDefault(); }
    else if (e.key === 'ArrowUp') { cam.dst.phi = Math.max(0.2, cam.dst.phi - 0.12); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { cam.dst.phi = Math.min(Math.PI - 0.2, cam.dst.phi + 0.12); e.preventDefault(); }
    else if (e.key === '+' || e.key === '=') { cam.dst.radius = Math.max(2.2, cam.dst.radius * 0.88); e.preventDefault(); }
    else if (e.key === '-' || e.key === '_') { cam.dst.radius = Math.min(60, cam.dst.radius * 1.14); e.preventDefault(); }
    else if (e.key === 'r' || e.key === 'R') { resetCamera(false); e.preventDefault(); }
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

  const onSettingsChanged = () => {
    if (disposed) return;
    syncTheme();
    onThemeOrLevelChange?.();
  };

  const bodyObserver = typeof MutationObserver !== 'undefined' && document.body
    ? new MutationObserver(() => { if (!disposed) syncTheme(); })
    : null;
  bodyObserver?.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });

  canvas.addEventListener('contextmenu', onContextMenu);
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
  window.addEventListener('beta:settings-changed', onSettingsChanged);

  const tick = (now) => {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);
    if (paused || hiddenByIo) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (cam.autoSpin && !cam.dragging && !isReducedMotion()) {
      cam.dst.theta += dt * 0.30;
    }
    const rate = cam.inFocus ? 6.2 : 10.5;
    const k = isReducedMotion() ? 1 : (1 - Math.exp(-rate * dt));
    cam.cur.theta += (cam.dst.theta - cam.cur.theta) * k;
    cam.cur.phi += (cam.dst.phi - cam.cur.phi) * k;
    cam.cur.radius += (cam.dst.radius - cam.cur.radius) * k;
    cam.cur.target.lerp(cam.dst.target, k);
    if (cutawayPlane) {
      const targetConst = cutawayEnabled ? cutawayOffset : 999;
      if (isReducedMotion() || Math.abs(targetConst - cutawayPlane.constant) > 50) {
        cutawayPlane.constant = cutawayEnabled ? cutawayOffset : 999;
      } else {
        cutawayPlane.constant += (targetConst - cutawayPlane.constant) * k;
      }
    }
    if (currentGroup && onFrame && !isReducedMotion()) {
      onFrame(currentGroup, dt, now);
    }
    applyCamera();
    renderer.render(scene, camera);
    annotations?.project(camera, viewW, viewH, THREE, { target: cam.cur.target });
  };
  rafId = requestAnimationFrame(tick);

  const api = {
    THREE,
    _pauseByRegistry() { paused = true; },
    _resumeByRegistry() {
      if (!disposed) {
        paused = false;
        lastTs = performance.now();
        annotations?.markDirty?.();
      }
    },
    _canAutoResume() {
      if (disposed || !hostEl?.isConnected) return false;
      const parentHost = overlayHost || hostEl;
      return !parentHost.hidden && parentHost.offsetParent !== null;
    },
    setSceneGroup(group, { fit = 'initial', immediate = false, detailLevel = readDetailLevel3d() } = {}) {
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
          if (obj.isMesh && !obj.material?.transparent && obj.material?.colorWrite !== false && !obj.isLineSegments) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        const fullBox = new THREE.Box3().setFromObject(group);
        const fitTargetObj = group.userData?.fitObject;
        let box = fitTargetObj ? new THREE.Box3().setFromObject(fitTargetObj) : fullBox;
        if (box.isEmpty()) box = fullBox;
        const sphere = new THREE.Sphere();
        box.getBoundingSphere(sphere);
        if (Number.isFinite(sphere.radius) && sphere.radius > 0.1) {
          sceneRadius = sphere.radius;
          const d = Math.max(6, sphere.radius * 1.65);
          keyLight.shadow.camera.left = -d;
          keyLight.shadow.camera.right = d;
          keyLight.shadow.camera.top = d;
          keyLight.shadow.camera.bottom = -d;
          keyLight.shadow.camera.near = 1;
          keyLight.shadow.camera.far = d * 4 + 24;
          keyLight.shadow.camera.updateProjectionMatrix();
          if (shadowCatcher && Number.isFinite(fullBox.min.y)) {
            shadowCatcher.position.y = fullBox.min.y - 0.22;
          }
          // Projected Box3 Fit: projeta os 8 cantos da caixa na base da câmera padrão
          const boxCenter = new THREE.Vector3();
          box.getCenter(boxCenter);
          const sinP = Math.sin(cam.def.phi);
          const viewDir = new THREE.Vector3(
            sinP * Math.sin(cam.def.theta),
            Math.cos(cam.def.phi),
            sinP * Math.cos(cam.def.theta)
          ).normalize();
          const rightAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), viewDir).normalize();
          const upAxis = new THREE.Vector3().crossVectors(viewDir, rightAxis).normalize();
          const xs = [box.min.x, box.max.x];
          const ys = [box.min.y, box.max.y];
          const zs = [box.min.z, box.max.z];
          let halfW = 0.5;
          let halfH = 0.5;
          let halfD = 0.5;
          const rel = new THREE.Vector3();
          for (const cx of xs) {
            for (const cy of ys) {
              for (const cz of zs) {
                rel.set(cx - boxCenter.x, cy - boxCenter.y, cz - boxCenter.z);
                halfW = Math.max(halfW, Math.abs(rel.dot(rightAxis)));
                halfH = Math.max(halfH, Math.abs(rel.dot(upAxis)));
                halfD = Math.max(halfD, Math.abs(rel.dot(viewDir)));
              }
            }
          }
          const vFov = (camera.fov * Math.PI) / 180;
          const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * camera.aspect);
          const usableFrac = Math.max(0.56, (viewH - 96) / Math.max(220, viewH));
          const distH = halfH / Math.tan((vFov * usableFrac) * 0.5);
          const distW = halfW / Math.tan((hFov * 0.86) * 0.5);
          const dist = Math.min(55, Math.max(3.8, Math.max(distH, distW) * 1.12 + halfD * 0.35));
          cam.def.target.copy(boxCenter);
          cam.def.radius = dist;
          if (scene.fog?.isFogExp2 || scene.fog?.density !== undefined) {
            const pal = readThemePalette3d();
            const baseDens = pal.dark ? 0.014 : 0.008;
            scene.fog.density = baseDens * (14 / Math.max(9, dist));
          }
          const shouldFit = fit === true || fit === 'always' || (fit === 'initial' && !hasFittedOnce);
          if (shouldFit) {
            const isFirstFit = !hasFittedOnce;
            hasFittedOnce = true;
            focusOn({ target: boxCenter, radius: dist, immediate: immediate || isFirstFit });
          }
        }
        annotations?.setMeta(group.userData || {}, detailLevel);
        annotations?.markDirty?.();
        const supportsCut = Boolean(group.userData?.supportsCutaway);
        cutawayOffset = Number.isFinite(group.userData?.cutawayOffset) ? group.userData.cutawayOffset : 0.22;
        if (!supportsCut) {
          cutawayEnabled = false;
          if (cutawayPlane) cutawayPlane.constant = 999;
        }
        const cutBtn = overlayHost?.querySelector?.(`#${prefix}-3d-cut-btn`);
        if (cutBtn) {
          cutBtn.hidden = !supportsCut || detailLevel === 'basic';
          cutBtn.classList.toggle('active', cutawayEnabled);
          cutBtn.setAttribute('aria-pressed', String(cutawayEnabled));
        }
      } else {
        annotations?.setMeta({}, detailLevel);
      }
    },
    getSceneGroup: () => currentGroup,
    getCutawayPlane: () => cutawayPlane,
    setCutaway(enabled) {
      cutawayEnabled = Boolean(enabled) && Boolean(currentGroup?.userData?.supportsCutaway);
      if (cutawayPlane && !cutawayEnabled) cutawayPlane.constant = 999;
      else if (cutawayPlane && cutawayEnabled) cutawayPlane.constant = cutawayOffset;
      const cutBtn = overlayHost?.querySelector?.(`#${prefix}-3d-cut-btn`);
      if (cutBtn) {
        cutBtn.classList.toggle('active', cutawayEnabled);
        cutBtn.setAttribute('aria-pressed', String(cutawayEnabled));
      }
      onCutawayChange?.(cutawayEnabled);
    },
    isCutaway: () => cutawayEnabled,
    markAnnotationsDirty() { annotations?.markDirty?.(); },
    refreshAnnotations(detailLevel = readDetailLevel3d()) {
      if (currentGroup) {
        annotations?.setMeta(currentGroup.userData || {}, detailLevel);
        annotations?.markDirty?.();
      }
    },
    focusOn,
    setAutoSpin(enabled) {
      cam.autoSpin = Boolean(enabled) && !isReducedMotion();
    },
    setLabelsVisible(v) {
      const next = Boolean(v);
      annotations?.setVisible(next);
      onLabelsChange?.(next);
    },
    showInspector(info) { annotations?.showInspector(info); },
    resetCamera,
    playMorphFrom2d() {
      if (isReducedMotion()) return;
      cam.cur.theta = 0;
      cam.cur.phi = Math.PI * 0.5;
      cam.cur.radius = cam.def.radius * 1.07;
      cam.cur.target.copy(cam.def.target);
      cam.dst.theta = cam.def.theta;
      cam.dst.phi = cam.def.phi;
      cam.dst.radius = cam.def.radius;
      cam.dst.target.copy(cam.def.target);
      cam.inFocus = true;
      applyCamera();
    },
    playMorphTo2d() {
      if (isReducedMotion()) return;
      cam.dst.theta = 0;
      cam.dst.phi = Math.PI * 0.5;
      cam.dst.radius = cam.def.radius * 1.05;
      cam.inFocus = true;
    },
    syncTheme,
    resize,
    pause() {
      paused = true;
      popOrResumeParentStage(api, false);
    },
    resume() {
      if (!disposed) {
        pushActiveStage(api);
        paused = false;
        lastTs = performance.now();
        annotations?.markDirty?.();
      }
    },
    exportPng(filename = 'estrutura-3d-proteinsynthesis.png', caption = '') {
      if (disposed) return false;
      return exportStageCanvasPng({
        renderer, scene, camera, canvas, overlayHost, annotations, dpr, applyCamera, filename, caption
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      popOrResumeParentStage(api, true);
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      bodyObserver?.disconnect();
      canvas.removeEventListener('contextmenu', onContextMenu);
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
      window.removeEventListener('beta:settings-changed', onSettingsChanged);
      annotations?.dispose();
      if (envRT) { envRT.dispose(); envRT = null; }
      if (shadowCatcher) {
        shadowCatcher.geometry?.dispose?.();
        shadowCatcher.material?.dispose?.();
      }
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
  pushActiveStage(api);
  return api;
}

export function createToggleable3dController({
  viewBtn, stage3dEl, hideEl, prefix, ariaLabel, statusEl, buildScene, updateState = null, getTopologyKey = null, onFrame, onPick, onFocusPresetCustom = null, createMatBank,
  autoSpinDefault = false, getFitKey = null, preserveBtnText = false, btnText2d = '2D', btnText3d = '3D',
  syncGlobal = true, singleToggle = false, stackBoth = false, onModeChange = null
} = {}) {
  let mode = '2d';
  let autoSpin = Boolean(autoSpinDefault);
  let labelsVisible = true;
  let shell = null;
  let stage = null;
  let matBank = null;
  let lastPayload = null;
  let lastFitKey = null;
  let lastTopoKey = null;
  let disposedCtrl = false;

  const useSegmented = Boolean(!singleToggle && viewBtn && hideEl && stage3dEl);
  const pair = useSegmented ? wrapDualStagePair(hideEl, stage3dEl, { stackBoth }) : null;
  const sw = useSegmented
    ? mountViewModeSwitch(viewBtn, {
      initialMode: syncGlobal ? getGlobalViewMode() : '2d',
      onSelect: (m) => setMode(m, lastPayload, { persist: syncGlobal, animate: true }),
      overrideHandler: false
    })
    : null;

  const disposeWebgl = () => {
    matBank?.dispose?.();
    matBank = null;
    stage?.dispose?.();
    stage = null;
    lastFitKey = null;
    lastTopoKey = null;
    if (shell?.tooltipEl) shell.tooltipEl.hidden = true;
  };

  const render = (payload = lastPayload, { fit = 'initial' } = {}) => {
    lastPayload = payload;
    if (!is3dVisible(mode) || !stage || !buildScene) return;
    if (!matBank) {
      matBank = createMatBank(THREE, readThemePalette3d());
      matBank.setClipPlane?.(stage.getCutawayPlane?.());
    }
    const detailLevel = readDetailLevel3d();
    const fullPayload = { ...(payload || {}), detailLevel };
    const topoKey = getTopologyKey ? getTopologyKey(fullPayload) : null;
    const curGrp = stage.getSceneGroup?.();
    if (curGrp && updateState && topoKey !== null && topoKey === lastTopoKey) {
      updateState(curGrp, fullPayload, THREE, matBank);
      stage.refreshAnnotations?.(detailLevel);
      return;
    }
    const fitKey = getFitKey ? getFitKey(payload, detailLevel) : null;
    const effectiveFit = (fitKey !== null && fitKey !== lastFitKey) ? 'always' : fit;
    lastFitKey = fitKey;
    lastTopoKey = topoKey;
    const grp = buildScene(THREE, fullPayload, matBank);
    stage.setSceneGroup(grp, { fit: effectiveFit, detailLevel });
    stage.setAutoSpin(autoSpin);
  };

  const ensureStageAndRender = () => {
    if (!stage3dEl) return;
    if (!shell) {
      shell = ensureStage3dShell(stage3dEl, { prefix, ariaLabel });
      if (shell.spinBtn) {
        shell.spinBtn.classList.toggle('active', autoSpin);
        shell.spinBtn.setAttribute('aria-pressed', String(autoSpin));
      }
      shell.labelsBtn?.addEventListener('click', () => {
        labelsVisible = !labelsVisible;
        shell.labelsBtn.classList.toggle('active', labelsVisible);
        shell.labelsBtn.setAttribute('aria-pressed', String(labelsVisible));
        stage?.setLabelsVisible(labelsVisible);
      });
      shell.cutBtn?.addEventListener('click', () => {
        stage?.setCutaway(!stage.isCutaway());
      });
      shell.spinBtn?.addEventListener('click', () => {
        autoSpin = !autoSpin;
        shell.spinBtn.classList.toggle('active', autoSpin);
        shell.spinBtn.setAttribute('aria-pressed', String(autoSpin));
        stage?.setAutoSpin(autoSpin);
      });
      shell.resetBtn?.addEventListener('click', () => stage?.resetCamera(false));
    }
    if (!stage) {
      stage = createMolStage3d(shell.canvasEl, {
        overlayHost: stage3dEl,
        prefix,
        onPick,
        onFocusPresetCustom,
        onLabelsChange: (vis) => {
          labelsVisible = Boolean(vis);
          shell?.labelsBtn?.classList.toggle('active', labelsVisible);
          shell?.labelsBtn?.setAttribute('aria-pressed', String(labelsVisible));
        },
        onHover: (meta, cx, cy) => {
          const tip = shell?.tooltipEl;
          if (!tip) return;
          if (!meta?.label) { tip.hidden = true; return; }
          if (tip.dataset.lastRaw !== meta.label) {
            tip.dataset.lastRaw = meta.label;
            tip.textContent = meta.label;
            translateElementIfNeeded(tip);
          }
          const rect = stage3dEl.getBoundingClientRect();
          tip.style.left = `${Math.max(8, Math.min(rect.width - 180, cx - rect.left + 12))}px`;
          tip.style.top = `${Math.max(8, cy - rect.top - 28)}px`;
          tip.hidden = false;
        },
        onFallback: () => {
          setMode('2d', undefined, { persist: false, animate: false });
          if (statusEl) statusEl.textContent = 'WebGL indisponível neste dispositivo — exibindo modo 2D vetorial.';
        },
        onThemeOrLevelChange: () => {
          matBank?.dispose?.();
          matBank = null;
          lastTopoKey = null;
          render(lastPayload, { fit: 'none' });
        },
        onFrame
      });
    }
    if (!stage) return;
    stage.resume();
    stage.resize();
    render(lastPayload, { fit: 'initial' });
  };

  const setMode = (nextMode, payload, { persist = false, animate = true } = {}) => {
    if (payload !== undefined) lastPayload = payload;
    const prevMode = mode;
    const norm = normalizeViewMode(nextMode);
    mode = singleToggle ? (norm === '2d' ? '2d' : '3d') : norm;
    const show3d = is3dVisible(mode);

    if (sw) {
      sw.sync(mode);
    } else if (viewBtn) {
      viewBtn.setAttribute('aria-pressed', String(show3d));
      viewBtn.classList.toggle('is-3d-active', show3d);
      const sp = viewBtn.querySelector('span');
      if (sp) sp.textContent = show3d ? (preserveBtnText ? btnText2d : '2D') : (preserveBtnText ? btnText3d : '3D');
    }

    if (persist && syncGlobal && !singleToggle) {
      setGlobalViewMode(mode, { sourceId: prefix || '' });
    }

    if (pair) {
      applyDualStageMode(pair, prevMode, mode, {
        animate,
        onBeforeShow3d: ensureStageAndRender,
        onMorph3dFrom2d: () => stage?.playMorphFrom2d?.(),
        onMorph3dTo2d: () => stage?.playMorphTo2d?.(),
        onAfterHide3d: () => {
          stage?.pause();
          if (shell?.tooltipEl) shell.tooltipEl.hidden = true;
        },
        onResize3d: () => stage?.resize?.()
      });
    } else if (!show3d) {
      if (stage3dEl) stage3dEl.hidden = true;
      if (hideEl) { hideEl.hidden = false; hideEl.removeAttribute?.('hidden'); }
      stage?.pause();
      if (shell?.tooltipEl) shell.tooltipEl.hidden = true;
    } else if (stage3dEl) {
      if (hideEl) { hideEl.hidden = true; hideEl.setAttribute?.('hidden', ''); }
      stage3dEl.hidden = false;
      ensureStageAndRender();
    }

    onModeChange?.(mode);
  };

  const unsubGlobal = (syncGlobal && !singleToggle)
    ? subscribeGlobalViewMode(({ mode: gMode, sourceId }) => {
      if (disposedCtrl || sourceId === (prefix || '')) return;
      sw?.sync(gMode);
      if (isElementEffectivelyVisible(pair?.wrap || stage3dEl || viewBtn)) {
        setMode(gMode, lastPayload, { persist: false, animate: true });
      }
    })
    : null;

  return {
    getMode: () => mode,
    is3dActive: () => is3dVisible(mode),
    setMode,
    toggle: (payload) => setMode(mode === '3d' ? '2d' : '3d', payload, { persist: syncGlobal && !singleToggle, animate: true }),
    syncWithGlobal: (payload) => {
      const gm = getGlobalViewMode();
      sw?.sync(gm);
      if (gm !== mode) setMode(gm, payload, { persist: false, animate: false });
      else if (is3dVisible(mode)) render(payload ?? lastPayload, { fit: 'none' });
    },
    setDisabled: (d) => sw?.setDisabled(d),
    render: (payload, opts) => render(payload, opts || { fit: 'none' }),
    focusOn: (opts) => stage?.focusOn(opts),
    resize: () => stage?.resize(),
    pause: () => stage?.pause(),
    exportPng: (file, caption) => Boolean(is3dVisible(mode) && stage?.exportPng(file, caption)),
    dispose: () => {
      disposeWebgl();
      setMode('2d', undefined, { persist: false, animate: false });
      if (syncGlobal && sw) sw.sync(getGlobalViewMode());
    },
    destroy: () => {
      disposedCtrl = true;
      unsubGlobal?.();
      disposeWebgl();
      setMode('2d', undefined, { persist: false, animate: false });
    }
  };
}
