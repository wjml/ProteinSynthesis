import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  createSimLoop,
  makeSvgDraggable,
  estimateBpFromRf,
  createWrightFisherPool,
  stepWrightFisherPool
} from '../../assets/js/beta/core/explorable_runtime.js';
import { computeGelMigration } from '../../assets/js/beta/research_engines_bio.js';

const ROOT = path.resolve(process.cwd());

test('v155 explorable_runtime: createSimLoop, estimateBpFromRf e Wright-Fisher pool funcionam em Node', () => {
  let steps = 0;
  const loop = createSimLoop({
    onStep: () => { steps++; return false; }
  });
  loop.play();
  assert.equal(steps, 1);
  assert.equal(loop.isPlaying(), false);
  loop.destroy();

  assert.equal(typeof makeSvgDraggable(null, '[data-x]'), 'function');

  // Calibração log-linear monotônica (Rf maior -> fragmento menor em pb)
  const ladder = [
    { bp: 1500, rf: 0.15 },
    { bp: 1000, rf: 0.28 },
    { bp: 500, rf: 0.50 },
    { bp: 200, rf: 0.78 },
    { bp: 100, rf: 0.95 }
  ];
  const bpHigh = estimateBpFromRf(0.28, ladder);
  const bpMid = estimateBpFromRf(0.50, ladder);
  const bpLow = estimateBpFromRf(0.78, ladder);
  assert.ok(Math.abs(bpHigh - 1000) <= 5, `Esperava ~1000 pb, veio ${bpHigh}`);
  assert.ok(Math.abs(bpMid - 500) <= 5, `Esperava ~500 pb, veio ${bpMid}`);
  assert.ok(Math.abs(bpLow - 200) <= 5, `Esperava ~200 pb, veio ${bpLow}`);
  assert.ok(bpHigh > bpMid && bpMid > bpLow);

  // Pool alélico Wright-Fisher preserva tamanho e bounds [0, 1]
  const pool = createWrightFisherPool({ n: 84, p: 0.6 });
  assert.equal(pool.individuals.length, 84);
  const r1 = stepWrightFisherPool(pool, { ne: 100, wAA: 1.0, wAa: 1.1, waa: 0.7 });
  assert.equal(r1.gen, 1);
  assert.ok(r1.p >= 0 && r1.p <= 1);
  assert.equal(r1.counts.AA + r1.counts.Aa + r1.counts.aa, 84);
  const r2 = stepWrightFisherPool(pool, { bottleneckN: 10, injectMigrants: 20, pMigrant: 0.2 });
  assert.equal(r2.gen, 2);
  assert.equal(r2.counts.AA + r2.counts.Aa + r2.counts.aa, 84);
});

test('v155 computeGelMigration: voltagem escala migração preservando padrão 100V', () => {
  const lanes = [{ label: 'WT', frags: [500, 200] }];
  const gDef = computeGelMigration({ lanes, runMin: 45 });
  const g100 = computeGelMigration({ lanes, runMin: 45, voltage: 100 });
  const g60 = computeGelMigration({ lanes, runMin: 45, voltage: 60 });
  const g150 = computeGelMigration({ lanes, runMin: 45, voltage: 150 });
  assert.equal(gDef.voltage, 100);
  assert.equal(gDef.lanes[1].bands[0].rf, g100.lanes[1].bands[0].rf);
  assert.ok(g60.lanes[1].bands[0].rf < g100.lanes[1].bands[0].rf);
  assert.ok(g150.lanes[1].bands[0].rf > g100.lanes[1].bands[0].rf);
});

test('v155 UI, SW lazy e i18n: controles exploráveis em beta.html, sw.js e 11 idiomas', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const id of [
    'gel-play-btn', 'gel-voltage-range', 'gel-ruler-toggle',
    'hw-swarm-play-btn', 'hw-swarm-bottleneck-btn', 'hw-swarm-migrant-btn', 'hw-swarm-stage',
    'mendel-sim100-btn', 'link-sim100-out',
    'rna-fold-play-btn', 'rna-fold-temp'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `beta.html sem #${id}`);
  }

  const visLabs = fs.readFileSync(path.join(ROOT, 'assets/js/beta/visuals_labs.js'), 'utf8');
  assert.ok(visLabs.includes("data-co-handle': 'locusB'") || visLabs.includes("'data-co-handle': 'locusB'"));
  assert.ok(visLabs.includes("'data-proto-idx'"));

  const resSvg = fs.readFileSync(path.join(ROOT, 'assets/js/beta/research_svg_renderers.js'), 'utf8');
  assert.ok(resSvg.includes("'data-gel-ruler'"));

  const rnaSvg = fs.readFileSync(path.join(ROOT, 'assets/js/beta/nextgen_synbio_svg_renderers.js'), 'utf8');
  assert.ok(rnaSvg.includes("'data-rna-nt-idx'"));

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("'./assets/js/beta/core/explorable_runtime.js'"));
  const coreBlock = swSrc.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/)?.[1] || '';
  assert.ok(!coreBlock.includes('explorable_runtime.js'), 'explorable_runtime.js deve ficar em BETA_LAZY_ASSETS');

  for (const lang of ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']) {
    const labsJson = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/labs.json`), 'utf8'));
    assert.ok(labsJson.exact['Correr Gel'], `${lang}/labs.json sem "Correr Gel"`);
    assert.ok(labsJson.exact['Simular 100 Meioses'], `${lang}/labs.json sem "Simular 100 Meioses"`);
    assert.ok(labsJson.exact["Dobrar 5'→3'"], `${lang}/labs.json sem "Dobrar 5'→3'"`);
  }
});
