/**
 * tests/unit/v148_wave2_craft_ux_science.test.mjs
 * Regressão v148 (Onda 2 do Comitê):
 * - Sonificação Molecular Zero-CDN (audio_synth.js)
 * - Exportação de Figuras PNG/SVG (svg_export.js) nos 5 estúdios
 * - Piso tipográfico SVG >= 7.5px + tokenização var(--font-mono) + iluminação 3D adaptativa
 * - History API (router.js), Refazer Ctrl+Y (molecular_controller.js), Modo Conforto de Leitura / Dislexia
 * - Primer3-lite janela deslizante, Teste Exato de Wigginton HWE, Escape NMD por éxon longo (>400 nt) e ENEM visualSpec
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

test('v148: audio_synth.js expõe mapas químicos, default opt-in=false e no-op seguro em Node', async () => {
  const audio = await import('../../assets/js/beta/audio_synth.js');
  assert.equal(audio.isSoundFxEnabled(), false);
  assert.equal(audio.BASE_FREQS.A, 440);
  assert.ok(audio.AA_VOICE_MAP.apolar && audio.AA_VOICE_MAP.stop);
  assert.equal(audio.playBaseClick('G'), false);
  assert.equal(audio.playCodonChime('polar'), false);
  assert.equal(audio.playReplicationTick('gc'), false);
  assert.equal(audio.playFoldingChord(100), false);
});

test('v148: svg_export.js suporta withBg, caption/scaleBar, sanitização XML, exportSvgAsFile e 5 estúdios conectados', () => {
  const expSrc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/svg_export.js'), 'utf8');
  assert.doesNotMatch(expSrc, /paperMode|PAPER_TOKEN_OVERRIDES/);
  assert.match(expSrc, /export function exportSvgAsFile/);
  assert.match(expSrc, /replace\(\/"\/g,\s*"'"\)/);

  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  assert.doesNotMatch(html, /PNG \(Papel\)|Modo Papel|300\s*DPI/i);
  for (const id of ['dogma-export-png-btn', 'ribo-export-png-btn', 'tx-export-png-btn', 'repl-export-png-btn', 'prot-export-png-btn']) {
    assert.ok(html.includes(`id="${id}"`), `Botão ausente em beta.html: ${id}`);
  }

  for (const rel of [
    'assets/js/beta/dogma_central_studio.js',
    'assets/js/beta/ribosome_studio.js',
    'assets/js/beta/transcription_studio.js',
    'assets/js/beta/replication_studio.js',
    'assets/js/beta/protein_structure_studio.js'
  ]) {
    const s = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(s, /stageEl\?\.\s*querySelector\('svg'\)/, `stageEl indefinido em ${rel}`);
    assert.doesNotMatch(s, /dialog\.querySelector\('svg'\)/, `dialog.querySelector('svg') captura ícone em ${rel}`);
    assert.doesNotMatch(s, /paperMode/, `paperMode residual em ${rel}`);
  }
});

test('v148: piso tipográfico SVG >= 7.5px, var(--font-mono) tokenizado e iluminação 3D adaptativa', () => {
  const floorFiles = [
    'assets/js/beta/dogma_central_renderer.js',
    'assets/js/beta/visuals_atlas_dogma.js',
    'assets/js/beta/svg_3d_defs.js',
    'assets/js/beta/transcription_renderer.js'
  ];
  for (const rel of floorFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of src.matchAll(/font-size=['"](\d+(?:\.\d+)?)['"]|fontSize:\s*(\d+(?:\.\d+)?)\b/g)) {
      const n = Number(m[1] || m[2]);
      assert.ok(n >= 7.5, `font-size < 7.5 (${n}) encontrado em ${rel}`);
    }
  }
  for (const rel of ['assets/js/beta/visuals_atlas.js', 'assets/js/beta/visuals_atlas_dogma.js', 'assets/js/beta/visuals_labs.js']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(src, /['"]IBM Plex Mono,\s*monospace['"]/, `IBM Plex Mono hardcoded em ${rel}`);
  }
  const defs = fs.readFileSync(path.join(ROOT, 'assets/js/beta/svg_3d_defs.js'), 'utf8');
  assert.match(defs, /--svg-spec-hi/);
  assert.match(defs, /--svg-shade-lo/);
  assert.match(defs, /--svg-shadow-color/);
});

test('v148: History API (router.js), Refazer Ctrl+Y (molecular_controller.js), reading-comfort e forced-colors', () => {
  const router = fs.readFileSync(path.join(ROOT, 'assets/js/beta/core/router.js'), 'utf8');
  assert.match(router, /history\.pushState/);
  assert.match(router, /addEventListener\('popstate'/);

  const mc = fs.readFileSync(path.join(ROOT, 'assets/js/beta/workbench/molecular_controller.js'), 'utf8');
  assert.match(mc, /wbRedoStack/);

  const baseCss = fs.readFileSync(path.join(ROOT, 'assets/style/beta/base.css'), 'utf8');
  assert.match(baseCss, /body\.reading-comfort/);
  assert.match(baseCss, /@media \(forced-colors: active\)/);
});

test('v148: Primer3-lite janela deslizante, Wigginton Exact HWE e Escape NMD por éxon longo (>400 nt)', async () => {
  const { designPrimerPair, HBB_DIAGNOSTIC_RFLP } = await import('../../assets/js/beta/research_engines_bio.js');
  const pr = designPrimerPair(HBB_DIAGNOSTIC_RFLP.wt);
  assert.equal(pr.valid, true);
  assert.ok(Array.isArray(pr.candidates) && pr.candidates.length >= 1, 'Primer3-lite deve retornar candidates');
  assert.ok(Number.isFinite(pr.primerScore) && pr.primerScore >= 0 && pr.primerScore <= 100);
  assert.ok(pr.ampliconBp >= 200, `Amplicon HBB esperado >= 200 pb, obtido ${pr.ampliconBp}`);

  const { computeHweExactP, computeHardyWeinberg } = await import('../../assets/js/beta/labs.js');
  const exactEq = computeHweExactP(25, 50, 25);
  const exactDev = computeHweExactP(48, 4, 48);
  assert.ok(exactEq > 0.9, `Equilíbrio exato esperado > 0.9, obtido ${exactEq}`);
  assert.ok(exactDev < 0.001, `Desvio forte esperado < 0.001, obtido ${exactDev}`);

  const hwSmall = computeHardyWeinberg(0.1, 20, 16, 3, 1);
  assert.equal(hwSmall.lowExpectedCount, true);
  assert.ok(hwSmall.exactP >= 0 && hwSmall.exactP <= 1);

  const { evaluateNmdRule } = await import('../../assets/js/beta/advanced_genomics_engines.js');
  const longExon = evaluateNmdRule({ exonLengths: [120, 460, 140], ptcPosNt: 260, has3UtrIntron: false });
  assert.equal(longExon.outcome, 'escape');
  assert.equal(longExon.longExonEscape, true);

  const normalNmd = evaluateNmdRule({ exonLengths: [120, 140, 130, 180], ptcPosNt: 280, has3UtrIntron: false });
  assert.equal(normalNmd.outcome, 'nmd');
  assert.equal(normalNmd.longExonEscape, false);
});
