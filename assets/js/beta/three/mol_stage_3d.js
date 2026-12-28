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
import { isReducedMotion } from '../core/dom_utils.js';
import { hydrateIcons } from '../icons.js';
import { translateElementIfNeeded, ensureNamespace } from '../core/i18n.js';

export { THREE, isWebGLAvailable, readDetailLevel3d };

const liveStages = new Set();
function pauseOtherStages(activeStage) {
  for (const s of liveStages) {
    if (s !== activeStage) s._pauseByRegistry?.();
  }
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

export function createMolStage3d(hostEl, { onPick, onHover, onFallback, onFrame, onThemeOrLevelChange, onLabelsChange, onCutawayChange, overlayHost = null, prefix = 'mol' } = {}) {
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
      onFocusPreset: (f) => focusOn(f)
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
    if (currentGroup && onFrame) {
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
        const box = new THREE.Box3().setFromObject(group);
        const sphere = new THREE.Sphere();
        box.getBoundingSphere(sphere);
        if (Number.isFinite(sphere.radius) && sphere.radius > 0.1) {
          sceneRadius = sphere.radius;
          const d = Math.max(6, sphere.radius * 1.45);
          keyLight.shadow.camera.left = -d;
          keyLight.shadow.camera.right = d;
          keyLight.shadow.camera.top = d;
          keyLight.shadow.camera.bottom = -d;
          keyLight.shadow.camera.near = 1;
          keyLight.shadow.camera.far = d * 4 + 24;
          keyLight.shadow.camera.updateProjectionMatrix();
          if (shadowCatcher && Number.isFinite(box.min.y)) {
            shadowCatcher.position.y = box.min.y - 0.22;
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
    syncTheme,
    resize,
    pause() { paused = true; },
    resume() {
      if (!disposed) {
        pauseOtherStages(api);
        paused = false;
        lastTs = performance.now();
        annotations?.markDirty?.();
      }
    },
    exportPng(filename = 'estrutura-3d-proteinsynthesis.png', caption = '') {
      if (disposed) return false;
      applyCamera();
      renderer.render(scene, camera);
      const pal = readThemePalette3d();
      const padFooter = caption ? 38 : 0;
      const out = document.createElement('canvas');
      out.width = canvas.width;
      out.height = canvas.height + padFooter;
      const ctx = out.getContext('2d');
      if (!ctx) return false;
      // 1. Gradiente radial de estúdio científico
      const grad = ctx.createRadialGradient(
        canvas.width * 0.5, canvas.height * 0.42, canvas.width * 0.08,
        canvas.width * 0.5, canvas.height * 0.5, Math.max(canvas.width, canvas.height) * 0.72
      );
      grad.addColorStop(0, pal.surface);
      grad.addColorStop(1, pal.bg);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, 0, 0);

      // 2. Compor linhas líder, pílulas de rótulos 3D e legenda cromática (se visíveis)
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
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      liveStages.delete(api);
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
  liveStages.add(api);
  pauseOtherStages(api);
  return api;
}

export function createToggleable3dController({
  viewBtn, stage3dEl, hideEl, prefix, ariaLabel, statusEl, buildScene, updateState = null, getTopologyKey = null, onFrame, onPick, createMatBank,
  autoSpinDefault = false, getFitKey = null, preserveBtnText = false, btnText2d = '2D', btnText3d = '3D'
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

  const dispose = () => {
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
    if (mode !== '3d' || !stage || !buildScene) return;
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
      stage.markAnnotationsDirty?.();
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

  const setMode = (nextMode, payload) => {
    if (payload !== undefined) lastPayload = payload;
    mode = nextMode === '3d' ? '3d' : '2d';
    const is3d = mode === '3d';
    if (viewBtn) {
      viewBtn.setAttribute('aria-pressed', String(is3d));
      viewBtn.classList.toggle('is-3d-active', is3d);
      const sp = viewBtn.querySelector('span');
      if (sp) sp.textContent = is3d ? (preserveBtnText ? btnText2d : '2D') : (preserveBtnText ? btnText3d : '3D');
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
        onLabelsChange: (vis) => {
          labelsVisible = Boolean(vis);
          shell?.labelsBtn?.classList.toggle('active', labelsVisible);
          shell?.labelsBtn?.setAttribute('aria-pressed', String(labelsVisible));
        },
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

  return {
    getMode: () => mode,
    setMode,
    toggle: (payload) => setMode(mode === '3d' ? '2d' : '3d', payload),
    render: (payload, opts) => render(payload, opts || { fit: 'none' }),
    focusOn: (opts) => stage?.focusOn(opts),
    pause: () => stage?.pause(),
    exportPng: (file, caption) => Boolean(mode === '3d' && stage?.exportPng(file, caption)),
    dispose: () => { dispose(); setMode('2d'); }
  };
}
