import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  VIEW_MODE_STORAGE_KEY,
  normalizeViewMode,
  is2dVisible,
  is3dVisible,
  getGlobalViewMode,
  setGlobalViewMode,
  subscribeGlobalViewMode
} from '../../assets/js/beta/core/view_mode_3d.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('v180: view_mode_3d normaliza modos (2d/both/3d) e calcula visibilidade estrita', () => {
  assert.equal(normalizeViewMode('2d'), '2d');
  assert.equal(normalizeViewMode('both'), 'both');
  assert.equal(normalizeViewMode('3d'), '3d');
  assert.equal(normalizeViewMode('invalid'), '2d');
  assert.equal(normalizeViewMode(null), '2d');

  assert.equal(is2dVisible('2d'), true);
  assert.equal(is3dVisible('2d'), false);

  assert.equal(is2dVisible('both'), true);
  assert.equal(is3dVisible('both'), true);

  assert.equal(is2dVisible('3d'), false);
  assert.equal(is3dVisible('3d'), true);

  // Node-safe default & unsubscribe
  assert.equal(VIEW_MODE_STORAGE_KEY, 'proteinSynthesis.viewMode3d');
  assert.equal(getGlobalViewMode(), '2d');
  assert.equal(setGlobalViewMode('both'), 'both');
  const unsub = subscribeGlobalViewMode(() => {});
  assert.equal(typeof unsub, 'function');
  unsub();
});

test('v180: todos os 4 Estúdios + Dogma + Atlas + mol_stage_3d usam view_mode_3d e sw.js v180 lazy', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 180, `sw.js version must be >= 180 (got ${verNum})`);

  const coreBlock = sw.slice(sw.indexOf('const BETA_CORE_ASSETS'), sw.indexOf('const BETA_LAZY_ASSETS'));
  const lazyBlock = sw.slice(sw.indexOf('const BETA_LAZY_ASSETS'));
  assert.equal(coreBlock.includes('view_mode_3d.js'), false, 'view_mode_3d.js must NOT inflate BETA_CORE_ASSETS');
  assert.ok(lazyBlock.includes('./assets/js/beta/core/view_mode_3d.js'), 'view_mode_3d.js must be in BETA_LAZY_ASSETS');

  const stage3d = fs.readFileSync(path.join(ROOT, 'assets/js/beta/three/mol_stage_3d.js'), 'utf8');
  assert.ok(stage3d.includes('playMorphFrom2d()') && stage3d.includes('playMorphTo2d()'), 'mol_stage_3d exposes 2D<->3D camera morph methods');
  assert.ok(stage3d.includes('syncWithGlobal') && stage3d.includes('is3dActive'), 'createToggleable3dController exposes syncWithGlobal & is3dActive');

  for (const rel of [
    'assets/js/beta/replication_studio.js',
    'assets/js/beta/transcription_studio.js',
    'assets/js/beta/ribosome_studio.js',
    'assets/js/beta/protein_structure_studio.js',
    'assets/js/beta/dogma_central_studio.js',
    'assets/js/beta/atlas_studio.js',
    'assets/js/beta/aa_svg_structures.js',
    'assets/js/beta/advanced_genomics_studio.js',
    'assets/js/beta/nextgen_synbio_studio.js',
    'assets/js/beta/workbench/lab_mendel_popgen.js',
    'assets/js/beta/workbench/lab_crispr_karyo.js'
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes('view_mode_3d.js'), `${rel} integrates view_mode_3d.js`);
  }
});
