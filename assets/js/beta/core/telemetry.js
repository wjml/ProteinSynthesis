/**
 * assets/js/beta/core/telemetry.js
 * Coletor first-party LGPD (sendBeacon / fetch keepalive -> POST /api/v1/telemetry):
 * - Respeita Opt-Out explícito, Global Privacy Control (GPC) e Do Not Track (DNT)
 * - Mede tempo real ativo em primeiro plano (visibilitychange + pagehide)
 * - Suporta Código de Turma opcional (?turma=BIO-3A) sem qualquer PII de alunos
 */

const OPT_OUT_KEY = 'proteinSynthesis.telemetryOptOut';
const CLASS_CODE_KEY = 'proteinSynthesis.classCode';
const SID_KEY = 'proteinSynthesis.telSid';
const FLUSH_INTERVAL_MS = 15_000;
const MAX_QUEUE = 8;

const queue = [];
let initialized = false;
let sessionId = '';
let visibleSince = 0;
let activeAccumMs = 0;
let flushTimer = null;

export function sanitizeClassCode(raw = '') {
  return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
}

export function isBrowserPrivacySignalOn() {
  if (typeof navigator === 'undefined') return false;
  return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes';
}

export function isTelemetryOptedOut() {
  if (isBrowserPrivacySignalOn()) return true;
  try {
    return localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setTelemetryOptOut(optOut) {
  try {
    localStorage.setItem(OPT_OUT_KEY, optOut ? '1' : '0');
  } catch { /* ignore */ }
  if (optOut) queue.length = 0;
}

export function getClassCode() {
  try {
    return sanitizeClassCode(localStorage.getItem(CLASS_CODE_KEY) || '');
  } catch {
    return '';
  }
}

export function setClassCode(raw = '') {
  const clean = sanitizeClassCode(raw);
  try {
    if (clean) localStorage.setItem(CLASS_CODE_KEY, clean);
    else localStorage.removeItem(CLASS_CODE_KEY);
  } catch { /* ignore */ }
  return clean;
}

function ensureSessionId() {
  if (sessionId) return sessionId;
  try {
    const existing = sessionStorage.getItem(SID_KEY);
    if (existing) { sessionId = existing; return sessionId; }
  } catch { /* ignore */ }
  const rnd = (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')
    : `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
  sessionId = rnd.slice(0, 24);
  try { sessionStorage.setItem(SID_KEY, sessionId); } catch { /* ignore */ }
  return sessionId;
}

function getCurrentContext() {
  const body = typeof document !== 'undefined' ? document.body : null;
  return {
    mode: body?.getAttribute('data-active-mode') || 'workbench',
    layer: body?.getAttribute('data-layer') || 'intermediate'
  };
}

export function flushTelemetry() {
  if (!queue.length || isTelemetryOptedOut()) {
    queue.length = 0;
    return;
  }
  const batch = queue.splice(0, 25);
  const body = JSON.stringify({ events: batch });
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const ok = navigator.sendBeacon('/api/v1/telemetry', new Blob([body], { type: 'application/json' }));
      if (ok) return;
    }
    if (typeof fetch === 'function') {
      fetch('/api/v1/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'same-origin'
      }).catch(() => {});
    }
  } catch { /* ignore */ }
}

export function trackEvent(type, details = {}) {
  if (!type || isTelemetryOptedOut()) return;
  const ctx = getCurrentContext();
  queue.push({
    type,
    sessionId: ensureSessionId(),
    mode: details.mode ?? ctx.mode,
    layer: details.layer ?? ctx.layer,
    target: String(details.target || '').slice(0, 64),
    classCode: details.classCode ?? getClassCode(),
    durationMs: Number.isFinite(details.durationMs) ? Math.max(0, Math.round(details.durationMs)) : 0,
    ...(details.meta ? { meta: details.meta } : {})
  });
  if (queue.length >= MAX_QUEUE) flushTelemetry();
}

function emitActiveHeartbeat() {
  if (visibleSince > 0) {
    activeAccumMs += Math.max(0, Date.now() - visibleSince);
    visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
  }
  if (activeAccumMs >= 1000) {
    const dur = activeAccumMs;
    activeAccumMs = 0;
    trackEvent('session_heartbeat', { durationMs: dur });
  }
}

export function initTelemetry() {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') return;
  initialized = true;

  try {
    const urlTurma = new URLSearchParams(window.location.search).get('turma');
    if (urlTurma) setClassCode(urlTurma);
  } catch { /* ignore */ }

  visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
  trackEvent('session_start', { target: 'boot' });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      emitActiveHeartbeat();
      flushTelemetry();
    } else {
      visibleSince = Date.now();
    }
  });

  window.addEventListener('pagehide', () => {
    emitActiveHeartbeat();
    flushTelemetry();
  });

  document.addEventListener('click', (e) => {
    const el = e.target?.closest?.('button, [data-atlas-ch], [data-eval-tab], [data-studio-switch]');
    if (!el) return;
    if (el.dataset.studioSwitch) return trackEvent('studio_open', { target: el.dataset.studioSwitch });
    if (el.id === 'wb-replication-btn') return trackEvent('studio_open', { target: 'replication' });
    if (el.id === 'wb-transcription-btn') return trackEvent('studio_open', { target: 'transcription' });
    if (el.id === 'wb-ribosome-btn') return trackEvent('studio_open', { target: 'ribosome' });
    if (el.id === 'wb-structure-btn') return trackEvent('studio_open', { target: 'structure' });
    if (el.dataset.atlasCh) return trackEvent('atlas_chapter', { mode: 'atlas', target: el.dataset.atlasCh });
    if (el.dataset.evalTab) return trackEvent('eval_tab', { mode: 'evaluation', target: el.dataset.evalTab });
    if (['cfg-export-backup-btn', 'docente-print-btn', 'docente-export-gift-btn', 'docente-export-csv-btn', 'progress-export-md-btn'].includes(el.id)) {
      return trackEvent('export_action', { target: el.id });
    }
  });

  window.addEventListener('error', (ev) => {
    const msg = String(ev?.message || 'runtime_error').slice(0, 80);
    trackEvent('error_runtime', { target: 'window_error', meta: { msg } });
  });

  flushTimer = setInterval(() => {
    if (document.visibilityState === 'visible') emitActiveHeartbeat();
    flushTelemetry();
  }, FLUSH_INTERVAL_MS);
}
