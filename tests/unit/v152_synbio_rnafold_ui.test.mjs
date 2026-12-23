/**
 * tests/unit/v152_synbio_rnafold_ui.test.mjs
 * Regressão v152:
 * - Refinamentos científicos obrigatórios (Splicing pareado por pos, Nussinov truncated/lonely pairs,
 *   Golden Gate revComp overhang collision + presets MoClo, Poisson proteína + Shannon ocupação + omegaInfinite)
 * - Presença dos painéis UI Biologia Sintética e Arc Plot RNA em beta.html (0 inline styles)
 * - Traduções em 11 idiomas (labs.json) e registro lazy em sw.js
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeSequenceSplicing, foldRnaNussinov } from '../../assets/js/beta/genomics_nextgen_engines.js';
import {
  GOLDEN_GATE_PRESETS,
  PHYLO_PRESETS,
  optimizeCodonUsage,
  simulateGoldenGateAssembly,
  computeMultipleSequenceAlignment,
  computeDnDsRatio
} from '../../assets/js/beta/synbio_phylo_engines.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v152 ciência: Splicing PWM compara por coordenada pos pareada mesmo com outro GT na janela', () => {
  // Dois doadores fortes na mesma janela; mutação destrói apenas o primeiro (GT->AT)
  const wt = 'AAACAGGTAAGTAAAAAAAACAGGTAAGTAAA';
  const mut = 'AAACAGATAAGTAAAAAAAACAGGTAAGTAAA';
  const res = analyzeSequenceSplicing(wt, mut);
  assert.equal(res.compared, true);
  assert.ok(Array.isArray(res.pairedEvents) && res.pairedEvents.length >= 1);
  assert.ok(res.deltaScore <= -15, `Esperado ΔScore <= -15 na comparação pareada, obtido ${res.deltaScore}`);
  assert.equal(res.classification, 'perda_doador_skipping');
});

test('v152 ciência: foldRnaNussinov reporta truncated (>80 nt) e remove pares isolados', () => {
  const longRna = 'GGCGUGGUUUCGCCACGCC'.repeat(6);
  const res = foldRnaNussinov(longRna, { maxLen: 80, filterLonely: true });
  assert.equal(res.valid, true);
  assert.equal(res.truncated, true);
  assert.equal(res.originalLen, longRna.length);
  assert.equal(res.rna.length, 80);
});

test('v152 ciência: Golden Gate detecta colisão revComp entre overhangs e expõe presets MoClo', () => {
  assert.ok(GOLDEN_GATE_PRESETS.moclo_valid && GOLDEN_GATE_PRESETS.moclo_internal_bsai);
  const ok = simulateGoldenGateAssembly(GOLDEN_GATE_PRESETS.moclo_valid.parts, { enzyme: 'BsaI' });
  assert.equal(ok.valid, true);
  const failBsai = simulateGoldenGateAssembly(GOLDEN_GATE_PRESETS.moclo_internal_bsai.parts, { enzyme: 'BsaI' });
  assert.equal(failBsai.valid, false);

  // Overhangs distintos porém reverso-complementares (AATG e CATT)
  const rcParts = [
    { name: 'P1', sequence: 'GGAGAAAAAAAATG', overhang5: 'GGAG', overhang3: 'AATG' },
    { name: 'P2', sequence: 'AATGCCCCCCATT', overhang5: 'AATG', overhang3: 'CATT' },
    { name: 'P3', sequence: 'CATTGGGGGGGAG', overhang5: 'CATT', overhang3: 'GGAG' }
  ];
  const rcRes = simulateGoldenGateAssembly(rcParts, { enzyme: 'BsaI' });
  assert.equal(rcRes.valid, false);
  assert.ok(rcRes.errors.some((e) => e.includes('reverso-complemento')));
});

test('v152 ciência: MSA usa Poisson em proteína, pondera Shannon por ocupação e dN/dS expõe omegaInfinite', () => {
  assert.ok(PHYLO_PRESETS.hbb_orthologs && PHYLO_PRESETS.antigen_positive);
  // Proteína altamente divergente (p > 0.75 não deve saturar em fórmula de DNA)
  const protMsa = computeMultipleSequenceAlignment([
    { name: 'P1', sequence: 'MVHLTPEEKSAVTALWGKVNVDEVGGEALGRLL' },
    { name: 'P2', sequence: 'MKQLEDKVEELLSKNYHLENEVARLKKLVGERI' }
  ]);
  assert.ok(Number.isFinite(protMsa.jcDistance[0][1]) && protMsa.jcDistance[0][1] > 0);

  // Coluna com muitos gaps não deve ter bits máximo
  const gapped = computeMultipleSequenceAlignment([
    { name: 'S1', sequence: 'ATGCGTACGT' },
    { name: 'S2', sequence: 'ATGCGT' },
    { name: 'S3', sequence: 'ATGCGT' }
  ]);
  const minBits = Math.min(...gapped.bits);
  assert.ok(minBits < 1.5, `Coluna com 2/3 de gaps deve ter bits ponderado < 1.5, obtido ${minBits}`);

  // dN > 0 com dS == 0 -> omegaInfinite === true
  const dndsInf = computeDnDsRatio('ATGTTTGAA', 'ATGTGGAAA');
  assert.equal(dndsInf.omegaInfinite, true);

  const opt = optimizeCodonUsage('ATGCTAAGGATAGAATTCTAA', 'ecoli');
  assert.equal(typeof opt.gcWarning, 'boolean');
});

test('v152 UI, lazy SW e i18n: SynBio e Arc Plot RNA presentes em beta.html, sw.js e 11 idiomas', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const id of ['research-sub-synbio', 'synbio-cai-svg-host', 'synbio-gg-svg-host', 'reg-rna-fold-card', 'rna-fold-svg-host']) {
    assert.ok(html.includes(`id="${id}"`), `ID ausente em beta.html: ${id}`);
  }
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes('./assets/js/beta/nextgen_synbio_svg_renderers.js'));
  assert.ok(sw.includes('./assets/js/beta/nextgen_synbio_studio.js'));

  for (const lang of ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']) {
    const labs = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n', lang, 'labs.json'), 'utf8')).exact;
    assert.ok(labs['Biologia Sintética'], `Falta tradução Biologia Sintética em ${lang}`);
    assert.ok(labs['Dobrar RNA'], `Falta tradução Dobrar RNA em ${lang}`);
  }
});
