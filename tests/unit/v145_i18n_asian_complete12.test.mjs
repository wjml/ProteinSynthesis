/**
 * tests/unit/v145_i18n_asian_complete12.test.mjs
 * Validação integral de Hindi (hi), Japonês (ja), Chinês Simplificado (zh-CN) e Coreano (ko)
 * + cobertura completa 12/12 idiomas de SUPPORTED_LANGS (pt-BR nativo + 11 pacotes completos).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGS } from '../../assets/js/beta/core/i18n.js';
import { startServer } from '../../server.js';
import { loadEnvConfig } from '../../src/server/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const ASIAN_SPECS = [
  ['hi', /[\u0900-\u097F]/, 'DNA → RNA → प्रोटीन'],
  ['ja', /[\u3040-\u30FF\u4E00-\u9FFF]/, 'DNA → RNA → タンパク質'],
  ['zh-CN', /[\u4E00-\u9FFF]/, 'DNA → RNA → 蛋白质'],
  ['ko', /[\uAC00-\uD7AF]/, 'DNA → RNA → 단백질']
];

test('v145 — Pacotes completos hi, ja, zh-CN e ko + cobertura integral 12/12 idiomas de SUPPORTED_LANGS', () => {
  const namespaces = ['core', 'studios', 'labs', 'atlas', 'guides', 'eval_ui'];

  for (const [lang, scriptRe, expectedQ1] of ASIAN_SPECS) {
    let pubCount = 0;
    for (const ns of namespaces) {
      const fp = path.join(ROOT, 'assets', 'i18n', lang, `${ns}.json`);
      assert.ok(fs.existsSync(fp), `Arquivo ausente: assets/i18n/${lang}/${ns}.json`);
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const entries = Object.entries(data.exact || {});
      assert.ok(entries.length >= 250, `Namespace ${lang}/${ns} deve ter >= 250 chaves (atual: ${entries.length})`);
      const nativeHits = entries.filter(([, v]) => scriptRe.test(v)).length;
      assert.ok(nativeHits >= Math.floor(entries.length * 0.55), `Namespace ${lang}/${ns} deve conter escrita nativa (${nativeHits}/${entries.length})`);
      if (ns === 'core') {
        assert.ok((data.patterns || []).length >= 24, `${lang}/core.json deve ter >= 24 patterns`);
      }
      pubCount += entries.length;
    }
    assert.ok(pubCount >= 3900, `Total público de ${lang} deve ser >= 3900 (atual: ${pubCount})`);

    const vPath = path.join(ROOT, 'src', 'i18n', lang, 'vault.json');
    assert.ok(fs.existsSync(vPath), `Cofre ausente: src/i18n/${lang}/vault.json`);
    const vault = JSON.parse(fs.readFileSync(vPath, 'utf8'));
    assert.equal(Object.keys(vault.quiz || {}).length, 168, `${lang} deve traduzir 168/168 questões`);
    assert.equal(Object.keys(vault.cases || {}).length, 6, `${lang} deve traduzir 6/6 casos clínicos`);
    assert.equal(Object.keys(vault.bnccPlans || {}).length, 7, `${lang} deve traduzir 7/7 roteiros`);
    assert.equal(Object.keys(vault.bnccSkills || {}).length, 7, `${lang} deve traduzir 7/7 habilidades`);
    assert.equal(vault.quiz.q_001.correct, expectedQ1, `${lang} q_001 deve usar "${expectedQ1}"`);
  }

  // Cobertura integral 12/12 idiomas (pt-BR nativo + 11 pacotes completos)
  assert.equal(SUPPORTED_LANGS.length, 12, 'Plataforma deve declarar exatamente 12 idiomas');
  for (const meta of SUPPORTED_LANGS) {
    if (meta.code === 'pt-BR') continue;
    for (const ns of namespaces) {
      assert.ok(
        fs.existsSync(path.join(ROOT, 'assets', 'i18n', meta.code, `${ns}.json`)),
        `Pacote público ausente para ${meta.code}/${ns}`
      );
    }
    assert.ok(
      fs.existsSync(path.join(ROOT, 'src', 'i18n', meta.code, 'vault.json')),
      `Cofre ausente para ${meta.code}`
    );
  }

  const auditOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts/i18n_audit.mjs'), '--check'], { encoding: 'utf8' });
  assert.match(auditOut, /\[i18n:audit OK\]/);
});

test('v145 — HTTP server.js serve cofre traduzido via X-PS-Lang (hi/ja/zh-CN/ko), corrige gabarito e bloqueia /src/i18n/*', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v145-asian-secret'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  const ua = 'ProteinSynthesis-V145/3.0';

  try {
    const tokRes = await fetch(`${base}/api/v1/session/token`, { method: 'POST', headers: { 'User-Agent': ua } });
    const { token } = await tokRes.json();

    for (const [lang, scriptRe, expectedQ1] of ASIAN_SPECS) {
      assert.equal((await fetch(`${base}/src/i18n/${lang}/vault.json`)).status, 404);
      assert.equal((await fetch(`${base}/assets/i18n/${lang}/core.json`)).status, 200);

      const qRes = await fetch(`${base}/api/v1/content/quiz?limit=1&cursor=0`, {
        headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': lang }
      });
      assert.equal(qRes.status, 200);
      const qData = await qRes.json();
      assert.equal(qData.items[0].id, 'q_001');
      assert.ok(qData.items[0].opts.includes(expectedQ1), `Alternativas em ${lang} devem conter "${expectedQ1}"`);

      const checkRes = await fetch(`${base}/api/v1/content/quiz/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': lang },
        body: JSON.stringify({ id: 'q_001', chosenText: expectedQ1 })
      });
      assert.equal(checkRes.status, 200);
      assert.equal((await checkRes.json()).isCorrect, true, `Correção server-side em ${lang} deve validar resposta`);

      const cRes = await fetch(`${base}/api/v1/content/cases`, {
        headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': lang }
      });
      assert.equal(cRes.status, 200);
      const cData = await cRes.json();
      assert.equal(cData.items.length, 6);
      assert.match(cData.items[0].title, scriptRe, `Casos clínicos devem estar em escrita nativa (${lang})`);
    }
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
