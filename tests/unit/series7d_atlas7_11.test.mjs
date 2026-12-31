import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

test('Série 7D — Revisão Cap. 5: hemácia 3D opaca, legenda Heme/O₂ e barra de oxigenação separada', () => {
  const html = fs.readFileSync(path.join(root, 'beta.html'), 'utf8');
  const atlasJs = fs.readFileSync(path.join(root, 'assets/js/beta/visuals_atlas.js'), 'utf8');

  // Botão antigo não deve mais estar dentro de .inline-toggle-group de alelos
  assert.doesNotMatch(html, /id="atlas-hbs-oxy-toggle"/);
  assert.match(html, /id="atlas-hbs-oxy-bar"/);
  assert.match(html, /data-hbs-oxy="deoxy"/);
  assert.match(html, /data-hbs-oxy="oxy"/);

  // Hemácia bicôncava com color-mix opaco + arco especular inferior + legenda Heme/O2
  assert.match(atlasJs, /color-mix\(in srgb, var\(--danger\) 28%, (?:black|var\(--svg-shade-lo[^)]*\))\)" stop-opacity="0\.68"/);
  assert.match(atlasJs, /M296 71 Q313 76 330 71/);
  assert.match(atlasJs, />O₂</);
  assert.match(atlasJs, /'Heme'/);
});

test('Série 7D — Caps. 7–11: divisão modular, SW v114, Diíbrido 4×4, Grade 10×10, Meiose II, MT, trp/PARP e Artefato FAIL', () => {
  const html = fs.readFileSync(path.join(root, 'beta.html'), 'utf8');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const genJs = fs.readFileSync(path.join(root, 'assets/js/beta/visuals_atlas_genetics.js'), 'utf8') + '\n'
    + fs.readFileSync(path.join(root, 'assets/js/beta/visuals_atlas_cytogen.js'), 'utf8');
  const clinJs = fs.readFileSync(path.join(root, 'assets/js/beta/visuals_atlas_clinical.js'), 'utf8');

  // SW v114 + módulo split visuals_atlas_clinical.js
  assert.match(sw, /protein-synthesis-beta-v1[1-9]\d/);
  assert.match(sw, /visuals_atlas_clinical\.js/);
  assert.ok(genJs.split('\n').length < 1500, 'visuals_atlas_genetics.js deve ficar abaixo de 1500 linhas');
  assert.ok(clinJs.split('\n').length < 1500, 'visuals_atlas_clinical.js deve ficar abaixo de 1500 linhas');

  // Cap. 7: Diíbrido 9:3:3:1 + monohíbrido 1 lócus (sem hex solto) + Punnett interativo
  assert.match(html, /value="dihybrid"/);
  assert.match(genJs, /PUNNETT 4×4/);
  assert.match(genJs, /data-punnett-pheno/);
  assert.doesNotMatch(genJs, /#(dc2626|16a34a|eab308|f472b6|27272a|92400e)/i);

  // Cap. 8: Preset Seleção Forte restrito à camada intermediate/advanced + grade 10x10 + projeção 20 ger.
  assert.match(html, /data-hw-preset="selection"[^>]*data-visible-layers="intermediate advanced"/);
  assert.match(genJs, /AMOSTRA 10×10/);
  assert.match(genJs, /20 ger\.→p=/);

  // Cap. 9: Mitose sem teleporte + Meiose II 2 células -> 4 gametas + Pedigree MT e checkboxes
  assert.match(genJs, /mit3d-shadow/);
  assert.match(genJs, /showChiasma = mode !== 'mitosis' && pFloat >= 0\.45/);
  assert.match(genJs, /Meiose II \(2 Células → 4 Gametas\)/);
  assert.match(html, /value="MT"/);
  assert.match(html, /id="atlas-pedigree-geno"/);
  assert.match(html, /id="atlas-pedigree-consang"/);

  // Cap. 10: Abas trp e parp + Cromatina/NMD 3D sem #fff + a10r-rad-topo
  assert.match(html, /data-atlas-reg="trp"/);
  assert.match(html, /data-atlas-reg="parp"/);
  assert.match(clinJs, /build3dDefs\('a10r'\)/);
  assert.match(clinJs, /a10r-rad-topo/);
  assert.match(clinJs, /LETALIDADE SINTÉTICA/);
  assert.match(clinJs, /Antiterminador 2–3/);
  assert.doesNotMatch(clinJs, /fill="#fff"/i);

  // Cap. 11: Pileup NGS dinâmico + Termômetro ACMG 5 níveis + sem PP5 em brca1 + 5º caso Artefato FAIL
  assert.match(html, /data-clin-case="artifact"/);
  assert.match(clinJs, /MINI PILEUP NGS/);
  assert.match(clinJs, /99% \(Hom\. 1\/1 · HbSS\)/);
  assert.match(clinJs, /PS3·PS4·PM1·PM3·PP3·PP4/);
  assert.match(clinJs, /PS4_Mod/);
  assert.doesNotMatch(clinJs, /PP5/);
  assert.match(clinJs, /QC FAIL \(ARTEFATO\)/);
});
