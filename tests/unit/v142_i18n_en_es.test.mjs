/**
 * tests/unit/v142_i18n_en_es.test.mjs
 * Validação integral dos pacotes Inglês (en) e Espanhol (es):
 * - 6 namespaces públicos + Cofre privado (168 questões, 6 casos clínicos, 7 roteiros, 7 habilidades)
 * - Convenção científica local (en: DNA/RNA; es: ADN/ARN) e auditoria i18n_audit.mjs
 * - HTTP real contra server.js (correção server-side no idioma ativo + bloqueio 404 em /src/i18n/*)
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

test('v142 — Pacotes completos en e es (6 namespaces públicos + cofre 168/6/7/7) com convenção científica local', () => {
  const namespaces = ['core', 'studios', 'labs', 'atlas', 'guides', 'eval_ui'];
  for (const lang of ['en', 'es']) {
    let pubCount = 0;
    for (const ns of namespaces) {
      const fp = path.join(ROOT, 'assets', 'i18n', lang, `${ns}.json`);
      assert.ok(fs.existsSync(fp), `Arquivo ausente: assets/i18n/${lang}/${ns}.json`);
      const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const keys = Object.keys(data.exact || {});
      assert.ok(keys.length >= 250, `Namespace ${lang}/${ns} deve ter >= 250 chaves (atual: ${keys.length})`);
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

    if (lang === 'en') {
      assert.match(vault.quiz.q_001.correct, /DNA.*RNA.*Protein/i, 'en deve usar convenção DNA/RNA');
    } else {
      assert.match(vault.quiz.q_001.correct, /ADN.*ARN.*Proteína/i, 'es deve usar convenção científica ADN/ARN');
    }
  }

  const auditOut = execFileSync(process.execPath, [path.join(ROOT, 'scripts/i18n_audit.mjs'), '--check'], { encoding: 'utf8' });
  assert.match(auditOut, /\[i18n:audit OK\]/);
});

test('v142 — HTTP server.js serve cofre traduzido via X-PS-Lang (en/es), corrige gabarito no idioma e bloqueia /src/i18n/*', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v142-en-es-secret'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  const ua = 'ProteinSynthesis-V142/3.0';

  try {
    assert.equal((await fetch(`${base}/src/i18n/en/vault.json`)).status, 404);
    assert.equal((await fetch(`${base}/src/i18n/es/vault.json`)).status, 404);
    assert.equal((await fetch(`${base}/assets/i18n/en/core.json`)).status, 200);
    assert.equal((await fetch(`${base}/assets/i18n/es/core.json`)).status, 200);

    const tokRes = await fetch(`${base}/api/v1/session/token`, { method: 'POST', headers: { 'User-Agent': ua } });
    const { token } = await tokRes.json();

    for (const [lang, expectedToken] of [['en', 'DNA → RNA → Protein'], ['es', 'ADN → ARN → Proteína']]) {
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
      const graded = await checkRes.json();
      assert.equal(graded.isCorrect, true, `Correção server-side em ${lang} deve validar resposta traduzida`);

      const cRes = await fetch(`${base}/api/v1/content/cases`, {
        headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': lang }
      });
      assert.equal(cRes.status, 200);
      const cData = await cRes.json();
      assert.equal(cData.items.length, 6);
      assert.ok(cData.items[0].title !== 'Caso 1 · Anemia Falciforme (HbS · Glu6Val)', `Casos clínicos devem estar traduzidos em ${lang}`);
    }
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
