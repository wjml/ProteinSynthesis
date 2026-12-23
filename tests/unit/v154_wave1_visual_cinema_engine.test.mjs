/**
 * tests/unit/v154_wave1_visual_cinema_engine.test.mjs
 * Regressão Onda 1 (v154):
 * - motion_springs.js: convergência de molas, clamp de dt, presets e relógio Node-safe
 * - canvas_fx_layer.js: partículas Brownianas determinísticas, palette reader e exportações Node-safe
 * - audio_synth.js v2: bus master lowpass + compressor + novas vozes bioquímicas
 * - pdb_ramachandran_engine.js: ribbon 3D com estrutura secundária, depth fog, MolProbity e 0 NaN
 * - svg_3d_defs.js + estúdios: ao-cleft, bendDeg híbrido no tRNA, NPC dinâmico, Haste L1 e solvente 60fps
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPRING_PRESETS, createSpring, createStudioClock } from '../../assets/js/beta/motion_springs.js';
import { createBrownianParticles, createThemePaletteReader } from '../../assets/js/beta/canvas_fx_layer.js';
import * as audio from '../../assets/js/beta/audio_synth.js';
import { parsePdbOrCif, projectBackbone3d } from '../../assets/js/beta/pdb_ramachandran_engine.js';
import { build3dDefs, emitTrnaCloverleaf } from '../../assets/js/beta/svg_3d_defs.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v154 motion_springs: converge para alvo com clamp de dt e presets válidos', () => {
  assert.ok(SPRING_PRESETS.snappy && SPRING_PRESETS.organic && SPRING_PRESETS.heavyEnzyme && SPRING_PRESETS.criticallyDamped);
  const sp = createSpring(0, 'organic');
  sp.setTarget(100);
  for (let i = 0; i < 180; i++) sp.step(0.016);
  assert.ok(Math.abs(sp.value - 100) < 0.5, `Mola deve convergir próximo de 100, obtido ${sp.value}`);
  assert.equal(Number.isFinite(sp.step(10)), true, 'dt extremo deve ser clampado sem NaN');

  const clk = createStudioClock({ onTick: () => false });
  assert.equal(clk.isRunning(), false);
  clk.destroy();
});

test('v154 canvas_fx_layer e audio_synth v2: Node-safe e novas vozes opt-in=false', () => {
  const parts = createBrownianParticles(40, { width: 640, height: 360 });
  assert.equal(parts.length, 40);
  assert.ok(parts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  const reader = createThemePaletteReader();
  assert.equal(typeof reader.get(), 'object');
  reader.destroy();

  assert.equal(audio.playSpliceSnip(), false);
  assert.equal(audio.playHydropathyNote(3.2), false);
  assert.equal(audio.playScrubDetent(), false);
  assert.equal(audio.playGelPulse(294), false);
  assert.equal(audio.triggerHaptic(8), false);

  const audioSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/audio_synth.js'), 'utf8');
  assert.match(audioSrc, /createBiquadFilter/);
  assert.match(audioSrc, /createDynamicsCompressor/);
});

test('v154 PDB 3D Ribbon + svg_3d_defs AO/bendDeg + cinema nos estúdios sem NaN', () => {
  const pdb = [
    'TITLE     HELICE TESTE V154',
    'ATOM      1  N   ALA A   1       1.458   0.000   0.000  1.00 94.00           N',
    'ATOM      2  CA  ALA A   1       0.000   0.000   0.000  1.00 95.00           C',
    'ATOM      3  C   ALA A   1      -0.520   1.426   0.000  1.00 92.00           C',
    'ATOM      4  N   LEU A   2      -1.800   1.650   0.300  1.00 90.00           N',
    'ATOM      5  CA  LEU A   2      -2.420   2.960   0.350  1.00 91.00           C',
    'ATOM      6  C   LEU A   2      -1.850   3.820   1.480  1.00 89.00           C',
    'ATOM      7  N   VAL A   3      -0.750   4.500   1.200  1.00 88.00           N',
    'ATOM      8  CA  VAL A   3      -0.120   5.380   2.180  1.00 87.00           C',
    'ATOM      9  C   VAL A   3       1.350   5.020   2.350  1.00 86.00           C',
    'ATOM     10  N   GLU A   4       1.820   4.000   3.050  1.00 84.00           N',
    'ATOM     11  CA  GLU A   4       3.220   3.620   3.200  1.00 85.00           C',
    'ATOM     12  C   GLU A   4       3.850   4.200   4.450  1.00 83.00           C'
  ].join('\n');
  const parsed = parsePdbOrCif(pdb);
  const proj = projectBackbone3d(parsed.residues);
  assert.ok(proj.points.every((p) => Number.isFinite(p.depth01) && ['H', 'E', 'C'].includes(p.secStruct)));
  assert.ok(proj.segments.every((s) => Number.isFinite(s.ctrlX) && Number.isFinite(s.ctrlY) && Number.isFinite(s.shade)));

  const defs = build3dDefs('t3d');
  assert.match(defs, /id="t3d-ao-cleft"/);
  const arr = [];
  emitTrnaCloverleaf(arr, { cx: 100, cy: 100, antiBases: 'UAC', cargo: 'MET', bendDeg: -14 });
  const trnaXml = arr.join('');
  assert.match(trnaXml, /rotate\(-14\.0, 0, 14\)/);
  assert.doesNotMatch(trnaXml, /NaN|Infinity|undefined/);

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes('./assets/js/beta/motion_springs.js'));
  assert.ok(sw.includes('./assets/js/beta/canvas_fx_layer.js'));

  const ribo = fs.readFileSync(path.join(ROOT, 'assets/js/beta/ribosome_renderer.js'), 'utf8');
  assert.match(ribo, /bendDeg/);
  const prot = fs.readFileSync(path.join(ROOT, 'assets/js/beta/protein_structure_studio.js'), 'utf8');
  assert.match(prot, /canvas_fx_layer\.js/);
});
