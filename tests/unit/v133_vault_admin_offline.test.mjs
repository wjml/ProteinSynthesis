import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnvConfig } from '../../src/server/env.js';
import { issueEphemeralToken, verifyEphemeralToken } from '../../src/server/session.js';
import { hashAdminPassword, verifyAdminPassword } from '../../src/server/admin_auth.js';
import { startServer } from '../../server.js';

const ROOT = process.cwd();

test('v133 — session.js: emissão/verificação HMAC efêmera, anti-adulteração, anti-UA-replay e expiração', () => {
  const cfg = loadEnvConfig({ SESSION_SECRET: 'test-secret-v133-abcdef123456', SESSION_TOKEN_TTL_SEC: '120' });
  const now = 1_700_000_000_000;
  const issued = issueEphemeralToken(cfg, { userAgent: 'Mozilla/5.0 TestBrowser', nowMs: now });
  assert.ok(issued.token.includes('.'));

  const ok = verifyEphemeralToken(cfg, issued.token, { userAgent: 'Mozilla/5.0 TestBrowser', nowMs: now + 30_000 });
  assert.equal(ok.ok, true);
  assert.equal(ok.payload.sid, issued.sid);

  // Adulteração da assinatura
  const tampered = `${issued.token.slice(0, -2)}AA`;
  assert.equal(verifyEphemeralToken(cfg, tampered, { userAgent: 'Mozilla/5.0 TestBrowser', nowMs: now }).ok, false);

  // Replay por outro User-Agent (ex.: curl/python)
  const uaMismatch = verifyEphemeralToken(cfg, issued.token, { userAgent: 'python-requests/2.31', nowMs: now });
  assert.equal(uaMismatch.ok, false);
  assert.equal(uaMismatch.reason, 'ua_mismatch');

  // Expiração
  const expired = verifyEphemeralToken(cfg, issued.token, { userAgent: 'Mozilla/5.0 TestBrowser', nowMs: now + 180_000 });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'expired');
});

test('v133 — admin_auth.js: scrypt hash/verify em tempo constante e rejeição segura de hashes inválidos', () => {
  const hash = hashAdminPassword('SenhaSuperSecreta#2026');
  assert.match(hash, /^scrypt\$16384\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal(verifyAdminPassword('SenhaSuperSecreta#2026', hash), true);
  assert.equal(verifyAdminPassword('SenhaErrada#2026', hash), false);
  assert.equal(verifyAdminPassword('qualquer', ''), false);
  assert.equal(verifyAdminPassword('qualquer', 'scrypt$invalido'), false);
});

test('v133 — Cofre de conteúdo (/api/v1/content/*) exige sessão efêmera, oculta gabaritos e corrige no servidor', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'vault-secret-v133'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const { port } = srv.server.address();
  const base = `http://127.0.0.1:${port}`;
  const ua = 'ProteinSynthesis-Test-Agent/3.0';

  try {
    // Sem token efêmero -> 401
    assert.equal((await fetch(`${base}/api/v1/content/quiz`)).status, 401);
    assert.equal((await fetch(`${base}/api/v1/content/cases`)).status, 401);
    assert.equal((await fetch(`${base}/api/v1/content/bncc`)).status, 401);

    // Obter token efêmero
    const tokRes = await fetch(`${base}/api/v1/session/token`, {
      method: 'POST',
      headers: { 'User-Agent': ua }
    });
    assert.equal(tokRes.status, 200);
    const { token } = await tokRes.json();
    assert.ok(token);

    // Quiz paginado com cap máximo de 15 e ZERO gabarito/explicação expostos
    const qRes = await fetch(`${base}/api/v1/content/quiz?limit=50&cursor=0`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua }
    });
    assert.equal(qRes.status, 200);
    const qData = await qRes.json();
    assert.equal(qData.items.length, 15, 'Paginação do quiz deve travar no teto de 15 por chamada');
    assert.ok(qData.total >= 160);
    assert.equal(qData.nextCursor, 15);
    for (const item of qData.items) {
      assert.equal('correct' in item, false, 'Quiz do cofre nunca deve expor campo correct');
      assert.equal('ans' in item, false, 'Quiz do cofre nunca deve expor campo ans');
      assert.equal('exp' in item, false, 'Quiz do cofre nunca deve expor campo exp');
      assert.ok(Array.isArray(item.opts) && item.opts.length >= 2);
    }

    // Correção server-side do quiz
    const firstQ = qData.items[0];
    const checkRes = await fetch(`${base}/api/v1/content/quiz/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua },
      body: JSON.stringify({ id: firstQ.id, chosenText: firstQ.opts[0] })
    });
    assert.equal(checkRes.status, 200);
    const graded = await checkRes.json();
    assert.equal(graded.id, firstQ.id);
    assert.equal(typeof graded.isCorrect, 'boolean');
    assert.ok(graded.correctText && graded.explanation);

    // Casos clínicos sem ans/rationale + correção server-side
    const cRes = await fetch(`${base}/api/v1/content/cases`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua }
    });
    assert.equal(cRes.status, 200);
    const cData = await cRes.json();
    assert.ok(cData.items.length >= 6);
    for (const c of cData.items) {
      for (const s of c.steps) {
        assert.equal('ans' in s, false, 'Casos clínicos nunca devem expor ans');
        assert.equal('rationale' in s, false, 'Casos clínicos nunca devem expor rationale');
      }
    }

    const cCheck = await fetch(`${base}/api/v1/content/cases/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua },
      body: JSON.stringify({ caseId: 'case_hbs', stepIdx: 0, chosenIdx: 0 })
    });
    assert.equal(cCheck.status, 200);
    const cGraded = await cCheck.json();
    assert.equal(cGraded.isCorrect, true);
    assert.ok(cGraded.rationale.length > 20);

    // Roteiros BNCC
    const bRes = await fetch(`${base}/api/v1/content/bncc`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua }
    });
    assert.equal(bRes.status, 200);
    const bData = await bRes.json();
    assert.ok(bData.plans.length >= 7);
    assert.ok(bData.skills.EM13CNT201);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }
});

test('v133 — Admin auth (503 sem hash, lockout 429, HttpOnly/SameSite, CSRF 403, Offline authorize/revoke e logout) + sw.js gate', async () => {
  // 1. Sem ADMIN_PASSWORD_HASH -> 503
  const uncfg = loadEnvConfig({ NODE_ENV: 'test', PORT: '0', HOST: '127.0.0.1', ADMIN_PASSWORD_HASH: '' });
  const srv0 = startServer(uncfg, { attachSignals: false });
  await new Promise((resolve) => srv0.server.once('listening', resolve));
  const base0 = `http://127.0.0.1:${srv0.server.address().port}`;
  try {
    const res503 = await fetch(`${base0}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'any' })
    });
    assert.equal(res503.status, 503);
  } finally {
    await new Promise((resolve) => srv0.server.close(resolve));
    await srv0.cleanup();
  }

  // 2. Com ADMIN_PASSWORD_HASH configurado
  const adminPwd = 'AdminBioLab!2026';
  const adminHash = hashAdminPassword(adminPwd);
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'admin-secret-v133',
    ADMIN_PASSWORD_HASH: adminHash,
    RATE_ADMIN_LOGIN_MAX: '2',
    ADMIN_LOCKOUT_MS: '60000'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const base = `http://127.0.0.1:${srv.server.address().port}`;

  try {
    // Login válido primeiro (para testar sessão/CSRF/offline/logout)
    const okLogin = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPwd })
    });
    assert.equal(okLogin.status, 200);
    const setCookie = okLogin.headers.get('set-cookie') || '';
    assert.match(setCookie, /ps_admin_sid=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Strict/i);
    const cookieHeader = setCookie.split(';')[0];
    const { csrfToken } = await okLogin.json();
    assert.ok(csrfToken);

    // Sem CSRF -> 403
    const noCsrf = await fetch(`${base}/api/v1/admin/offline/authorize`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, 'Content-Type': 'application/json' }
    });
    assert.equal(noCsrf.status, 403);

    // Com CSRF -> autoriza token offline revogável
    const authOff = await fetch(`${base}/api/v1/admin/offline/authorize`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, 'X-PS-CSRF': csrfToken, 'Content-Type': 'application/json' }
    });
    assert.equal(authOff.status, 200);
    const { offlineToken } = await authOff.json();
    assert.ok(offlineToken);

    // Status offline autorizado = true
    const st1 = await (await fetch(`${base}/api/v1/offline/status`, {
      headers: { 'X-PS-Offline-Token': offlineToken }
    })).json();
    assert.equal(st1.authorized, true);

    // Revogação -> status offline volta para false
    const rev = await fetch(`${base}/api/v1/admin/offline/revoke`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, 'X-PS-CSRF': csrfToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(rev.status, 200);
    const st2 = await (await fetch(`${base}/api/v1/offline/status`, {
      headers: { 'X-PS-Offline-Token': offlineToken }
    })).json();
    assert.equal(st2.authorized, false);

    // Logout invalida o cookie mesmo se reenviado
    const lo = await fetch(`${base}/api/v1/admin/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, 'X-PS-CSRF': csrfToken }
    });
    assert.equal(lo.status, 200);
    const meAfter = await (await fetch(`${base}/api/v1/admin/me`, {
      headers: { Cookie: cookieHeader }
    })).json();
    assert.equal(meAfter.authenticated, false);

    // Brute-force lockout após RATE_ADMIN_LOGIN_MAX=2 tentativas inválidas
    const fail1 = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong1' })
    });
    assert.equal(fail1.status, 401);
    const fail2 = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'wrong2' })
    });
    assert.equal(fail2.status, 429);
    assert.ok(Number(fail2.headers.get('retry-after')) >= 1);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }

  // sw.js restringe cache offline via isOfflineAuthorized e SET_OFFLINE_AUTH
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /isOfflineAuthorized/);
  assert.match(sw, /SET_OFFLINE_AUTH/);
  assert.match(sw, /protein-synthesis-meta-v1[3-9]\d/);
});
