/**
 * tests/unit/v140_quiz_header_dna_homog.test.mjs
 * Testes unitários da Rodada 1 (v140):
 * - Quiz sem perfis rápidos e select #beta-quiz-diff na ordem Todas -> Fácil -> Fácil + Média -> Média -> Difícil
 * - Botão #beta-cb-toggle removido do header principal (mantido apenas em Configurações)
 * - Comprimento proporcional real da dupla-hélice B-DNA na Transcrição e Dogma Central (zero cauda vazia)
 * - Homogeneização 3D B-DNA (dna_glyphs.js como fonte única para Replicação, Transcrição e Dogma)
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  emitHelixRibbon,
  emitBackbonePhosphates,
  emitNucleotideSubstrate
} from '../../assets/js/beta/dna_glyphs.js';
import { buildDogmaSceneLayers } from '../../assets/js/beta/dogma_central_renderer.js';
import { buildPreMrnaModel } from '../../assets/js/beta/dogma_engine.js';
import { analyzeLocal } from '../../assets/js/beta/bio.js';
import { predictSecondaryStructure } from '../../assets/js/beta/protein_structure_engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v140 — Header sem botão de daltonismo e Quiz sem perfis rápidos com dificuldade ordenada', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  assert.ok(!html.includes('id="beta-cb-toggle"'), 'Botão #beta-cb-toggle deve ser removido do header principal');
  assert.ok(html.includes('id="cfg-cb-safe"'), 'Controle de daltonismo deve permanecer em Configurações');
  assert.ok(!html.includes('id="quiz-preset-em"'), 'Perfil rápido #quiz-preset-em deve ser removido');
  assert.ok(!html.includes('id="quiz-preset-grad"'), 'Perfil rápido #quiz-preset-grad deve ser removido');
  assert.ok(!html.includes('id="quiz-preset-pos"'), 'Perfil rápido #quiz-preset-pos deve ser removido');

  const diffMatch = html.match(/<select id="beta-quiz-diff">([\s\S]*?)<\/select>/);
  assert.ok(diffMatch, 'Select #beta-quiz-diff deve existir');
  const values = [...diffMatch[1].matchAll(/value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(values, ['all', 'facil', 'em', 'medio', 'dificil']);
});

test('v140 — Primitivas unificadas B-DNA 3D em dna_glyphs.js sem NaN e delegadas em replication_primitives.js', () => {
  const back = [];
  const halo = [];
  const front = [];
  const pts = [
    { x: 100, yTop: 80, yBot: 120, dTop: 0.7, dBot: -0.7, bubEnv: 0 },
    { x: 110, yTop: 84, yBot: 116, dTop: 0.8, dBot: -0.8, bubEnv: 0 },
    { x: 120, yTop: 90, yBot: 110, dTop: 0.5, dBot: -0.5, bubEnv: 0 }
  ];
  emitHelixRibbon(pts, true, 'var(--tpl-top)', back, halo, front);
  emitBackbonePhosphates(back, front, { x: 105, yTop: 82, yBot: 118, frontTop: true, frontBot: false });
  const sub = [];
  emitNucleotideSubstrate(sub, { tx: 200, ty: 100, base: 'A', isRna: true, progress: 0.45, dirY: -1 });
  emitNucleotideSubstrate(sub, { tx: 200, ty: 100, base: 'G', isRna: false, progress: 0.75, dirY: 1 });
  const joined = [...back, ...halo, ...front, ...sub].join('');
  assert.ok(joined.length > 200, 'Primitivas devem emitir SVG válido');
  assert.ok(!/NaN|Infinity|undefined/.test(joined), 'Primitivas B-DNA 3D não podem emitir NaN/Infinity/undefined');
  assert.ok(!joined.includes('rgba(255,255,255'), 'Brilho especular deve usar token CSS var(--ink-on-dark)');

  const replPrimSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/replication_primitives.js'), 'utf8');
  assert.ok(replPrimSrc.includes('emitHelixRibbon('), 'replication_primitives.js deve delegar fita para emitHelixRibbon');
  assert.ok(replPrimSrc.includes('emitBackbonePhosphates('), 'replication_primitives.js deve delegar fosfatos para emitBackbonePhosphates');
  assert.ok(replPrimSrc.includes('emitNucleotideSubstrate('), 'replication_primitives.js deve delegar substrato para emitNucleotideSubstrate');
});

test('v140 — Transcrição usa periodicidade 10,4 pb/volta, comprimento real sem cauda vazia e fonte >= 7.5px', () => {
  const txSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/transcription_renderer.js'), 'utf8');
  assert.ok(txSrc.includes('Math.PI / (5.2 * basePitch)'), 'Transcrição deve usar periodicidade B-DNA real 10,4 pb/volta');
  assert.ok(txSrc.includes('const dnaX1 = Math.min(maxDnaX1, Math.max(dnaX0 + 44, geneEndX + 18))'), 'Comprimento da dupla-hélice deve acompanhar o fim real da sequência');
  assert.ok(txSrc.includes('emitBackbonePhosphates('), 'Transcrição deve usar emitBackbonePhosphates unificado');
  assert.ok(txSrc.includes('emitNucleotideSubstrate('), 'Transcrição deve usar emitNucleotideSubstrate 3-partes');
  assert.ok(txSrc.includes('emit3dEnzymeBlob('), 'RNA Polimerase deve usar emit3dEnzymeBlob');
  assert.ok(!txSrc.includes('fontSize: 6.3') && !txSrc.includes('fontSize: 6.2'), 'Bases da Transcrição devem cumprir piso >= 7.5 px');
});

test('v140 — Dogma Central encerra B-DNA no tamanho real em sequências curtas (6 pb) e preserva fita codificante na bolha', () => {
  const dna = 'TACGTA';
  const analysis = analyzeLocal(dna);
  const model = buildPreMrnaModel(dna, { org: 'euk' });
  const residues = analysis.protein || [];
  const ss = predictSecondaryStructure(residues);
  const layers = buildDogmaSceneLayers({
    dna,
    mrna: analysis.mrna,
    model,
    ss,
    residues,
    mutIdx: -1,
    mutAaIdx: -1,
    isEuk: true,
    isBasic: false,
    showRt: false,
    progress: 34,
    phaseIdx: 1
  });
  const svgShort = Object.values(layers).join('');
  assert.ok(!/NaN|Infinity|undefined/.test(svgShort), 'Dogma Central curto não pode conter NaN/undefined');
  // Para 6 pb: txX1 = 56 + 14 + 5*24 + 16 = 206 -> rótulo direito 3' em x=214 (nunca em x=450!)
  assert.ok(svgShort.includes('x="214"'), 'Rótulo 3\' direito deve ancorar ao fim real da fita curta (x=214)');
  assert.ok(!svgShort.includes('x="450"'), 'Fita curta de 6 pb não deve se estender até x=450');
});
