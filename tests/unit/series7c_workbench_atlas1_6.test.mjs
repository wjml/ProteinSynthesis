import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isCodonBoundary, classifyMutation } from '../../assets/js/beta/workbench/molecular_tracks.js';
import { analyzeLocal } from '../../assets/js/beta/bio.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Série 7C: isCodonBoundary preserva fase reversa em janelas >360 nt (baseOffset + fullLen)', () => {
  const orfRev = { isReverse: true, offset: 0 };
  // fullLen = 370 (370 % 3 = 1). Em absIdx = 360: revIdx = 370 - 1 - 360 = 9 -> múltiplo de 3!
  assert.equal(isCodonBoundary(0, 10, orfRev, 360, 370), true);
  // Em absIdx = 361: revIdx = 8 -> não é múltiplo de 3
  assert.equal(isCodonBoundary(1, 10, orfRev, 360, 370), false);
});

test('Série 7C: classifyMutation detecta Start-loss (p.Met1?) e indel in-frame nonsense', () => {
  const wt = analyzeLocal('TACCACGTGGACTGAGGACTCCTC');
  const startLoss = analyzeLocal('AACCACGTGGACTGAGGACTCCTC');
  const r1 = classifyMutation(wt, startLoss);
  assert.equal(r1.isMut, true);
  assert.match(r1.label, /Start-loss/i);

  // Inserção in-frame de +3 nt contendo stop (ATT -> UAA)
  const inFrameStop = analyzeLocal('TACATTCACGTGGACTGAGGACTCCTC');
  const r2 = classifyMutation(wt, inFrameStop);
  assert.equal(r2.isMut, true);
  assert.match(r2.label, /Nonsense|Stop Prematuro/i);
});

test('Série 7C: Bancada usa "FITA REVERSA" e Atlas Caps. 1–6 corrigem CRISPR dTop/dBot, nCas9 HNH, crRNA, Roda Mito #2 e 0 hex em Cap. 5', () => {
  const ctrl = read('assets/js/beta/workbench/molecular_controller.js');
  assert.ok(ctrl.includes('FITA REVERSA'), 'molecular_controller.js deve usar FITA REVERSA');
  assert.ok(!ctrl.includes('TRANSCRIÇÃO REVERSA'), 'molecular_controller.js não deve chamar ORF reverso de TRANSCRIÇÃO REVERSA');

  const gen = read('assets/js/beta/visuals_atlas_genetics.js');
  assert.ok(gen.includes('dTop: Math.cos(ph)'), 'Cap. 6 CRISPR deve passar dTop/dBot para emitHelixRibbon');
  assert.ok(!gen.includes('zTop: Math.cos(ph)'), 'Cap. 6 CRISPR não deve passar zTop/zBot');
  assert.ok(gen.includes("crRNA 5'→3'"), 'Cap. 6 Cas12a deve rotular crRNA');
  assert.ok(gen.includes('Nick HNH (fita molde)'), 'Cap. 6 Base Editor nCas9(D10A) deve nickar fita molde inferior via HNH');

  const dogma = read('assets/js/beta/visuals_atlas_dogma.js');
  assert.ok(dogma.includes('getCodonTable(geneticCode)'), 'Cap. 4 Roda de Códons deve suportar Código Mitocondrial #2');
  assert.ok(dogma.includes("view === 'prok'"), 'Cap. 1 Dogma Central deve suportar visão Procarioto acoplada');

  const atlas = read('assets/js/beta/visuals_atlas.js');
  for (const hex of ['#f87171', '#ef4444', '#dc2626', '#991b1b', '#b91c1c', '#0f766e', '#b45309']) {
    assert.ok(!atlas.includes(hex), `visuals_atlas.js não deve conter hex fixo ${hex}`);
  }
  assert.ok(atlas.includes('ERAD'), 'Cap. 5 CFTR ΔF508 deve ilustrar retenção no RE / ERAD');
});
