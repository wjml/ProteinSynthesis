import test from 'node:test';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {
  analyzeSequence,
  computeSantaLuciaTm,
  findSixFrameOrfs,
  reverseComplementDna
} from '../../assets/js/shared/bioinformatics.js';

const dnaArb = fc.stringMatching(/^[ATCG]{0,120}$/);

test('property: reverseComplementDna e involutiva para qualquer DNA valido', () => {
  fc.assert(
    fc.property(dnaArb, (dna) => {
      assert.equal(reverseComplementDna(reverseComplementDna(dna)), dna);
    }),
    { numRuns: 150 }
  );
});

test('property: analyzeSequence nunca lanca excecao e produz metricas finitas em qualquer entrada', () => {
  fc.assert(
    fc.property(
      fc.oneof(dnaArb, fc.string({ maxLength: 180 })),
      fc.constantFrom('standard', 'mito_vert'),
      (raw, geneticCode) => {
        const res = analyzeSequence(raw, { geneticCode });
        assert.ok(res && typeof res === 'object');
        assert.ok(Number.isFinite(res.gcPercent) && res.gcPercent >= 0 && res.gcPercent <= 100);
        assert.ok(Number.isFinite(res.biochemistry.mwDa));
        assert.ok(Number.isFinite(res.biochemistry.pI));
        assert.ok(Number.isFinite(res.biochemistry.netCharge74));
        assert.ok(Number.isFinite(res.biochemistry.gravy));
        assert.equal(res.orfs.length, 6);
      }
    ),
    { numRuns: 120 }
  );
});

test('property: computeSantaLuciaTm retorna Tm >= 0 e GC em [0, 100] sem NaN', () => {
  fc.assert(
    fc.property(fc.oneof(dnaArb, fc.string({ maxLength: 80 })), (seq) => {
      const r = computeSantaLuciaTm(seq);
      assert.ok(Number.isFinite(r.tm) && r.tm >= 0);
      assert.ok(Number.isFinite(r.gcPct) && r.gcPct >= 0 && r.gcPct <= 100);
      assert.ok(Number.isFinite(r.dH) && Number.isFinite(r.dS));
    }),
    { numRuns: 120 }
  );
});

test('property: findSixFrameOrfs retorna sempre 6 quadros (+1..+3, -1..-3)', () => {
  fc.assert(
    fc.property(dnaArb, (dna) => {
      const frames = findSixFrameOrfs(dna);
      assert.equal(frames.length, 6);
      assert.deepEqual(frames.map((f) => f.frame), ['+1', '+2', '+3', '-1', '-2', '-3']);
    }),
    { numRuns: 100 }
  );
});
