import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { minifyHtmlSafe } from '../../scripts/build_prod.mjs';
import { loadEnvConfig } from '../../src/server/env.js';
import { hashAdminPassword } from '../../src/server/admin_auth.js';
import { startServer } from '../../server.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function rawGet(url, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get(url, { headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
}

test('v137 — minifyHtmlSafe remove comentários, colapsa blocos, preserva <textarea> e espaços entre inline tags', () => {
  const sample = `
    <!-- Comentário secreto -->
    <div>
      <span>Icon</span>\n  <span>Texto</span>
      <textarea id="t">Linha 1\n  Linha 2</textarea>
    </div>
  `;
  const min = minifyHtmlSafe(sample);
  assert.ok(!min.includes('<!--'), 'Comentários devem ser removidos');
  assert.ok(min.includes('<span>Icon</span> <span>Texto</span>'), 'Espaço entre tags inline deve ser preservado (WCAG AA)');
  assert.ok(min.includes('<textarea id="t">Linha 1\n  Linha 2</textarea>'), 'Quebras dentro de <textarea> devem ser preservadas');
});

test('v137 — dist/beta.html minificado com 17 fragmentos extraídos, dist/sw.js ofuscado sem lista de chunks e 3-tiers', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'build-manifest.json'), 'utf8'));
  assert.equal(manifest.fragments.length, 17, 'Todos os 17 <template data-lazy-tpl> devem ser extraídos');
  assert.ok(manifest.tierCounts.H > 0, 'Deve classificar renderers SVG 60fps no Tier H');
  assert.ok(manifest.tierCounts.S > 0, 'Deve classificar módulos sensíveis no Tier S');
  assert.match(manifest.watermarkHex, /^[a-f0-9]{16}$/, 'Build deve gerar marca d água HMAC de 16 hex');

  const distHtml = fs.readFileSync(path.join(DIST, 'beta.html'), 'utf8');
  assert.ok(distHtml.length < 65_000, `dist/beta.html deve ser < 65 KB (atual: ${distHtml.length} B)`);
  assert.ok(!distHtml.includes('<!--'), 'dist/beta.html não deve conter comentários HTML');
  const markers = distHtml.match(/<template data-lazy-tpl="f-[a-f0-9]{8}"><\/template>/g) || [];
  assert.equal(markers.length, 17, 'dist/beta.html deve conter os 17 marcadores vazios de fragmentos');

  for (const fid of manifest.fragments) {
    const p = path.join(DIST, 'fragments', `${fid}.html`);
    assert.equal(fs.existsSync(p), true);
    assert.equal(fs.existsSync(`${p}.br`), true);
  }

  // dist/sw.js não expõe lista pública de c-*.js e passa validação sintática
  const distSw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  for (const chunk of manifest.chunks.slice(0, 5)) {
    assert.ok(!distSw.includes(chunk), `dist/sw.js não deve expor o nome do chunk lazy ${chunk}`);
  }
  execFileSync(process.execPath, ['--check', path.join(DIST, 'sw.js')], { stdio: 'pipe' });

  // sw.js fonte valida /api/v1/offline/status no servidor (fecha bypass via DevTools postMessage)
  const srcSw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(srcSw, /\/api\/v1\/offline\/status/, 'sw.js deve validar token offline diretamente no servidor');
  assert.match(srcSw, /\/api\/v1\/offline\/fragments-manifest/, 'sw.js deve buscar manifesto privado de fragmentos quando autorizado');
});

test('v137 — HTTP SERVE_DIST: / pré-comprimido .br, /api/v1/fragments/:id protegido e manifesto offline Admin-only', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'build-manifest.json'), 'utf8'));
  const firstFrag = manifest.fragments[0];
  const adminPwd = 'AdminV137!Test';
  const cfg = loadEnvConfig({
    NODE_ENV: 'production',
    SERVE_DIST: 'true',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v137-sec',
    ADMIN_PASSWORD_HASH: hashAdminPassword(adminPwd)
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  const ua = 'ProteinSynthesis-V137-Agent/3.0';

  try {
    // 1. Raiz / servida diretamente de dist/beta.html.br (< 15 KB no fio!) e emite cookie ps_boot
    const rootBr = await rawGet(`${base}/`, { 'Accept-Encoding': 'br', 'User-Agent': ua });
    assert.equal(rootBr.status, 200);
    assert.equal(rootBr.headers['content-encoding'], 'br');
    assert.ok(rootBr.body.length < 15_000, `beta.html.br no fio deve ser < 15 KB (atual: ${rootBr.body.length} B)`);
    const decodedHtml = zlib.brotliDecompressSync(rootBr.body).toString('utf8');
    assert.ok(decodedHtml.includes(`data-lazy-tpl="${firstFrag}"`));
    const bootSetCookie = Array.isArray(rootBr.headers['set-cookie'])
      ? rootBr.headers['set-cookie'][0]
      : (rootBr.headers['set-cookie'] || '');
    const bootCookie = String(bootSetCookie).split(';')[0];
    assert.match(bootCookie, /^ps_boot=/, 'GET / deve emitir cookie HttpOnly ps_boot');

    // 2. /api/v1/fragments/:id exige sessão efêmera (401 sem token)
    assert.equal((await fetch(`${base}/api/v1/fragments/${firstFrag}`)).status, 401);

    // 3. Com cookie ps_boot + sessão efêmera válida -> 200 com HTML minificado do fragmento
    const tokRes = await fetch(`${base}/api/v1/session/token`, {
      method: 'POST',
      headers: { 'User-Agent': ua, Cookie: bootCookie }
    });
    assert.equal(tokRes.status, 200);
    const { token } = await tokRes.json();
    const fragRes = await fetch(`${base}/api/v1/fragments/${firstFrag}`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua }
    });
    assert.equal(fragRes.status, 200);
    assert.match(fragRes.headers.get('content-type') || '', /text\/html/i);
    const fragHtml = await fragRes.text();
    assert.ok(fragHtml.length > 100);

    // 4. Manifesto offline privado exige token offline Admin (401 sem token)
    assert.equal((await fetch(`${base}/api/v1/offline/fragments-manifest`)).status, 401);

    const loginRes = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPwd })
    });
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
    const { csrfToken } = await loginRes.json();
    const authRes = await fetch(`${base}/api/v1/admin/offline/authorize`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-PS-CSRF': csrfToken, 'Content-Type': 'application/json' }
    });
    const { offlineToken } = await authRes.json();

    const manRes = await fetch(`${base}/api/v1/offline/fragments-manifest`, {
      headers: { 'X-PS-Offline-Token': offlineToken }
    });
    assert.equal(manRes.status, 200);
    const man = await manRes.json();
    assert.equal(man.fragments.length, 17);
    assert.ok(man.lazyAssets.length >= 30);
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
