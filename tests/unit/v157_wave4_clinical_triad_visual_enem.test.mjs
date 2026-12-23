import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { buildEnemMockExam } from '../../assets/js/beta/pedagogy_engines.js';
import { inferVisualSpecForQuestion } from '../../assets/js/beta/pedagogy_visuals.js';
import { computeMultidoseBatemanSeries } from '../../assets/js/beta/clinical_triad_visuals.js';

const ROOT = path.resolve(process.cwd());

test('v157 ENEM visualSpec: buildEnemMockExam encaminha visualSpec e inferVisualSpecForQuestion cobre 6 tipos', () => {
  const bank = [
    { cat: 'molecular', diff: 'medio', enem: true, q: 'Digestão PCR-RFLP com DdeI em HbS gera 294 pb', correct: 'A', distractors: ['B', 'C', 'D'], visualSpec: { kind: 'gelRflp' } },
    { cat: 'clinical', diff: 'dificil', enem: true, q: 'Paciente CYP2D6 ultrarrápido com codeína segundo CPIC', correct: 'A', distractors: ['B', 'C', 'D'] },
    { cat: 'popgen', diff: 'medio', enem: true, q: 'Em equilíbrio de Hardy-Weinberg, 2pq atinge máximo em p=0.5', correct: 'A', distractors: ['B', 'C', 'D'] },
    { cat: 'regulation', diff: 'medio', enem: true, q: 'No operon lac com alolactose e cAMP-CAP ativo', correct: 'A', distractors: ['B', 'C', 'D'] },
    { cat: 'clinical', diff: 'dificil', enem: true, q: 'No arquivo VCF com VAF 50% e pico duplo no Sanger', correct: 'A', distractors: ['B', 'C', 'D'] },
    { cat: 'molecular', diff: 'medio', enem: true, q: 'Durante o splicing, o íntron forma laço lariat', correct: 'A', distractors: ['B', 'C', 'D'] }
  ];
  const exam = buildEnemMockExam(bank, { count: 6 });
  const rflpQ = exam.questions.find((q) => q.q.includes('DdeI'));
  assert.deepEqual(rflpQ?.visualSpec, { kind: 'gelRflp' });

  assert.equal(inferVisualSpecForQuestion(bank[0])?.kind, 'gelRflp');
  assert.equal(inferVisualSpecForQuestion(bank[1])?.kind, 'pgxBateman');
  assert.equal(inferVisualSpecForQuestion(bank[2])?.kind, 'hwCurve');
  assert.equal(inferVisualSpecForQuestion(bank[3])?.kind, 'operonLac');
  assert.equal(inferVisualSpecForQuestion(bank[4])?.kind, 'vcfPileup');
  assert.equal(inferVisualSpecForQuestion(bank[5])?.kind, 'splicingCase');
});

test('v157 PGx Multidose Bateman: superposição q8h acumula concentração em metabolizador lento (ke baixo)', () => {
  const nm = computeMultidoseBatemanSeries(0.5, 0.18, 0.72, 8, 24);
  const pm = computeMultidoseBatemanSeries(0.8, 0.08, 0.72, 8, 24);
  assert.equal(nm.doses.length, 3);
  assert.ok(pm.peakC > 0.8, `Esperava acúmulo PM > 0.8, veio ${pm.peakC}`);
  assert.ok(pm.peakC > nm.peakC);
  assert.ok(pm.series.every((pt) => Number.isFinite(pt.c) && pt.c >= 0));
});

test('v157 UI, limites de linhas, SW lazy e i18n nos 11 idiomas', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const id of [
    'karyo-phila-box', 'karyo-phila-anim-btn', 'karyo-phila-stage',
    'karyo-meiosis-compare', 'pedigree-bayes-ribbon', 'pgx-multidose-toggle',
    'progress-insights-svg'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `beta.html sem #${id}`);
  }

  const pedLines = fs.readFileSync(path.join(ROOT, 'assets/js/beta/pedagogy_studio.js'), 'utf8').split(/\r?\n/).length;
  assert.ok(pedLines < 1250, `pedagogy_studio.js excedeu limite (${pedLines} linhas)`);

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("'./assets/js/beta/pedagogy_visuals.js'"));
  assert.ok(swSrc.includes("'./assets/js/beta/clinical_triad_visuals.js'"));
  const coreBlock = swSrc.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/)?.[1] || '';
  assert.ok(!coreBlock.includes('pedagogy_visuals.js'), 'pedagogy_visuals.js deve ficar em BETA_LAZY_ASSETS');
  assert.ok(!coreBlock.includes('clinical_triad_visuals.js'), 'clinical_triad_visuals.js deve ficar em BETA_LAZY_ASSETS');

  for (const lang of ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']) {
    const labsJson = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/labs.json`), 'utf8'));
    const evalJson = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/eval_ui.json`), 'utf8'));
    assert.ok(labsJson.exact['Animar t(9;22)'], `${lang}/labs.json sem "Animar t(9;22)"`);
    assert.ok(labsJson.exact['Regime Multidose (q8h)'], `${lang}/labs.json sem "Regime Multidose (q8h)"`);
    assert.ok(evalJson.exact['Simulados ENEM (%)'], `${lang}/eval.json sem "Simulados ENEM (%)"`);
  }
});
