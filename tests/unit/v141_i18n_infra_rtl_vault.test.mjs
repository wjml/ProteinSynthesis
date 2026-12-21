/**
 * tests/unit/v141_i18n_infra_rtl_vault.test.mjs
 * Testes unitários e HTTP da Rodada 2 (v141 — Infraestrutura i18n 12 idiomas, RTL, Bandeiras SVG e Cofre X-PS-Lang).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  SUPPORTED_LANGS,
  normalizeLangCode,
  isRtl,
  getTtsLang,
  hashTextKey,
  registerDict,
  setLang,
  t
} from '../../assets/js/beta/core/i18n.js';
import { FLAG_SVGS, getFlagSvg } from '../../assets/js/beta/core/i18n_flags.js';
import { startServer } from '../../server.js';
import { loadEnvConfig } from '../../src/server/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v141 — Catálogo dos 12 idiomas, bandeiras SVG inline zero-CDN, RTL e tradução determinística', async () => {
  const codes = SUPPORTED_LANGS.map((l) => l.code);
  assert.deepEqual(codes, ['pt-BR', 'en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']);
  assert.equal(normalizeLangCode('zh'), 'zh-CN');
  assert.equal(normalizeLangCode('pt'), 'pt-BR');
  assert.equal(isRtl('ar'), true);
  assert.equal(isRtl('en'), false);
  assert.equal(getTtsLang('ja'), 'ja-JP');
  assert.equal(getTtsLang('ar'), 'ar-SA');
  assert.match(hashTextKey('Bancada Molecular'), /^[a-f0-9]{8}$/);

  // 12 bandeiras SVG inline válidas, zero CDNs e zero NaN
  for (const c of codes) {
    const svg = getFlagSvg(c);
    assert.ok(FLAG_SVGS[c], `Bandeira ausente para ${c}`);
    assert.ok(svg.includes('<svg viewBox="0 0 24 16"'), `SVG inválido para ${c}`);
    assert.ok(!/https?:\/\/|NaN|undefined/.test(svg), `SVG de ${c} não pode conter CDN ou NaN`);
  }

  // Registro de dicionário + interpolação + retorno limpo a pt-BR
  registerDict('en', 'core', { exact: { 'Bancada Molecular': 'Molecular Workbench', 'Acertos: {n}': 'Score: {n}' } });
  await setLang('en', { persist: false });
  assert.equal(t('Bancada Molecular'), 'Molecular Workbench');
  assert.equal(t('Acertos: {n}', { n: 5 }), 'Score: 5');
  await setLang('pt-BR', { persist: false });
  assert.equal(t('Bancada Molecular'), 'Bancada Molecular');
});

test('v141 — HTML seletor + 12 opções em Configurações, stacks offline zero-CDN e isolamento RTL em SVGs', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  assert.ok(html.includes('id="beta-lang-btn"'), 'Topbar deve ter #beta-lang-btn');
  assert.ok(html.includes('id="beta-lang-menu"'), 'Topbar deve ter #beta-lang-menu');
  const cfgLang = html.match(/<select id="cfg-lang"[^>]*>([\s\S]*?)<\/select>/);
  assert.ok(cfgLang, 'Configurações deve ter #cfg-lang');
  const opts = [...cfgLang[1].matchAll(/value="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(opts.length, 12, '#cfg-lang deve oferecer exatamente 12 idiomas');

  const tokensCss = fs.readFileSync(path.join(ROOT, 'assets/style/beta/tokens.css'), 'utf8');
  for (const langSel of [':root:lang(ar)', ':root:lang(hi)', ':root:lang(ru)', ':root:lang(ja)', ':root:lang(zh-CN)', ':root:lang(ko)']) {
    assert.ok(tokensCss.includes(langSel), `tokens.css deve definir pilha offline para ${langSel}`);
  }
  const baseCss = fs.readFileSync(path.join(ROOT, 'assets/style/beta/base.css'), 'utf8');
  assert.ok(baseCss.includes('html[dir="rtl"] svg'), 'base.css deve isolar SVGs científicos em LTR no modo RTL');
});

test('v141 — HTTP /assets/i18n/* servido, /src/i18n/* bloqueado (404), X-PS-Lang no cofre e i18n_audit.mjs OK', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    SERVE_DIST: 'false',
    TELEMETRY_DRIVER: 'memory',
    PORT: '0',
    HOST: '127.0.0.1',
    SESSION_SECRET: 'v141-i18n-secret'
  });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  const ua = 'ProteinSynthesis-V141/3.0';

  try {
    const pubRes = await fetch(`${base}/assets/i18n/pt-BR/core.json`);
    assert.equal(pubRes.status, 200);
    assert.deepEqual(await pubRes.json(), {});

    // Diretório privado src/i18n/* permanece estritamente bloqueado (404)
    const privRes = await fetch(`${base}/src/i18n/en/vault.json`);
    assert.equal(privRes.status, 404);

    // Cofre aceita header X-PS-Lang sem erro (fallback pt-BR quando pacote ainda não criado)
    const tokRes = await fetch(`${base}/api/v1/session/token`, { method: 'POST', headers: { 'User-Agent': ua } });
    const { token } = await tokRes.json();
    const qRes = await fetch(`${base}/api/v1/content/quiz?limit=3`, {
      headers: { 'X-PS-Session': token, 'User-Agent': ua, 'X-PS-Lang': 'en' }
    });
    assert.equal(qRes.status, 200);
    const qData = await qRes.json();
    assert.equal(qData.items.length, 3);

    // Auditor automático i18n_audit.mjs --check passa com exit 0
    const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts/i18n_audit.mjs'), '--check'], { encoding: 'utf8' });
    assert.match(out, /\[i18n:audit OK\]/);
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
