/**
 * src/server/admin_auth.js
 * Autenticação administrativa zero-dependência com crypto.scryptSync + timingSafeEqual,
 * cookie HttpOnly/SameSite=Strict, proteção CSRF, bloqueio anti-força-bruta
 * e registro revogável de tokens de Modo Offline Autorizado (Admin-only PWA).
 */

import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { getClientIp, isRequestHttps } from './security.js';

const scryptAsync = promisify(crypto.scrypt);
const ADMIN_COOKIE_NAME = 'ps_admin_sid';
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 };
const DUMMY_SALT = '00112233445566778899aabbccddeeff';
const MAX_CONCURRENT_SCRYPT = 4;
const MAX_FAILED_KEYS = 5_000;

function safeEqualBuf(a, b) {
  if (!Buffer.isBuffer(a) || !Buffer.isBuffer(b) || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function safeEqualStr(a, b) {
  return safeEqualBuf(Buffer.from(String(a || ''), 'utf8'), Buffer.from(String(b || ''), 'utf8'));
}

export function hashAdminPassword(password, { saltHex } = {}) {
  const pwd = String(password || '');
  if (!pwd) throw new Error('Senha administrativa vazia.');
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const dk = crypto.scryptSync(pwd, salt, 64, SCRYPT_PARAMS);
  return `scrypt$${SCRYPT_PARAMS.N}$${SCRYPT_PARAMS.r}$${SCRYPT_PARAMS.p}$${salt}$${dk.toString('hex')}`;
}

export function verifyAdminPassword(password, storedHash) {
  const pwd = String(password || '');
  const raw = String(storedHash || '').trim();
  const parts = raw.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    crypto.scryptSync(pwd || 'dummy', DUMMY_SALT, 64, SCRYPT_PARAMS);
    return false;
  }
  const N = Number.parseInt(parts[1], 10);
  const r = Number.parseInt(parts[2], 10);
  const p = Number.parseInt(parts[3], 10);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !/^[a-f0-9]{128}$/i.test(expectedHex)) {
    crypto.scryptSync(pwd || 'dummy', DUMMY_SALT, 64, SCRYPT_PARAMS);
    return false;
  }
  try {
    const derived = crypto.scryptSync(pwd, salt, 64, { N, r, p, maxmem: 32 * 1024 * 1024 });
    const expected = Buffer.from(expectedHex, 'hex');
    return safeEqualBuf(derived, expected);
  } catch {
    return false;
  }
}

export async function verifyAdminPasswordAsync(password, storedHash) {
  const pwd = String(password || '');
  const raw = String(storedHash || '').trim();
  const parts = raw.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    await scryptAsync(pwd || 'dummy', DUMMY_SALT, 64, SCRYPT_PARAMS);
    return false;
  }
  const N = Number.parseInt(parts[1], 10);
  const r = Number.parseInt(parts[2], 10);
  const p = Number.parseInt(parts[3], 10);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !/^[a-f0-9]{128}$/i.test(expectedHex)) {
    await scryptAsync(pwd || 'dummy', DUMMY_SALT, 64, SCRYPT_PARAMS);
    return false;
  }
  try {
    const derived = await scryptAsync(pwd, salt, 64, { N, r, p, maxmem: 32 * 1024 * 1024 });
    const expected = Buffer.from(expectedHex, 'hex');
    return safeEqualBuf(derived, expected);
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader = '') {
  const out = {};
  const raw = String(cookieHeader || '');
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function signToken(secret, payload) {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', String(secret || '')).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

function verifySignedToken(secret, token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [b64, sig] = parts;
  const expected = crypto.createHmac('sha256', String(secret || '')).update(b64).digest('base64url');
  if (!safeEqualStr(sig, expected)) return null;
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function createAdminAuthController(cfg, { revocationStore = null } = {}) {
  const failedAttempts = new Map();
  const revokedAdminJtis = new Set();
  const revokedOfflineJtis = new Set();
  let offlineRevokedBeforeMs = 0;

  const lockoutMs = cfg.adminLockoutMs || 900_000;
  const maxAttempts = cfg.rateAdminLoginMax || 5;
  const sessionTtlSec = cfg.adminSessionTtlSec || 28_800;
  const offlineTtlSec = (cfg.offlineTokenTtlDays || 30) * 86_400;

  const hydrateRevocations = async () => {
    if (!revocationStore || typeof revocationStore.listActiveRevocations !== 'function') return;
    try {
      const list = await revocationStore.listActiveRevocations(Date.now());
      for (const rec of (list || [])) {
        if (rec.kind === 'admin_jti' && rec.key.startsWith('admin:')) {
          revokedAdminJtis.add(rec.key.slice('admin:'.length));
        } else if (rec.kind === 'offline_jti' && rec.key.startsWith('offline:')) {
          revokedOfflineJtis.add(rec.key.slice('offline:'.length));
        } else if (rec.kind === 'offline_before') {
          offlineRevokedBeforeMs = Math.max(offlineRevokedBeforeMs, Number(rec.valueMs) || 0);
        }
      }
    } catch {
      /* mantém operação em memória caso o banco ainda esteja indisponível */
    }
  };
  const readyPromise = hydrateRevocations();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [ip, rec] of failedAttempts.entries()) {
      if (rec.lockedUntil <= now && now - rec.lastFailAt > lockoutMs) {
        failedAttempts.delete(ip);
      }
    }
  }, Math.max(30_000, Math.min(lockoutMs, 300_000)));
  cleanup.unref?.();

  const revRefresh = setInterval(() => { hydrateRevocations(); }, 30_000);
  revRefresh.unref?.();

  let activeVerifies = 0;
  const isHttps = (req) => Boolean(cfg.enableHsts || isRequestHttps(req, cfg));

  const getAdminSession = (req) => {
    const cookies = parseCookies(req.headers?.cookie || '');
    const raw = cookies[ADMIN_COOKIE_NAME];
    if (!raw) return null;
    const payload = verifySignedToken(cfg.sessionSecret, raw);
    if (!payload || payload.role !== 'admin' || !payload.jti || !payload.csrf) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    if (revokedAdminJtis.has(payload.jti)) return null;
    return payload;
  };

  const verifyOfflineToken = (token) => {
    const payload = verifySignedToken(cfg.sessionSecret, token);
    if (!payload || payload.scope !== 'offline_admin' || !payload.jti) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (revokedOfflineJtis.has(payload.jti)) return null;
    if ((payload.iatMs || (payload.iat * 1000)) < offlineRevokedBeforeMs) return null;
    return payload;
  };

  const requireAdmin = (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = getAdminSession(req);
    if (!session) {
      return res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const csrfHeader = String(req.headers['x-ps-csrf'] || '').trim();
      if (!csrfHeader || !safeEqualStr(csrfHeader, session.csrf)) {
        return res.status(403).json({ error: 'Token CSRF inválido ou ausente.' });
      }
    }
    req.adminSession = session;
    return next();
  };

  const handleLogin = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = getClientIp(req, cfg);
    const now = Date.now();
    const rec = failedAttempts.get(ip);
    if (rec && rec.lockedUntil > now) {
      const retryAfter = Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ error: 'Muitas tentativas inválidas. Aguarde antes de tentar novamente.' });
    }

    if (activeVerifies >= MAX_CONCURRENT_SCRYPT) {
      res.setHeader('Retry-After', '2');
      return res.status(503).json({ error: 'Serviço de autenticação temporariamente ocupado. Tente em instantes.' });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!cfg.adminPasswordHash) {
      activeVerifies += 1;
      try { await verifyAdminPasswordAsync(password, ''); } finally { activeVerifies -= 1; }
      return res.status(503).json({
        error: 'Autenticação administrativa não configurada (defina ADMIN_PASSWORD_HASH no .env).'
      });
    }

    let valid = false;
    activeVerifies += 1;
    try {
      valid = await verifyAdminPasswordAsync(password, cfg.adminPasswordHash);
    } finally {
      activeVerifies -= 1;
    }
    if (!valid) {
      const nextCount = (rec && now - rec.lastFailAt <= lockoutMs ? rec.count : 0) + 1;
      const lockedUntil = nextCount >= maxAttempts ? now + lockoutMs : 0;
      if (!failedAttempts.has(ip) && failedAttempts.size >= MAX_FAILED_KEYS) {
        const oldestKey = failedAttempts.keys().next().value;
        if (oldestKey !== undefined) failedAttempts.delete(oldestKey);
      }
      failedAttempts.set(ip, { count: nextCount, lastFailAt: now, lockedUntil });
      if (lockedUntil > now) {
        const retryAfter = Math.max(1, Math.ceil(lockoutMs / 1000));
        res.setHeader('Retry-After', String(retryAfter));
        return res.status(429).json({ error: 'Limite de tentativas excedido. Acesso bloqueado temporariamente.' });
      }
      return res.status(401).json({ error: 'Credenciais inválidas.' });
    }

    failedAttempts.delete(ip);
    const iat = Math.floor(now / 1000);
    const exp = iat + sessionTtlSec;
    const jti = crypto.randomBytes(12).toString('hex');
    const csrf = crypto.randomBytes(16).toString('hex');
    const token = signToken(cfg.sessionSecret, { jti, csrf, iat, exp, role: 'admin' });
    const cookieParts = [
      `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      `Max-Age=${sessionTtlSec}`
    ];
    if (isHttps(req)) cookieParts.push('Secure');
    res.setHeader('Set-Cookie', cookieParts.join('; '));

    return res.json({
      ok: true,
      csrfToken: csrf,
      expiresAt: exp * 1000
    });
  };

  const handleLogout = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.adminSession?.jti) {
      revokedAdminJtis.add(req.adminSession.jti);
      if (revocationStore?.recordRevocation) {
        await revocationStore.recordRevocation({
          key: `admin:${req.adminSession.jti}`,
          kind: 'admin_jti',
          valueMs: Date.now(),
          expiresAt: (req.adminSession.exp || 0) * 1000
        }).catch(() => {});
      }
    }
    const cookieParts = [
      `${ADMIN_COOKIE_NAME}=`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      'Max-Age=0'
    ];
    if (isHttps(req)) cookieParts.push('Secure');
    res.setHeader('Set-Cookie', cookieParts.join('; '));
    return res.json({ ok: true });
  };

  const handleMe = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const session = getAdminSession(req);
    const offlineHdr = String(req.headers['x-ps-offline-token'] || '').trim();
    const offlinePayload = offlineHdr ? verifyOfflineToken(offlineHdr) : null;
    if (!session) {
      return res.json({
        configured: Boolean(cfg.adminPasswordHash),
        authenticated: false,
        offlineAuthorized: Boolean(offlinePayload)
      });
    }
    return res.json({
      configured: Boolean(cfg.adminPasswordHash),
      authenticated: true,
      csrfToken: session.csrf,
      expiresAt: session.exp * 1000,
      offlineAuthorized: Boolean(offlinePayload)
    });
  };

  const handleAuthorizeOffline = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const nowMs = Date.now();
    const iat = Math.floor(nowMs / 1000);
    const exp = iat + offlineTtlSec;
    const jti = crypto.randomBytes(12).toString('hex');
    const offlineToken = signToken(cfg.sessionSecret, {
      jti,
      iat,
      iatMs: nowMs,
      exp,
      scope: 'offline_admin'
    });
    return res.json({
      ok: true,
      offlineToken,
      jti,
      expiresAt: exp * 1000
    });
  };

  const handleRevokeOffline = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const jti = typeof req.body?.jti === 'string' ? req.body.jti.trim() : '';
    if (jti) {
      revokedOfflineJtis.add(jti);
      if (revocationStore?.recordRevocation) {
        await revocationStore.recordRevocation({
          key: `offline:${jti}`,
          kind: 'offline_jti',
          valueMs: Date.now(),
          expiresAt: Date.now() + offlineTtlSec * 1000
        }).catch(() => {});
      }
    } else {
      offlineRevokedBeforeMs = Date.now() + 1;
      if (revocationStore?.recordRevocation) {
        await revocationStore.recordRevocation({
          key: 'offline_before',
          kind: 'offline_before',
          valueMs: offlineRevokedBeforeMs,
          expiresAt: 0
        }).catch(() => {});
      }
    }
    return res.json({ ok: true, revoked: true });
  };

  const handleOfflineStatus = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const hdr = String(req.headers['x-ps-offline-token'] || '').trim();
    const payload = hdr ? verifyOfflineToken(hdr) : null;
    if (!payload) {
      return res.json({ authorized: false });
    }
    return res.json({
      authorized: true,
      jti: payload.jti,
      expiresAt: payload.exp * 1000
    });
  };

  const stop = () => {
    clearInterval(cleanup);
    clearInterval(revRefresh);
  };

  return {
    ready: () => readyPromise,
    getAdminSession,
    requireAdmin,
    verifyOfflineToken,
    handleLogin,
    handleLogout,
    handleMe,
    handleAuthorizeOffline,
    handleRevokeOffline,
    handleOfflineStatus,
    stop
  };
}
