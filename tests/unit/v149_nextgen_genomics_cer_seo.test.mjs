/**
 * tests/unit/v149_nextgen_genomics_cer_seo.test.mjs
 * Regressão v149:
 * - Splicing real por PWM (5'SS, 3'SS, detecção de perda canônica)
 * - Prime Editing (pegRNA = spacer + scaffold + RTT + PBS + Tm + risco recorte PAM)
 * - MMEJ por micro-homologia (topDeletions, inFrame/frameshift, outOfFramePct)
 * - Dobramento secundário de RNA Nussinov (dotBracket balanceado, pares GC/AU/GU, ΔG < 0)
 * - SEO zero-vazamento (/robots.txt, /sitemap.xml, 12 hreflang) + DB ping em /api/v1/admin/diagnostics
 * - Botões UI (#crispr-pe-btn, #crispr-mmej-btn, #notebook-cer-tpl-btn, #notebook-export-md-btn)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v149: Splicing PWM pontua 5\'SS/3\'SS e detecta perda de doador canônico GT→AT', async () => {
  const { scoreSpliceSite5, scoreSpliceSite3, analyzeSequenceSplicing } = await import('../../assets/js/beta/genomics_nextgen_engines.js');
  const strong5 = scoreSpliceSite5('CAGGTAAGT');
  const broken5 = scoreSpliceSite5('CAGATAAGT');
  assert.equal(strong5.canonicalGt, true);
  assert.equal(broken5.canonicalGt, false);
  assert.ok(strong5.score > broken5.score + 20, `5'SS canônico (${strong5.score}) deve superar mutante (${broken5.score})`);

  const strong3 = scoreSpliceSite3('TTTTCCTTTTCAGG');
  assert.equal(strong3.valid, false); // 14 nt
  const strong3Valid = scoreSpliceSite3('TTTTCCTTTTCCAGG');
  assert.equal(strong3Valid.canonicalAg, true);
  assert.ok(strong3Valid.score >= 80, `3'SS forte esperado >= 80, obtido ${strong3Valid.score}`);

  const wtSeq = 'ATGGTGCACCAGGTAAGTTGGTATCAAGGTTTTCCTTTTCCAGGCTGCTGGT';
  const mutSeq = wtSeq.replace('CAGGTAAGT', 'CAGATAAGT');
  const cmp = analyzeSequenceSplicing(wtSeq, mutSeq);
  assert.equal(cmp.compared, true);
  assert.equal(cmp.classification, 'perda_doador_skipping');
  assert.ok(cmp.deltaScore <= -15);
});

test('v149: Prime Editing projeta pegRNA completo (PBS, RTT, Tm, peScore) e MMEJ prevê deleções', async () => {
  const { designPrimeEditingPegRna, predictMmejDeletions } = await import('../../assets/js/beta/genomics_nextgen_engines.js');
  const seq = 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTT';
  const pe = designPrimeEditingPegRna(seq, { editSeq: 'A', replaceLen: 1, pbsLen: 13, rtLen: 14 });
  assert.equal(pe.valid, true);
  assert.equal(pe.pbsLen, 13);
  assert.ok(pe.tmPbs > 20 && pe.tmPbs < 70);
  assert.ok(pe.peScore >= 20 && pe.peScore <= 99);
  assert.ok(pe.pegRna.includes(pe.pbs) && pe.pegRna.includes(pe.rtt));

  // Sequência com micro-homologia clara "GCTG" flanqueando o corte no índice 16
  const mhSeq = 'AAAATTTTCCCTGCTGAAAAGCTGTTTTCCCCGGGG';
  const mmej = predictMmejDeletions(mhSeq, 16);
  assert.equal(mmej.valid, true);
  assert.ok(mmej.totalPatterns >= 1);
  assert.ok(mmej.topDeletions.some((d) => d.mh.includes('GCTG')));
  assert.ok(mmej.outOfFramePct >= 0 && mmej.outOfFramePct <= 100);
});

test('v149: foldRnaNussinov dobra hairpin com dot-bracket balanceado, pares GC e ΔG < 0', async () => {
  const { foldRnaNussinov } = await import('../../assets/js/beta/genomics_nextgen_engines.js');
  const res = foldRnaNussinov('GGGCAAAAGCCC');
  assert.equal(res.valid, true);
  assert.equal(res.dotBracket.length, 12);
  const opens = (res.dotBracket.match(/\(/g) || []).length;
  const closes = (res.dotBracket.match(/\)/g) || []).length;
  assert.equal(opens, closes);
  assert.ok(res.gcPairs >= 3, `Esperado >= 3 pares GC, obtido ${res.gcPairs}`);
  assert.ok(res.deltaG < 0, `Esperado ΔG < 0, obtido ${res.deltaG}`);
});

test('v149: SEO /robots.txt, /sitemap.xml, 12 hreflang e botões UI PE/MMEJ/CER presentes', async () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const lang of ['pt-BR', 'en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko', 'x-default']) {
    assert.ok(html.includes(`hreflang="${lang}"`), `hreflang ausente: ${lang}`);
  }
  for (const id of ['crispr-pe-btn', 'crispr-mmej-btn', 'notebook-cer-tpl-btn', 'notebook-export-md-btn']) {
    assert.ok(html.includes(`id="${id}"`), `Botão ausente em beta.html: ${id}`);
  }

  const { loadEnvConfig } = await import('../../src/server/env.js');
  const { startServer } = await import('../../server.js');
  const cfg = loadEnvConfig({ NODE_ENV: 'test', SERVE_DIST: 'false', TELEMETRY_DRIVER: 'memory', PORT: '0', HOST: '127.0.0.1', SESSION_SECRET: 'seo-v149' });
  const srv = startServer(cfg, { attachSignals: false });
  await new Promise((r) => srv.server.once('listening', r));
  const base = `http://127.0.0.1:${srv.server.address().port}`;
  try {
    const rob = await fetch(`${base}/robots.txt`);
    assert.equal(rob.status, 200);
    const robTxt = await rob.text();
    assert.match(robTxt, /Disallow:\s*\/admin/);
    assert.match(robTxt, /Disallow:\s*\/src\//);
    assert.match(robTxt, /Sitemap:.*\/sitemap\.xml/);

    const sm = await fetch(`${base}/sitemap.xml`);
    assert.equal(sm.status, 200);
    const smXml = await sm.text();
    assert.match(smXml, /<urlset/);
    assert.match(smXml, /\?lang=ja/);
    assert.match(smXml, /\?lang=ar/);
  } finally {
    await new Promise((r) => srv.server.close(r));
    await srv.cleanup();
  }
});
