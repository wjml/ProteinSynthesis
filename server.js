import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { analyzeSequence, DISEASE_CATALOG } from './src/api/bioinformatics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

const port = process.env.PORT || 8080;

// Headers de segurança e CSP estrita para Beta 2.0 (zero CDN / zero inline script) vs Clássico legado
const BETA_CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';";
const CLASSIC_CSP = "default-src 'self'; style-src 'self' https://fonts.googleapis.com https://use.fontawesome.com 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com https://use.fontawesome.com; img-src 'self' data: blob:; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://formspree.io;";

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const isClassic = req.path === '/classic' || req.path === '/classic.html' || req.path === '/index.html';
  res.setHeader('Content-Security-Policy', isClassic ? CLASSIC_CSP : BETA_CSP);
  next();
});

// Rate limit leve em memória para POST /api/v1/analyze (protege contra abuso sem bloquear testes)
const analyzeHits = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 300;
// Expurgo periódico de chaves expiradas para evitar crescimento ilimitado em memória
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
    analyzeHits.set(ip, { start: now, count: 1 });
    return next();
  }
  rec.count += 1;
  if (rec.count > RATE_MAX_REQ) {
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
  res.sendFile(path.join(__dirname, 'manifest.json'));
});

app.get('/sw.js', function (req, res) {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, 'sw.js'));
});

// API REST v1 — motor bioinformático e catálogo científico
app.get('/api/v1/health', function (req, res) {
  res.json({ ok: true, version: '2.0.0-beta', engine: 'bioinformatics-v1' });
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

// Serve estritamente /assets (bloqueando qualquer exposição da raiz, testes ou código do servidor)
app.use('/assets', express.static(path.join(__dirname, 'assets'), {
  dotfiles: 'ignore',
  index: false,
  etag: true
}));

// Handler global de JSON malformado / erros inesperados
app.use(function (err, req, res, next) {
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
