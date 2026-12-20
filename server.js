import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISEASE_CATALOG } from './src/api/bioinformatics.js';
import { env, getRedactedEnvSummary } from './src/server/env.js';
import { createSecurityMiddleware, createCompressionMiddleware, createRateLimiter } from './src/server/security.js';
import { createAnalyzePool } from './src/server/analyze_pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(cfg = env) {
  const app = express();
  const state = { ready: true, startedAt: Date.now() };
  const analyzePool = createAnalyzePool({
    timeoutMs: cfg.analyzeTimeoutMs,
    maxQueue: cfg.analyzeMaxQueue
  });

  app.disable('x-powered-by');
  if (cfg.trustProxy) {
    app.set('trust proxy', cfg.trustProxy);
  }
  app.use(express.json({ limit: cfg.jsonBodyLimit }));
  app.use(createCompressionMiddleware(cfg));
  app.use(createSecurityMiddleware(cfg));

  // Rate-limit global leve (exclui healthchecks de load balancer)
  const globalLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateGlobalMax,
    message: 'Muitas requisições simultâneas. Aguarde alguns segundos.'
  });
  const analyzeLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateAnalyzeMax,
    message: 'Limite de análises por minuto excedido. Tente novamente em instantes.'
  });

  app.use((req, res, next) => {
    if (req.path === '/healthz' || req.path === '/readyz') return next();
    if ((req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/assets/')) return next();
    return globalLimiter(req, res, next);
  });

  // Visualização padrão: ProteinSynthesis 3.0 na raiz (/), preservando clássico em /classic e /index.html
  app.get(['/', '/beta', '/beta.html'], (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'beta.html'));
  });

  app.get(['/classic', '/classic.html', '/index.html'], (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'index.html'));
  });

  // Allowlist explícita de arquivos PWA na raiz
  app.get('/manifest.json', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(path.join(__dirname, 'manifest.json'));
  });

  app.get('/sw.js', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(__dirname, 'sw.js'));
  });

  // Healthcheck & Readiness (Docker / Render / Fly.io / Load Balancers)
  app.get('/healthz', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, status: 'healthy', version: '3.0.0', uptimeSec: Math.round(process.uptime()) });
  });

  app.get('/readyz', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!state.ready) {
      return res.status(503).json({ ok: false, status: 'draining' });
    }
    return res.json({
      ok: true,
      status: 'ready',
      version: '3.0.0',
      worker: analyzePool.stats(),
      config: getRedactedEnvSummary(cfg)
    });
  });

  app.get('/api/v1/health', (req, res) => {
    res.json({ ok: true, version: '3.0.0', engine: 'bioinformatics-v1' });
  });

  app.get('/api/v1/catalog/diseases', (req, res) => {
    res.json({ items: DISEASE_CATALOG });
  });

  app.post('/api/v1/analyze', analyzeLimiter, async (req, res) => {
    const sequence = req.body && typeof req.body.sequence === 'string' ? req.body.sequence : '';
    if (!sequence.trim()) {
      return res.status(400).json({ error: 'Sequência vazia ou inválida.' });
    }
    if (sequence.length > cfg.analyzeMaxSeqLen) {
      return res.status(413).json({ error: `Sequência excede o limite de ${cfg.analyzeMaxSeqLen.toLocaleString('pt-BR')} caracteres.` });
    }
    const geneticCode = req.body && req.body.geneticCode === 'mito_vert' ? 'mito_vert' : 'standard';
    try {
      const result = await analyzePool.analyze(sequence, { geneticCode });
      if (!result || !result.dna || result.lengthNt === 0) {
        return res.status(400).json({ error: 'Nenhum nucleotídeo válido (A, T, C, G, U) encontrado na sequência.' });
      }
      return res.json(result);
    } catch (err) {
      const status = err?.status || 500;
      if (status === 503) res.setHeader('Retry-After', '2');
      return res.status(status).json({ error: err?.message || 'Erro ao processar análise.' });
    }
  });

  // Cache longo para fontes WOFF2 e imagens imutáveis em /assets; demais /assets com ETag + no-cache
  const immutableStaticOpts = { dotfiles: 'ignore', index: false, etag: true, maxAge: '7d' };
  app.use('/assets/fonts', express.static(path.join(__dirname, 'assets/fonts'), immutableStaticOpts));
  app.use('/assets/images', express.static(path.join(__dirname, 'assets/images'), immutableStaticOpts));
  app.use('/assets', express.static(path.join(__dirname, 'assets'), {
    dotfiles: 'ignore',
    index: false,
    etag: true,
    setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); }
  }));

  // Handler global de JSON malformado / erros inesperados
  app.use((err, req, res, next) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413)) {
      return res.status(413).json({ error: `Payload excede o limite máximo de ${cfg.jsonBodyLimit}.` });
    }
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'JSON malformado no corpo da requisição.' });
    }
    if (err) {
      return res.status(500).json({ error: 'Erro interno do servidor.' });
    }
    return next();
  });

  app.use((req, res) => res.status(404).end());

  const cleanup = async () => {
    state.ready = false;
    globalLimiter.stop();
    analyzeLimiter.stop();
    await analyzePool.shutdown();
  };

  return { app, analyzePool, state, cleanup };
}

export function startServer(cfg = env, { attachSignals = true } = {}) {
  const { app, state, cleanup } = createApp(cfg);
  const server = app.listen(cfg.port, cfg.host, () => {
    const addr = server.address();
    const listenPort = typeof addr === 'object' && addr ? addr.port : cfg.port;
    console.log(`Our app is running on http://localhost:${listenPort}`);
  });
  server.keepAliveTimeout = cfg.keepAliveTimeoutMs;
  server.headersTimeout = cfg.headersTimeoutMs;
  server.requestTimeout = cfg.requestTimeoutMs;

  let shuttingDown = false;
  const gracefulShutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    state.ready = false;
    const forceTimer = setTimeout(() => process.exit(1), cfg.shutdownTimeoutMs);
    forceTimer.unref?.();
    try {
      await new Promise((resolve) => server.close(() => resolve()));
      await cleanup();
    } finally {
      clearTimeout(forceTimer);
      process.exit(0);
    }
  };

  if (attachSignals) {
    process.once('SIGTERM', gracefulShutdown);
    process.once('SIGINT', gracefulShutdown);
  }

  return { server, app, state, cleanup, gracefulShutdown };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isEntrypoint) {
  startServer(env);
}
