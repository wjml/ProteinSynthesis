/**
 * tests/unit/v147_i18n_wave1_fixes.test.mjs
 * Regressão v147:
 * - Motor i18n multilinha (\n), rótulos com ':' final, cache no-cache em /assets/i18n/* e ausência de colisão '1 aa'
 * - TTS multilingue (12 idiomas sem vazamento em inglês)
 * - Busca Ctrl+K multilingue + invalidação ps:lang-changed
 * - Correções científicas: wobble mitocondrial UGU/UGC (UGA=Trp), CYP2C19 em PGX_GENES, Arg pKa 12.48
 * - PWA sw.js v147 (CACHE_STATIC sem cache-thrashing no boot comum)
 * - Admin diagnostics (/api/v1/admin/diagnostics) e SESSION_BIND_IP=false para roaming móvel
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v147: i18n.js suporta tradução multilinha (\\n), rótulos com ":" e cache-buster ?v=v147', async () => {
  const i18nSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/i18n.js'), 'utf8');
  const i18nRev = Number(i18nSrc.match(/I18N_REV\s*=\s*'v(\d+)'/)?.[1] || 0);
  assert.ok(i18nRev >= 169, `I18N_REV deve estar em >= v169, obteve v${i18nRev}`);
  assert.match(i18nSrc, /\?v=\$\{I18N_REV\}/);

  const i18n = await import('../../assets/js/beta/core/i18n.js');
  for (const ns of ['core', 'studios', 'labs', 'atlas', 'eval_ui']) {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/ru/${ns}.json`), 'utf8'));
    i18n.registerDict('ru', ns, j);
  }
  await i18n.setLang('ru', { persist: false });

  // Multilinha PGx (Screenshot 10)
  const pgxOut = i18n.translateText(
    'Fármaco: Codeína (Analgesia) / Tamoxifeno | Mecanismo: Bioativação hepática (Codeína → Morfina; Tamoxifeno → Endoxifeno)\n' +
    'Zona Clínica: Terapêutica → Conduta CPIC: Usar dose padrão conforme bula.'
  );
  assert.ok(!/Fármaco|Mecanismo|Zona Clínica|Conduta CPIC|Bioativação|conforme bula/.test(pgxOut), `Vazamento PGx RU: ${pgxOut}`);

  // Dogma Compartimento + Research DNA: Bancada + trpL + DdeI note
  const compRu = i18n.translateText('Compartimento: Núcleo (fase S)');
  assert.ok(!/Compartimento/.test(compRu), `Vazamento Compartimento: ${compRu}`);

  const dnaBadgeRu = i18n.translateText('DNA: Bancada (21 nt)');
  assert.ok(!/Bancada/.test(dnaBadgeRu), `Vazamento DNA Bancada: ${dnaBadgeRu}`);

  const trpRu = i18n.translateText('Ribossomo em trpL (UGG-UGG): Estacionado em 1 (expõe 2)');
  assert.ok(!/Ribossomo/.test(trpRu), `Vazamento trpL: ${trpRu}`);

  const ddeiRu = i18n.translateText('Cliva HbA (CTGAG) mas perde o sítio em HbS (CTGTG)!');
  assert.ok(!/Cliva|perde|sítio/.test(ddeiRu), `Vazamento DdeI: ${ddeiRu}`);

  // Sem corrupção do genótipo recessivo "1 aa" em aminoácidos ("1 а.к.")
  const genoRu = i18n.translateText('Cruzamento Aa × Aa → 3:1 (75% dom. : 25% rec.) · Genótipos 1 AA: 2 Aa: 1 aa');
  assert.ok(genoRu.includes('1 aa') && !genoRu.includes('а.к.'), `Corrupção de genótipo 1 aa: ${genoRu}`);

  await i18n.setLang('pt-BR', { persist: false });
});

test('v147: normalizeScientificSpeech normaliza nos 12 idiomas sem vazar inglês em es/ru/ja', async () => {
  const { normalizeScientificSpeech } = await import('../../assets/js/beta/a11y_tts.js');
  const ruSpeech = normalizeScientificSpeech("DNA 5'→3' → RNAm ≥ 50", 'ru');
  assert.ok(!/prime| to |greater/.test(ruSpeech), `Inglês vazou em TTS RU: ${ruSpeech}`);
  assert.match(ruSpeech, /пять штрих/);

  const esSpeech = normalizeScientificSpeech("DNA 5'→3' → ARN", 'es');
  assert.ok(!/prime| to /.test(esSpeech), `Inglês vazou em TTS ES: ${esSpeech}`);
  assert.match(esSpeech, /cinco prima/);

  const jaSpeech = normalizeScientificSpeech("5'→3' ΔF508", 'ja');
  assert.ok(!/prime|delta/i.test(jaSpeech), `Inglês vazou em TTS JA: ${jaSpeech}`);
  assert.match(jaSpeech, /プライム/);
});

test('v147: search_palette.js indexa traduções e invalida cache em ps:lang-changed', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/search_palette.js'), 'utf8');
  assert.match(src, /translateText/);
  assert.match(src, /ps:lang-changed/);
  assert.match(src, /isReducedMotion/);
});

test('v147: correções científicas — wobble mitocondrial UGU/UGC, CYP2C19 PGx e Arg pKa 12.48', async () => {
  const { analyzeWobblePair } = await import('../../assets/js/beta/dogma_engine.js');
  const mitoCys = analyzeWobblePair('UGU', 'ACA', 'mito_vert');
  assert.ok(!/UGA é STOP/i.test(mitoCys.note), `Wobble mitocondrial afirmou UGA=STOP: ${mitoCys.note}`);
  assert.match(mitoCys.note, /Triptofano/i);

  const { PGX_GENES, evaluatePharmacogenetics } = await import('../../assets/js/beta/advanced_genomics_engines.js');
  assert.ok(PGX_GENES.CYP2C19, 'PGX_GENES deve conter CYP2C19');
  const cyp = evaluatePharmacogenetics('CYP2C19', '*2/*2');
  assert.equal(cyp.geneKey, 'CYP2C19');
  assert.match(cyp.drug, /Clopidogrel/i);
  assert.match(cyp.rec, /Prasugrel|Ticagrelor/i);

  const { analyzeTertiaryForces } = await import('../../assets/js/beta/protein_structure_engine.js');
  const seq = [
    { aa: 'D', kd: -3.5 },
    { aa: 'A', kd: 1.8 },
    { aa: 'A', kd: 1.8 },
    { aa: 'R', kd: -4.5 }
  ];
  const atPhys = analyzeTertiaryForces(seq, { pH: 7.4 });
  const atHighPh = analyzeTertiaryForces(seq, { pH: 13.5 });
  assert.ok(atPhys.saltBridges.length >= 1, 'Arg-Asp deve formar ponte salina em pH 7.4');
  assert.equal(atHighPh.saltBridges.length, 0, 'Arg (pKa 12.48) não deve formar ponte salina em pH 13.5');
});

test('v147: sw.js usa CACHE_STATIC sem cache-thrashing e admin.js aponta para /api/v1/admin/diagnostics', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const staticVer = Number(sw.match(/protein-synthesis-static-v(\d+)/)?.[1] || 0);
  assert.ok(staticVer >= 169, `CACHE_STATIC deve estar em >= v169, obteve v${staticVer}`);
  assert.match(sw, /caches\.open\(CACHE_STATIC\)/);

  const sessClient = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/session_client.js'), 'utf8');
  assert.doesNotMatch(sessClient, /if\s*\(!stored\.token\)\s*\{\s*await\s+postOfflineAuthToSw/);

  const adminJs = fs.readFileSync(path.join(ROOT, 'src/admin/admin.js'), 'utf8');
  assert.match(adminJs, /\/api\/v1\/admin\/diagnostics/);
  assert.doesNotMatch(adminJs, /fetch\(['"]\/readyz['"]/);
});

test('v147: server.js serve /assets/i18n/* com Cache-Control: no-cache e SESSION_BIND_IP=false tolera roaming', async () => {
  const { loadEnvConfig } = await import('../../src/server/env.js');
  const { issueEphemeralToken, verifyEphemeralToken } = await import('../../src/server/session.js');

  const strictCfg = loadEnvConfig({ SESSION_SECRET: 's1', SESSION_BIND_IP: 'true' });
  const roamCfg = loadEnvConfig({ SESSION_SECRET: 's1', SESSION_BIND_IP: 'false' });
  const tok = issueEphemeralToken(strictCfg, { userAgent: 'UA', ip: '192.168.1.10' });
  assert.equal(verifyEphemeralToken(strictCfg, tok.token, { userAgent: 'UA', ip: '10.0.0.5' }).reason, 'ip_mismatch');
  assert.equal(verifyEphemeralToken(roamCfg, tok.token, { userAgent: 'UA', ip: '10.0.0.5' }).ok, true);

  const { startServer } = await import('../../server.js');
  const cfg = loadEnvConfig({ NODE_ENV: 'test', SERVE_DIST: 'false', TELEMETRY_DRIVER: 'memory', PORT: '0', HOST: '127.0.0.1', SESSION_SECRET: 'i18n-hdr' });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  try {
    const res = await fetch(`http://127.0.0.1:${srv.server.address().port}/assets/i18n/ru/core.json`);
    assert.equal(res.status, 200);
    assert.match(String(res.headers.get('cache-control') || ''), /no-cache/i);
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
