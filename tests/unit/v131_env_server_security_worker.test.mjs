/**
 * tests/unit/v131_env_server_security_worker.test.mjs
 * Testes de regressão da v131 (Rodada 1 — Segurança, Escalabilidade & Env Centralizado):
 * - src/server/env.js: parseDotEnv, loadEnvConfig (defaults, clamp, auto-driver, redação de segredos)
 * - src/server/security.js: isBlockedProbePath, createRateLimiter (Retry-After + X-RateLimit-*), headers & 405
 * - src/server/analyze_pool.js: execução isolada em Worker Thread com paridade, fila máxima (503) e shutdown
 * - server.js: /healthz, /readyz, POST /api/v1/analyze via Worker Thread, bloqueio de /.env e /server.js
 * - Empacotamento portável: Dockerfile, .dockerignore, docker-compose.yml, .env.example e src/server/cluster.js
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseDotEnv, loadEnvConfig, getRedactedEnvSummary } from '../../src/server/env.js';
import { isBlockedProbePath, createRateLimiter } from '../../src/server/security.js';
import { createAnalyzePool } from '../../src/server/analyze_pool.js';
import { analyzeSequence } from '../../src/api/bioinformatics.js';
import { startServer } from '../../server.js';

const ROOT = process.cwd();

test('v131 — env.js centralizado: parseDotEnv, validação, clamp e redação de segredos', () => {
  const parsed = parseDotEnv([
    '# Comentário',
    'PORT=9090 # inline comment',
    'ALLOWED_HOSTS="app.example.com,www.example.com"',
    "SESSION_SECRET='super-secret-value'",
    'INVALID KEY=123'
  ].join('\n'));
  assert.equal(parsed.PORT, '9090');
  assert.equal(parsed.ALLOWED_HOSTS, 'app.example.com,www.example.com');
  assert.equal(parsed.SESSION_SECRET, 'super-secret-value');
  assert.equal(parsed['INVALID KEY'], undefined);

  const cfg = loadEnvConfig({
    NODE_ENV: 'production',
    PORT: '99999',
    WEB_CONCURRENCY: '99',
    DATABASE_URL: 'postgres://user:pass@db:5432/ps',
    SESSION_SECRET: 'top-secret-hex',
    ADMIN_PASSWORD_HASH: 'scrypt$salt$hash',
    ALLOWED_HOSTS: 'ProteinSynth.com, www.proteinsynth.com'
  });
  assert.equal(cfg.isProd, true);
  assert.equal(cfg.port, 65535);
  assert.ok(cfg.webConcurrency >= 1 && cfg.webConcurrency <= 8);
  assert.equal(cfg.telemetryDriver, 'postgres');
  assert.equal(cfg.enableHsts, true);
  assert.equal(cfg.allowedHosts.has('proteinsynth.com'), true);

  const summary = getRedactedEnvSummary(cfg);
  const summaryJson = JSON.stringify(summary);
  assert.ok(!summaryJson.includes('top-secret-hex'), 'Resumo não deve vazar SESSION_SECRET');
  assert.ok(!summaryJson.includes('scrypt$salt$hash'), 'Resumo não deve vazar ADMIN_PASSWORD_HASH');
  assert.ok(!summaryJson.includes('user:pass'), 'Resumo não deve vazar DATABASE_URL');
  assert.equal(summary.hasDatabaseUrl, true);
  assert.equal(summary.hasAdminAuth, true);
});

test('v131 — security.js: bloqueio de sondagens/dotfiles e rate-limiter com Retry-After', () => {
  for (const bad of ['/.env', '/.env.local', '/server.js', '/src/server/env.js', '/assets/js/app.js.map', '/../../etc/passwd', '/.git/config', '/wp-admin']) {
    assert.equal(isBlockedProbePath(bad), true, `Esperava bloqueio em ${bad}`);
  }
  for (const ok of ['/', '/beta', '/beta.html', '/assets/js/beta/app.js', '/api/v1/analyze', '/healthz', '/.well-known/security.txt']) {
    assert.equal(isBlockedProbePath(ok), false, `Não deveria bloquear ${ok}`);
  }

  const limiter = createRateLimiter({ windowMs: 60_000, maxReq: 2, maxKeys: 10 });
  const makeRes = () => {
    const hdrs = {};
    let statusCode = 200;
    let body = null;
    return {
      hdrs,
      get statusCode() { return statusCode; },
      get body() { return body; },
      setHeader(k, v) { hdrs[k] = v; },
      status(s) { statusCode = s; return this; },
      json(b) { body = b; return this; }
    };
  };
  let nextCalls = 0;
  const req = { ip: '10.0.0.1' };
  limiter(req, makeRes(), () => { nextCalls++; });
  limiter(req, makeRes(), () => { nextCalls++; });
  const res3 = makeRes();
  limiter(req, res3, () => { nextCalls++; });
  limiter.stop();

  assert.equal(nextCalls, 2);
  assert.equal(res3.statusCode, 429);
  assert.ok(Number(res3.hdrs['Retry-After']) >= 1, '429 deve enviar Retry-After');
  assert.equal(res3.hdrs['X-RateLimit-Limit'], '2');
  assert.equal(res3.hdrs['X-RateLimit-Remaining'], '0');
});

test('v131 — analyze_pool.js: Worker Thread isolado preserva paridade exata e shutdown limpo', async () => {
  const pool = createAnalyzePool({ timeoutMs: 2_000, maxQueue: 8 });
  try {
    const seq = 'TACGTAGACCTTGAACCCGGGATT';
    const expected = analyzeSequence(seq, { geneticCode: 'standard' });
    const actual = await pool.analyze(seq, { geneticCode: 'standard' });
    assert.deepEqual(actual, expected);
  } finally {
    await pool.shutdown();
  }
});

test('v131 — server.js HTTP end-to-end (/healthz, /readyz, /api/v1/analyze, bloqueios) e arquivos Docker portáveis', async () => {
  const testCfg = loadEnvConfig({ NODE_ENV: 'test', PORT: '0', HOST: '127.0.0.1' });
  const srv = startServer(testCfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const { port } = srv.server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const hRes = await fetch(`${base}/healthz`);
    assert.equal(hRes.status, 200);
    assert.equal(hRes.headers.get('x-permitted-cross-domain-policies'), 'none');

    const rRes = await fetch(`${base}/readyz`);
    assert.equal(rRes.status, 200);
    const rJson = await rRes.json();
    assert.equal(rJson.ok, true);
    assert.equal(rJson.status, 'ready');
    assert.equal(rJson.config, undefined, '/readyz público não deve expor config');

    const aRes = await fetch(`${base}/api/v1/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sequence: 'TACGTAGACCTTGAACCCGGGATT' })
    });
    assert.equal(aRes.status, 200);
    const aJson = await aRes.json();
    assert.equal(aJson.lengthNt, 24);

    // Bloqueio de sondagens e método não suportado
    assert.equal((await fetch(`${base}/.env`)).status, 404);
    assert.equal((await fetch(`${base}/server.js`)).status, 404);
    assert.equal((await fetch(`${base}/api/v1/health`, { method: 'DELETE' })).status, 405);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }

  for (const rel of ['Dockerfile', '.dockerignore', 'docker-compose.yml', '.env.example', 'src/server/cluster.js']) {
    assert.equal(fs.existsSync(path.join(ROOT, rel)), true, `Arquivo portável obrigatório ausente: ${rel}`);
  }
  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /USER appuser/, 'Dockerfile deve rodar com usuário não-root');
  assert.match(dockerfile, /HEALTHCHECK/, 'Dockerfile deve definir HEALTHCHECK');
});
