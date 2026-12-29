import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEnvConfig } from '../../src/server/env.js';
import { BETA_CSP, getClientIp, isRequestHttps, isBlockedProbePath } from '../../src/server/security.js';
import { hashAdminPassword, verifyAdminPasswordAsync } from '../../src/server/admin_auth.js';
import {
  issueQuizReviewToken,
  verifyQuizReviewToken,
  startEnemExam,
  gradeEnemExam
} from '../../src/api/content_vault.js';
import { startServer } from '../../server.js';

test('v188 C4-E3-01/04: getClientIp só confia em CF-Connecting-IP com TRUST_CF_HEADERS=true e BETA_CSP endurece style-src-elem', () => {
  const fakeReq = {
    ip: '198.51.100.10',
    secure: false,
    headers: { 'cf-connecting-ip': '10.0.0.99', 'x-forwarded-proto': 'https, http' }
  };

  assert.equal(getClientIp(fakeReq, { trustProxy: true, trustCfHeaders: false }), '198.51.100.10');
  assert.equal(getClientIp(fakeReq, { trustProxy: true, trustCfHeaders: true }), '10.0.0.99');
  assert.equal(getClientIp(fakeReq, { trustProxy: false, trustCfHeaders: true }), '198.51.100.10');

  assert.equal(isRequestHttps(fakeReq, { trustProxy: false }), false);
  assert.equal(isRequestHttps(fakeReq, { trustProxy: true }), true);

  assert.match(BETA_CSP, /style-src-elem 'self'/);
  assert.match(BETA_CSP, /style-src-attr 'unsafe-inline'/);
  assert.equal(isBlockedProbePath('/.env'), true);
  assert.equal(isBlockedProbePath('/src/server/env.js'), true);
});

test('v188 C4-E3-02/03: verifyAdminPasswordAsync, reviewToken vinculado a sid/TTL e expiração de simulado ENEM', async () => {
  const hash = hashAdminPassword('Admin#Hardened2026');
  assert.equal(await verifyAdminPasswordAsync('Admin#Hardened2026', hash), true);
  assert.equal(await verifyAdminPasswordAsync('WrongPassword', hash), false);
  assert.equal(await verifyAdminPasswordAsync('Any', 'malformed'), false);

  const now = 1_700_000_000_000;
  const tok = issueQuizReviewToken('secret-key', 'q_001', 'sid-A', 1800, now);
  assert.equal(verifyQuizReviewToken('secret-key', 'q_001', tok, 'sid-A', now + 10_000), true);
  assert.equal(verifyQuizReviewToken('secret-key', 'q_001', tok, 'sid-B', now + 10_000), false, 'reviewToken cross-session deve falhar');
  assert.equal(verifyQuizReviewToken('secret-key', 'q_001', tok, 'sid-A', now + 2_000_000), false, 'reviewToken expirado deve falhar');

  const exam = startEnemExam({ count: 5, sid: 'sid-enem' });
  const expiredGrade = gradeEnemExam({
    examId: exam.examId,
    answers: { 0: 0 },
    elapsedSec: 60,
    sid: 'sid-enem',
    nowMs: Date.now() + 25 * 60 * 60 * 1000
  });
  assert.equal(expiredGrade, null, 'simulado ENEM expirado deve retornar null');
});

test('v188 HTTP: /sitemap.xml sanitizado, OPTIONS 204 e /api/v1/content/lms/export cap 15 + 429 anon vs 50 admin', async () => {
  const adminHash = hashAdminPassword('Secret#Admin188');
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    PORT: '0',
    HOST: '127.0.0.1',
    TELEMETRY_DRIVER: 'memory',
    SESSION_SECRET: 'test-v188-secret-key',
    ADMIN_PASSWORD_HASH: adminHash,
    REQUIRE_BOOT_COOKIE: 'false',
    STRICT_POST_ORIGIN: 'false'
  });

  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const { port } = srv.server.address();
  const base = `http://127.0.0.1:${port}`;
  const ua = 'SecurityHardeningTest/1.0';

  try {
    // 1. OPTIONS responde 204 com Allow
    const optRes = await fetch(`${base}/api/v1/health`, { method: 'OPTIONS' });
    assert.equal(optRes.status, 204);
    assert.match(String(optRes.headers.get('allow') || ''), /OPTIONS/);

    // 2. /sitemap.xml e /robots.txt sanitizam Host/Proto maliciosos
    const smRes = await fetch(`${base}/sitemap.xml`, {
      headers: { 'x-forwarded-proto': 'javascript' }
    });
    assert.equal(smRes.status, 200);
    const smXml = await smRes.text();
    assert.doesNotMatch(smXml, /javascript:/i);
    assert.doesNotMatch(smXml, /<script/i);

    // 3. Emitir sessão efêmera anônima
    const tokRes = await fetch(`${base}/api/v1/session/token`, {
      method: 'POST',
      headers: { 'User-Agent': ua }
    });
    assert.equal(tokRes.status, 200);
    const { token } = await tokRes.json();

    // 4. LMS export anônimo: cap <= 15 e 4ª chamada retorna 429
    for (let i = 0; i < 3; i++) {
      const r = await fetch(`${base}/api/v1/content/lms/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': ua, 'X-PS-Session': token },
        body: JSON.stringify({ axis: 'mixed', count: 50, format: 'gift', seed: i })
      });
      assert.equal(r.status, 200);
      const data = await r.json();
      assert.ok(data.count <= 15, `visitante anônimo deve ter cap <= 15 (recebeu ${data.count})`);
    }
    const r4 = await fetch(`${base}/api/v1/content/lms/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua, 'X-PS-Session': token },
      body: JSON.stringify({ axis: 'mixed', count: 15, format: 'gift', seed: 4 })
    });
    assert.equal(r4.status, 429, '4ª exportação LMS anônima na janela de 15 min deve retornar 429');

    // 5. Admin autenticado consegue até 50 questões sem bloqueio do limiter anônimo
    const loginRes = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': ua },
      body: JSON.stringify({ password: 'Secret#Admin188' })
    });
    assert.equal(loginRes.status, 200);
    const adminCookie = String(loginRes.headers.get('set-cookie') || '').split(';')[0];
    const adminLms = await fetch(`${base}/api/v1/content/lms/export`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': ua,
        'X-PS-Session': token,
        Cookie: adminCookie
      },
      body: JSON.stringify({ axis: 'mixed', count: 50, format: 'gift', seed: 0 })
    });
    assert.equal(adminLms.status, 200);
    const adminData = await adminLms.json();
    assert.equal(adminData.count, 50, 'Admin autenticado deve manter teto de 50 questões');
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }
});
