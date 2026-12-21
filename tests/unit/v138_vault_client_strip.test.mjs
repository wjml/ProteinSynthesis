/**
 * tests/unit/v138_vault_client_strip.test.mjs
 * Testes unitários e HTTP da Rodada 2 (v138):
 * - Remoção de bancos estáticos (quiz, casos clínicos, BNCC) no bundle de produção (sem alterar código-fonte)
 * - Rotas do cofre: /quiz?chapter=, /enem/start, /enem/grade, /lms/export, /offline/content-pack (Admin-only)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildProd } from '../../scripts/build_prod.mjs';
import { startServer } from '../../server.js';
import { loadEnvConfig } from '../../src/server/env.js';
import { hashAdminPassword } from '../../src/server/admin_auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v138 — stripVaultDataPlugin remove 100% dos bancos estáticos (quiz/casos/BNCC) do bundle de produção sem tocar nos arquivos-fonte', async () => {
  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-v138-strip-'));
  try {
    await buildProd({ distDir: tmpDist, obfuscateLevel: 'none', domainLock: [] });
    const bundleDir = path.join(tmpDist, 'assets', 'b');
    const jsFiles = fs.readdirSync(bundleDir).filter((f) => f.endsWith('.js'));
    assert.ok(jsFiles.length >= 3, 'Deve gerar chunks JS em dist/assets/b/');
    const combined = jsFiles.map((f) => fs.readFileSync(path.join(bundleDir, f), 'utf8')).join('\n');

    // Strings exclusivas dos bancos estáticos NÃO podem aparecer no bundle (nem mesmo sem ofuscação!)
    const forbiddenIpSnippets = [
      'Qual é a sequência correta do dogma central da biologia molecular?',
      'Em um heredograma padrão, o que representa um quadrado?',
      'A informação genética flui do DNA (transcrição) para o RNAm',
      'Menino de 7 anos com crises vaso-oclusivas',
      'Do DNA ao Fenótipo Clínico: Dogma Central & Anemia Falciforme (HbS)'
    ];
    for (const snippet of forbiddenIpSnippets) {
      assert.ok(!combined.includes(snippet), `PI estática vazou no bundle de produção: ${snippet}`);
    }

    // Arquivos-fonte originais permanecem intactos
    const coreSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/quiz_bank_static_core.js'), 'utf8');
    const pedSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/pedagogy_engines.js'), 'utf8');
    const pedStudioLines = fs.readFileSync(path.join(ROOT, 'assets/js/beta/pedagogy_studio.js'), 'utf8').split(/\r?\n/).length;
    assert.ok(coreSrc.includes('Qual é a sequência correta do dogma central'), 'Fonte quiz_bank_static_core.js intacto');
    assert.ok(pedSrc.includes('Do DNA ao Fenótipo Clínico: Dogma Central & Anemia Falciforme (HbS)'), 'Fonte pedagogy_engines.js intacto');
    assert.ok(pedStudioLines < 1250, `pedagogy_studio.js deve permanecer < 1250 linhas (atual: ${pedStudioLines})`);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});

test('v138 — Cofre HTTP: /quiz?chapter=, /enem/start + /grade, /lms/export e /offline/content-pack (Admin-only)', async () => {
  const adminPass = 'VaultAdmin#2026!';
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v138-vault-test-secret',
    ADMIN_PASSWORD_HASH: hashAdminPassword(adminPass)
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((resolve) => srv.server.once('listening', resolve));
  const { port } = srv.server.address();
  const base = `http://127.0.0.1:${port}`;
  const ua = 'ProteinSynthesis-V138-Agent/3.0';

  try {
    // 1. Token de sessão efêmero
    const tokRes = await fetch(`${base}/api/v1/session/token`, { method: 'POST', headers: { 'User-Agent': ua } });
    assert.equal(tokRes.status, 200);
    const { token } = await tokRes.json();
    const sessHdr = { 'X-PS-Session': token, 'User-Agent': ua, 'Content-Type': 'application/json' };

    // 2. Quiz filtrado por capítulo do Atlas (sem gabarito no payload)
    const chRes = await fetch(`${base}/api/v1/content/quiz?chapter=dna&limit=5`, { headers: { 'X-PS-Session': token, 'User-Agent': ua } });
    assert.equal(chRes.status, 200);
    const chData = await chRes.json();
    assert.ok(chData.items.length >= 1, 'Deve retornar questões para chapter=dna');
    assert.equal(chData.items[0].correct, undefined, 'Payload não deve expor correct');
    assert.equal(chData.items[0].exp, undefined, 'Payload não deve expor exp');

    // 3. Simulado ENEM start + grade no servidor
    const startRes = await fetch(`${base}/api/v1/content/enem/start`, {
      method: 'POST',
      headers: sessHdr,
      body: JSON.stringify({ count: 5 })
    });
    assert.equal(startRes.status, 200);
    const exam = await startRes.json();
    assert.ok(exam.examId && exam.questions.length === 5);
    assert.equal(exam.questions[0].ans, undefined, 'ENEM start não deve expor ans');
    assert.equal(exam.questions[0].exp, undefined, 'ENEM start não deve expor exp');

    const gradeRes = await fetch(`${base}/api/v1/content/enem/grade`, {
      method: 'POST',
      headers: sessHdr,
      body: JSON.stringify({ examId: exam.examId, answers: { 0: 0, 1: 1, 2: 2 }, elapsedSec: 42 })
    });
    assert.equal(gradeRes.status, 200);
    const graded = await gradeRes.json();
    assert.equal(graded.total, 5);
    assert.equal(graded.review.length, 5);
    assert.equal(typeof graded.review[0].ans, 'number');

    // 4. Exportação LMS (GIFT + CSV) no servidor
    const giftRes = await fetch(`${base}/api/v1/content/lms/export`, {
      method: 'POST',
      headers: sessHdr,
      body: JSON.stringify({ axis: 'molecular', count: 4, format: 'gift', seed: 1 })
    });
    assert.equal(giftRes.status, 200);
    const giftData = await giftRes.json();
    assert.equal(giftData.count, 4);
    assert.ok(giftData.content.includes('$CATEGORY:'));

    const csvRes = await fetch(`${base}/api/v1/content/lms/export`, {
      method: 'POST',
      headers: sessHdr,
      body: JSON.stringify({ axis: 'mixed', count: 4, format: 'csv', seed: 2 })
    });
    assert.equal(csvRes.status, 200);
    const csvData = await csvRes.json();
    assert.equal(csvData.count, 4);
    assert.ok(csvData.content.includes(','));

    // 5. Pacote offline bloqueado para visitantes comuns e liberado apenas para Admin autenticado
    const deniedPack = await fetch(`${base}/api/v1/offline/content-pack`);
    assert.equal(deniedPack.status, 401);

    const loginRes = await fetch(`${base}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPass })
    });
    assert.equal(loginRes.status, 200);
    const rawCookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
    const loginBody = await loginRes.json();

    const authRes = await fetch(`${base}/api/v1/admin/offline/authorize`, {
      method: 'POST',
      headers: { Cookie: rawCookie, 'X-PS-CSRF': loginBody.csrfToken, 'Content-Type': 'application/json' }
    });
    assert.equal(authRes.status, 200);
    const { offlineToken } = await authRes.json();

    const packRes = await fetch(`${base}/api/v1/offline/content-pack`, {
      headers: { 'X-PS-Offline-Token': offlineToken }
    });
    assert.equal(packRes.status, 200);
    const pack = await packRes.json();
    assert.ok(Array.isArray(pack.quiz) && pack.quiz.length >= 100);
    assert.ok(pack.cases && Object.keys(pack.cases).length >= 6);
    assert.ok(pack.bnccPlans && Object.keys(pack.bnccPlans).length >= 4);
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
