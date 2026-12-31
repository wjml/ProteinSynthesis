/**
 * src/server/security.js
 * Hardening HTTP modular, bloqueio de sondagens/dotfiles, rate-limiter LRU multicamadas
 * e compressão Brotli/Gzip com cache LRU e teto de buffer em RAM.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const BETA_CSP = "default-src 'self'; style-src 'self'; style-src-elem 'self'; style-src-attr 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; script-src 'self'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";
export const CLASSIC_CSP = "default-src 'self'; style-src 'self' https://fonts.googleapis.com https://use.fontawesome.com 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com https://use.fontawesome.com; img-src 'self' data: blob:; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://formspree.io; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";

const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'OPTIONS']);
const BLOCKED_EXT_RE = /\.(?:env|git|map|bak|swp|sql|sqlite|sqlite3|db|log|pem|key|crt|php)$/i;
const BLOCKED_PREFIX_RE = /^\/(?:src|tests|scripts|scratch|data|audit|node_modules|\.git|\.github|wp-admin|wp-login|phpinfo)(?:\/|$)/i;
const BLOCKED_ROOT_FILES = new Set([
  '/server.js', '/package.json', '/package-lock.json', '/dockerfile',
  '/docker-compose.yml', '/agents.md', '/.env', '/.env.example', '/.gitignore',
  '/playwright.config.js', '/build-manifest.json'
]);

export function isBlockedProbePath(rawPath = '') {
  let decoded = String(rawPath || '');
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return true;
  }
  const lower = decoded.toLowerCase();
  if (lower.includes('..') || lower.includes('\0') || lower.includes('\\')) return true;
  if (BLOCKED_ROOT_FILES.has(lower)) return true;
  if (BLOCKED_PREFIX_RE.test(lower)) return true;
  if (BLOCKED_EXT_RE.test(lower)) return true;
  if (/\/\.[^/]/.test(lower) && !lower.startsWith('/.well-known/')) return true;
  return false;
}

export function isRequestHttps(req, cfg) {
  if (req?.secure) return true;
  if (!cfg?.trustProxy) return false;
  const fwdProto = String(req?.headers?.['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return fwdProto === 'https';
}

export function getClientIp(req, cfg) {
  if (cfg?.trustProxy && cfg?.trustCfHeaders === true) {
    const hdr = req?.headers?.['cf-connecting-ip'] || req?.headers?.['true-client-ip'];
    if (hdr) {
      const first = String(hdr).split(',')[0].trim();
      if (first && first.length <= 64 && /^[0-9a-fA-F:.]+$/.test(first)) return first;
    }
  }
  return req?.ip || req?.socket?.remoteAddress || 'local';
}

export function createRateLimiter({
  windowMs = 60_000,
  maxReq = 90,
  maxKeys = 10_000,
  cfg = null,
  message = 'Limite de requisições excedido. Tente novamente em instantes.'
} = {}) {
  const hits = new Map();
  const cleanup = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, rec] of hits.entries()) {
      if (rec.start < cutoff) hits.delete(key);
    }
  }, Math.max(5_000, windowMs));
  cleanup.unref?.();

  const middleware = (req, res, next) => {
    const ip = getClientIp(req, cfg);
    const now = Date.now();
    const rec = hits.get(ip);
    if (!rec || now - rec.start > windowMs) {
      if (!rec && hits.size >= maxKeys) {
        const oldestKey = hits.keys().next().value;
        if (oldestKey !== undefined) hits.delete(oldestKey);
      }
      hits.set(ip, { start: now, count: 1 });
      res.setHeader('X-RateLimit-Limit', String(maxReq));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxReq - 1)));
      return next();
    }
    rec.count += 1;
    const remaining = Math.max(0, maxReq - rec.count);
    res.setHeader('X-RateLimit-Limit', String(maxReq));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    if (rec.count > maxReq) {
      const retryAfter = Math.max(1, Math.ceil((rec.start + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({ error: message });
    }
    return next();
  };

  middleware.reset = () => hits.clear();
  middleware.stop = () => clearInterval(cleanup);
  return middleware;
}

function extractOriginFromHeader(originHdr = '', refererHdr = '') {
  const o = String(originHdr || '').trim();
  if (o && o.toLowerCase() !== 'null') {
    try {
      const u = new URL(o);
      return { origin: u.origin.toLowerCase(), host: u.host.toLowerCase() };
    } catch {
      return { origin: o.toLowerCase(), host: '', invalid: true };
    }
  }
  const r = String(refererHdr || '').trim();
  if (r) {
    try {
      const u = new URL(r);
      return { origin: u.origin.toLowerCase(), host: u.host.toLowerCase() };
    } catch {
      return { origin: '', host: '', invalid: true };
    }
  }
  return null;
}

export function createAntiHotlinkMiddleware(cfg) {
  return (req, res, next) => {
    const sfs = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
    if (sfs === 'cross-site' || sfs === 'same-site') {
      return res.status(403).json({ error: 'Carregamento externo de módulos não permitido.' });
    }
    const ref = String(req.headers.referer || '').trim();
    if (ref) {
      try {
        const refUrl = new URL(ref);
        const refHost = refUrl.host.toLowerCase();
        const refOrigin = refUrl.origin.toLowerCase();
        const reqHost = String(req.headers.host || '').trim().toLowerCase();
        const allowedByOrigin = cfg?.allowedOrigins?.size > 0 && cfg.allowedOrigins.has(refOrigin);
        if (!allowedByOrigin && reqHost && refHost !== reqHost) {
          return res.status(403).json({ error: 'Hotlink não autorizado.' });
        }
      } catch {
        return res.status(403).json({ error: 'Referer inválido.' });
      }
    }
    return next();
  };
}

export function createSecurityMiddleware(cfg) {
  return (req, res, next) => {
    // 1. Métodos permitidos
    if (!ALLOWED_METHODS.has(req.method)) {
      res.setHeader('Allow', 'GET, HEAD, POST, OPTIONS');
      return res.status(405).json({ error: 'Método HTTP não permitido.' });
    }

    // 2. Bloqueio imediato de sondagens, dotfiles, sourcemaps e diretórios internos
    if (isBlockedProbePath(req.path)) {
      return res.status(404).end();
    }

    // 3. Validação opcional de Host em produção (exclui /healthz e /readyz para sondagens internas Render/Docker)
    if (cfg.allowedHosts && cfg.allowedHosts.size > 0 && req.path !== '/healthz' && req.path !== '/readyz') {
      const rawHost = String(req.headers.host || '').split(':')[0].trim().toLowerCase();
      if (!rawHost || !cfg.allowedHosts.has(rawHost)) {
        return res.status(421).json({ error: 'Host não autorizado.' });
      }
    }

    if (req.method === 'OPTIONS') {
      res.setHeader('Allow', 'GET, HEAD, POST, OPTIONS');
      return res.status(204).end();
    }

    // 4. Validação estrita de Origin/Referer/Sec-Fetch-Site em POST (proteção anti-CSRF/anti-scraping)
    if (req.method === 'POST') {
      const isApi = req.path.startsWith('/api/v1/');
      const sfs = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
      if (isApi && sfs && sfs !== 'same-origin' && sfs !== 'none') {
        return res.status(403).json({ error: 'Requisição cross-site não permitida.' });
      }
      const parsedOrigin = extractOriginFromHeader(req.headers.origin, req.headers.referer);
      if (parsedOrigin?.invalid) {
        return res.status(403).json({ error: 'Origem da requisição inválida.' });
      }
      if (cfg.allowedOrigins && cfg.allowedOrigins.size > 0) {
        if (parsedOrigin) {
          if (!cfg.allowedOrigins.has(parsedOrigin.origin)) {
            return res.status(403).json({ error: 'Origem não autorizada.' });
          }
        } else if (isApi && cfg.strictPostOrigin) {
          return res.status(403).json({ error: 'Cabeçalho Origin obrigatório em produção.' });
        }
      } else if (isApi && cfg.strictPostOrigin && parsedOrigin) {
        const reqHost = String(req.headers.host || '').trim().toLowerCase();
        if (reqHost && parsedOrigin.host !== reqHost) {
          return res.status(403).json({ error: 'Origem divergente do host.' });
        }
      }
    }

    // 5. Headers de segurança endurecidos
    const reqPath = req.path.toLowerCase();
    const isEmbed = reqPath === '/embed' || reqPath === '/embed/';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!isEmbed) {
      res.setHeader('X-Frame-Options', 'DENY');
    }
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    if (cfg.enableHsts || isRequestHttps(req, cfg)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const isClassic = reqPath === '/classic' || reqPath === '/classic.html' || reqPath === '/index.html';
    if (isEmbed) {
      const extraAncestors = cfg.embedAllowedOrigins && cfg.embedAllowedOrigins.size > 0
        ? ` ${[...cfg.embedAllowedOrigins].join(' ')}`
        : '';
      const embedCsp = BETA_CSP.replace("frame-ancestors 'none'", `frame-ancestors 'self'${extraAncestors}`);
      res.setHeader('Content-Security-Policy', embedCsp);
    } else {
      res.setHeader('Content-Security-Policy', isClassic ? CLASSIC_CSP : BETA_CSP);
    }
    return next();
  };
}

const COMPRESSIBLE_RE = /^(?:text\/|application\/(?:javascript|json|manifest\+json|xml)|image\/svg\+xml)/i;
const acceptsEncoding = (ae, name) => {
  if (!new RegExp(`\\b${name}\\b`, 'i').test(ae)) return false;
  return !new RegExp(`\\b${name}\\b[^,]*;\\s*q\\s*=\\s*0(?:\\.0+)?\\b`, 'i').test(ae);
};

const MIME_BY_EXT = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8'
};

export function sendPrecompressedFile(req, res, filePath, { contentType, cacheControl = 'no-cache' } = {}) {
  const ae = String(req.headers['accept-encoding'] || '');
  const enc = acceptsEncoding(ae, 'br') ? 'br' : (acceptsEncoding(ae, 'gzip') ? 'gzip' : null);
  const noStore = cacheControl === 'no-store';
  const sendOpts = {
    acceptRanges: false,
    dotfiles: 'ignore',
    ...(noStore ? { etag: false, lastModified: false } : {})
  };
  const onSendErr = (err) => {
    if (err && !res.headersSent) res.status(err.statusCode || 404).end();
  };
  if (contentType) res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', cacheControl);
  if (enc) {
    const compressedPath = `${filePath}.${enc}`;
    try {
      const stat = fs.statSync(compressedPath);
      if (stat.isFile()) {
        res.setHeader('Content-Encoding', enc);
        res.setHeader('Vary', 'Accept-Encoding');
        if (!noStore) {
          const etag = `W/"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}-${enc}"`;
          res.setHeader('ETag', etag);
          if (req.headers['if-none-match'] === etag) return res.status(304).end();
        }
        res.setHeader('Content-Length', String(stat.size));
        if (req.method === 'HEAD') return res.status(200).end();
        return res.sendFile(compressedPath, sendOpts, onSendErr);
      }
    } catch { /* fallback to raw */ }
  }
  return res.sendFile(filePath, sendOpts, onSendErr);
}

export function createPrecompressedStaticMiddleware(rootDir, { immutable = false, maxAgeSec = 0 } = {}) {
  const resolvedRoot = path.resolve(rootDir);
  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const ae = String(req.headers['accept-encoding'] || '');
    const enc = acceptsEncoding(ae, 'br') ? 'br' : (acceptsEncoding(ae, 'gzip') ? 'gzip' : null);
    if (!enc) return next();

    let decoded = '';
    try {
      decoded = decodeURIComponent(req.path || '');
    } catch {
      return next();
    }
    if (!decoded || decoded.includes('..') || decoded.includes('\0') || decoded.includes('\\')) return next();

    const rel = decoded.replace(/^\/+/, '');
    if (!rel) return next();
    const fullPath = path.resolve(resolvedRoot, rel);
    if (!fullPath.startsWith(resolvedRoot + path.sep)) return next();

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_BY_EXT[ext];
    if (!contentType) return next();

    const compressedPath = `${fullPath}.${enc}`;
    let stat;
    try {
      stat = fs.statSync(compressedPath);
      if (!stat.isFile()) return next();
    } catch {
      return next();
    }

    const etag = `W/"${stat.size.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}-${enc}"`;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Encoding', enc);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('ETag', etag);
    if (immutable) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else if (maxAgeSec > 0) {
      res.setHeader('Cache-Control', `public, max-age=${maxAgeSec}`);
    } else {
      res.setHeader('Cache-Control', 'no-cache');
    }

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    res.setHeader('Content-Length', String(stat.size));
    if (req.method === 'HEAD') return res.status(200).end();
    return res.sendFile(compressedPath, { acceptRanges: false, dotfiles: 'ignore' }, (err) => {
      if (err && !res.headersSent) res.status(err.statusCode || 404).end();
    });
  };
}

export function createCompressionMiddleware(cfg) {
  const compressedCache = new Map();
  const MAX_ENTRIES = 150;
  const MAX_CACHE_BYTES = 350_000;
  const MAX_BUFFER_BYTES = cfg?.compressMaxBufferBytes || 2 * 1024 * 1024;

  return (req, res, next) => {
    if (req.method === 'HEAD') return next();
    const ae = String(req.headers['accept-encoding'] || '');
    const enc = acceptsEncoding(ae, 'br') ? 'br' : (acceptsEncoding(ae, 'gzip') ? 'gzip' : null);
    if (!enc) return next();

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const origWriteHead = res.writeHead.bind(res);
    const chunks = [];
    let bufferedBytes = 0;
    let decided = false;
    let passthrough = false;
    let pendingHeadArgs = null;

    const restoreRes = () => {
      res.write = origWrite;
      res.end = origEnd;
      res.writeHead = origWriteHead;
    };

    const canCompress = () => {
      if (res.statusCode < 200 || res.statusCode >= 300 || res.statusCode === 204 || res.statusCode === 206) return false;
      if (res.getHeader('Content-Encoding') || res.getHeader('Content-Range')) return false;
      const ct = String(res.getHeader('Content-Type') || '');
      return COMPRESSIBLE_RE.test(ct);
    };

    const switchPassthrough = () => {
      passthrough = true;
      decided = true;
      restoreRes();
      if (pendingHeadArgs) {
        origWriteHead(...pendingHeadArgs);
        pendingHeadArgs = null;
      }
      if (chunks.length) {
        for (const c of chunks) origWrite(c);
        chunks.length = 0;
      }
    };

    res.writeHead = (...args) => {
      const [statusCode, reason, headers] = args;
      res.statusCode = statusCode;
      const hdrObj = (reason && typeof reason === 'object') ? reason : headers;
      if (hdrObj && typeof hdrObj === 'object') {
        Object.entries(hdrObj).forEach(([k, v]) => {
          if (v !== undefined) res.setHeader(k, v);
        });
      }
      if (canCompress() && !passthrough) {
        pendingHeadArgs = typeof reason === 'string' ? [statusCode, reason] : [statusCode];
        return res;
      }
      restoreRes();
      return origWriteHead(...args);
    };

    res.write = (chunk, encoding, cb) => {
      if (!decided) {
        if (!canCompress()) {
          switchPassthrough();
          return origWrite(chunk, encoding, cb);
        }
        decided = true;
      }
      if (passthrough) return origWrite(chunk, encoding, cb);
      if (chunk !== undefined && chunk !== null) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? encoding : 'utf8');
        bufferedBytes += buf.length;
        if (bufferedBytes > MAX_BUFFER_BYTES) {
          switchPassthrough();
          return origWrite(buf, undefined, cb);
        }
        chunks.push(buf);
      }
      if (typeof encoding === 'function') encoding();
      else if (typeof cb === 'function') cb();
      return true;
    };

    res.end = (chunk, encoding, cb) => {
      if (typeof chunk === 'function') { cb = chunk; chunk = undefined; encoding = undefined; }
      else if (typeof encoding === 'function') { cb = encoding; encoding = undefined; }
      if (!decided) {
        if (!canCompress()) switchPassthrough();
        else decided = true;
      }
      if (passthrough) {
        restoreRes();
        return origEnd(chunk, encoding, cb);
      }
      if (chunk !== undefined && chunk !== null) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? encoding : 'utf8');
        bufferedBytes += buf.length;
        if (bufferedBytes > MAX_BUFFER_BYTES) {
          switchPassthrough();
          return origEnd(buf, undefined, cb);
        }
        chunks.push(buf);
      }
      const raw = Buffer.concat(chunks);
      if (raw.length < 1024) {
        restoreRes();
        if (pendingHeadArgs) origWriteHead(...pendingHeadArgs);
        return origEnd(raw, cb);
      }
      const cacheEtag = req.method === 'GET' && raw.length <= MAX_CACHE_BYTES ? res.getHeader('ETag') : null;
      const cacheKey = cacheEtag ? `${req.path}|${cacheEtag}|${enc}` : null;
      const finishCompressed = (err, compressed) => {
        restoreRes();
        if (res.writableEnded || res.headersSent) return;
        if (err || !compressed) {
          if (pendingHeadArgs) origWriteHead(...pendingHeadArgs);
          return origEnd(raw, cb);
        }
        if (cacheKey && !compressedCache.has(cacheKey)) {
          if (compressedCache.size >= MAX_ENTRIES) {
            const oldest = compressedCache.keys().next().value;
            if (oldest !== undefined) compressedCache.delete(oldest);
          }
          compressedCache.set(cacheKey, compressed);
        }
        res.removeHeader('Content-Length');
        res.setHeader('Content-Encoding', enc);
        const vary = res.getHeader('Vary');
        if (!vary) res.setHeader('Vary', 'Accept-Encoding');
        else if (!String(vary).toLowerCase().includes('accept-encoding')) {
          res.setHeader('Vary', `${vary}, Accept-Encoding`);
        }
        const etag = res.getHeader('ETag');
        if (etag && !String(etag).startsWith('W/')) res.setHeader('ETag', `W/${etag}`);
        res.setHeader('Content-Length', compressed.length);
        if (pendingHeadArgs) origWriteHead(...pendingHeadArgs);
        return origEnd(compressed, cb);
      };
      if (cacheKey && compressedCache.has(cacheKey)) {
        const hit = compressedCache.get(cacheKey);
        compressedCache.delete(cacheKey);
        compressedCache.set(cacheKey, hit);
        return finishCompressed(null, hit);
      }
      if (enc === 'br') {
        zlib.brotliCompress(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }, finishCompressed);
      } else {
        zlib.gzip(raw, finishCompressed);
      }
      return res;
    };

    return next();
  };
}
