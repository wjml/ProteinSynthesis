/**
 * tests/unit/v159_render_fragment_resilience.test.mjs
 * Validação da resiliência Render/Cloudflare, endpoint /api/v1/fragments-pack,
 * /api/v1/session/boot, timeouts/backoff no cliente e desacoplamento de promises.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';

import { createApp } from '../../server.js';
import { loadEnvConfig } from '../../src/server/env.js';
import { getClientIp } from '../../src/server/security.js';
import { prefetchFragmentPack } from '../../assets/js/beta/core/dom_shelf.js';

const ROOT = path.resolve(process.cwd());
const DIST = path.join(ROOT, 'dist');

test('v159 infra: render.yaml e Dockerfile configuram TRUST_PROXY=2, SESSION_BIND_IP=false e keepAlive 120s', () => {
  const renderYaml = fs.readFileSync(path.join(ROOT, 'render.yaml'), 'utf8');
  assert.match(renderYaml, /key:\s*TRUST_PROXY[\r\n]+\s*value:\s*"2"/);
  assert.match(renderYaml, /key:\s*SESSION_BIND_IP[\r\n]+\s*value:\s*"false"/);
  assert.match(renderYaml, /key:\s*KEEP_ALIVE_TIMEOUT_MS[\r\n]+\s*value:\s*"120000"/);
  assert.match(renderYaml, /key:\s*HEADERS_TIMEOUT_MS[\r\n]+\s*value:\s*"121000"/);

  const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /TRUST_PROXY=2/);
  assert.match(dockerfile, /SESSION_BIND_IP=false/);
  assert.match(dockerfile, /KEEP_ALIVE_TIMEOUT_MS=120000/);
  assert.match(dockerfile, /HEADERS_TIMEOUT_MS=121000/);

  const cfg = loadEnvConfig({});
  assert.equal(cfg.keepAliveTimeoutMs, 120_000);
  assert.equal(cfg.headersTimeoutMs, 121_000);
  assert.ok(cfg.rateFragmentMax >= 600);
  assert.ok(cfg.rateBundleMax >= 600);
});

test('v159 proxy IP: getClientIp prioriza cf-connecting-ip/true-client-ip com trustProxy+trustCfHeaders e bloqueia spoofing sem trustCfHeaders', () => {
  const req = {
    ip: '172.70.10.5',
    headers: { 'cf-connecting-ip': '198.51.100.42', 'true-client-ip': '203.0.113.9' }
  };
  assert.equal(getClientIp(req, { trustProxy: 2, trustCfHeaders: true }), '198.51.100.42');
  assert.equal(getClientIp({ ip: '172.70.10.5', headers: { 'true-client-ip': '203.0.113.9' } }, { trustProxy: true, trustCfHeaders: true }), '203.0.113.9');
  assert.equal(getClientIp(req, { trustProxy: 2, trustCfHeaders: false }), '172.70.10.5');
  assert.equal(getClientIp(req, { trustProxy: false }), '172.70.10.5');
});

test('v159 build pack: dist/fragments/pack.json e .br existem com 17 fragmentos e < 50 KB .br', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'build-manifest.json'), 'utf8'));
  const packPath = path.join(DIST, 'fragments', 'pack.json');
  const packBrPath = `${packPath}.br`;
  assert.ok(fs.existsSync(packPath), 'dist/fragments/pack.json deve existir');
  assert.ok(fs.existsSync(packBrPath), 'dist/fragments/pack.json.br deve existir');

  const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
  const keys = Object.keys(pack.fragments || {});
  assert.equal(keys.length, 17);
  for (const fid of manifest.fragments) {
    assert.equal(typeof pack.fragments[fid], 'string', `Fragmento ${fid} deve constar no pack.json`);
    assert.ok(pack.fragments[fid].length > 50);
  }
  const brSize = fs.statSync(packBrPath).size;
  assert.ok(brSize < 50 * 1024, `pack.json.br deve ser < 50 KB (atual: ${(brSize / 1024).toFixed(1)} KB)`);
});

test('v159 HTTP: /api/v1/session/boot, /api/v1/fragments-pack (401/200) e Accept-Ranges desativado em .br', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'true',
    REQUIRE_BOOT_COOKIE: 'true',
    TELEMETRY_DRIVER: 'memory',
    SESSION_SECRET: 'v159-test-secret'
  });
  const { app, cleanup } = createApp(cfg);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const requestRaw = (method, reqPath, headers = {}) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: reqPath, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });

  try {
    // 1. /api/v1/fragments-pack bloqueado sem sessão
    const unauth = await requestRaw('GET', '/api/v1/fragments-pack');
    assert.equal(unauth.status, 401);

    // 2. /api/v1/session/boot emite ps_boot (204) e aceita Sec-Fetch-Site: none
    const bootRes = await requestRaw('GET', '/api/v1/session/boot', {
      'user-agent': 'PS-Test/159',
      'sec-fetch-site': 'none'
    });
    assert.equal(bootRes.status, 204);
    const setCookies = Array.isArray(bootRes.headers['set-cookie']) ? bootRes.headers['set-cookie'] : [bootRes.headers['set-cookie']];
    const bootCookie = String(setCookies.find((c) => String(c).startsWith('ps_boot=')) || '').split(';')[0];
    assert.match(bootCookie, /^ps_boot=/);

    // 3. /api/v1/session/token aceita ps_boot + Sec-Fetch-Site: none
    const tokRes = await requestRaw('POST', '/api/v1/session/token', {
      'user-agent': 'PS-Test/159',
      'sec-fetch-site': 'none',
      cookie: bootCookie
    });
    assert.equal(tokRes.status, 200);
    const { token } = JSON.parse(tokRes.body.toString('utf8'));
    assert.ok(token);

    // 4. /api/v1/fragments-pack entrega os 17 fragmentos em .br e ignora Range (200, não 206)
    const packRes = await requestRaw('GET', '/api/v1/fragments-pack', {
      'user-agent': 'PS-Test/159',
      'x-ps-session': token,
      'accept-encoding': 'br',
      range: 'bytes=0-100'
    });
    assert.equal(packRes.status, 200, 'Range em arquivo pré-comprimido .br deve retornar 200 (acceptRanges: false)');
    assert.equal(packRes.headers['content-encoding'], 'br');
    assert.equal(packRes.headers['cache-control'], 'no-store');
    const decoded = JSON.parse(zlib.brotliDecompressSync(packRes.body).toString('utf8'));
    assert.equal(Object.keys(decoded.fragments).length, 17);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await cleanup();
  }
});

test('v159 frontend: backoff 429/524, AbortController, prefetchFragmentPack e promises desacopladas', () => {
  assert.equal(typeof prefetchFragmentPack, 'function');

  const sessSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/session_client.js'), 'utf8');
  assert.match(sessSrc, /new AbortController/);
  assert.match(sessSrc, /429/);
  assert.match(sessSrc, /524/);
  assert.match(sessSrc, /\/api\/v1\/session\/boot/);

  const shelfSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/dom_shelf.js'), 'utf8');
  assert.match(shelfSrc, /export function prefetchFragmentPack/);
  assert.match(shelfSrc, /\/api\/v1\/fragments-pack/);

  const appSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/app.js'), 'utf8');
  assert.doesNotMatch(appSrc, /researchMountPromise\s*\|\|=\s*Promise\.all\(\[hydrateP/);
  assert.doesNotMatch(appSrc, /advGenMountPromise\s*\|\|=\s*Promise\.all\(\[hydrateP/);
  assert.match(appSrc, /prefetchFragmentPack\(\)/);

  const guidesSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/guides_hub.js'), 'utf8');
  assert.match(guidesSrc, /\.catch\(\(err\) => \{ mountPromise = null; throw err; \}\)/);

  const settingsSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/settings_modal.js'), 'utf8');
  assert.match(settingsSrc, /\.catch\(\(err\) => \{ mountPromise = null; throw err; \}\)/);
});
