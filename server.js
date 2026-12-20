import express from 'express';
import path from 'path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'url';
import { analyzeSequence, DISEASE_CATALOG } from './src/api/bioinformatics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) {
  app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : process.env.TRUST_PROXY);
}
app.use(express.json({ limit: '256kb' }));

// Compressão Brotli/Gzip nativa (zero dependências externas) com cache LRU em memória por (path, ETag, enc)
const COMPRESSIBLE_RE = /^(?:text\/|application\/(?:javascript|json|manifest\+json|xml)|image\/svg\+xml)/i;
const compressedCache = new Map();
const COMPRESSED_CACHE_MAX_ENTRIES = 150;
const COMPRESSED_CACHE_MAX_BYTES = 350_000;
const COMPRESS_MAX_BUFFER_BYTES = 2 * 1024 * 1024;
const acceptsEncoding = (ae, name) => {
  if (!new RegExp(`\\b${name}\\b`, 'i').test(ae)) return false;
  return !new RegExp(`\\b${name}\\b[^,]*;\\s*q\\s*=\\s*0(?:\\.0+)?\\b`, 'i').test(ae);
};
app.use((req, res, next) => {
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
      if (bufferedBytes > COMPRESS_MAX_BUFFER_BYTES) {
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
      if (bufferedBytes > COMPRESS_MAX_BUFFER_BYTES) {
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
    const cacheEtag = req.method === 'GET' && raw.length <= COMPRESSED_CACHE_MAX_BYTES ? res.getHeader('ETag') : null;
    const cacheKey = cacheEtag ? `${req.path}|${cacheEtag}|${enc}` : null;
    const finishCompressed = (err, compressed) => {
      restoreRes();
      if (res.writableEnded || res.headersSent) return;
      if (err || !compressed) {
        if (pendingHeadArgs) origWriteHead(...pendingHeadArgs);
        return origEnd(raw, cb);
      }
      if (cacheKey && !compressedCache.has(cacheKey)) {
        if (compressedCache.size >= COMPRESSED_CACHE_MAX_ENTRIES) {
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
});

const port = process.env.PORT || 8080;

// Headers de segurança e CSP estrita para Beta 3.0 (zero CDN / zero inline script) vs Clássico legado
const BETA_CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; script-src 'self'; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";
const CLASSIC_CSP = "default-src 'self'; style-src 'self' https://fonts.googleapis.com https://use.fontawesome.com 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com https://use.fontawesome.com; img-src 'self' data: blob:; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://formspree.io; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';";

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  const reqPath = req.path.toLowerCase();
  const isClassic = reqPath === '/classic' || reqPath === '/classic.html' || reqPath === '/index.html';
  res.setHeader('Content-Security-Policy', isClassic ? CLASSIC_CSP : BETA_CSP);
  next();
});

// Rate limit leve em memória para POST /api/v1/analyze (cap 10.000 chaves LRU)
const analyzeHits = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 90;
const RATE_MAX_KEYS = 10_000;
setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [key, rec] of analyzeHits.entries()) {
    if (rec.start < cutoff) analyzeHits.delete(key);
  }
}, RATE_WINDOW_MS).unref?.();
const rateLimitAnalyze = (req, res, next) => {
  const ip = req.ip || req.socket?.remoteAddress || 'local';
  const now = Date.now();
  const rec = analyzeHits.get(ip);
  if (!rec || now - rec.start > RATE_WINDOW_MS) {
    if (!rec && analyzeHits.size >= RATE_MAX_KEYS) {
      const oldestKey = analyzeHits.keys().next().value;
      if (oldestKey !== undefined) analyzeHits.delete(oldestKey);
    }
    analyzeHits.set(ip, { start: now, count: 1 });
    return next();
  }
  rec.count += 1;
  if (rec.count > RATE_MAX_REQ) {
    const retryAfter = Math.max(1, Math.ceil((rec.start + RATE_WINDOW_MS - now) / 1000));
    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({ error: 'Limite de requisições excedido. Tente novamente em instantes.' });
  }
  return next();
};

// Visualização padrão: Beta 2.0 na raiz (/), mantendo a versão clássica em /classic e /index.html
app.get(['/', '/beta', '/beta.html'], function (req, res) {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'beta.html'));
});

app.get(['/classic', '/classic.html', '/index.html'], function (req, res) {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Allowlist explícita de arquivos PWA na raiz (substitui denylist frágil sobre __dirname)
app.get('/manifest.json', function (req, res) {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(path.join(__dirname, 'manifest.json'));
});

app.get('/sw.js', function (req, res) {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

// Endpoint padrão de healthcheck (Docker/Render/Fly) + API REST v1
app.get('/healthz', function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, status: 'healthy', version: '3.0.0', uptimeSec: Math.round(process.uptime()) });
});

app.get('/api/v1/health', function (req, res) {
  res.json({ ok: true, version: '3.0.0', engine: 'bioinformatics-v1' });
});

app.get('/api/v1/catalog/diseases', function (req, res) {
  res.json({ items: DISEASE_CATALOG });
});

app.post('/api/v1/analyze', rateLimitAnalyze, function (req, res) {
  const sequence = req.body && typeof req.body.sequence === 'string' ? req.body.sequence : '';
  if (!sequence.trim()) {
    return res.status(400).json({ error: 'Sequência vazia ou inválida.' });
  }
  if (sequence.length > 15000) {
    return res.status(413).json({ error: 'Sequência excede o limite de 15.000 caracteres.' });
  }
  const geneticCode = req.body && req.body.geneticCode === 'mito_vert' ? 'mito_vert' : 'standard';
  const result = analyzeSequence(sequence, { geneticCode });
  if (!result.dna || result.lengthNt === 0) {
    return res.status(400).json({ error: 'Nenhum nucleotídeo válido (A, T, C, G, U) encontrado na sequência.' });
  }
  return res.json(result);
});

// Cache longo para fontes WOFF2 e imagens imutáveis em /assets; demais /assets com ETag
const immutableStaticOpts = { dotfiles: 'ignore', index: false, etag: true, maxAge: '7d' };
app.use('/assets/fonts', express.static(path.join(__dirname, 'assets/fonts'), immutableStaticOpts));
app.use('/assets/images', express.static(path.join(__dirname, 'assets/images'), immutableStaticOpts));
// Serve estritamente /assets (bloqueando qualquer exposição da raiz, testes ou código do servidor)
app.use('/assets', express.static(path.join(__dirname, 'assets'), {
  dotfiles: 'ignore',
  index: false,
  etag: true,
  setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); }
}));

// Handler global de JSON malformado / erros inesperados
app.use(function (err, req, res, next) {
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({ error: 'Payload excede o limite máximo de 256 KB.' });
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON malformado no corpo da requisição.' });
  }
  if (err) {
    return res.status(500).json({ error: 'Erro interno do servidor.' });
  }
  return next();
});

app.use(function (req, res) {
  return res.status(404).end();
});

app.listen(port, function () {
  console.log('Our app is running on http://localhost:' + port);
});
