import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('v179: WCAG AA em beta.html (h1 em Avaliacao, h2 no Atlas sem salto de nivel, role=tab em tablists)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');

  // Avaliacao possui <h1> para satisfazer page-has-heading-one
  const evalIdx = html.indexOf('id="view-evaluation"');
  assert.ok(evalIdx > 0);
  const evalSlice = html.slice(evalIdx, evalIdx + 500);
  assert.ok(evalSlice.includes('<h1'), '#view-evaluation must contain an <h1>');

  // Atlas concept-cards usam <h2> (sem salto <h1> -> <h3>)
  const atlasStart = html.indexOf('<article class="atlas-article"');
  const atlasEnd = html.indexOf('</article>', atlasStart);
  const atlasSlice = html.slice(atlasStart, atlasEnd);
  assert.equal(/<div class="concept-card"[^>]*>\s*<h3>/i.test(atlasSlice), false, 'Atlas concept-cards must use <h2> instead of <h3>');
  assert.ok(atlasSlice.includes('<h2>'), 'Atlas concept-cards contain <h2>');

  // .lab-basic-list e .lab-more-list nao usam role="tablist" invalido
  assert.equal(html.includes('class="lab-basic-list" role="tablist"'), false);
  assert.equal(html.includes('class="lab-more-list" role="tablist"'), false);

  // Sub-tablists reais possuem role="tab" + aria-selected
  for (const id of ['mendel-mode-tabs', 'research-mode-tabs', 'reg-mode-tabs', 'clin-mode-tabs']) {
    const start = html.indexOf(`id="${id}"`);
    assert.ok(start > 0, `found ${id}`);
    const block = html.slice(start, start + 900);
    assert.ok(block.includes('role="tab"') && block.includes('aria-selected="true"'), `${id} has role="tab" and aria-selected`);
  }
});

test('v179: Higiene de tokens 2D (0 #ffffff em clinica/synbio, Gel UV com --gel-bg), teclado qPCR e deep-link Pedigree', () => {
  const clin = fs.readFileSync(path.join(ROOT, 'assets/js/beta/clinical_triad_visuals.js'), 'utf8');
  const syn = fs.readFileSync(path.join(ROOT, 'assets/js/beta/nextgen_synbio_svg_renderers.js'), 'utf8');
  const resSvg = fs.readFileSync(path.join(ROOT, 'assets/js/beta/research_svg_renderers.js'), 'utf8');
  const atlas = fs.readFileSync(path.join(ROOT, 'assets/js/beta/atlas_studio.js'), 'utf8');

  assert.equal(clin.includes("'#ffffff'"), false, 'clinical_triad_visuals uses var(--on-danger)');
  assert.ok(clin.includes("var(--on-danger)"));
  assert.equal(syn.includes("'#ffffff'"), false, 'nextgen_synbio_svg_renderers uses var(--on-danger)');
  assert.ok(syn.includes("var(--on-danger)"));
  assert.ok(resSvg.includes("var(--gel-bg)") && resSvg.includes("aria-valuenow") && resSvg.includes("tabindex: 0"), 'RT-qPCR slider keyboard-accessible and Gel uses --gel-bg');
  assert.ok(atlas.includes("$('pedigree-pattern-select')"), 'Atlas Cap. 9 deep-link targets pedigree-pattern-select');

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 179, `sw.js version must be >= 179 (got ${verNum})`);
});
