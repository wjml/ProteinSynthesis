import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  VIEW_MODE_STORAGE_KEY,
  VIEW_MODE_EVENT,
  normalizeViewMode,
  is2dVisible,
  is3dVisible,
  getGlobalViewMode,
  setGlobalViewMode,
  subscribeGlobalViewMode,
  applyDualStageMode
} from '../../assets/js/beta/core/view_mode_3d.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function withDomMocks(fn) {
  const prevStorage = globalThis.localStorage;
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevCustomEvent = globalThis.CustomEvent;

  const store = new Map();
  const listeners = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); }
  };
  globalThis.CustomEvent = class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  };
  globalThis.window = {
    addEventListener: (type, cb) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(cb);
    },
    removeEventListener: (type, cb) => {
      listeners.get(type)?.delete(cb);
    },
    dispatchEvent: (ev) => {
      for (const cb of [...(listeners.get(ev.type) || [])]) cb(ev);
      return true;
    },
    matchMedia: () => ({ matches: true }) // reduced-motion path
  };
  globalThis.document = {
    body: { classList: { contains: () => false } },
    activeElement: null
  };

  try {
    return fn({ store });
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    if (prevCustomEvent === undefined) delete globalThis.CustomEvent;
    else globalThis.CustomEvent = prevCustomEvent;
  }
}

function createFakeEl() {
  const classes = new Set();
  const attrs = new Map();
  return {
    hidden: false,
    inert: false,
    dataset: {},
    style: {},
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: (k) => attrs.delete(k),
    getAttribute: (k) => attrs.get(k) ?? null,
    contains: () => false
  };
}

test('v180: view_mode_3d normaliza modos (2d/both/3d), persiste em localStorage e notifica subscribers', () => {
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
  assert.equal(VIEW_MODE_STORAGE_KEY, 'proteinSynthesis.viewMode3d');

  withDomMocks(({ store }) => {
    assert.equal(getGlobalViewMode(), '2d');
    const received = [];
    const unsub = subscribeGlobalViewMode((detail) => received.push(detail));
    assert.equal(setGlobalViewMode('both', { sourceId: 'repl' }), 'both');
    assert.equal(getGlobalViewMode(), 'both');
    assert.equal(store.get(VIEW_MODE_STORAGE_KEY), 'both');
    assert.equal(received.length, 1);
    assert.deepEqual(received[0], { mode: 'both', sourceId: 'repl' });

    unsub();
    setGlobalViewMode('3d', { sourceId: 'tx' });
    assert.equal(getGlobalViewMode(), '3d');
    assert.equal(received.length, 1, 'unsubscribe deve impedir novas notificações');
    assert.equal(VIEW_MODE_EVENT, 'ps:viewmode-changed');
  });
});

test('v180: applyDualStageMode gerencia transições 2d/both/3d, reduced-motion e callbacks onBeforeShow3d/onAfterHide3d', () => {
  withDomMocks(() => {
    const pair = {
      wrap: createFakeEl(),
      el2d: createFakeEl(),
      el3d: createFakeEl(),
      _morphToken: 0,
      _morphTimer: 0
    };
    const calls = [];
    const opts = {
      onBeforeShow3d: () => calls.push('show'),
      onAfterHide3d: () => calls.push('hide'),
      animate: true
    };

    applyDualStageMode(pair, '2d', '3d', opts);
    assert.equal(pair.wrap.dataset.viewMode, '3d');
    assert.equal(pair.el2d.hidden, true);
    assert.equal(pair.el3d.hidden, false);
    assert.equal(pair._morphToken, 1);
    assert.deepEqual(calls, ['show']);

    applyDualStageMode(pair, '3d', 'both', opts);
    assert.equal(pair.wrap.dataset.viewMode, 'both');
    assert.equal(pair.el2d.hidden, false);
    assert.equal(pair.el3d.hidden, false);
    assert.equal(pair._morphToken, 2);
    assert.deepEqual(calls, ['show', 'show']);

    applyDualStageMode(pair, 'both', '2d', opts);
    assert.equal(pair.wrap.dataset.viewMode, '2d');
    assert.equal(pair.el2d.hidden, false);
    assert.equal(pair.el3d.hidden, true);
    assert.equal(pair._morphToken, 3);
    assert.deepEqual(calls, ['show', 'show', 'hide']);
  });
});

test('v180: todos os 4 Estúdios + Dogma + Atlas + mol_stage_3d usam view_mode_3d e sw.js lazy', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 180, `sw.js version must be >= 180 (got ${verNum})`);

  const coreBlock = sw.slice(sw.indexOf('const BETA_CORE_ASSETS'), sw.indexOf('const BETA_LAZY_ASSETS'));
  const lazyBlock = sw.slice(sw.indexOf('const BETA_LAZY_ASSETS'));
  assert.equal(coreBlock.includes('view_mode_3d.js'), false, 'view_mode_3d.js must NOT inflate BETA_CORE_ASSETS');
  assert.ok(lazyBlock.includes('./assets/js/beta/core/view_mode_3d.js'), 'view_mode_3d.js must be in BETA_LAZY_ASSETS');
  assert.ok(lazyBlock.includes('./assets/style/beta/three_view_mode.css'), 'three_view_mode.css must be in BETA_LAZY_ASSETS');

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
