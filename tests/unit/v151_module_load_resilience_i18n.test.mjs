/**
 * tests/unit/v151_module_load_resilience_i18n.test.mjs
 * Testes de regressão da v151:
 * - Traduções do estado vazio da Bancada + alertas recentes (PNG/CER/PDB) nos 11 idiomas
 * - Auto-recuperação de fragmentos 404 + retry in-place (ps:retry-lazy-host) em dom_shelf.js
 * - Bypass de cache no-store/_boot/_frag no sw.js e retry transitório + forceRefresh em session_client.js
 * - Limpeza de mountedLabs em app.js para labs compartilhados (research, clinical)
 * - Cookie ps_boot sem flag Secure em HTTP localhost mesmo com ENABLE_HSTS=true
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { loadEnvConfig } from '../../src/server/env.js';
import { createApp } from '../../server.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const LANGS = ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko'];

test('v151 i18n: estado vazio da Bancada e mensagens PNG/CER/PDB traduzidos nos 11 idiomas', () => {
  const coreKeys = [
    'Digite bases A, T, C, G acima ou escolha uma sequência de referência ao lado.',
    'Aguardando sequência de DNA molde…',
    'Aguardando sequência de DNA molde...',
    'Nenhum aminoácido traduzido.',
    'Não foi possível exportar a imagem PNG.',
    'Modelo CER inserido no caderno.',
    'Nenhuma anotação no caderno para exportar.',
    'Caderno exportado em Markdown (.md).'
  ];
  const studioKeys = [
    'Arquivo excede o limite de 2 MB para visualização 3D local.',
    'Nenhum átomo Cα encontrado no arquivo .pdb/.cif selecionado.',
    'Falha ao interpretar arquivo .pdb/.cif.'
  ];
  for (const lang of LANGS) {
    const core = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n', lang, 'core.json'), 'utf8')).exact;
    const studios = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n', lang, 'studios.json'), 'utf8')).exact;
    for (const k of coreKeys) {
      assert.ok(core[k] && core[k] !== k, `Chave ausente ou não traduzida em ${lang}/core.json: ${k}`);
    }
    for (const k of studioKeys) {
      assert.ok(studios[k] && studios[k] !== k, `Chave ausente ou não traduzida em ${lang}/studios.json: ${k}`);
    }
  }
});

test('v151 resiliência: dom_shelf.js recupera 404, session_client.js faz retry transitório, sw.js respeita no-store e app.js limpa mountedLabs', () => {
  const shelf = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/dom_shelf.js'), 'utf8');
  assert.match(shelf, /recoverFragmentIdFromFreshHtml/);
  assert.match(shelf, /res\.status === 404/);
  assert.match(shelf, /ps:retry-lazy-host/);

  const sess = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/session_client.js'), 'utf8');
  assert.match(sess, /\/?\?_boot=/);
  assert.match(sess, /TRANSIENT_STATUSES/);
  assert.match(sess, /if \(forceRefresh\)/);

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /event\.request\.cache === 'no-store'/);
  assert.match(sw, /searchParams\.has\('_boot'\)/);
  assert.match(sw, /searchParams\.has\('_frag'\)/);

  const app = fs.readFileSync(path.join(ROOT, 'assets/js/beta/app.js'), 'utf8');
  assert.match(app, /hydrateLazyHost\(panelEl\)\.catch\(\(err\) => \{ mountedLabs\.delete\(target\);/);
  assert.match(app, /bindLazyRetryHandler/);
});

test('v151 HTTP: ps_boot omite Secure em HTTP localhost mesmo com ENABLE_HSTS=true e mantém Secure sob HTTPS', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    TELEMETRY_DRIVER: 'memory',
    ENABLE_HSTS: 'true'
  });
  const { app, cleanup } = createApp(cfg);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const getHeaders = (extraHeaders = {}) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: '/', headers: extraHeaders }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.headers));
    }).on('error', reject);
  });

  try {
    const localHttp = await getHeaders({ host: `127.0.0.1:${port}` });
    const bootLocal = String(localHttp['set-cookie'] || '');
    assert.match(bootLocal, /ps_boot=/);
    assert.doesNotMatch(bootLocal, /;\s*Secure\b/i, 'HTTP local não deve marcar ps_boot como Secure');

    const httpsProxy = await getHeaders({ host: 'proteinsynthesis.example', 'x-forwarded-proto': 'https' });
    const bootHttps = String(httpsProxy['set-cookie'] || '');
    assert.match(bootHttps, /ps_boot=/);
    assert.match(bootHttps, /;\s*Secure\b/i, 'HTTPS deve manter ps_boot como Secure');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await cleanup();
  }
});
