/**
 * tests/unit/v150_wave3_synbio_pdb_embed.test.mjs
 * Testes unitários e de integração da v150:
 * - Biologia Sintética: CAI (Sharp & Li), otimização de códons (100% proteína + remoção de sítios), Golden Gate, GenBank round-trip
 * - Filogenética: Star-MSA (entropia Shannon, bits, consenso, p/JC), dN/dS (Nei-Gojobori), Neighbor-Joining Newick
 * - Estrutural 3D: parser .pdb e .cif/mmCIF, ângulos diedros de Ramachandran φ/ψ, projeção 3D sem NaN
 * - Servidor: /embed (frame-ancestors + sem X-Frame-Options) vs / (X-Frame-Options: DENY) e /api/v1/openapi.json
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  computeCodonAdaptationIndex,
  optimizeCodonUsage,
  simulateGoldenGateAssembly,
  formatGenBankRecord,
  parseGenBankRecord,
  computeMultipleSequenceAlignment,
  computeDnDsRatio,
  buildNeighborJoiningTree
} from '../../assets/js/beta/synbio_phylo_engines.js';
import {
  parsePdbOrCif,
  computeRamachandranAngles,
  projectBackbone3d
} from '../../assets/js/beta/pdb_ramachandran_engine.js';
import { loadEnvConfig } from '../../src/server/env.js';
import { createApp } from '../../server.js';

test('v150 SynBio: CAI e otimização preservam 100% da proteína e eliminam sítios EcoRI/BamHI/BsaI', () => {
  // Sequência contendo códons raros em E. coli (CTA, AGG, ATA) e sítio EcoRI (GAATTC = Glu-Phe) + BsaI (GGTCTC = Gly-Leu)
  const rawCds = 'ATGCTAAGGATAGAATTCGGTCTCGGATCCCCTTAA';
  const before = computeCodonAdaptationIndex(rawCds, 'ecoli');
  assert.ok(before.cai > 0 && before.cai < 0.7, `CAI inicial esperado baixo, obtido ${before.cai}`);

  const opt = optimizeCodonUsage(rawCds, 'ecoli', { avoidSites: ['GAATTC', 'GGATCC', 'GGTCTC'] });
  assert.equal(opt.proteinPreserved, true, 'Otimização deve preservar 100% da sequência de aminoácidos');
  assert.ok(opt.caiAfter > opt.caiBefore, `CAI deve aumentar (${opt.caiBefore} -> ${opt.caiAfter})`);
  assert.equal(opt.remainingSites.length, 0, `Nenhum sítio proibido deve restar: ${opt.remainingSites.join(',')}`);
  assert.ok(!opt.optimizedDna.includes('GAATTC'));
  assert.ok(!opt.optimizedDna.includes('GGATCC'));
  assert.ok(!opt.optimizedDna.includes('GGTCTC'));
});

test('v150 SynBio: Golden Gate valida overhangs circulares e bloqueia sítios internos BsaI', () => {
  const validParts = [
    { name: 'Promoter', sequence: 'GGAGTTGACAGCTAGCTCAGTCCTAGGTATAATGCTAGCTACTA', overhang5: 'GGAG', overhang3: 'ACTA' },
    { name: 'CDS', sequence: 'ACTAATGAAACGCATTAGCACCACCATTACCACCACCTTCG', overhang5: 'ACTA', overhang3: 'TTCG' },
    { name: 'Terminator', sequence: 'TTCGCCAGGCATCAAATAAAACGAAAGGCTCAGTCGAAAGGGAG', overhang5: 'TTCG', overhang3: 'GGAG' }
  ];
  const okRes = simulateGoldenGateAssembly(validParts, { enzyme: 'BsaI' });
  assert.equal(okRes.valid, true);
  assert.equal(okRes.circularValid, true);
  assert.ok(okRes.lengthBp > 80);

  const badParts = [
    { name: 'Promoter', sequence: 'GGAGGGTCTCACTA', overhang5: 'GGAG', overhang3: 'ACTA' },
    { name: 'CDS', sequence: 'ACTAATGAAAGGAG', overhang5: 'ACTA', overhang3: 'GGAG' }
  ];
  const badRes = simulateGoldenGateAssembly(badParts, { enzyme: 'BsaI' });
  assert.equal(badRes.valid, false);
  assert.ok(badRes.errors.some((e) => e.includes('BsaI')));
});

test('v150 SynBio: GenBank formatGenBankRecord + parseGenBankRecord round-trip fiel', () => {
  const seq = 'ATGGTGAGCAAGGGCGAGGAGCTGTTCACCGGGGTGGTGCCCATCCTGGTCGAGCTGGAC';
  const gb = formatGenBankRecord({
    locus: 'GFP_DEMO',
    definition: 'Enhanced GFP fragment',
    sequence: seq,
    topology: 'circular',
    features: [
      { type: 'CDS', start: 1, end: 60, strand: '+', label: 'eGFP', gene: 'gfp' }
    ]
  });
  assert.ok(gb.includes('LOCUS       GFP_DEMO'));
  assert.ok(gb.includes('ORIGIN'));
  assert.ok(gb.trim().endsWith('//'));

  const parsed = parseGenBankRecord(gb);
  assert.equal(parsed.locus, 'GFP_DEMO');
  assert.equal(parsed.topology, 'circular');
  assert.equal(parsed.sequence, seq);
  assert.equal(parsed.features.length, 1);
  assert.equal(parsed.features[0].gene, 'gfp');
});

test('v150 Filogenética: Star-MSA, entropia Shannon, dN/dS (Nei-Gojobori) e Neighbor-Joining Newick', () => {
  const fasta = [
    '>Human', 'ATGGTGCTGTCTCCTGCCGACAAGACCAAC',
    '>Chimp', 'ATGGTGCTGTCTCCTGCCGACAAGACCAAC',
    '>Mouse', 'ATGGTGCTCTCTGGGGAAGACAAAAGCAAC',
    '>Zebrafish', 'ATGAGTCTCTCTGATAAAGACAAAGCTGTC'
  ].join('\n');
  const msa = computeMultipleSequenceAlignment(fasta);
  assert.equal(msa.names.length, 4);
  assert.equal(msa.aligned.length, 4);
  assert.ok(msa.aligned.every((r) => r.length === msa.length));
  assert.equal(msa.pDistance[0][1], 0);
  assert.ok(msa.pDistance[0][3] > msa.pDistance[0][2]);
  assert.equal(msa.entropy.length, msa.length);
  assert.equal(msa.bits.length, msa.length);

  // dN/dS purificadora (apenas mutações sinônimas)
  const cds1 = 'ATGGTGCTGTCTCCTGCCGACAAGACCAAC';
  const cds2 = 'ATGGTACTTAGCCCAGCAGATAAAACTAAT';
  const dndsPur = computeDnDsRatio(cds1, cds2);
  assert.equal(dndsPur.selectionClass, 'purificadora');
  assert.ok(dndsPur.omega < 0.2);

  // Árvore Neighbor-Joining
  const nj = buildNeighborJoiningTree(msa.names, msa.jcDistance);
  assert.equal(nj.leavesCount, 4);
  assert.ok(nj.newick.endsWith(';'));
  assert.ok(nj.newick.includes('Human') && nj.newick.includes('Zebrafish'));
});

test('v150 Estrutural 3D: parser .pdb e .cif, Ramachandran φ/ψ e projeção 3D sem NaN', () => {
  // Mini-hélice α sintética em formato PDB (4 resíduos com N, CA, C)
  const pdbText = [
    'TITLE     MINI HELICE ALFA TESTE',
    'ATOM      1  N   ALA A   1       1.458   0.000   0.000  1.00 92.50           N',
    'ATOM      2  CA  ALA A   1       0.000   0.000   0.000  1.00 94.00           C',
    'ATOM      3  C   ALA A   1      -0.520   1.426   0.000  1.00 91.00           C',
    'ATOM      4  N   LEU A   2      -1.800   1.650   0.300  1.00 88.00           N',
    'ATOM      5  CA  LEU A   2      -2.420   2.960   0.350  1.00 90.00           C',
    'ATOM      6  C   LEU A   2      -1.850   3.820   1.480  1.00 89.00           C',
    'ATOM      7  N   VAL A   3      -0.750   4.500   1.200  1.00 85.00           N',
    'ATOM      8  CA  VAL A   3      -0.120   5.380   2.180  1.00 87.00           C',
    'ATOM      9  C   VAL A   3       1.350   5.020   2.350  1.00 86.00           C',
    'ATOM     10  N   GLU A   4       1.820   4.000   3.050  1.00 82.00           N',
    'ATOM     11  CA  GLU A   4       3.220   3.620   3.200  1.00 84.00           C',
    'ATOM     12  C   GLU A   4       3.850   4.200   4.450  1.00 83.00           C'
  ].join('\n');
  const parsedPdb = parsePdbOrCif(pdbText);
  assert.equal(parsedPdb.format, 'pdb');
  assert.equal(parsedPdb.residueCount, 4);

  const rama = computeRamachandranAngles(parsedPdb.residues);
  assert.equal(rama.totalMeasured, 2);
  assert.ok(rama.points.every((p) => p.phi >= -180 && p.phi <= 180 && p.psi >= -180 && p.psi <= 180));

  const proj = projectBackbone3d(parsedPdb.residues);
  assert.equal(proj.points.length, 4);
  assert.equal(proj.segments.length, 3);
  assert.ok(proj.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  assert.ok(proj.meanPlddt > 80);

  // Teste mmCIF
  const cifText = [
    'data_AF_TEST',
    "_struct.title 'AlphaFold Test'",
    'loop_',
    '_atom_site.group_PDB',
    '_atom_site.label_atom_id',
    '_atom_site.label_comp_id',
    '_atom_site.label_asym_id',
    '_atom_site.label_seq_id',
    '_atom_site.Cartn_x',
    '_atom_site.Cartn_y',
    '_atom_site.Cartn_z',
    '_atom_site.B_iso_or_equiv',
    'ATOM N MET A 1 0.0 0.0 0.0 95.0',
    'ATOM CA MET A 1 1.4 0.2 0.1 96.0',
    'ATOM C MET A 1 2.1 1.5 0.2 94.0',
    'ATOM CA ALA A 2 3.5 2.0 1.0 91.0'
  ].join('\n');
  const parsedCif = parsePdbOrCif(cifText);
  assert.equal(parsedCif.format, 'cif');
  assert.equal(parsedCif.residueCount, 2);
  assert.equal(parsedCif.title, 'AlphaFold Test');
});

test('v150 Servidor: GET /embed relaxa frame-ancestors sem X-Frame-Options, GET / mantém DENY, e /api/v1/openapi.json válido', async () => {
  const cfg = loadEnvConfig({
    NODE_ENV: 'test',
    TELEMETRY_DRIVER: 'memory',
    EMBED_ALLOWED_ORIGINS: 'https://moodle.exemplo.edu.br'
  });
  const { app, cleanup } = createApp(cfg);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const fetchRaw = (p) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: p }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject);
  });

  try {
    const rootRes = await fetchRaw('/');
    assert.equal(rootRes.status, 200);
    assert.equal(rootRes.headers['x-frame-options'], 'DENY');
    assert.ok(String(rootRes.headers['content-security-policy']).includes("frame-ancestors 'none'"));

    const embedRes = await fetchRaw('/embed');
    assert.equal(embedRes.status, 200);
    assert.equal(embedRes.headers['x-frame-options'], undefined);
    const embedCsp = String(embedRes.headers['content-security-policy'] || '');
    assert.ok(embedCsp.includes("frame-ancestors 'self' https://moodle.exemplo.edu.br"), `CSP inesperado em /embed: ${embedCsp}`);

    const oaRes = await fetchRaw('/api/v1/openapi.json');
    assert.equal(oaRes.status, 200);
    const spec = JSON.parse(oaRes.body);
    assert.equal(spec.openapi, '3.1.0');
    assert.ok(spec.paths['/api/v1/analyze']);
    assert.ok(spec.paths['/api/v1/catalog/diseases']);
    assert.ok(spec.paths['/healthz']);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await cleanup();
  }
});
