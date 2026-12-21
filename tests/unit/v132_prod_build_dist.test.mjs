import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import http from 'node:http';
import { buildProd } from '../../scripts/build_prod.mjs';
import { loadEnvConfig } from '../../src/server/env.js';
import { startServer } from '../../server.js';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function rawHttpGet(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks)
      }));
    });
    req.on('error', reject);
  });
}

const EXPECTED_SW_VER = (fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/protein-synthesis-beta-(v\d+)/) || [])[1] || 'v133';

async function ensureFreshDist() {
  const manifestPath = path.join(DIST, 'build-manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (existing.version === EXPECTED_SW_VER && fs.existsSync(path.join(DIST, 'assets/b', existing.entry?.appJs || ''))) {
        return existing;
      }
    } catch {
      // rebuild below
    }
  }
  return buildProd({ obfuscateLevel: 'standard', silent: true });
}

test('v132 — build_prod.mjs gera dist/ ofuscado CSP-safe, zero sourcemaps, .br/.gz e dist/sw.js', async () => {
  const manifest = await ensureFreshDist();
  assert.equal(manifest.version, EXPECTED_SW_VER);
  assert.match(manifest.entry.appJs, /^app\.[A-Za-z0-9_-]+\.js$/);
  assert.match(manifest.entry.workerJs, /^w-[a-f0-9]{8}\.js$/);
  assert.match(manifest.entry.betaCss, /^beta\.[A-Za-z0-9_-]+\.css$/);
  assert.match(manifest.entry.fontsCss, /^fonts\.[A-Za-z0-9_-]+\.css$/);
  assert.ok(manifest.chunks.length >= 10, 'Deve gerar code-splitting em múltiplos chunks');

  const allDistFiles = walkFiles(DIST);
  const mapFiles = allDistFiles.filter((f) => f.endsWith('.map'));
  assert.equal(mapFiles.length, 0, 'dist/ não deve conter nenhum sourcemap (.map)');

  const bundleDir = path.join(DIST, 'assets/b');
  const bundleJsFiles = fs.readdirSync(bundleDir).filter((f) => f.endsWith('.js'));
  for (const f of bundleJsFiles) {
    const src = fs.readFileSync(path.join(bundleDir, f), 'utf8');
    assert.doesNotMatch(src, /\beval\s*\(|\bnew\s+Function\s*\(/, `CSP violada em ${f}`);
  }

  // Pré-compressão .br e .gz nos bundles principais
  for (const name of [manifest.entry.appJs, manifest.entry.betaCss]) {
    const rawPath = path.join(bundleDir, name);
    assert.equal(fs.existsSync(`${rawPath}.br`), true, `${name}.br deve existir`);
    assert.equal(fs.existsSync(`${rawPath}.gz`), true, `${name}.gz deve existir`);
    assert.ok(fs.statSync(`${rawPath}.br`).size < fs.statSync(rawPath).size, `${name}.br deve ser menor que o bruto`);
    assert.ok(fs.statSync(`${rawPath}.gz`).size < fs.statSync(rawPath).size, `${name}.gz deve ser menor que o bruto`);
  }

  // dist/beta.html sem inline styles, sem CDNs e apontando apenas para /assets/b/*
  const distHtml = fs.readFileSync(path.join(DIST, 'beta.html'), 'utf8');
  assert.equal((distHtml.match(/\sstyle="/g) || []).length, 0);
  assert.doesNotMatch(distHtml, /\/assets\/js\/beta\/app\.js/);
  assert.doesNotMatch(distHtml, /\/assets\/style\/beta\.css/);
  assert.ok(distHtml.includes(`/assets/b/${manifest.entry.appJs}`));
  assert.ok(distHtml.includes(`/assets/b/${manifest.entry.betaCss}`));
  assert.ok(distHtml.includes(`/assets/b/${manifest.entry.fontsCss}`));

  // dist/sw.js compilado/ofuscado sem eval/Function + todos os assets do manifesto existentes em dist/
  const distSw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
  assert.ok(distSw.length > 500, 'dist/sw.js deve existir e ser não-vazio');
  assert.doesNotMatch(distSw, /\beval\s*\(|\bnew\s+Function\s*\(/, 'dist/sw.js não deve violar CSP');
  for (const name of [manifest.entry.appJs, manifest.entry.workerJs, manifest.entry.betaCss, manifest.entry.fontsCss, ...manifest.chunks]) {
    assert.equal(fs.existsSync(path.join(DIST, 'assets/b', name)), true, `Bundle ausente em dist/: ${name}`);
  }
  for (const fid of (manifest.fragments || [])) {
    assert.equal(fs.existsSync(path.join(DIST, 'fragments', `${fid}.html`)), true, `Fragmento ausente em dist/: ${fid}`);
  }
});

test('v132 — server.js em modo SERVE_DIST=true serve .br imutável e bloqueia código-fonte bruto', async () => {
  const manifest = await ensureFreshDist();
  const prodCfg = loadEnvConfig({
    NODE_ENV: 'production',
    SERVE_DIST: 'true',
    PORT: '0',
    HOST: '127.0.0.1'
  });
  const srv = startServer(prodCfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const { port } = srv.server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const readyRes = await fetch(`${base}/readyz`);
    assert.equal(readyRes.status, 200);
    const readyJson = await readyRes.json();
    assert.equal(readyJson.ok, true);
    assert.equal(readyJson.status, 'ready');
    assert.equal(readyJson.servingDist, undefined, '/readyz público não deve expor servingDist');

    const rootRes = await fetch(`${base}/`);
    assert.equal(rootRes.status, 200);
    const rootHtml = await rootRes.text();
    assert.ok(rootHtml.includes(`/assets/b/${manifest.entry.appJs}`), 'Raiz / deve servir dist/beta.html');

    // Bundle imutável servido pré-comprimido via Brotli
    const brRes = await rawHttpGet(`${base}/assets/b/${manifest.entry.appJs}`, { 'Accept-Encoding': 'br, gzip' });
    assert.equal(brRes.status, 200);
    assert.equal(brRes.headers['content-encoding'], 'br');
    assert.match(String(brRes.headers['cache-control'] || ''), /max-age=31536000/);
    assert.match(String(brRes.headers['cache-control'] || ''), /immutable/);
    const rawFile = fs.readFileSync(path.join(DIST, 'assets/b', manifest.entry.appJs));
    assert.deepEqual(zlib.brotliDecompressSync(brRes.body), rawFile);

    // Código-fonte bruto da aplicação principal e build-manifest bloqueados com 404
    assert.equal((await fetch(`${base}/assets/js/beta/app.js`)).status, 404);
    assert.equal((await fetch(`${base}/assets/js/shared/bioinformatics.js`)).status, 404);
    assert.equal((await fetch(`${base}/assets/style/beta/tokens.css`)).status, 404);
    assert.equal((await fetch(`${base}/assets/style/beta.css`)).status, 404);
    assert.equal((await fetch(`${base}/build-manifest.json`)).status, 404);

    // Legado /classic preservado
    assert.equal((await fetch(`${base}/classic`)).status, 200);

    // Dockerfile multi-stage com npm run build e SERVE_DIST=true
    const dockerfile = fs.readFileSync(path.join(ROOT, 'Dockerfile'), 'utf8');
    assert.match(dockerfile, /npm run build/);
    assert.match(dockerfile, /SERVE_DIST=true/);
  } finally {
    await new Promise((resolve) => srv.server.close(resolve));
    await srv.cleanup();
  }
});
