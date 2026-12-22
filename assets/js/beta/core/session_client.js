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
let cachedAdminCsrf = '';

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

async function requestSessionTokenOnce() {
  return fetch('/api/v1/session/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  });
}

export async function getEphemeralSessionToken(forceRefresh = false) {
  if (!forceRefresh && cachedSessionToken && Date.now() < cachedSessionExp - 30_000) {
    return cachedSessionToken;
  }
  if (pendingTokenPromise) return pendingTokenPromise;
  pendingTokenPromise = (async () => {
    let res = await requestSessionTokenOnce();
    if (res.status === 403) {
      await fetch('/', { credentials: 'same-origin', cache: 'no-store' }).catch(() => {});
      res = await requestSessionTokenOnce();
    }
    if (!res.ok) throw new Error('Falha ao obter sessão efêmera.');
    const data = await res.json();
    cachedSessionToken = data.token || '';
    cachedSessionExp = Number(data.expiresAt) || (Date.now() + 600_000);
    return cachedSessionToken;
  })().finally(() => { pendingTokenPromise = null; });
  return pendingTokenPromise;
}

export async function vaultFetch(endpoint, opts = {}) {
  const token = await getEphemeralSessionToken();
  const headers = {
    ...(opts.headers || {}),
    'X-PS-Session': token
  };
  let res = await fetch(endpoint, { ...opts, headers, credentials: 'same-origin' });
  if (res.status === 401 || res.status === 403) {
    const fresh = await getEphemeralSessionToken(true);
    res = await fetch(endpoint, {
      ...opts,
      headers: { ...headers, 'X-PS-Session': fresh },
      credentials: 'same-origin'
    });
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
    await postOfflineAuthToSw({ authorized: false });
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
