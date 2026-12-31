import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isReducedMotion, shuffleCheckpointOptions } from '../../assets/js/beta/core/dom_utils.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Série 7B: tokens.css declara tokens --on-* de contraste semântico e .cb-safe completo', () => {
  const tokens = read('assets/style/beta/tokens.css');
  for (const tok of [
    '--on-strand-lead:',
    '--on-strand-lag:',
    '--on-danger:',
    '--on-success:',
    '--on-supercoil:',
    '--on-enz-hel:',
    '--on-enz-topo:',
    '--on-enz-primase:',
    '--on-enz-lig:',
    '--on-chem-acid:'
  ]) {
    assert.ok(tokens.includes(tok), `tokens.css deve declarar ${tok}`);
  }
  assert.match(tokens, /body\.dark-theme\.cb-safe[\s\S]*--on-chem-acid:\s*#0d1117/);
  assert.match(tokens, /body\.dark-theme\.cb-safe[\s\S]*--enz-hel:/);
});

test('Série 7B: CSS modularizado respeita < 1.050 linhas e usa --on-base-* / --on-accent sem texto branco fixo', () => {
  const cssDir = path.join(ROOT, 'assets/style/beta');
  for (const name of fs.readdirSync(cssDir)) {
    if (!name.endsWith('.css') || name === 'tokens.css') continue;
    const lines = read(`assets/style/beta/${name}`).split(/\r?\n/).length;
    assert.ok(lines < 1050, `${name} excede 1050 linhas (${lines})`);
  }
  const topbar = read('assets/style/beta/topbar.css');
  assert.match(topbar, /\.beta-btn-mini\.active[\s\S]*?\{[\s\S]*?color:\s*var\(--on-accent\)/);
  const tracks = read('assets/style/beta/workbench_tracks.css');
  assert.match(tracks, /\.nt-shape\.bg-A\s*\{[\s\S]*?color:\s*var\(--on-base-a\)/);
  const atlasEval = read('assets/style/beta/atlas_eval.css');
  assert.match(atlasEval, /\.chargaff-seg\.bg-A\s*\{[\s\S]*?color:\s*var\(--on-base-a\)/);
});

test('Série 7B: core/dom_utils.js exporta isReducedMotion e shuffleCheckpointOptions preservando resposta correta', () => {
  assert.equal(typeof isReducedMotion, 'function');
  assert.equal(isReducedMotion(), false);
  const sample = {
    question: 'Qual enzima abre a dupla-hélice?',
    options: ['Helicase', 'Ligase', 'Ribossomo', 'Polimerase'],
    correct: 0,
    explain: 'A Helicase rompe as pontes de hidrogênio.'
  };
  for (let i = 0; i < 12; i++) {
    const out = shuffleCheckpointOptions(sample);
    assert.equal(out.options.length, 4);
    assert.equal(out.options[out.correct], 'Helicase');
    assert.deepEqual([...out.options].sort(), [...sample.options].sort());
  }
});

test('Série 7B: modais dos estúdios em app.js abrem opacos (sem ViewTransition bleed-through) e estúdios usam isReducedMotion', () => {
  const appSrc = read('assets/js/beta/app.js');
  assert.ok(!appSrc.includes('runWithViewTransition(() => proteinCtrl'), 'openProtein não deve usar ViewTransition');
  assert.ok(!appSrc.includes('runWithViewTransition(() => ribosomeCtrl'), 'openRibosome não deve usar ViewTransition');
  assert.ok(!appSrc.includes('runWithViewTransition(() => replicationCtrl'), 'openReplication não deve usar ViewTransition');
  assert.ok(!appSrc.includes('runWithViewTransition(() => transcriptionCtrl'), 'openTranscription não deve usar ViewTransition');

  for (const rel of [
    'assets/js/beta/replication_studio.js',
    'assets/js/beta/transcription_studio.js',
    'assets/js/beta/ribosome_studio.js',
    'assets/js/beta/protein_structure_studio.js',
    'assets/js/beta/dogma_central_studio.js'
  ]) {
    const src = read(rel);
    assert.ok(src.includes('isReducedMotion'), `${rel} deve usar isReducedMotion`);
    assert.ok(!src.includes("window.matchMedia?.('(prefers-reduced-motion: reduce)')"), `${rel} não deve duplicar matchMedia reduced-motion`);
  }
});
