import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadEnvConfig } from '../../src/server/env.js';
import { hashAdminPassword } from '../../src/server/admin_auth.js';
import {
  computeDailyVisitorHash,
  sanitizeTelemetryEvents,
  createTelemetryStore,
  formatTelemetryCsv
} from '../../src/telemetry/store.js';
import { createTelemetryForwarder } from '../../src/telemetry/forwarder.js';
import { startServer } from '../../server.js';

test('v134 — LGPD: hash diário rotativo anônimo (sem IP bruto) e sanitização estrita de eventos', () => {
  const h1 = computeDailyVisitorHash('sec-v134', { ip: '189.44.12.9', userAgent: 'Mozilla/5.0 Chrome', day: '2026-12-20' });
  const h1Repeat = computeDailyVisitorHash('sec-v134', { ip: '189.44.12.9', userAgent: 'Mozilla/5.0 Chrome', day: '2026-12-20' });
  const hNextDay = computeDailyVisitorHash('sec-v134', { ip: '189.44.12.9', userAgent: 'Mozilla/5.0 Chrome', day: '2026-12-21' });

  assert.equal(h1, h1Repeat, 'Hash deve ser determinístico no mesmo dia UTC');
  assert.notEqual(h1, hNextDay, 'Hash deve rotacionar diariamente (LGPD)');
  assert.ok(!h1.includes('189.44'), 'Hash nunca deve conter IP bruto');

  const cfg = loadEnvConfig({ SESSION_SECRET: 'sec-v134', TELEMETRY_MAX_BATCH: '5' });
  const rows = sanitizeTelemetryEvents([
    { type: 'invalid_event_xyz', target: 'foo' },
    { type: 'lab_view', mode: 'workbench', target: 'crispr', layer: 'advanced', classCode: 'bio-3a!!', durationMs: 9_999_999, meta: { ok: true } },
    { type: 'studio_open', mode: 'workbench', target: 'replication', durationMs: -50 }
  ], { cfg, ip: '200.1.2.3', userAgent: 'Mozilla/5.0 Mobile iPhone' });

  assert.equal(rows.length, 2, 'Eventos fora da allowlist devem ser descartados');
  assert.equal(rows[0].classCode, 'BIO-3A');
  assert.equal(rows[0].durationMs, 3_600_000, 'durationMs deve sofrer clamp superior');
  assert.equal(rows[0].device, 'mobile');
  assert.equal(rows[1].durationMs, 0, 'durationMs negativo deve sofrer clamp em 0');
});

test('v134 — Store nativo node:sqlite (WAL) e paridade com driver memory + CSV anti-injeção', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-tel-v134-'));
  const dbFile = path.join(tmpDir, 'telemetry.db');
  const cfgSqlite = loadEnvConfig({ TELEMETRY_DRIVER: 'sqlite', SQLITE_PATH: dbFile, SESSION_SECRET: 'sql-sec' });
  const cfgMem = loadEnvConfig({ TELEMETRY_DRIVER: 'memory', SESSION_SECRET: 'sql-sec' });

  const sqliteStore = createTelemetryStore(cfgSqlite);
  const memStore = createTelemetryStore(cfgMem);

  const now = Date.now();
  const batch = sanitizeTelemetryEvents([
    { type: 'session_start', sessionId: 's1', mode: 'workbench', target: 'boot', layer: 'intermediate', classCode: 'BIO-101' },
    { type: 'lab_view', sessionId: 's1', mode: 'workbench', target: 'molecular', layer: 'intermediate', classCode: 'BIO-101' },
    { type: 'studio_open', sessionId: 's1', mode: 'workbench', target: 'replication', layer: 'intermediate', classCode: 'BIO-101', durationMs: 45_000 },
    { type: 'atlas_chapter', sessionId: 's1', mode: 'atlas', target: 'dogma', layer: 'intermediate', classCode: 'BIO-101' },
    { type: 'eval_tab', sessionId: 's1', mode: 'evaluation', target: 'enem', layer: 'intermediate', classCode: 'BIO-101' },
    { type: 'export_action', sessionId: 's1', mode: 'evaluation', target: 'docente-export-csv-btn', classCode: 'BIO-101', meta: { formula: '=CMD|calc' } }
  ], { cfg: cfgSqlite, ip: '10.0.0.5', userAgent: 'Mozilla/5.0 Desktop', nowMs: now });

  try {
    await sqliteStore.insertEvents(batch);
    await memStore.insertEvents(batch);

    const sumSql = await sqliteStore.getSummary({ days: 30, classCode: 'BIO-101' });
    const sumMem = await memStore.getSummary({ days: 30, classCode: 'BIO-101' });

    assert.equal(sumSql.driver, 'sqlite');
    assert.equal(sumSql.kpis.totalEvents, 6);
    assert.equal(sumSql.kpis.uniqueVisitors, 1);
    assert.equal(sumSql.kpis.totalSessions, 1);
    assert.equal(sumSql.kpis.avgActiveSec, 45);
    assert.equal(sumSql.funnel.landed, 1);
    assert.equal(sumSql.funnel.openedStudio, 1);
    assert.equal(sumSql.funnel.visitedAtlas, 1);
    assert.equal(sumSql.funnel.triedEval, 1);
    assert.equal(sumSql.funnel.completedExport, 1);
    assert.deepEqual(sumSql.kpis, sumMem.kpis);
    assert.deepEqual(sumSql.funnel, sumMem.funnel);

    const exported = await sqliteStore.exportRows({ days: 30, classCode: 'BIO-101' });
    assert.equal(exported.length, 6);
    const csv = formatTelemetryCsv([{ ...exported[0], target: '=SUM(A1:A2)' }]);
    assert.ok(csv.includes("'=SUM(A1:A2)"), 'CSV deve neutralizar fórmulas (=,+,-,@)');
  } finally {
    await sqliteStore.close();
    await memStore.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v134 — Forwarder server-side opcional (PostHog e Umami) com fetch mockado', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return { ok: true, status: 200 };
  };
  const cfg = loadEnvConfig({
    POSTHOG_API_KEY: 'phc_test_key',
    POSTHOG_HOST: 'https://posthog.local',
    UMAMI_API_URL: 'https://umami.local',
    UMAMI_WEBSITE_ID: 'site-uuid-123'
  });
  const fwd = createTelemetryForwarder(cfg, { fetchImpl: fakeFetch });
  assert.equal(fwd.hasPosthog, true);
  assert.equal(fwd.hasUmami, true);

  await fwd.forward([
    { ts: Date.now(), visitorHash: 'abc123', eventType: 'studio_open', mode: 'workbench', target: 'ribosome', layer: 'advanced', classCode: 'GEN2', durationMs: 5000, device: 'desktop' }
  ]);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://posthog.local/batch/');
  assert.equal(calls[0].body.api_key, 'phc_test_key');
  assert.equal(calls[1].url, 'https://umami.local/api/send');
  assert.equal(calls[1].body.payload.website, 'site-uuid-123');
});

test('v134 — HTTP /api/v1/telemetry (GPC/DNT 204, JSON + sendBeacon text/plain 202) e /api/v1/admin/telemetry/*', async () => {
  const adminPwd = 'AdminTelemetry!2026';
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    PORT: '0',
    HOST: '127.0.0.1',
    TELEMETRY_DRIVER: 'memory',
    SESSION_SECRET: 'tel-http-secret',
    ADMIN_PASSWORD_HASH: hashAdminPassword(adminPwd)
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const base = `http://127.0.0.1:${srv.server.address().port}`;

  try {
    // 1. Respeita Sec-GPC: 1 e DNT: 1 sem gravar nada (204)
    const gpcRes = await fetch(`${base}/api/v1/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Sec-GPC': '1' },
      body: JSON.stringify({ events: [{ type: 'session_start', target: 'boot' }] })
    });
    assert.equal(gpcRes.status, 204);

    const dntRes = await fetch(`${base}/api/v1/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', DNT: '1' },
      body: JSON.stringify({ events: [{ type: 'session_start', target: 'boot' }] })
    });
    assert.equal(dntRes.status, 204);

    // 2. Aceita JSON e text/plain (sendBeacon)
    const okJson = await fetch(`${base}/api/v1/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          { type: 'session_start', sessionId: 'tab1', mode: 'workbench', target: 'boot', classCode: 'TURMA-A' },
          { type: 'studio_open', sessionId: 'tab1', mode: 'workbench', target: 'transcription', classCode: 'TURMA-A', durationMs: 12000 }
        ]
      })
    });
    assert.equal(okJson.status, 202);
    assert.equal((await okJson.json()).accepted, 2);

    const okBeacon = await fetch(`${base}/api/v1/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ events: [{ type: 'atlas_chapter', sessionId: 'tab1', mode: 'atlas', target: 'crispr', classCode: 'TURMA-A' }] })
    });
    assert.equal(okBeacon.status, 202);

    // 3. Endpoints Admin de telemetria bloqueiam sem login (401)
    assert.equal((await fetch(`${base}/api/v1/admin/telemetry/summary`)).status, 401);
    assert.equal((await fetch(`${base}/api/v1/admin/telemetry/export?format=csv`)).status, 401);

    // 4. Com login Admin -> summary e export CSV funcionam
    const loginRes = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPwd })
    });
    assert.equal(loginRes.status, 200);
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];

    const sumRes = await fetch(`${base}/api/v1/admin/telemetry/summary?days=30&turma=TURMA-A`, {
      headers: { Cookie: cookie }
    });
    assert.equal(sumRes.status, 200);
    const summary = await sumRes.json();
    assert.equal(summary.kpis.totalEvents, 3, 'Apenas os 3 eventos não-GPC/DNT devem constar');
    assert.equal(summary.byStudio[0]?.key, 'transcription');
    assert.equal(summary.byAtlasChapter[0]?.key, 'crispr');

    const csvRes = await fetch(`${base}/api/v1/admin/telemetry/export?format=csv&days=30&turma=TURMA-A`, {
      headers: { Cookie: cookie }
    });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type') || '', /text\/csv/i);
    const csvText = await csvRes.text();
    assert.match(csvText, /TURMA-A/);
    assert.match(csvText, /transcription/);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }
});
