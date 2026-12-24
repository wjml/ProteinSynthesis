/**
 * assets/js/beta/core/session_client.js
 * Cliente leve para:
 * - Tokens HMAC efêmeros (X-PS-Session) e consultas ao cofre /api/v1/content/*
 * - Autenticação Admin (/api/v1/admin/*) com CSRF e controle de Modo Offline Autorizado
 * - Sincronização de autorização/revogação offline com o Service Worker (sw.js)
 */

const OFFLINE_TOKEN_KEY = 'proteinSynthesis.adminOfflineToken';
const OFFLINE_EXP_KEY = 'proteinSynthesis.adminOfflineExpiresAt';

let cachedSessionToken = '';
let cachedSessionExp = 0;
let pendingTokenPromise = null;
let tokenGen = 0;
let cachedAdminCsrf = '';

const TRANSIENT_STATUSES = new Set([408, 429, 500, 502, 503, 504, 520, 522, 524]);
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

export async function fetchTimed(url, opts = {}, timeoutMs = 15_000) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null;
  if (ctrl && timeoutMs > 0) {
    timer = setTimeout(() => ctrl.abort(new Error('TIMEOUT')), timeoutMs);
    if (opts.signal) opts.signal.addEventListener('abort', () => ctrl.abort(opts.signal.reason), { once: true });
  }
  try {
    return await fetch(url, ctrl ? { ...opts, signal: ctrl.signal } : opts);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchWithBackoff(fn, { retries = 4, delays = [600, 1800, 4000, 7500], onRetry } = {}) {
  let lastErr = null;
  let res = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      res = await fn();
      if (!TRANSIENT_STATUSES.has(res.status) || attempt === retries) return res;
      const ra = Number.parseInt(res.headers?.get?.('retry-after') || '', 10);
      const delayMs = Number.isFinite(ra) && ra > 0 ? Math.min(10_000, ra * 1000) : (delays[attempt] || 4000);
      onRetry?.({ attempt: attempt + 1, maxAttempts: retries, status: res.status, delayMs });
      await sleepMs(delayMs);
    } catch (err) {
      lastErr = err;
      if (attempt === retries) throw err;
      const delayMs = delays[attempt] || 4000;
      onRetry?.({ attempt: attempt + 1, maxAttempts: retries, status: 0, delayMs });
      await sleepMs(delayMs);
    }
  }
  if (res) return res;
  throw lastErr || new Error('Falha de rede.');
}

function readStoredOfflineToken() {
  try {
    const token = localStorage.getItem(OFFLINE_TOKEN_KEY) || '';
    const exp = Number(localStorage.getItem(OFFLINE_EXP_KEY) || 0);
    if (!token || (exp && Date.now() >= exp)) return { token: '', exp: 0 };
    return { token, exp };
  } catch {
    return { token: '', exp: 0 };
  }
}

function saveStoredOfflineToken(token, exp) {
  try {
    if (token) {
      localStorage.setItem(OFFLINE_TOKEN_KEY, token);
      localStorage.setItem(OFFLINE_EXP_KEY, String(exp || 0));
    } else {
      localStorage.removeItem(OFFLINE_TOKEN_KEY);
      localStorage.removeItem(OFFLINE_EXP_KEY);
    }
  } catch { /* ignore storage quota/private mode */ }
}

function requestSessionTokenOnce() {
  return fetchTimed('/api/v1/session/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  }, 15_000);
}

async function refreshBootCookie() {
  const bootRes = await fetchTimed('/api/v1/session/boot', { credentials: 'same-origin', cache: 'no-store' }, 10_000).catch(() => null);
  if (!bootRes || !bootRes.ok) {
    await fetchTimed(`/?_boot=${Date.now()}`, { credentials: 'same-origin', cache: 'no-store' }, 12_000).catch(() => null);
  }
}

export async function getEphemeralSessionToken(forceRefresh = false, { onRetry } = {}) {
  if (forceRefresh) {
    tokenGen += 1;
    cachedSessionToken = '';
    cachedSessionExp = 0;
  } else if (cachedSessionToken && Date.now() < cachedSessionExp - 30_000) {
    return cachedSessionToken;
  }
  const reqGen = tokenGen;
  if (pendingTokenPromise) {
    if (!forceRefresh) return pendingTokenPromise;
    await pendingTokenPromise.catch(() => {});
    if (tokenGen === reqGen && cachedSessionToken && Date.now() < cachedSessionExp - 30_000) {
      return cachedSessionToken;
    }
  }
  const myGen = tokenGen;
  pendingTokenPromise = (async () => {
    let res = await fetchWithBackoff(requestSessionTokenOnce, { onRetry });
    if (res.status === 401 || res.status === 403) {
      await refreshBootCookie();
      res = await fetchWithBackoff(requestSessionTokenOnce, { onRetry });
    }
    if (!res.ok) {
      const err = new Error(`Falha ao obter sessão efêmera (HTTP ${res.status}).`);
      err.code = `HTTP_${res.status}`;
      throw err;
    }
    const data = await res.json();
    if (myGen === tokenGen) {
      cachedSessionToken = data.token || '';
      cachedSessionExp = Number(data.expiresAt) || (Date.now() + 1_800_000);
    }
    return data.token || '';
  })().finally(() => { pendingTokenPromise = null; });
  return pendingTokenPromise;
}

export async function vaultFetch(endpoint, opts = {}) {
  const { onRetry, timeoutMs = 15_000, ...fetchOpts } = opts;
  const sendWithToken = (tok) => fetchTimed(endpoint, {
    ...fetchOpts,
    headers: { ...(fetchOpts.headers || {}), 'X-PS-Session': tok },
    credentials: 'same-origin'
  }, timeoutMs);

  let token = await getEphemeralSessionToken(false, { onRetry });
  let res = await fetchWithBackoff(() => sendWithToken(token), { onRetry });
  if (res.status === 401 || res.status === 403) {
    token = await getEphemeralSessionToken(true, { onRetry });
    res = await fetchWithBackoff(() => sendWithToken(token), { onRetry });
  }
  return res;
}

async function postOfflineAuthToSw({ authorized, offlineToken = '', expiresAt = 0, jti = '' }) {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const target = reg.active || navigator.serviceWorker.controller;
    target?.postMessage({ type: 'SET_OFFLINE_AUTH', authorized: Boolean(authorized), offlineToken, expiresAt, jti });
  } catch { /* ignore */ }
}

export async function syncOfflineAuthorizationWithSw() {
  const stored = readStoredOfflineToken();
  if (!stored.token) {
    return { authorized: false };
  }
  try {
    const res = await fetch('/api/v1/offline/status', {
      headers: { 'X-PS-Offline-Token': stored.token },
      credentials: 'same-origin'
    });
    if (!res.ok) return { authorized: true, offlineFallback: true };
    const data = await res.json();
    if (data.authorized) {
      await postOfflineAuthToSw({ authorized: true, offlineToken: stored.token, expiresAt: data.expiresAt || stored.exp, jti: data.jti || '' });
      return { authorized: true, expiresAt: data.expiresAt || stored.exp };
    }
    saveStoredOfflineToken('', 0);
    await postOfflineAuthToSw({ authorized: false });
    return { authorized: false };
  } catch {
    return { authorized: Boolean(stored.token), offlineFallback: true };
  }
}

export async function getAdminStatus() {
  const stored = readStoredOfflineToken();
  const headers = stored.token ? { 'X-PS-Offline-Token': stored.token } : {};
  const res = await fetch('/api/v1/admin/me', { headers, credentials: 'same-origin' });
  if (!res.ok) return { configured: false, authenticated: false, offlineAuthorized: false };
  const data = await res.json();
  if (data.csrfToken) cachedAdminCsrf = data.csrfToken;
  return data;
}

export async function loginAdmin(password) {
  const res = await fetch('/api/v1/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ password: String(password || '') })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Falha na autenticação administrativa.');
  if (data.csrfToken) cachedAdminCsrf = data.csrfToken;
  return data;
}

export async function logoutAdmin() {
  const res = await fetch('/api/v1/admin/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-PS-CSRF': cachedAdminCsrf },
    credentials: 'same-origin'
  });
  cachedAdminCsrf = '';
  return res.ok;
}

export async function authorizeAdminOffline() {
  const res = await fetch('/api/v1/admin/offline/authorize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-PS-CSRF': cachedAdminCsrf },
    credentials: 'same-origin'
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Não foi possível autorizar o modo offline.');
  saveStoredOfflineToken(data.offlineToken, data.expiresAt);
  await postOfflineAuthToSw({ authorized: true, offlineToken: data.offlineToken, expiresAt: data.expiresAt, jti: data.jti });
  return data;
}

export async function revokeAdminOffline() {
  const res = await fetch('/api/v1/admin/offline/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-PS-CSRF': cachedAdminCsrf },
    credentials: 'same-origin',
    body: JSON.stringify({})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Não foi possível revogar o modo offline.');
  saveStoredOfflineToken('', 0);
  await postOfflineAuthToSw({ authorized: false });
  return data;
}
