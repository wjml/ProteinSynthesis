/**
 * tests/unit/v143_i18n_eu_ru.test.mjs
 * Validação integral dos pacotes Francês (fr), Italiano (it), Alemão (de) e Russo (ru):
 * - 6 namespaces públicos + 24 patterns em core.json + Cofre privado (168/6/7/7)
 * - Convenções científicas locais (fr: ADN/ARN, it/de: DNA/RNA, ru: ДНК/РНК)
 * - HTTP real contra server.js via X-PS-Lang + bloqueio 404 em /src/i18n/*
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

const LANG_EXPECTATIONS = [
  ['fr', /ADN.*ARN.*Protéine/i, 'ADN → ARN → Protéine'],
  ['it', /DNA.*RNA.*Proteina/i, 'DNA → RNA → Proteina'],
  ['de', /DNA.*RNA.*Protein/i, 'DNA → RNA → Protein'],
  ['ru', /ДНК.*РНК.*Белок/i, 'ДНК → РНК → Белок']
];

test('v143 — Pacotes completos fr, it, de e ru (6 namespaces + 24 patterns + cofre 168/6/7/7)', () => {
  const namespaces = ['core', 'studios', 'labs', 'atlas', 'guides', 'eval_ui'];
  for (const [lang, q1Re] of LANG_EXPECTATIONS) {
    let pubCount = 0;
    for (const ns of namespaces) {
      const fp = path.join(ROOT, 'assets', 'i18n', lang, `${ns}.json`);
      assert.ok(fs.existsSync(fp), `Arquivo ausente: assets/i18n/${lang}/${ns}.json`);
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const keys = Object.keys(data.exact || {});
      assert.ok(keys.length >= 250, `Namespace ${lang}/${ns} deve ter >= 250 chaves (atual: ${keys.length})`);
      if (ns === 'core') {
        assert.ok((data.patterns || []).length >= 24, `${lang}/core.json deve ter >= 24 patterns`);
      }
      pubCount += keys.length;
    }
    assert.ok(pubCount >= 3900, `Total público de ${lang} deve ser >= 3900 (atual: ${pubCount})`);

    const vPath = path.join(ROOT, 'src', 'i18n', lang, 'vault.json');
    assert.ok(fs.existsSync(vPath), `Cofre ausente: src/i18n/${lang}/vault.json`);
    const vault = JSON.parse(fs.readFileSync(vPath, 'utf8'));
    assert.equal(Object.keys(vault.quiz || {}).length, 168, `${lang} deve traduzir 168/168 questões`);
    assert.equal(Object.keys(vault.cases || {}).length, 6, `${lang} deve traduzir 6/6 casos clínicos`);
    assert.equal(Object.keys(vault.bnccPlans || {}).length, 7, `${lang} deve traduzir 7/7 roteiros`);
    assert.equal(Object.keys(vault.bnccSkills || {}).length, 7, `${lang} deve traduzir 7/7 habilidades`);
    assert.match(vault.quiz.q_001.correct, q1Re, `${lang} deve seguir convenção científica local em q_001`);
  }

  const auditOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts/i18n_audit.mjs'), '--check'], { encoding: 'utf8' });
  assert.match(auditOut, /\[i18n:audit OK\]/);
});

test('v143 — HTTP server.js serve cofre traduzido via X-PS-Lang (fr/it/de/ru), corrige gabarito e bloqueia /src/i18n/*', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v143-eu-ru-secret'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  const ua = 'ProteinSynthesis-V143/3.0';

  try {
    const tokRes = await fetch(`${base}/api/v1/session/token`, { method: 'POST', headers: { 'User-Agent': ua } });
    const { token } = await tokRes.json();

    for (const [lang, _re, expectedToken] of LANG_EXPECTATIONS) {
      assert.equal((await fetch(`${base}/src/i18n/${lang}/vault.json`)).status, 404);
      assert.equal((await fetch(`${base}/assets/i18n/${lang}/core.json`)).status, 200);

      const qRes = await fetch(`${base}/api/v1/content/quiz?limit=1&cursor=0`, {
        headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': lang }
      });
      assert.equal(qRes.status, 200);
      const qData = await qRes.json();
      assert.equal(qData.items[0].id, 'q_001');
      assert.ok(qData.items[0].opts.includes(expectedToken), `Alternativas em ${lang} devem conter "${expectedToken}"`);

      const checkRes = await fetch(`${base}/api/v1/content/quiz/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': lang },
        body: JSON.stringify({ id: 'q_001', chosenText: expectedToken })
      });
      assert.equal(checkRes.status, 200);
      assert.equal((await checkRes.json()).isCorrect, true, `Correção server-side em ${lang} deve validar resposta`);

      const cRes = await fetch(`${base}/api/v1/content/cases`, {
        headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': lang }
      });
      assert.equal(cRes.status, 200);
      const cData = await cRes.json();
      assert.equal(cData.items.length, 6);
      assert.notEqual(cData.items[0].title, 'Caso 1 · Anemia Falciforme (HbS · Glu6Val)');
    }
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
