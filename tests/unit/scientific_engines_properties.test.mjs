import test from 'node:test';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {
  predictSecondaryStructure,
  analyzeTertiaryForces
} from '../../assets/js/beta/protein_structure_engine.js';
import {
  parsePdbOrCif,
  computeRamachandranAngles,
  projectBackbone3d
} from '../../assets/js/beta/pdb_ramachandran_engine.js';
import {
  computeCodonAdaptationIndex,
  optimizeCodonUsage,
  computeMultipleSequenceAlignment,
  buildNeighborJoiningTree,
  computeDnDsRatio
} from '../../assets/js/beta/synbio_phylo_engines.js';
import {
  findPamTargets,
  computePunnett,
  computeDihybrid,
  computeAbo,
  computeEpistasis,
  computeLinkage
} from '../../assets/js/beta/labs.js';

const aaArb = fc.stringMatching(/^[ACDEFGHIKLMNPQRSTVWY]{0,90}$/);
const aaNonEmptyArb = fc.stringMatching(/^[ACDEFGHIKLMNPQRSTVWY]{1,80}$/);
const dnaArb = fc.stringMatching(/^[ATCG]{0,120}$/);

const SENSE_CODONS = [
  'TTT', 'TTC', 'TTA', 'TTG', 'CTT', 'CTC', 'CTA', 'CTG',
  'ATT', 'ATC', 'ATA', 'ATG', 'GTT', 'GTC', 'GTA', 'GTG',
  'TCT', 'TCC', 'TCA', 'TCG', 'AGT', 'AGC', 'CCT', 'CCC',
  'CCA', 'CCG', 'ACT', 'ACC', 'ACA', 'ACG', 'GCT', 'GCC',
  'GCA', 'GCG', 'TAT', 'TAC', 'CAT', 'CAC', 'CAA', 'CAG',
  'AAT', 'AAC', 'AAA', 'AAG', 'GAT', 'GAC', 'GAA', 'GAG',
  'TGT', 'TGC', 'TGG', 'CGT', 'CGC', 'CGA', 'CGG', 'AGA',
  'AGG', 'GGT', 'GGC', 'GGA', 'GGG'
];
const senseCdsArb = fc
  .array(fc.constantFrom(...SENSE_CODONS), { minLength: 3, maxLength: 30 })
  .map((codons) => codons.join(''));

// ─── 1. protein_structure_engine.js ──────────────────────────────────────────

test('property: predictSecondaryStructure (Chou-Fasman) nunca gera NaN e soma exatamente 100%', () => {
  const validStates = new Set(['alpha', 'beta', 'turn', 'coil']);
  fc.assert(
    fc.property(fc.oneof(aaArb, fc.string({ maxLength: 100 })), (seq) => {
      const res = predictSecondaryStructure(seq);
      const n = res.items.length;
      assert.equal(res.counts.alpha + res.counts.beta + res.counts.turn + res.counts.coil, n);
      assert.ok(Number.isFinite(res.pctAlpha) && res.pctAlpha >= 0 && res.pctAlpha <= 100);
      assert.ok(Number.isFinite(res.pctBeta) && res.pctBeta >= 0 && res.pctBeta <= 100);
      assert.ok(Number.isFinite(res.pctTurnCoil) && res.pctTurnCoil >= 0 && res.pctTurnCoil <= 100);
      assert.ok(Number.isFinite(res.meanPa) && res.meanPa >= 0);
      assert.ok(Number.isFinite(res.meanPb) && res.meanPb >= 0);
      if (n > 0) {
        assert.equal(res.pctAlpha + res.pctBeta + res.pctTurnCoil, 100);
      }
      for (const it of res.items) {
        assert.ok(validStates.has(it.ss));
        assert.ok(Number.isFinite(it.pA) && it.pA > 0);
        assert.ok(Number.isFinite(it.pB) && it.pB > 0);
        assert.ok(Number.isFinite(it.pT) && it.pT > 0);
      }
    }),
    { numRuns: 140 }
  );
});

test('property: analyzeTertiaryForces sem NaN, invariante de Anfinsen e monotonicidade termica/ureia', () => {
  fc.assert(
    fc.property(
      aaNonEmptyArb,
      fc.double({ min: 0, max: 120, noNaN: true, noDefaultInfinity: true }),
      fc.double({ min: 0, max: 14, noNaN: true, noDefaultInfinity: true }),
      fc.boolean(),
      fc.boolean(),
      (seq, tempC, pH, hasDtt, hasUrea) => {
        const r = analyzeTertiaryForces(seq, { tempC, pH, hasDtt, hasUrea });
        assert.equal(r.primaryIntact, true);
        assert.ok(Number.isFinite(r.foldedPct) && r.foldedPct >= 0 && r.foldedPct <= 100);
        assert.ok(Number.isFinite(r.secondaryIntactPct) && r.secondaryIntactPct >= 0 && r.secondaryIntactPct <= 100);
        assert.ok(Number.isFinite(r.gravy));
        assert.ok(Number.isFinite(r.chargeAtPh));

        const cold = analyzeTertiaryForces(seq, { tempC: 37, pH, hasDtt, hasUrea: false });
        const hot = analyzeTertiaryForces(seq, { tempC: 85, pH, hasDtt, hasUrea: false });
        const urea = analyzeTertiaryForces(seq, { tempC: 37, pH, hasDtt, hasUrea: true });
        assert.ok(hot.foldedPct <= cold.foldedPct, 'Desnaturacao termica deve ser monotonica');
        assert.ok(urea.foldedPct <= cold.foldedPct, 'Ureia 8M nao deve aumentar foldedPct');
      }
    ),
    { numRuns: 120 }
  );
});

// ─── 2. pdb_ramachandran_engine.js ───────────────────────────────────────────

test('property: parsePdbOrCif e resiliente a entradas arbitrarias, PDB truncado e mmCIF malformado', () => {
  const fuzzPdbCifArb = fc.oneof(
    fc.string({ maxLength: 300 }),
    fc.array(
      fc.oneof(
        fc.constant('ATOM      1  CA  ALA A   1      10.000  20.000  30.000  1.00 90.00'),
        fc.constant('ATOM  broken line without coords'),
        fc.constant('HETATM    2  FE  HEM A 100      NaN     inf    1.0'),
        fc.constant('HELIX    1   1 ALA A    1  GLY A   10'),
        fc.constant('SHEET    1   A 2 ALA A   1  VAL A   5'),
        fc.string({ maxLength: 80 })
      ),
      { minLength: 1, maxLength: 14 }
    ).map((lines) => lines.join('\n')),
    fc.array(
      fc.oneof(
        fc.constant('loop_'),
        fc.constant('_atom_site.group_PDB'),
        fc.constant('_atom_site.label_atom_id'),
        fc.constant('_atom_site.label_comp_id'),
        fc.constant('_atom_site.label_asym_id'),
        fc.constant('_atom_site.label_seq_id'),
        fc.constant('_atom_site.Cartn_x'),
        fc.constant('_atom_site.Cartn_y'),
        fc.constant('_atom_site.Cartn_z'),
        fc.constant('ATOM CA ALA A 1 1.2 3.4 5.6'),
        fc.constant('HETATM FE HEM A 99 ? . NaN'),
        fc.string({ maxLength: 60 })
      ),
      { minLength: 1, maxLength: 16 }
    ).map((lines) => lines.join('\n'))
  );

  fc.assert(
    fc.property(fuzzPdbCifArb, (raw) => {
      const parsed = parsePdbOrCif(raw);
      assert.equal(parsed.residueCount, parsed.residues.length);
      for (const r of parsed.residues) {
        assert.ok(Number.isFinite(r.CA.x) && Number.isFinite(r.CA.y) && Number.isFinite(r.CA.z));
      }
      for (const h of parsed.hetAtoms) {
        assert.ok(Number.isFinite(h.x) && Number.isFinite(h.y) && Number.isFinite(h.z));
      }
    }),
    { numRuns: 120 }
  );
});

test('property: computeRamachandranAngles e projectBackbone3d mantem phi/psi em [-180, 180] e 0 NaN', () => {
  const stepArb = fc.record({
    dx: fc.double({ min: -0.6, max: 0.6, noNaN: true, noDefaultInfinity: true }),
    dy: fc.double({ min: -0.6, max: 0.6, noNaN: true, noDefaultInfinity: true }),
    dz: fc.double({ min: -0.6, max: 0.6, noNaN: true, noDefaultInfinity: true }),
    resName: fc.constantFrom('ALA', 'GLY', 'PRO', 'VAL', 'GLU', 'LYS')
  });

  fc.assert(
    fc.property(
      fc.array(stepArb, { minLength: 4, maxLength: 20 }),
      fc.double({ min: -Math.PI, max: Math.PI, noNaN: true, noDefaultInfinity: true }),
      fc.double({ min: -Math.PI, max: Math.PI, noNaN: true, noDefaultInfinity: true }),
      (steps, rotX, rotY) => {
        const residues = [];
        let x = 0;
        let y = 0;
        let z = 0;
        for (let i = 0; i < steps.length; i++) {
          const s = steps[i];
          const N = { x, y, z };
          const CA = { x: x + 0.9 + s.dx * 0.4, y: y + 0.4 + s.dy * 0.5, z: z + s.dz * 0.5 };
          const C = { x: CA.x + 0.9 + s.dy * 0.3, y: CA.y - 0.3 + s.dz * 0.4, z: CA.z + 0.3 + s.dx * 0.4 };
          const O = { x: C.x, y: C.y + 1.1, z: C.z };
          residues.push({ chain: 'A', resSeq: i + 1, resName: s.resName, N, CA, C, O, plddt: 85 });
          x = C.x + 1.25;
          y = C.y + s.dy * 0.2;
          z = C.z + s.dz * 0.2;
        }
        const rama = computeRamachandranAngles(residues);
        assert.ok(rama.outlierCount >= 0 && rama.outlierCount <= rama.totalMeasured);
        assert.ok(Number.isFinite(rama.alphaPct) && rama.alphaPct >= 0 && rama.alphaPct <= 100);
        assert.ok(Number.isFinite(rama.betaPct) && rama.betaPct >= 0 && rama.betaPct <= 100);
        assert.ok(Number.isFinite(rama.favoredPct) && rama.favoredPct >= 0 && rama.favoredPct <= 100);
        for (const pt of rama.points) {
          assert.ok(Number.isFinite(pt.phi) && pt.phi >= -180 && pt.phi <= 180);
          assert.ok(Number.isFinite(pt.psi) && pt.psi >= -180 && pt.psi <= 180);
        }
        const proj = projectBackbone3d(residues, { rotX, rotY, rama });
        assert.equal(proj.points.length, residues.length);
        for (const p of proj.points) {
          assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
          assert.ok(Number.isFinite(p.depth01) && p.depth01 >= 0 && p.depth01 <= 1);
        }
      }
    ),
    { numRuns: 100 }
  );
});

// ─── 3. synbio_phylo_engines.js ──────────────────────────────────────────────

test('property: CAI em [0, 1] e optimizeCodonUsage preserva 100% da proteina sem piorar CAI', () => {
  fc.assert(
    fc.property(
      fc.oneof(dnaArb, fc.string({ maxLength: 100 })),
      fc.constantFrom('ecoli', 'yeast', 'human'),
      fc.constantFrom('standard', 'mito_vert'),
      (raw, org, code) => {
        const r = computeCodonAdaptationIndex(raw, org, { sourceGeneticCode: code });
        assert.ok(Number.isFinite(r.cai) && r.cai >= 0 && r.cai <= 1);
        assert.ok(Number.isFinite(r.gcPct) && r.gcPct >= 0 && r.gcPct <= 100);
        assert.ok(r.codonCount >= 0);
      }
    ),
    { numRuns: 120 }
  );

  fc.assert(
    fc.property(senseCdsArb, fc.constantFrom('ecoli', 'yeast', 'human'), (cds, org) => {
      const opt = optimizeCodonUsage(cds, org, { avoidSites: [] });
      assert.equal(opt.proteinPreserved, true);
      assert.ok(Number.isFinite(opt.caiBefore) && opt.caiBefore >= 0 && opt.caiBefore <= 1);
      assert.ok(Number.isFinite(opt.caiAfter) && opt.caiAfter >= 0 && opt.caiAfter <= 1);
      assert.ok(opt.caiAfter >= opt.caiBefore - 1e-4);
    }),
    { numRuns: 100 }
  );
});

test('property: Star-MSA gera matrizes de distancia simetricas, diagonal 0 e arvore NJ valida', () => {
  const shortDnaArb = fc.stringMatching(/^[ATCG]{6,32}$/);
  fc.assert(
    fc.property(fc.array(shortDnaArb, { minLength: 2, maxLength: 5 }), (seqs) => {
      const entries = seqs.map((sequence, i) => ({ name: `Taxon_${i + 1}`, sequence }));
      const msa = computeMultipleSequenceAlignment(entries);
      const n = seqs.length;
      assert.equal(msa.aligned.length, n);
      for (const row of msa.aligned) assert.equal(row.length, msa.length);
      for (let i = 0; i < n; i++) {
        assert.equal(msa.pDistance[i][i], 0);
        assert.equal(msa.jcDistance[i][i], 0);
        for (let j = 0; j < n; j++) {
          assert.equal(msa.pDistance[i][j], msa.pDistance[j][i]);
          assert.equal(msa.jcDistance[i][j], msa.jcDistance[j][i]);
          assert.ok(Number.isFinite(msa.pDistance[i][j]) && msa.pDistance[i][j] >= 0 && msa.pDistance[i][j] <= 1);
          assert.ok(Number.isFinite(msa.jcDistance[i][j]) && msa.jcDistance[i][j] >= 0);
        }
      }
      for (const h of msa.entropy) assert.ok(Number.isFinite(h) && h >= 0);
      for (const b of msa.bits) assert.ok(Number.isFinite(b) && b >= 0);

      const nj = buildNeighborJoiningTree(msa.names, msa.jcDistance);
      assert.equal(nj.leavesCount, n);
      assert.ok(nj.newick.endsWith(';'));
      assert.equal(nj.newick.includes('NaN'), false);
    }),
    { numRuns: 80 }
  );
});

test('property: computeDnDsRatio e simetrica e zera dS/dN em sequencias identicas', () => {
  fc.assert(
    fc.property(senseCdsArb, senseCdsArb, (cdsA, cdsB) => {
      const ab = computeDnDsRatio(cdsA, cdsB);
      const ba = computeDnDsRatio(cdsB, cdsA);
      assert.ok(Number.isFinite(ab.dS) && ab.dS >= 0);
      assert.ok(Number.isFinite(ab.dN) && ab.dN >= 0);
      assert.equal(ab.omega, ba.omega);

      const self = computeDnDsRatio(cdsA, cdsA);
      assert.equal(self.dS, 0);
      assert.equal(self.dN, 0);
    }),
    { numRuns: 90 }
  );
});

// ─── 4. labs.js (CRISPR PAM + Punnett 100%) ──────────────────────────────────

test('property: findPamTargets valida PAM, protospacer=20nt, cortes em limites e ordenacao por score', () => {
  fc.assert(
    fc.property(
      dnaArb,
      fc.constantFrom('cas9', 'cas12a'),
      fc.boolean(),
      fc.boolean(),
      (dna, nuclease, includeNag, bothStrands) => {
        const targets = findPamTargets(dna, { nuclease, includeNag, bothStrands });
        for (let i = 0; i < targets.length; i++) {
          const t = targets[i];
          assert.equal(t.protospacer.length, 20);
          assert.ok(t.score >= 5 && t.score <= 99);
          assert.ok(t.gc >= 0 && t.gc <= 100);
          assert.ok(t.seedGc >= 0 && t.seedGc <= 100);
          assert.ok(t.cutPos >= 1 && t.cutPos < dna.length);
          if (nuclease === 'cas12a') {
            assert.match(t.pam, /^TTT[ACG]$/);
            assert.ok(t.cutPos < t.cutPosBottom && t.cutPosBottom < dna.length);
          } else {
            assert.match(t.pam, includeNag ? /^[ATCG][AG]G$/ : /^[ATCG]GG$/);
          }
          if (i > 0) {
            assert.ok(targets[i - 1].score >= t.score, 'Targets devem vir ordenados por score desc');
          }
        }
      }
    ),
    { numRuns: 140 }
  );
});

test('property: somatorio de probabilidades Punnett (Mono, Diibrido, ABO, Epistasia e Linkage) e sempre 100%', () => {
  const monoArb = fc.constantFrom('AA', 'Aa', 'aA', 'aa');
  const diArb = fc.tuple(monoArb, fc.constantFrom('BB', 'Bb', 'bB', 'bb')).map(([a, b]) => a + b);
  const aboArb = fc.constantFrom('IAIA', 'IAi', 'IBIB', 'IBi', 'IAIB', 'ii');

  fc.assert(
    fc.property(monoArb, monoArb, (p1, p2) => {
      const r = computePunnett(p1, p2);
      assert.equal(r.cells.length, 4);
      const sumCounts = Object.values(r.counts).reduce((a, b) => a + b, 0);
      assert.equal(sumCounts, 4);
      const pctSum = Object.values(r.counts).reduce((a, c) => a + (c / 4) * 100, 0);
      assert.equal(pctSum, 100);
    }),
    { numRuns: 60 }
  );

  fc.assert(
    fc.property(diArb, diArb, (p1, p2) => {
      const r = computeDihybrid(p1, p2);
      assert.equal(r.cells.length, 16);
      assert.equal(Object.values(r.counts).reduce((a, b) => a + b, 0), 16);
      const phenoPct = Object.values(r.phenoCounts).reduce((a, c) => a + (c / 16) * 100, 0);
      assert.equal(phenoPct, 100);
    }),
    { numRuns: 60 }
  );

  fc.assert(
    fc.property(aboArb, aboArb, (p1, p2) => {
      const r = computeAbo(p1, p2);
      assert.equal(r.cells.length, 4);
      const pctSum = Object.values(r.phenos).reduce((a, c) => a + (c / 4) * 100, 0);
      assert.equal(pctSum, 100);
    }),
    { numRuns: 60 }
  );

  for (const key of ['recessive', 'dominant', 'dup_recessive', 'dup_dominant']) {
    const r = computeEpistasis(key);
    const pctSum = Object.values(r.phenos).reduce((a, c) => a + (c / 16) * 100, 0);
    assert.equal(pctSum, 100);
  }

  fc.assert(
    fc.property(
      fc.double({ min: 0, max: 0.5, noNaN: true, noDefaultInfinity: true }),
      fc.constantFrom('coupling', 'repulsion'),
      fc.constantFrom('testcross', 'f2'),
      (rVal, phase, cross) => {
        const r = computeLinkage(rVal, phase, cross);
        const gamSum = r.gametes.reduce((a, g) => a + g.freq, 0);
        const phenoSum = Object.values(r.phenoFreqs).reduce((a, v) => a + v, 0);
        assert.ok(Math.abs(gamSum - 1) < 1e-9, `Soma gametas != 1: ${gamSum}`);
        assert.ok(Math.abs(phenoSum - 1) < 1e-9, `Soma fenotipos != 1: ${phenoSum}`);
      }
    ),
    { numRuns: 100 }
  );
});
