import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISEASE_CATALOG } from './src/api/bioinformatics.js';
import { env, getRedactedEnvSummary } from './src/server/env.js';
import {
  createSecurityMiddleware,
  createAntiHotlinkMiddleware,
  createCompressionMiddleware,
  createPrecompressedStaticMiddleware,
  sendPrecompressedFile,
  createRateLimiter,
  getClientIp,
  isRequestHttps
} from './src/server/security.js';
import { createAnalyzePool } from './src/server/analyze_pool.js';
import {
  BOOT_COOKIE_NAME,
  issueBootCookieValue,
  verifyBootCookieValue,
  issueEphemeralToken,
  verifyEphemeralToken,
  createRequireEphemeralSession
} from './src/server/session.js';
import { createAdminAuthController, parseCookies } from './src/server/admin_auth.js';
import {
  queryQuizPage,
  checkQuizAnswer,
  wasQuestionDealtToSession,
  issueQuizReviewToken,
  verifyQuizReviewToken,
  startEnemExam,
  gradeEnemExam,
  exportLmsPack,
  listClinicalCases,
  checkClinicalCaseStep,
  getBnccCatalog,
  getAdminOfflineContentPack
} from './src/api/content_vault.js';
import {
  createTelemetryStore,
  sanitizeTelemetryEvents,
  sanitizeClassCode,
  formatTelemetryCsv
} from './src/telemetry/store.js';
import { createTelemetryForwarder } from './src/telemetry/forwarder.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(cfg = env) {
  const app = express();
  const state = { ready: true, startedAt: Date.now() };
  const distDir = path.join(__dirname, 'dist');
  const useDist = Boolean(cfg.serveDist && fs.existsSync(path.join(distDir, 'beta.html')));
  if (cfg.serveDist && !useDist) {
    console.warn('[server] SERVE_DIST ativo, mas dist/beta.html não encontrado. Execute "npm run build". Usando assets de desenvolvimento.');
  }
  if (cfg.isProd && !cfg.hasExplicitSessionSecret) {
    console.warn('[server] SESSION_SECRET não definido em produção; reinícios invalidarão sessões ps_boot/X-PS-Session.');
  }
  const analyzePool = createAnalyzePool({
    timeoutMs: cfg.analyzeTimeoutMs,
    maxQueue: cfg.analyzeMaxQueue
  });
  const telemetryStore = createTelemetryStore(cfg);
  const adminAuth = createAdminAuthController(cfg, { revocationStore: telemetryStore });
  const requireSession = createRequireEphemeralSession(cfg);
  const telemetryForwarder = createTelemetryForwarder(cfg);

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
    cfg,
    message: 'Muitas requisições simultâneas. Aguarde alguns segundos.'
  });
  const analyzeLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateAnalyzeMax,
    cfg,
    message: 'Limite de análises por minuto excedido. Tente novamente em instantes.'
  });
  const sessionLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateSessionMax,
    cfg,
    message: 'Limite de emissão de sessões excedido. Aguarde instantes.'
  });
  const contentLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateContentMax,
    cfg,
    message: 'Limite de consultas ao cofre de conteúdo excedido. Aguarde instantes.'
  });
  const fragmentLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateFragmentMax,
    cfg,
    message: 'Limite de carregamento de módulos excedido. Aguarde instantes.'
  });
  const telemetryLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateTelemetryMax,
    cfg,
    message: 'Limite de eventos de telemetria excedido.'
  });
  const bundleLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: cfg.rateBundleMax,
    cfg,
    message: 'Limite de carregamento de módulos excedido. Aguarde instantes.'
  });
  const adminLoginLimiter = createRateLimiter({
    windowMs: cfg.rateWindowMs,
    maxReq: 15,
    cfg,
    message: 'Muitas tentativas de login administrativo. Aguarde instantes.'
  });
  const lmsExportLimiter = createRateLimiter({
    windowMs: 15 * 60_000,
    maxReq: 3,
    cfg,
    message: 'Limite de exportações LMS excedido. Aguarde 15 minutos.'
  });

  app.use((req, res, next) => {
    if (req.path === '/healthz' || req.path === '/readyz') return next();
    if ((req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/assets/')) return next();
    return globalLimiter(req, res, next);
  });

  const setBootCookie = (req, res) => {
    const val = issueBootCookieValue(cfg, {
      userAgent: req.headers['user-agent'] || '',
      ip: getClientIp(req, cfg)
    });
    const parts = [
      `${BOOT_COOKIE_NAME}=${encodeURIComponent(val)}`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      'Max-Age=28800'
    ];
    const isHttps = isRequestHttps(req, cfg);
    const hostOnly = String(req.headers.host || '').split(':')[0].trim().toLowerCase();
    const isLocalPlainHttp = !isHttps && /^(?:localhost|127\.0\.0\.1|\[::1\]|192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(hostOnly);
    if (isHttps || (cfg.enableHsts && !isLocalPlainHttp)) {
      parts.push('Secure');
    }
    res.append('Set-Cookie', parts.join('; '));
  };

  // Visualização padrão: ProteinSynthesis 3.0 na raiz (/), preservando clássico em /classic e /index.html
  app.get(['/', '/beta', '/beta.html', '/embed', '/embed/'], (req, res) => {
    setBootCookie(req, res);
    if (useDist) {
      return sendPrecompressedFile(req, res, path.join(distDir, 'beta.html'), {
        contentType: 'text/html; charset=utf-8',
        cacheControl: 'no-cache'
      });
    }
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(__dirname, 'beta.html'));
  });

  app.get(['/classic', '/classic.html', '/index.html'], (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    const classicFile = useDist && fs.existsSync(path.join(distDir, 'index.html'))
      ? path.join(distDir, 'index.html')
      : path.join(__dirname, 'index.html');
    res.sendFile(classicFile);
  });

  // Allowlist explícita de arquivos PWA na raiz
  app.get('/manifest.json', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(useDist ? path.join(distDir, 'manifest.json') : path.join(__dirname, 'manifest.json'));
  });

  app.get('/sw.js', (req, res) => {
    if (useDist) {
      return sendPrecompressedFile(req, res, path.join(distDir, 'sw.js'), {
        contentType: 'application/javascript; charset=utf-8',
        cacheControl: 'no-cache'
      });
    }
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(__dirname, 'sw.js'));
  });

  const escapeXml = (s = '') => String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

  const resolveSafePublicOrigin = (req) => {
    if (cfg.canonicalOrigin) {
      try {
        const u = new URL(cfg.canonicalOrigin);
        if (u.protocol === 'https:' || u.protocol === 'http:') return u.origin;
      } catch { /* fallback below */ }
    }
    const proto = isRequestHttps(req, cfg) ? 'https' : 'http';
    const rawHost = String(req.headers.host || '').trim();
    const safeHost = /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHost) ? rawHost : 'localhost:8080';
    return `${proto}://${safeHost}`;
  };

  // SEO Zero-Vazamento: /robots.txt e /sitemap.xml públicos (sem expor /admin, /api ou /src)
  app.get('/robots.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const origin = resolveSafePublicOrigin(req);
    return res.send([
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/',
      'Disallow: /src/',
      `Sitemap: ${origin}/sitemap.xml`,
      ''
    ].join('\n'));
  });

  app.get('/sitemap.xml', (req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const origin = escapeXml(resolveSafePublicOrigin(req));
    const locales = ['pt-BR', 'en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko'];
    const urls = [
      '/',
      ...locales.map((l) => `/?lang=${encodeURIComponent(l)}`),
      '/?mode=atlas',
      '/?mode=workbench&amp;lab=crispr',
      '/?mode=workbench&amp;lab=clinical',
      '/?mode=evaluation'
    ];
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((u) => `  <url><loc>${origin}${u}</loc></url>`),
      '</urlset>'
    ].join('\n');
    return res.send(xml);
  });

  // Painel Administrativo Privado (/admin) — zero CDNs, noindex, no-store
  const serveAdminFile = (fileName) => (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.sendFile(path.join(__dirname, 'src/admin', fileName));
  };
  app.get(['/admin', '/admin/'], serveAdminFile('admin.html'));
  app.get('/admin/admin.css', serveAdminFile('admin.css'));
  app.get('/admin/admin.js', serveAdminFile('admin.js'));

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
    return res.json({ ok: true, status: 'ready' });
  });

  app.get('/api/v1/admin/diagnostics', adminAuth.requireAdmin, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const telemetry = await telemetryStore.ping?.().catch(() => ({ ok: false, driver: cfg.telemetryDriver }))
      || { ok: true, driver: cfg.telemetryDriver };
    return res.json({
      ok: state.ready,
      status: state.ready ? 'ready' : 'draining',
      version: '3.0.0',
      servingDist: useDist,
      uptimeSec: Math.round(process.uptime()),
      worker: analyzePool.stats(),
      telemetry,
      config: { ...getRedactedEnvSummary(cfg), servingDist: useDist }
    });
  });

  app.get('/api/v1/health', (req, res) => {
    res.json({ ok: true, version: '3.0.0', engine: 'bioinformatics-v1' });
  });

  app.get('/api/v1/catalog/diseases', (req, res) => {
    res.json({ items: DISEASE_CATALOG });
  });

  app.get('/api/v1/openapi.json', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      openapi: '3.1.0',
      info: {
        title: 'ProteinSynthesis 3.0 API',
        version: '3.0.0',
        description: 'API bioinformática isomórfica e pública do ProteinSynthesis 3.0 para análise de DNA/RNA, ORFs, parâmetros físico-químicos e catálogo clínico.'
      },
      paths: {
        '/healthz': { get: { summary: 'Liveness probe', responses: { 200: { description: 'Servidor saudável' } } } },
        '/readyz': { get: { summary: 'Readiness probe', responses: { 200: { description: 'Pronto para tráfego' }, 503: { description: 'Em drenagem' } } } },
        '/api/v1/health': { get: { summary: 'Status do motor bioinformático', responses: { 200: { description: 'OK' } } } },
        '/api/v1/catalog/diseases': { get: { summary: 'Catálogo de variantes clínicas de referência', responses: { 200: { description: 'Lista de doenças/variantes' } } } },
        '/api/v1/analyze': {
          post: {
            summary: 'Analisa sequência DNA/RNA (transcrição, tradução, 6 ORFs, pI, GRAVY)',
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['sequence'],
                    properties: {
                      sequence: { type: 'string', description: 'Sequência DNA/RNA ou FASTA' },
                      geneticCode: { type: 'string', enum: ['standard', 'mito_vert'], default: 'standard' }
                    }
                  }
                }
              }
            },
            responses: {
              200: { description: 'Resultado completo da análise bioinformática' },
              400: { description: 'Sequência vazia ou inválida' },
              413: { description: 'Sequência acima do limite configurado' }
            }
          }
        }
      }
    });
  });

  // ── Sessão efêmera HMAC (X-PS-Session) com vínculo ps_boot + UA + prefixo IP ─
  app.get('/api/v1/session/boot', sessionLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const sfs = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
    if (sfs && sfs !== 'same-origin' && sfs !== 'none') {
      return res.status(403).json({ error: 'Renovação de sessão permitida apenas na mesma origem.' });
    }
    setBootCookie(req, res);
    return res.status(204).end();
  });

  app.post('/api/v1/session/token', sessionLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const sfs = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
    if (sfs && sfs !== 'same-origin' && sfs !== 'none') {
      return res.status(403).json({ error: 'Emissão de sessão permitida apenas na mesma origem.' });
    }
    const userAgent = req.headers['user-agent'] || '';
    const ip = getClientIp(req, cfg);
    if (cfg.requireBootCookie) {
      const cookies = parseCookies(req.headers.cookie || '');
      const bootCheck = verifyBootCookieValue(cfg, cookies[BOOT_COOKIE_NAME], { userAgent, ip });
      if (!bootCheck.ok) {
        return res.status(403).json({ error: 'Sessão de página ausente ou expirada. Recarregue a aplicação.', reason: bootCheck.reason });
      }
    }
    const issued = issueEphemeralToken(cfg, { userAgent, ip });
    return res.json(issued);
  });

  // ── Cofre de conteúdo pedagógico (paginado + correção server-side + multilíngue X-PS-Lang) ─
  const reqLang = (req) => String(req.headers['x-ps-lang'] || req.query.lang || 'pt-BR').trim();

  app.get('/api/v1/content/quiz', contentLimiter, requireSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(queryQuizPage({
      cat: req.query.cat,
      diff: req.query.diff,
      chapter: req.query.chapter,
      limit: req.query.limit,
      cursor: req.query.cursor,
      seed: req.psSession.sid,
      lang: reqLang(req)
    }));
  });

  app.post('/api/v1/content/quiz/check', contentLimiter, requireSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { id, chosenText, chosenIndex, reviewToken } = req.body || {};
    if (!id || (typeof chosenText !== 'string' && !Number.isInteger(chosenIndex))) {
      return res.status(400).json({ error: 'Informe id da questão e resposta escolhida.' });
    }
    const dealt = wasQuestionDealtToSession(req.psSession.sid, id);
    const validReview = !dealt && verifyQuizReviewToken(cfg.sessionSecret, id, reviewToken, req.psSession.sid);
    if (!dealt && !validReview) {
      return res.status(403).json({ error: 'Questão não pertence à sessão ativa.' });
    }
    const graded = checkQuizAnswer({ id, chosenText, chosenIndex, seed: req.psSession.sid, lang: reqLang(req) });
    if (!graded) return res.status(404).json({ error: 'Questão não encontrada.' });
    if (!graded.isCorrect) {
      graded.reviewToken = issueQuizReviewToken(cfg.sessionSecret, graded.id, req.psSession.sid);
    }
    return res.json(graded);
  });

  app.get('/api/v1/content/cases', contentLimiter, requireSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ items: listClinicalCases({ lang: reqLang(req) }) });
  });

  app.post('/api/v1/content/cases/check', contentLimiter, requireSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const { caseId, stepIdx, chosenIdx } = req.body || {};
    if (!caseId || stepIdx === undefined || chosenIdx === undefined) {
      return res.status(400).json({ error: 'Informe caseId, stepIdx e chosenIdx.' });
    }
    const graded = checkClinicalCaseStep({ caseId, stepIdx, chosenIdx, lang: reqLang(req) });
    if (!graded) return res.status(404).json({ error: 'Caso clínico ou etapa não encontrados.' });
    return res.json(graded);
  });

  app.get('/api/v1/content/bncc', contentLimiter, requireSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(getBnccCatalog({ id: req.query.id, lang: reqLang(req) }));
  });

  app.post('/api/v1/content/enem/start', contentLimiter, requireSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json(startEnemExam({
      count: req.body?.count,
      seedOffset: req.body?.seedOffset,
      sid: req.psSession.sid,
      lang: reqLang(req)
    }));
  });

  app.post('/api/v1/content/enem/grade', contentLimiter, requireSession, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const graded = gradeEnemExam({
      examId: req.body?.examId,
      answers: req.body?.answers,
      elapsedSec: req.body?.elapsedSec,
      sid: req.psSession.sid
    });
    if (!graded) return res.status(404).json({ error: 'Simulado não encontrado ou expirado.' });
    return res.json(graded);
  });

  app.post('/api/v1/content/lms/export', contentLimiter, requireSession, (req, res, next) => {
    const isAdmin = Boolean(adminAuth.getAdminSession(req));
    req._lmsIsAdmin = isAdmin;
    if (isAdmin) return next();
    return lmsExportLimiter(req, res, next);
  }, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const maxCount = req._lmsIsAdmin ? 50 : 15;
    return res.json(exportLmsPack({
      axis: req.body?.axis,
      count: req.body?.count,
      format: req.body?.format,
      seed: req.body?.seed,
      lang: reqLang(req),
      maxCount
    }));
  });

  // Pacote offline completo restrito exclusivamente a Admin autorizado (X-PS-Offline-Token)
  app.get('/api/v1/offline/content-pack', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const offToken = String(req.headers['x-ps-offline-token'] || '').trim();
    if (!offToken || !adminAuth.verifyOfflineToken(offToken)) {
      return res.status(401).json({ error: 'Token offline administrativo inválido ou ausente.' });
    }
    return res.json(getAdminOfflineContentPack({ lang: reqLang(req) }));
  });

  // Fragmentos HTML lazy extraídos de dist/beta.html (exige X-PS-Session ou X-PS-Offline-Token)
  const fragmentsRoot = path.resolve(distDir, 'fragments');
  const hasFragmentAuth = (req) => {
    const sessToken = String(req.headers['x-ps-session'] || '').trim();
    const offToken = String(req.headers['x-ps-offline-token'] || '').trim();
    const hasSess = sessToken && verifyEphemeralToken(cfg, sessToken, {
      userAgent: req.headers['user-agent'] || '',
      ip: getClientIp(req, cfg)
    }).ok;
    const hasOff = offToken && Boolean(adminAuth.verifyOfflineToken(offToken));
    return Boolean(hasSess || hasOff);
  };

  app.get('/api/v1/fragments/:id', fragmentLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!hasFragmentAuth(req)) {
      return res.status(401).json({ error: 'Sessão efêmera ausente ou expirada.' });
    }
    const id = String(req.params.id || '').trim();
    if (!useDist || !/^f-[a-f0-9]{8}$/.test(id)) {
      return res.status(404).end();
    }
    const fragPath = path.resolve(fragmentsRoot, `${id}.html`);
    if (!fragPath.startsWith(fragmentsRoot + path.sep) || !fs.existsSync(fragPath)) {
      return res.status(404).end();
    }
    return sendPrecompressedFile(req, res, fragPath, {
      contentType: 'text/html; charset=utf-8',
      cacheControl: 'no-store'
    });
  });

  app.get('/api/v1/fragments-pack', fragmentLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!hasFragmentAuth(req)) {
      return res.status(401).json({ error: 'Sessão efêmera ausente ou expirada.' });
    }
    const packPath = path.resolve(fragmentsRoot, 'pack.json');
    if (!useDist || !fs.existsSync(packPath)) {
      return res.status(404).end();
    }
    return sendPrecompressedFile(req, res, packPath, {
      contentType: 'application/json; charset=utf-8',
      cacheControl: 'no-store'
    });
  });

  // Manifesto privado de chunks lazy e fragmentos (apenas para SW de Admin autorizado offline)
  app.get('/api/v1/offline/fragments-manifest', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const offToken = String(req.headers['x-ps-offline-token'] || '').trim();
    if (!offToken || !adminAuth.verifyOfflineToken(offToken)) {
      return res.status(401).json({ error: 'Token offline administrativo inválido ou ausente.' });
    }
    if (!useDist) return res.json({ fragments: [], lazyAssets: [] });
    try {
      const m = JSON.parse(fs.readFileSync(path.join(distDir, 'build-manifest.json'), 'utf8'));
      return res.json({
        fragments: (m.fragments || []).map((id) => `/api/v1/fragments/${id}`),
        lazyAssets: Array.isArray(m.lazyAssets) ? m.lazyAssets : []
      });
    } catch {
      return res.json({ fragments: [], lazyAssets: [] });
    }
  });

  // ── Autenticação Admin (scrypt + cookie HttpOnly + CSRF) & Offline Restrito ─
  app.post('/api/v1/admin/login', adminLoginLimiter, adminAuth.handleLogin);
  app.post('/api/v1/admin/logout', adminAuth.requireAdmin, adminAuth.handleLogout);
  app.get('/api/v1/admin/me', adminAuth.handleMe);
  app.post('/api/v1/admin/offline/authorize', adminAuth.requireAdmin, adminAuth.handleAuthorizeOffline);
  app.post('/api/v1/admin/offline/revoke', adminAuth.requireAdmin, adminAuth.handleRevokeOffline);
  app.get('/api/v1/offline/status', adminAuth.handleOfflineStatus);

  // ── Telemetria First-Party LGPD (sendBeacon / fetch keepalive) ─────────────
  app.post(
    '/api/v1/telemetry',
    telemetryLimiter,
    express.text({ type: 'text/plain', limit: '32kb' }),
    async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!cfg.telemetryEnabled || req.headers['sec-gpc'] === '1' || req.headers['dnt'] === '1') {
        return res.status(204).end();
      }
      let payload = req.body;
      if (typeof payload === 'string') {
        try { payload = JSON.parse(payload); } catch { return res.status(400).json({ error: 'Payload de telemetria inválido.' }); }
      }
      const rawEvents = Array.isArray(payload?.events) ? payload.events : (payload?.type ? [payload] : []);
      const rows = sanitizeTelemetryEvents(rawEvents, {
        cfg,
        ip: getClientIp(req, cfg),
        userAgent: req.headers['user-agent'] || ''
      });
      if (!rows.length) return res.status(204).end();
      try {
        await telemetryStore.insertEvents(rows);
        setImmediate(() => { telemetryForwarder.forward(rows); });
        return res.status(202).json({ ok: true, accepted: rows.length });
      } catch {
        return res.status(500).json({ error: 'Falha ao registrar telemetria.' });
      }
    }
  );

  app.get('/api/v1/admin/telemetry/summary', adminAuth.requireAdmin, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const days = Math.max(1, Math.min(365, Number.parseInt(String(req.query.days || '30'), 10) || 30));
      const classCode = sanitizeClassCode(req.query.turma || req.query.classCode || '');
      const summary = await telemetryStore.getSummary({ days, classCode });
      return res.json(summary);
    } catch {
      return res.status(500).json({ error: 'Falha ao consultar resumo de telemetria.' });
    }
  });

  app.get('/api/v1/admin/telemetry/export', adminAuth.requireAdmin, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const format = String(req.query.format || 'json').trim().toLowerCase();
      const days = Math.max(1, Math.min(365, Number.parseInt(String(req.query.days || '30'), 10) || 30));
      const classCode = sanitizeClassCode(req.query.turma || req.query.classCode || '');
      const limit = Math.max(1, Math.min(20_000, Number.parseInt(String(req.query.limit || '5000'), 10) || 5000));
      const rows = await telemetryStore.exportRows({ days, classCode, limit });
      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="proteinsynthesis-telemetry.csv"');
        return res.send(formatTelemetryCsv(rows));
      }
      return res.json({ exportedAt: new Date().toISOString(), count: rows.length, items: rows });
    } catch {
      return res.status(500).json({ error: 'Falha ao exportar telemetria.' });
    }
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

  // Assets estáticos: em produção (useDist), serve bundles imutáveis pré-comprimidos e bloqueia código-fonte bruto
  const immutableStaticOpts = { dotfiles: 'ignore', index: false, etag: true, maxAge: '7d' };
  if (useDist) {
    const distBundlesDir = path.join(distDir, 'assets/b');
    app.use('/assets/b', bundleLimiter, createAntiHotlinkMiddleware(cfg));
    app.use('/assets/b', createPrecompressedStaticMiddleware(distBundlesDir, { immutable: true }));
    app.use('/assets/b', express.static(distBundlesDir, {
      dotfiles: 'ignore',
      index: false,
      etag: true,
      maxAge: '365d',
      immutable: true
    }));
    app.use('/assets/b', (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(404).end();
    });
    app.use('/assets/fonts', express.static(path.join(distDir, 'assets/fonts'), immutableStaticOpts));
    app.use('/assets/images', express.static(path.join(distDir, 'assets/images'), immutableStaticOpts));
    const distI18nDir = path.join(distDir, 'assets/i18n');
    app.use('/assets/i18n', createPrecompressedStaticMiddleware(distI18nDir, { maxAgeSec: 0 }));
    app.use('/assets/i18n', express.static(distI18nDir, {
      dotfiles: 'ignore',
      index: false,
      etag: true,
      setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); }
    }));
    const distLazyCssDir = path.join(distDir, 'assets/style/beta');
    const ALLOWED_DIST_LAZY_CSS = new Set([
      '/studios_core.css', '/studios.css', '/labs.css', '/labs_research.css',
      '/atlas_eval.css', '/eval_pedagogy.css', '/guides.css', '/three_view_mode.css'
    ]);
    app.use('/assets/style/beta', (req, res, next) => {
      if (ALLOWED_DIST_LAZY_CSS.has(req.path)) return next();
      return res.status(404).end();
    }, createPrecompressedStaticMiddleware(distLazyCssDir, { maxAgeSec: 3600 }), express.static(distLazyCssDir, {
      dotfiles: 'ignore',
      index: false,
      etag: true,
      maxAge: '1h'
    }));
    // Bloqueio explícito de fontes brutos da aplicação principal quando servindo dist/
    app.use(['/assets/js/beta', '/assets/js/shared', '/assets/js/vendor', '/assets/style/beta', '/assets/style/beta.css', '/assets/style/fonts.css'], (req, res) => {
      return res.status(404).end();
    });
    app.use('/assets', express.static(path.join(distDir, 'assets'), {
      dotfiles: 'ignore',
      index: false,
      etag: true,
      setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); }
    }));
  } else {
    app.use('/assets/fonts', express.static(path.join(__dirname, 'assets/fonts'), immutableStaticOpts));
    app.use('/assets/images', express.static(path.join(__dirname, 'assets/images'), immutableStaticOpts));
    app.use('/assets/i18n', express.static(path.join(__dirname, 'assets/i18n'), {
      dotfiles: 'ignore',
      index: false,
      etag: true,
      setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); }
    }));
    app.use('/assets', express.static(path.join(__dirname, 'assets'), {
      dotfiles: 'ignore',
      index: false,
      etag: true,
      setHeaders: (res) => { res.setHeader('Cache-Control', 'no-cache'); }
    }));
  }

  // Handler global de JSON malformado / erros inesperados
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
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
    sessionLimiter.stop();
    contentLimiter.stop();
    fragmentLimiter.stop();
    telemetryLimiter.stop();
    bundleLimiter.stop();
    adminLoginLimiter.stop();
    lmsExportLimiter.stop();
    adminAuth.stop();
    await telemetryStore.close();
    await analyzePool.shutdown();
  };

  return { app, analyzePool, adminAuth, state, cleanup };
}

export function startServer(cfg = env, { attachSignals = true } = {}) {
  const { app, adminAuth, state, cleanup } = createApp(cfg);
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

  return { server, app, adminAuth, state, cleanup, gracefulShutdown };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isEntrypoint) {
  startServer(env);
}
