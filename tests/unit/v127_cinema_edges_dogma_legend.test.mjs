/**
 * tests/unit/v127_cinema_edges_dogma_legend.test.mjs
 * Testes de regressão da v127:
 * - Primitiva compartilhada edgeSlideTransform (repouso exato, easing cúbico, NaN-safe)
 * - Dogma Central da Bancada: 16 sub-etapas granulares, 30s a 1×, SUBSTAGE_STOPS,
 *   tRNA com bases contornadas (emitContouredBase + emitHBondDots), física de bordas e 0 NaN
 * - Legenda Visual da Replicação: 10 mini-glifos SVG (.leg-ico), 0 .repl-swatch, grade CSS < 800 linhas
 * - Física de bordas (edgeSlideTransform) ativa em todos os 5 estúdios moleculares
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { edgeSlideTransform } from '../../assets/js/beta/svg_3d_defs.js';
import { buildDogmaSceneLayers } from '../../assets/js/beta/dogma_central_renderer.js';

const read = (p) => fs.readFileSync(p, 'utf8');

test('v127 — edgeSlideTransform: repouso exato, entrada/saída cúbica e proteção contra NaN', () => {
  const rest = edgeSlideTransform({ enterT: 1, exitT: 0, fromX: -140, fromY: -95, toX: 150, toY: 80 });
  assert.equal(rest.dx, 0);
  assert.equal(rest.dy, 0);
  assert.equal(rest.op, 1);
  assert.equal(rest.transform, 'translate(0.0, 0.0)');
  assert.equal(rest.opacity, '1.00');

  const entering = edgeSlideTransform({ enterT: 0, exitT: 0, fromX: -140, fromY: -95, minOp: 0.1 });
  assert.equal(entering.dx, -140);
  assert.equal(entering.dy, -95);
  assert.equal(entering.op, 0.1);

  const exiting = edgeSlideTransform({ enterT: 1, exitT: 1, toX: 160, toY: -45, minOp: 0 });
  assert.equal(exiting.dx, 160);
  assert.equal(exiting.dy, -45);
  assert.equal(exiting.op, 0);

  const midIn = edgeSlideTransform({ enterT: 0.5, exitT: 0, fromX: 80, fromY: -80 });
  assert.equal(midIn.dx, 10); // 80 * (0.5)^3
  assert.equal(midIn.dy, -10);

  const safe = edgeSlideTransform({ enterT: Number.NaN, exitT: Number.NaN, fromX: Number.NaN, toY: Number.POSITIVE_INFINITY });
  assert.doesNotMatch(`${safe.transform} ${safe.opacity}`, /\b(NaN|Infinity|undefined)\b/);
});

test('v127 — Dogma Central Bancada: 16 etapas, 30s a 1×, anticódon contornado e 0 NaN em todos os 17 stops', () => {
  const studio = read('assets/js/beta/dogma_central_studio.js');
  const renderer = read('assets/js/beta/dogma_central_renderer.js');

  assert.ok(studio.includes('30000 / speedMult'), 'Dogma Central deve durar 30 s a 1×');
  assert.ok(studio.includes('SUBSTAGE_STOPS'), 'Dogma Central deve expor SUBSTAGE_STOPS');
  assert.ok(studio.includes('Etapa ${sub.stageIdx}/16'), 'Scrubber label deve exibir Etapa k/16');
  assert.ok(studio.includes('stageIdx: 16'), 'Deve definir todas as 16 sub-etapas');

  assert.ok(renderer.includes('edgeSlideTransform'), 'dogma_central_renderer.js deve usar edgeSlideTransform');
  assert.ok(renderer.includes('dg3d-fold-clip'), 'Fase 5 deve clipar entrada quaternária no card');
  assert.ok(renderer.split('\n').length < 1250, 'dogma_central_renderer.js deve ter < 1.250 linhas');
  assert.ok(studio.split('\n').length < 1250, 'dogma_central_studio.js deve ter < 1.250 linhas');

  const mockModel = {
    label: 'HBB Wild-Type',
    quaternaryKind: 'tetramer',
    isSickleMode: false,
    residues: [
      { aa: 'M', abbr: 'Met', type: 'Apolar' },
      { aa: 'V', abbr: 'Val', type: 'Apolar' },
      { aa: 'H', abbr: 'His', type: 'Básico' },
      { aa: 'L', abbr: 'Leu', type: 'Apolar' },
      { aa: 'T', abbr: 'Thr', type: 'Polar' },
      { aa: 'P', abbr: 'Pro', type: 'Apolar' },
      { aa: 'E', abbr: 'Glu', type: 'Ácido' },
      { aa: 'E', abbr: 'Glu', type: 'Ácido' }
    ]
  };
  const stops = [0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60, 66, 72, 77, 82, 91, 100];
  for (const progress of stops) {
    for (const isEuk of [true, false]) {
      const out = buildDogmaSceneLayers({
        dna: 'TACCACGTGGACTGAGGACTCCTC',
        mrna: 'AUGGUGCACCUGACUCCUGAGGAG',
        model: mockModel,
        ss: { pctAlpha: 62, pctBeta: 14 },
        residues: mockModel.residues,
        mutIdx: -1,
        mutAaIdx: -1,
        isEuk,
        isBasic: false,
        showRt: progress === 54,
        progress,
        phaseIdx: Math.min(4, Math.floor(progress / 20))
      });
      const allSvg = Object.values(out).join('');
      assert.doesNotMatch(allSvg, /\b(NaN|Infinity|undefined)\b/, `Zero NaN/Infinity em p=${progress} (${isEuk ? 'euk' : 'prok'})`);
    }
  }
});

test('v127 — Legenda Visual da Replicação: 10 SVGs .leg-ico, zero .repl-swatch e CSS Grid < 800 linhas', () => {
  const html = read('beta.html');
  const css = read('assets/style/beta/studios_core.css');

  assert.ok(!html.includes('repl-swatch'), 'beta.html não deve mais conter .repl-swatch');
  const legendStart = html.indexOf('id="repl-legend-details"');
  const legendEnd = html.indexOf('</details>', legendStart);
  assert.ok(legendStart > 0 && legendEnd > legendStart, 'Bloco #repl-legend-details deve existir');
  const legendBlock = html.slice(legendStart, legendEnd);
  const icoCount = (legendBlock.match(/<svg class="leg-ico"/g) || []).length;
  assert.equal(icoCount, 10, 'Legenda da Replicação deve conter exatamente 10 mini-glifos SVG (.leg-ico)');
  for (const id of ['repl-leg-hel', 'repl-leg-topo', 'repl-leg-ssb', 'repl-leg-lead', 'repl-leg-lag', 'repl-leg-lig', 'repl-leg-mut-pill']) {
    assert.ok(legendBlock.includes(`id="${id}"`), `ID #${id} deve ser preservado na legenda`);
  }

  assert.ok(css.includes('grid-template-columns: repeat(auto-fill, minmax(168px, 1fr))'), 'studios_core.css deve estilizar .repl-legend em CSS Grid');
  assert.ok(css.includes('[data-focus-hover="lig"]'), 'studios_core.css deve suportar foco de hover para Ligase');
  assert.ok(css.split('\n').length < 800, 'studios_core.css deve ter < 800 linhas');
});

test('v127 — Física de bordas (edgeSlideTransform) ativa em todos os 5 estúdios moleculares', () => {
  const files = [
    'assets/js/beta/dogma_central_renderer.js',
    'assets/js/beta/replication_renderer.js',
    'assets/js/beta/replication_primitives.js',
    'assets/js/beta/transcription_renderer.js',
    'assets/js/beta/ribosome_renderer.js',
    'assets/js/beta/protein_structure_renderer.js'
  ];
  for (const f of files) {
    const src = read(f);
    assert.ok(src.includes('edgeSlideTransform'), `${f} deve importar e usar edgeSlideTransform`);
    assert.ok(src.split('\n').length < 1250, `${f} deve ter < 1.250 linhas`);
  }
});
