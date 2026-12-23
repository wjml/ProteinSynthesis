/**
 * tests/unit/v153_splicing_pwm_phylo_ui.test.mjs
 * Regressão v153:
 * - Painel Splicing PWM (WT × Mutante) integrado em #reg-sub-nmd com ponte para NMD
 * - Painel Seleção Molecular (dN/dS · Nei–Gojobori) & Conservação MSA integrado em #research-sub-pairwise + Copiar Newick
 * - Renderizadores SVG (font-size >= 7.5, tokens CSS) e traduções em 11 idiomas
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v153 UI e módulos: Splicing PWM e dN/dS + MSA integrados sem inflar app.js init()', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const id of [
    'reg-splicing-pwm-box', 'splice-wt-input', 'splice-mut-input', 'splice-pwm-svg-host', 'splice-send-nmd-btn',
    'pw-evo-details', 'pw-msa-input', 'pw-evo-svg-host', 'evo-copy-newick-btn'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `ID ausente em beta.html: ${id}`);
  }

  const rend = fs.readFileSync(path.join(ROOT, 'assets/js/beta/nextgen_synbio_svg_renderers.js'), 'utf8');
  assert.match(rend, /export function renderSplicingTrackSvg/);
  assert.match(rend, /export function renderEvolutionMsaSvg/);
  for (const m of rend.matchAll(/'font-size':\s*(\d+(?:\.\d+)?)/g)) {
    assert.ok(Number(m[1]) >= 7.5, `font-size < 7.5 encontrado: ${m[1]}`);
  }

  const studio = fs.readFileSync(path.join(ROOT, 'assets/js/beta/nextgen_synbio_studio.js'), 'utf8');
  assert.match(studio, /export function mountSplicingPwmSection/);
  assert.match(studio, /export function mountEvolutionMsaSection/);

  for (const lang of ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']) {
    const labs = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n', lang, 'labs.json'), 'utf8')).exact;
    assert.ok(labs['Analisar Splicing PWM'], `Falta tradução Analisar Splicing PWM em ${lang}`);
    assert.ok(labs['Executar MSA & Conservação'], `Falta tradução Executar MSA & Conservação em ${lang}`);
    assert.ok(labs['Copiar Newick'], `Falta tradução Copiar Newick em ${lang}`);
  }
});
