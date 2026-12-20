import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnvConfig } from '../../src/server/env.js';
import { hashAdminPassword } from '../../src/server/admin_auth.js';
import { startServer } from '../../server.js';
import { runLoadTest } from '../../scripts/load_test.mjs';

const ROOT = process.cwd();

test('v135 — Painel /admin: zero CDNs, zero inline style/script, headers noindex/no-store e /src bloqueado', async () => {
  const adminHtml = fs.readFileSync(path.join(ROOT, 'src/admin/admin.html'), 'utf8');
  assert.equal((adminHtml.match(/\sstyle="/g) || []).length, 0, 'admin.html não deve ter estilos inline');
  assert.doesNotMatch(adminHtml, /(https?:\/\/)?(fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|cdnjs\.)/i, 'admin.html não deve referenciar CDNs');
  assert.doesNotMatch(adminHtml, /<script(?![^>]*\bsrc=)[^>]*>/i, 'admin.html não deve conter <script> inline');

  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    PORT: '0',
    HOST: '127.0.0.1',
    TELEMETRY_DRIVER: 'memory',
    ADMIN_PASSWORD_HASH: hashAdminPassword('AdminPanel#2026')
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const base = `http://127.0.0.1:${srv.server.address().port}`;

  try {
    for (const route of ['/admin', '/admin/admin.css', '/admin/admin.js']) {
      const res = await fetch(`${base}${route}`);
      assert.equal(res.status, 200, `${route} deve responder 200`);
      assert.match(res.headers.get('cache-control') || '', /no-store/i);
      assert.match(res.headers.get('x-robots-tag') || '', /noindex/i);
    }

    // Diretório interno /src continua bloqueado com 404
    assert.equal((await fetch(`${base}/src/admin/admin.html`)).status, 404);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }
});

test('v135 — Teste de carga concorrente (72 reqs simultâneas em /, /healthz, /analyze e /telemetry) com 0 erros 5xx', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'production',
    SERVE_DIST: 'true',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    RATE_GLOBAL_MAX: '50000',
    RATE_ANALYZE_MAX: '5000',
    RATE_TELEMETRY_MAX: '5000'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${srv.server.address().port}`;

  try {
    const report = await runLoadTest({ baseUrl, concurrency: 12, requestsPerWorker: 6 });
    assert.equal(report.totalRequests, 72);
    assert.equal(report.serverErrorCount, 0, 'Zero erros 5xx sob carga concorrente');
    assert.equal(report.networkErrorCount, 0, 'Zero erros de rede sob carga concorrente');
    assert.equal(report.okCount, 72, 'Todas as 72 requisições concorrentes devem responder 2xx');
    assert.ok(report.p95Ms < 2000, `p95 (${report.p95Ms}ms) deve permanecer < 2000ms`);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }
});
