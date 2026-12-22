/**
 * tests/unit/v144_i18n_ar_rtl.test.mjs
 * Validação integral do pacote Árabe (ar) e suporte RTL:
 * - 6 namespaces públicos + 24 patterns em core.json + Cofre privado (168/6/7/7)
 * - Escrita árabe ([\u0600-\u06FF]) e convenção científica DNA/RNA
 * - HTTP real contra server.js via X-PS-Lang: ar + bloqueio 404 em /src/i18n/ar/vault.json
 * - Regras RTL e isolamento LTR para trilhas biológicas/SVGs em assets/style/beta/base.css
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startServer } from '../../server.js';
import { loadEnvConfig } from '../../src/server/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const ARABIC_RE = /[\u0600-\u06FF]/;

test('v144 — Pacote completo Árabe (ar): 6 namespaces, 24 patterns, cofre 168/6/7/7 e isolamento RTL/LTR em base.css', () => {
  const namespaces = ['core', 'studios', 'labs', 'atlas', 'guides', 'eval_ui'];
  let pubCount = 0;
  for (const ns of namespaces) {
    const fp = path.join(ROOT, 'assets', 'i18n', 'ar', `${ns}.json`);
    assert.ok(fs.existsSync(fp), `Arquivo ausente: assets/i18n/ar/${ns}.json`);
    const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
    const entries = Object.entries(data.exact || {});
    assert.ok(entries.length >= 250, `Namespace ar/${ns} deve ter >= 250 chaves (atual: ${entries.length})`);
    const arabicHits = entries.filter(([, v]) => ARABIC_RE.test(v)).length;
    assert.ok(arabicHits >= Math.floor(entries.length * 0.6), `Namespace ar/${ns} deve conter escrita árabe (${arabicHits}/${entries.length})`);
    if (ns === 'core') {
      assert.equal((data.patterns || []).length, 24, 'ar/core.json deve ter 24 patterns');
    }
    pubCount += entries.length;
  }
  assert.ok(pubCount >= 3900, `Total público de ar deve ser >= 3900 (atual: ${pubCount})`);

  const vPath = path.join(ROOT, 'src', 'i18n', 'ar', 'vault.json');
  assert.ok(fs.existsSync(vPath), 'Cofre ausente: src/i18n/ar/vault.json');
  const vault = JSON.parse(fs.readFileSync(vPath, 'utf8'));
  assert.equal(Object.keys(vault.quiz || {}).length, 168, 'ar deve traduzir 168/168 questões');
  assert.equal(Object.keys(vault.cases || {}).length, 6, 'ar deve traduzir 6/6 casos clínicos');
  assert.equal(Object.keys(vault.bnccPlans || {}).length, 7, 'ar deve traduzir 7/7 roteiros');
  assert.equal(Object.keys(vault.bnccSkills || {}).length, 7, 'ar deve traduzir 7/7 habilidades');
  assert.match(vault.quiz.q_001.correct, /DNA.*RNA/i, 'ar deve preservar DNA/RNA em q_001');
  assert.match(vault.quiz.q_001.correct, ARABIC_RE, 'ar deve conter texto árabe em q_001');

  const baseCss = fs.readFileSync(path.join(ROOT, 'assets/style/beta/base.css'), 'utf8');
  for (const sel of ['#wb-duplex-grid', '#wb-track-rna', '#wb-protein-grid', '#wb-hydropathy-chart', '#wb-dna-input', 'html[dir="rtl"] svg']) {
    assert.ok(baseCss.includes(sel), `base.css deve isolar ${sel} em LTR no modo RTL`);
  }

  const auditOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts/i18n_audit.mjs'), '--check'], { encoding: 'utf8' });
  assert.match(auditOut, /\[i18n:audit OK\]/);
});

test('v144 — HTTP server.js serve cofre árabe via X-PS-Lang: ar, corrige gabarito e bloqueia /src/i18n/ar/*', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v144-ar-rtl-secret'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  const ua = 'ProteinSynthesis-V144/3.0';

  try {
    assert.equal((await fetch(`${base}/src/i18n/ar/vault.json`)).status, 404);
    assert.equal((await fetch(`${base}/assets/i18n/ar/core.json`)).status, 200);

    const tokRes = await fetch(`${base}/api/v1/session/token`, { method: 'POST', headers: { 'User-Agent': ua } });
    const { token } = await tokRes.json();

    const qRes = await fetch(`${base}/api/v1/content/quiz?limit=1&cursor=0`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': 'ar' }
    });
    assert.equal(qRes.status, 200);
    const qData = await qRes.json();
    assert.equal(qData.items[0].id, 'q_001');
    const expectedOpt = qData.items[0].opts.find((o) => /DNA.*RNA/i.test(o) && ARABIC_RE.test(o) && o.startsWith('DNA'));
    assert.ok(expectedOpt, 'Alternativas de q_001 em ar devem conter DNA → RNA → البروتين');

    const checkRes = await fetch(`${base}/api/v1/content/quiz/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': 'ar' },
      body: JSON.stringify({ id: 'q_001', chosenText: expectedOpt })
    });
    assert.equal(checkRes.status, 200);
    assert.equal((await checkRes.json()).isCorrect, true, 'Correção server-side em ar deve validar resposta traduzida');

    const cRes = await fetch(`${base}/api/v1/content/cases`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': 'ar' }
    });
    assert.equal(cRes.status, 200);
    const cData = await cRes.json();
    assert.equal(cData.items.length, 6);
    assert.match(cData.items[0].title, ARABIC_RE, 'Casos clínicos devem estar traduzidos em árabe');
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
