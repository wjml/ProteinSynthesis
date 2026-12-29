/**
 * tests/unit/v139_edge_session_revocations.test.mjs
 * Testes unitários e HTTP da Rodada 3 (v139):
 * - /readyz mínimo + /api/v1/admin/diagnostics protegido por Admin
 * - Cookie HttpOnly ps_boot + Sec-Fetch-Site + vínculo ipPrefix/uaHash em /api/v1/session/token
 * - Guarda de questão entregue na sessão em /api/v1/content/quiz/check + reviewToken HMAC Leitner
 * - Validação estrita de Origin/Referer em POST /api/v1/* + anti-hotlink e bundleLimiter em /assets/b/*
 * - Persistência real de auth_revocations em SQLite entre reinícios do servidor
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../../server.js';
import { loadEnvConfig } from '../../src/server/env.js';
import { hashAdminPassword } from '../../src/server/admin_auth.js';
import { issueEphemeralToken, verifyEphemeralToken, extractIpPrefix } from '../../src/server/session.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const DIST = path.join(ROOT, 'dist');

test('v139 — extractIpPrefix e vínculo ip_mismatch em verifyEphemeralToken', () => {
  const cfg = loadEnvConfig({ SESSION_SECRET: 'v139-ip-secret' });
  assert.equal(extractIpPrefix('::ffff:192.168.10.42'), extractIpPrefix('192.168.10.99'));
  assert.notEqual(extractIpPrefix('192.168.10.42'), extractIpPrefix('192.168.11.42'));

  const issued = issueEphemeralToken(cfg, { userAgent: 'UA/1', ip: '203.0.113.10' });
  assert.equal(verifyEphemeralToken(cfg, issued.token, { userAgent: 'UA/1', ip: '203.0.113.88' }).ok, true);
  const badIp = verifyEphemeralToken(cfg, issued.token, { userAgent: 'UA/1', ip: '198.51.100.10' });
  assert.equal(badIp.ok, false);
  assert.equal(badIp.reason, 'ip_mismatch');
});

test('v139 — /readyz mínimo, /admin/diagnostics, ps_boot, dealt-question + reviewToken, Origin/Referer e anti-hotlink /assets/b/*', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'build-manifest.json'), 'utf8'));
  const adminPwd = 'EdgeAdmin#2026!';
  const cfg = loadEnvConfig({
    NODE_ENV: 'production',
    SERVE_DIST: 'true',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v139-edge-secret',
    ADMIN_PASSWORD_HASH: hashAdminPassword(adminPwd),
    RATE_BUNDLE_MAX: '25'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const { port } = srv.server.address();
  const base = `http://127.0.0.1:${port}`;
  const ua = 'ProteinSynthesis-V139/3.0';

  try {
    // 1. /readyz mínimo (zero vazamento de config/worker/servingDist)
    const rRes = await fetch(`${base}/readyz`);
    assert.equal(rRes.status, 200);
    const rJson = await rRes.json();
    assert.deepEqual(rJson, { ok: true, status: 'ready' });

    // /api/v1/admin/diagnostics bloqueado para anônimo, 200 para Admin autenticado
    assert.equal((await fetch(`${base}/api/v1/admin/diagnostics`)).status, 401);
    const loginRes = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ password: adminPwd })
    });
    assert.equal(loginRes.status, 200);
    const adminCookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

    const diagRes = await fetch(`${base}/api/v1/admin/diagnostics`, { headers: { Cookie: adminCookie } });
    assert.equal(diagRes.status, 200);
    const diag = await diagRes.json();
    assert.equal(diag.servingDist, true);
    assert.equal(diag.config.requireBootCookie, true);
    assert.equal(diag.config.strictPostOrigin, true);

    // 2. ps_boot obrigatório em produção + Sec-Fetch-Site bloqueando cross-site
    const noBoot = await fetch(`${base}/api/v1/session/token`, { method: 'POST', headers: { 'User-Agent': ua } });
    assert.equal(noBoot.status, 403);

    const rootRes = await fetch(`${base}/`, { headers: { 'User-Agent': ua } });
    assert.equal(rootRes.status, 200);
    const rawBoot = rootRes.headers.get('set-cookie') || '';
    assert.match(rawBoot, /ps_boot=.*HttpOnly.*SameSite=Strict/i);
    const bootCookie = rawBoot.split(';')[0];

    const crossSiteTok = await fetch(`${base}/api/v1/session/token`, {
      method: 'POST',
      headers: { 'User-Agent': ua, Cookie: bootCookie, 'Sec-Fetch-Site': 'cross-site' }
    });
    assert.equal(crossSiteTok.status, 403);

    const tokRes = await fetch(`${base}/api/v1/session/token`, {
      method: 'POST',
      headers: { 'User-Agent': ua, Cookie: bootCookie, 'Sec-Fetch-Site': 'same-origin', Origin: base }
    });
    assert.equal(tokRes.status, 200);
    const { token } = await tokRes.json();

    // 3. Guarda de questão entregue na sessão em /quiz/check + reviewToken em nova sessão
    const blindCheck = await fetch(`${base}/api/v1/content/quiz/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua, Origin: base },
      body: JSON.stringify({ id: 'q_099', chosenText: 'qualquer' })
    });
    assert.equal(blindCheck.status, 403, 'Questão não entregue na sessão deve retornar 403');

    const qRes = await fetch(`${base}/api/v1/content/quiz?limit=3`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua }
    });
    const qData = await qRes.json();
    const dealtQ = qData.items[0];
    // Errar propositalmente para obter reviewToken HMAC
    const wrongCheck = await fetch(`${base}/api/v1/content/quiz/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua, Origin: base },
      body: JSON.stringify({ id: dealtQ.id, chosenText: '__RESPOSTA_ERRADA__' })
    });
    assert.equal(wrongCheck.status, 200);
    const wrongBody = await wrongCheck.json();
    assert.equal(wrongBody.isCorrect, false);
    assert.ok(wrongBody.reviewToken, 'Resposta incorreta deve emitir reviewToken para Leitner');

    // Nova sessão (outro sid) NÃO pode reutilizar reviewToken cross-session (C4-E3-03 -> 403),
    // enquanto a mesma sessão original consegue revisar com sucesso (200)
    const tokRes2 = await fetch(`${base}/api/v1/session/token`, {
      method: 'POST',
      headers: { 'User-Agent': ua, Cookie: bootCookie, Origin: base }
    });
    const { token: token2 } = await tokRes2.json();
    const crossSessionReview = await fetch(`${base}/api/v1/content/quiz/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-Session': token2, 'User-Agent': ua, Origin: base },
      body: JSON.stringify({ id: dealtQ.id, chosenText: wrongBody.correctText, reviewToken: wrongBody.reviewToken })
    });
    assert.equal(crossSessionReview.status, 403, 'reviewToken não pode ser reutilizado em outra sessão');
    const reviewCheck = await fetch(`${base}/api/v1/content/quiz/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua, Origin: base },
      body: JSON.stringify({ id: dealtQ.id, chosenText: wrongBody.correctText, reviewToken: wrongBody.reviewToken })
    });
    assert.equal(reviewCheck.status, 200);
    assert.equal((await reviewCheck.json()).isCorrect, true);

    // 4. Validação estrita de Origin/Referer em POST /api/v1/*
    const evilPost = await fetch(`${base}/api/v1/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ sequence: 'ATGCGATAA' })
    });
    assert.equal(evilPost.status, 403);

    // 5. Anti-hotlink em /assets/b/*
    const bundleUrl = `${base}/assets/b/${manifest.entry.appJs}`;
    assert.equal((await fetch(bundleUrl, { headers: { Referer: 'https://scraper.example/clone' } })).status, 403);
    assert.equal((await fetch(bundleUrl, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
    assert.equal((await fetch(bundleUrl, { headers: { Referer: `${base}/`, 'Sec-Fetch-Site': 'same-origin' } })).status, 200);
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});

test('v139 — Tabela auth_revocations persiste logout Admin e revogação offline em SQLite entre reinícios', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-v139-rev-'));
  const sqlitePath = path.join(tmpDir, 'revocations.db');
  const adminPwd = 'PersistAdmin#2026!';
  const sharedEnv = {
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'sqlite',
    SQLITE_PATH: sqlitePath,
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v139-persist-secret',
    ADMIN_PASSWORD_HASH: hashAdminPassword(adminPwd)
  };

  let adminCookie = '';
  let offlineToken = '';

  // Instância 1: login, gera offlineToken, revoga ambos (offline + logout) e encerra servidor
  const srv1 = startServer(loadEnvConfig(sharedEnv), { attachSignals: false });
  await new Promise((r) => srv1.server.once('listening', r));
  await srv1.adminAuth.ready();
  const base1 = `http://127.0.0.1:${srv1.server.address().port}`;
  try {
    const loginRes = await fetch(`${base1}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPwd })
    });
    assert.equal(loginRes.status, 200);
    adminCookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
    const { csrfToken } = await loginRes.json();

    const authOff = await fetch(`${base1}/api/v1/admin/offline/authorize`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'X-PS-CSRF': csrfToken, 'Content-Type': 'application/json' }
    });
    assert.equal(authOff.status, 200);
    const offBody = await authOff.json();
    offlineToken = offBody.offlineToken;

    const revOff = await fetch(`${base1}/api/v1/admin/offline/revoke`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'X-PS-CSRF': csrfToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jti: offBody.jti })
    });
    assert.equal(revOff.status, 200);

    const logoutRes = await fetch(`${base1}/api/v1/admin/logout`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'X-PS-CSRF': csrfToken, 'Content-Type': 'application/json' }
    });
    assert.equal(logoutRes.status, 200);
  } finally {
    await new Promise((r) => srv1.server.close(r));
    await srv1.cleanup();
  }

  // Instância 2 (novo processo/servidor apontando para o mesmo SQLite): ambos devem seguir revogados!
  const srv2 = startServer(loadEnvConfig(sharedEnv), { attachSignals: false });
  await new Promise((r) => srv2.server.once('listening', r));
  await srv2.adminAuth.ready();
  const base2 = `http://127.0.0.1:${srv2.server.address().port}`;
  try {
    const meRes = await fetch(`${base2}/api/v1/admin/me`, {
      headers: { Cookie: adminCookie, 'X-PS-Offline-Token': offlineToken }
    });
    assert.equal(meRes.status, 200);
    const me = await meRes.json();
    assert.equal(me.authenticated, false, 'Cookie Admin revogado deve continuar inválido após reinício');
    assert.equal(me.offlineAuthorized, false, 'Token offline revogado deve continuar inválido após reinício');
  } finally {
    await new Promise((r) => srv2.server.close(r));
    await srv2.cleanup();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
