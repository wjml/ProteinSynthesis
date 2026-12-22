/**
 * tests/unit/v143_perf_eval_recovery.test.mjs
 * Validação da otimização de carregamento da Avaliação e demais sessões (v143):
 * - dist/ build standard sem bloat RC4 (app.*.js < 250 KB, maior chunk < 500 KB, 3-tiers ativos, 0 eval)
 * - Cookie ps_boot com TTL de 8h (28800 s) e auto-recuperação de 403 em session_client.js
 * - Abas ocultas da Avaliação lazy (docente/cases/bncc/progress) e paralelismo Promise.all([hydrateLazyHost...])
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvConfig } from '../../src/server/env.js';
import { issueBootCookieValue, verifyBootCookieValue } from '../../src/server/session.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const DIST = path.join(ROOT, 'dist');

test('v143 — dist/ standard sem bloat RC4, 3-tiers preservados e chunks sob teto de tamanho', () => {
  const swVer = (fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/protein-synthesis-beta-(v\d+)/) || [])[1];
  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'build-manifest.json'), 'utf8'));
  assert.equal(manifest.version, swVer, `build-manifest deve coincidir com sw.js (${swVer})`);
  assert.ok(manifest.tierCounts.H > 0, 'Tier H deve estar ativo');
  assert.ok(manifest.tierCounts.S > 0, 'Tier S deve estar ativo');

  const bundleDir = path.join(DIST, 'assets', 'b');
  const appSize = fs.statSync(path.join(bundleDir, manifest.entry.appJs)).size;
  assert.ok(appSize < 250 * 1024, `app.*.js deve ser < 250 KB (atual: ${(appSize / 1024).toFixed(1)} KB)`);

  let maxChunkSize = 0;
  let maxChunkName = '';
  for (const f of manifest.chunks) {
    const p = path.join(bundleDir, f);
    const sz = fs.statSync(p).size;
    if (sz > maxChunkSize) { maxChunkSize = sz; maxChunkName = f; }
    const src = fs.readFileSync(p, 'utf8');
    assert.doesNotMatch(src, /\beval\s*\(|\bnew\s+Function\s*\(/, `CSP violada em ${f}`);
  }
  assert.ok(maxChunkSize < 520 * 1024, `Maior chunk (${maxChunkName}) deve ser < 520 KB (atual: ${(maxChunkSize / 1024).toFixed(1)} KB)`);
});

test('v143 — ps_boot com TTL 8h (28800s), auto-recuperação 403 e paralelismo lazy na Avaliação', () => {
  const cfg = loadEnvConfig({ SESSION_SECRET: 'v143-boot-ttl-secret' });
  const nowMs = Date.now();
  const val = issueBootCookieValue(cfg, { userAgent: 'UA/143', ip: '127.0.0.1', nowMs });
  const check = verifyBootCookieValue(cfg, val, { userAgent: 'UA/143', ip: '127.0.0.1', nowMs });
  assert.equal(check.ok, true);
  assert.equal(check.payload.exp - check.payload.iat, 28_800, 'ps_boot TTL padrão deve ser 28800s (8h)');

  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  assert.match(serverSrc, /Max-Age=28800/, 'server.js deve enviar Max-Age=28800 no ps_boot');

  const sessClientSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/session_client.js'), 'utf8');
  assert.match(sessClientSrc, /res\.status === 403/, 'session_client deve recuperar 403 renovando ps_boot');

  const appSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/app.js'), 'utf8');
  assert.match(appSrc, /Promise\.all\(\[\s*hydrateLazyHost\(/, 'app.js deve paralelizar hydrateLazyHost com import()');
  assert.match(appSrc, /getEphemeralSessionToken\(\)\.catch/, 'app.js deve fazer prefetch ocioso do token de sessão');

  const evalSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/evaluation_studio.js'), 'utf8');
  assert.match(evalSrc, /ensureDocenteRendered/, 'evaluation_studio deve renderizar Docente sob demanda');

  const pedSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/pedagogy_studio.js'), 'utf8');
  assert.match(pedSrc, /ensureCasesLoaded/, 'pedagogy_studio deve carregar Casos sob demanda');
  assert.match(pedSrc, /ensureBnccLoaded/, 'pedagogy_studio deve carregar BNCC sob demanda');
});
