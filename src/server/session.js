/**
 * src/server/session.js
 * Emissão e validação de tokens HMAC-SHA256 efêmeros (X-PS-Session) vinculados
 * ao User-Agent para proteger endpoints de conteúdo (/api/v1/content/*) contra scraping.
 */

import crypto from 'node:crypto';

function toBase64Url(bufOrStr) {
  return Buffer.from(bufOrStr).toString('base64url');
}

function signPayload(secret, payloadB64) {
  return crypto.createHmac('sha256', String(secret || '')).update(payloadB64).digest('base64url');
}

function safeEqualStr(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function computeUaHash(userAgent = '') {
  return crypto
    .createHash('sha256')
    .update(String(userAgent || '').trim().slice(0, 512))
    .digest('hex')
    .slice(0, 12);
}

export function issueEphemeralToken(cfg, { userAgent = '', nowMs = Date.now() } = {}) {
  const iat = Math.floor(nowMs / 1000);
  const ttlSec = cfg.sessionTokenTtlSec || 900;
  const exp = iat + ttlSec;
  const sid = crypto.randomBytes(12).toString('hex');
  const payload = {
    sid,
    iat,
    exp,
    ua: computeUaHash(userAgent)
  };
  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const sigB64 = signPayload(cfg.sessionSecret, payloadB64);
  return {
    token: `${payloadB64}.${sigB64}`,
    sid,
    expiresAt: exp * 1000,
    ttlSec
  };
}

export function verifyEphemeralToken(cfg, token, { userAgent = '', nowMs = Date.now() } = {}) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, reason: 'missing_or_malformed' };
  }
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, reason: 'malformed' };
  }
  const [payloadB64, sigB64] = parts;
  const expectedSig = signPayload(cfg.sessionSecret, payloadB64);
  if (!safeEqualStr(sigB64, expectedSig)) {
    return { ok: false, reason: 'invalid_signature' };
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'invalid_json' };
  }
  const nowSec = Math.floor(nowMs / 1000);
  if (!payload || typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { ok: false, reason: 'expired' };
  }
  if (payload.ua !== computeUaHash(userAgent)) {
    return { ok: false, reason: 'ua_mismatch' };
  }
  return { ok: true, payload };
}

export function createRequireEphemeralSession(cfg) {
  return (req, res, next) => {
    const token = String(req.headers['x-ps-session'] || '').trim();
    const check = verifyEphemeralToken(cfg, token, { userAgent: req.headers['user-agent'] || '' });
    if (!check.ok) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(401).json({ error: 'Sessão efêmera ausente ou expirada.' });
    }
    req.psSession = check.payload;
    return next();
  };
}
