import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

test('Série 8B — Replicação: superenrolamento estável, Topo ancorada nas fitas reais e data-focus="coil"', () => {
  const rr = fs.readFileSync(path.join(root, 'assets/js/beta/replication_renderer.js'), 'utf8');
  const sc = fs.readFileSync(path.join(root, 'assets/style/beta/studios_core.css'), 'utf8');

  assert.match(rr, /const wTight = Math\.PI \/ \(2\.35 \* pitch\)/);
  assert.doesNotMatch(rr, /reliefWave|flatRefSign/);
  assert.match(rr, /topoStrandPos = sampleRibbonAt\(pSamples, topoX\)/);
  assert.match(rr, /data-focus="coil"/);
  assert.match(sc, /\[data-focus-hover="coil"\] \[data-focus="coil"\]/);
});

test('Série 8B — Transcrição: pitch adaptativo sem isFlank fantasma, sampleAtX linear e fórmula contínua de bases', () => {
  const tr = fs.readFileSync(path.join(root, 'assets/js/beta/transcription_renderer.js'), 'utf8');
  const dg = fs.readFileSync(path.join(root, 'assets/js/beta/dna_glyphs.js'), 'utf8');

  assert.match(tr, /const geneCols = Math\.min\(dnaLen, 40\)/);
  assert.doesNotMatch(tr, /const isFlank = c >= dnaLen/);
  assert.match(tr, /const i0 = Math\.floor\(f\)/);
  assert.match(tr, /const splitT = smoothstep\(46, 66, absGap\)/);
  assert.match(tr, /const exitAnchorX = Math\.max/);
  assert.match(dg, /const minClearance = Math\.min\(2\.2/);
});
