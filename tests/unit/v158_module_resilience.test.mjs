import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { extractIpPrefix, issueEphemeralToken, verifyEphemeralToken } from '../../src/server/session.js';
import { loadEnvConfig } from '../../src/server/env.js';
import { isStaleModuleError, loadLazyModule } from '../../assets/js/beta/core/dom_shelf.js';

const ROOT = path.resolve(process.cwd());

test('v158 loopback IPv4/IPv6: extractIpPrefix unifica ::1 e 127.0.0.1 preservando ip_mismatch externo', () => {
  assert.equal(extractIpPrefix('::1'), extractIpPrefix('127.0.0.1'));
  assert.equal(extractIpPrefix('::ffff:127.0.0.1'), extractIpPrefix('127.0.0.1'));
  const cfg = loadEnvConfig({ SESSION_SECRET: 'v158-secret', SESSION_BIND_IP: 'true' });
  const issued = issueEphemeralToken(cfg, { userAgent: 'Chrome/1', ip: '::1' });
  assert.equal(verifyEphemeralToken(cfg, issued.token, { userAgent: 'Chrome/1', ip: '127.0.0.1' }).ok, true);
  assert.equal(verifyEphemeralToken(cfg, issued.token, { userAgent: 'Chrome/1', ip: '203.0.113.5' }).reason, 'ip_mismatch');
});

test('v158 loadLazyModule: detecta erros de chunk/export defasado e faz retry transitório', async () => {
  assert.equal(isStaleModuleError(new TypeError('Failed to fetch dynamically imported module: /assets/b/c-1234.js')), true);
  assert.equal(isStaleModuleError(new SyntaxError("The requested module './audio_synth.js' does not provide an export named 'playScrubDetent'")), true);
  assert.equal(isStaleModuleError(new Error('HTTP 404')), true);
  assert.equal(isStaleModuleError(new Error('Network timeout')), false);

  let attempts = 0;
  const mod = await loadLazyModule(async () => {
    attempts++;
    if (attempts === 1) throw new Error('Transient hiccup');
    return { ok: true };
  }, 'test_mod');
  assert.equal(attempts, 2);
  assert.equal(mod.ok, true);
});

test('v158 SW Network-First, server.js 404 no-store e app.js loadLazyModule nos 4 estúdios', () => {
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(!swSrc.includes('return cached || networkFetch;'), 'sw.js não deve usar Stale-While-Revalidate em bundles JS/CSS');
  assert.ok(swSrc.includes('Network-First'));

  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  assert.ok(serverSrc.includes("app.use('/assets/b', (req, res) =>"));
  assert.ok(serverSrc.includes("res.setHeader('Cache-Control', 'no-store')"));

  const appSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/app.js'), 'utf8');
  assert.ok(appSrc.includes("loadLazyModule(() => import('./replication_studio.js')"));
  assert.ok(appSrc.includes("loadLazyModule(() => import('./transcription_studio.js')"));
  assert.ok(appSrc.includes("loadLazyModule(() => import('./ribosome_studio.js')"));
  assert.ok(appSrc.includes("loadLazyModule(() => import('./protein_structure_studio.js')"));
  assert.ok(appSrc.includes("console.error('[ProteinSynthesis] Erro ao abrir estúdio:'"));
});
