/**
 * assets/js/beta/three/three_bridge.js
 * Ponte ESM tree-shaken para Three.js local (zero CDN, 100% Node-safe).
 */

export * from '../../vendor/three.bundle.mjs';

let cachedWebGLOk = null;

export function isWebGLAvailable() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  if (window.matchMedia?.('(forced-colors: active)')?.matches) return false;
  if (cachedWebGLOk !== null) return cachedWebGLOk;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false })
      || canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false })
      || canvas.getContext('experimental-webgl');
    cachedWebGLOk = Boolean(gl);
    gl?.getExtension?.('WEBGL_lose_context')?.loseContext?.();
  } catch {
    cachedWebGLOk = false;
  }
  return cachedWebGLOk;
}
