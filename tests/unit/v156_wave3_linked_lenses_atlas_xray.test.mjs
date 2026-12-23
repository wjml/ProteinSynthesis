import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  emitLensFocus,
  clearLensFocus,
  getActiveLensCodon,
  initLinkedLensBus,
  captureCodonRects,
  runFrameshiftFlip
} from '../../assets/js/beta/linked_lens_bus.js';

const ROOT = path.resolve(process.cwd());

test('v156 linked_lens_bus: emitLensFocus, clearLensFocus e FLIP são 100% Node-safe', () => {
  assert.equal(initLinkedLensBus(), false);
  const res = emitLensFocus({ codonIdx: 3, source: 'test' });
  assert.equal(res.codonIdx, 3);
  assert.equal(getActiveLensCodon(), 3);
  clearLensFocus();
  assert.equal(getActiveLensCodon(), null);
  assert.equal(captureCodonRects(null).size, 0);
  assert.equal(runFrameshiftFlip(null, new Map()), 0);
});

test('v156 UI, Atlas Raio-X, SW lazy e i18n: presentes em beta.html, visuals_atlas, sw.js e 11 idiomas', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const id of ['wb-lens-hud', 'atlas-peel-switch', 'atlas-splice-play-btn']) {
    assert.ok(html.includes(`id="${id}"`), `beta.html sem #${id}`);
  }

  const visAtlas = fs.readFileSync(path.join(ROOT, 'assets/js/beta/visuals_atlas.js'), 'utf8');
  assert.ok(visAtlas.includes('data-peel-layer'));
  assert.ok(visAtlas.includes('atlas-lariat-anim'));
  assert.ok(visAtlas.includes('atlas-fiber-pulse'));

  const visClin = fs.readFileSync(path.join(ROOT, 'assets/js/beta/visuals_atlas_clinical.js'), 'utf8');
  assert.ok(visClin.includes('data-peel-layer'));
  assert.ok(visClin.includes('atlas-fork-collide'));

  const molCtrlLines = fs.readFileSync(path.join(ROOT, 'assets/js/beta/workbench/molecular_controller.js'), 'utf8').split(/\r?\n/).length;
  assert.ok(molCtrlLines < 1250, `molecular_controller.js excedeu limite (${molCtrlLines} linhas)`);

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes("'./assets/js/beta/linked_lens_bus.js'"));
  const coreBlock = swSrc.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/)?.[1] || '';
  assert.ok(!coreBlock.includes('linked_lens_bus.js'), 'linked_lens_bus.js deve ficar em BETA_LAZY_ASSETS');

  for (const lang of ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']) {
    const atlasJson = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/atlas.json`), 'utf8'));
    assert.ok(atlasJson.exact['Raio-X:'], `${lang}/atlas.json sem "Raio-X:"`);
    assert.ok(atlasJson.exact['Animar 1→3'], `${lang}/atlas.json sem "Animar 1→3"`);
  }
});
