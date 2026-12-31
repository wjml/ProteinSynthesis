import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import {
  emitLensFocusFrom3d,
  emitLiveMutationRequest,
  buildMutationCascadeSummary
} from '../../assets/js/beta/linked_lens_bus.js';
import { buildShareActivityUrl } from '../../assets/js/beta/core/router.js';
import { encodeQrMatrix } from '../../assets/js/beta/qrcode_svg.js';
import { buildProtein3dScene } from '../../assets/js/beta/three/scene_protein_3d.js';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { analyzeSequence } from '../../assets/js/shared/bioinformatics.js';
import { normalizeResidues } from '../../assets/js/beta/protein_structure_engine.js';

test('v193: buildMutationCascadeSummary cobre HbA/HbS, CFTR dF508, beta-talassemia STOP, missense e sinonima', () => {
  const hba = analyzeSequence('TACCACGTGGACTGAGGACTCCTC');
  const hbs = analyzeSequence('TACCACGTGGACTGAGGACACCTC');

  const sHbS = buildMutationCascadeSummary({
    wildAnalysis: hba,
    curAnalysis: hbs,
    activeRef: { id: 'sickle' },
    model: { quaternaryKind: 'hbs', isSickleMode: true }
  });
  assert.equal(sHbS.hasMutation, true);
  assert.match(sHbS.siteLabel, /HbS|Val7/i);
  assert.match(sHbS.mrnaStage, /GAG.*GUG/);
  assert.match(sHbS.phenotypeStage, /Falciforme/i);

  const sCftr = buildMutationCascadeSummary({
    wildAnalysis: hba,
    curAnalysis: analyzeSequence('TACCACGTGGACTGAGGACTC'),
    activeRef: { id: 'cftr' },
    model: { quaternaryKind: 'cftr' }
  });
  assert.equal(sCftr.hasMutation, true);
  assert.match(sCftr.siteLabel, /ΔF508/);
  assert.match(sCftr.phenotypeStage, /ERAD/);

  const sThal = buildMutationCascadeSummary({
    wildAnalysis: hba,
    curAnalysis: analyzeSequence('TACCACGTGGACTGAATCCTCCTC'),
    activeRef: { id: 'thalassemia' },
    model: { quaternaryKind: 'truncated' }
  });
  assert.equal(sThal.hasMutation, true);
  assert.match(sThal.mrnaStage, /STOP/);
  assert.match(sThal.phenotypeStage, /NMD/);

  const wt = buildMutationCascadeSummary({
    wildAnalysis: hba,
    curAnalysis: hba,
    model: { quaternaryKind: 'hba' }
  });
  assert.equal(wt.hasMutation, false);
  assert.match(wt.siteLabel, /Wild-Type|HbA/i);
});

test('v193: emitLensFocusFrom3d e emitLiveMutationRequest sao Node-safe e resolvem indices corretamente', () => {
  const r1 = emitLensFocusFrom3d({ resIdx: 5 }, '3d-protein');
  assert.equal(r1.codonIdx, 5);
  const r2 = emitLensFocusFrom3d({ ntIdx: 19 }, '3d-dna');
  assert.equal(r2.codonIdx, 6);
  const m = emitLiveMutationRequest({ codonIdx: 6, newBase: 'a', source: '3d-protein' });
  assert.equal(m.ntIdx, 19);
  assert.equal(m.newBase, 'A');
});

test('v193: buildShareActivityUrl (Aula Pronta) + encodeQrMatrix geram link completo e matriz QR valida', () => {
  const url = buildShareActivityUrl({
    mode: 'workbench',
    lab: 'molecular',
    studio: 'structure',
    mut: 'sickle',
    layer: 'advanced',
    lang: 'en',
    poe: 'on',
    vm: '3d'
  });
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('mode'), 'workbench');
  assert.equal(parsed.searchParams.get('lab'), 'molecular');
  assert.equal(parsed.searchParams.get('studio'), 'structure');
  assert.equal(parsed.searchParams.get('mut'), 'sickle');
  assert.equal(parsed.searchParams.get('layer'), 'advanced');
  assert.equal(parsed.searchParams.get('lang'), 'en');
  assert.equal(parsed.searchParams.get('poe'), 'on');
  assert.equal(parsed.searchParams.get('vm'), '3d');

  const qr = encodeQrMatrix(url, { ecc: 'M' });
  assert.ok(qr.size >= 21 && qr.version >= 1 && qr.version <= 8);
  assert.equal(qr.grid.length, qr.size);
});

test('v193: buildProtein3dScene destaca sitios alterados em CFTR dF508 e beta-talassemia STOP com focusPresets', () => {
  const pal = {
    dark: false, cbSafe: false, bg: '#f8fafc', surface: '#ffffff', fg: '#0f172a', muted: '#64748b',
    accent: '#0f766e', danger: '#dc2626', warn: '#d97706', strandLead: '#2563eb', strandLag: '#7c3aed',
    apolar: '#d97706', polar: '#0d9488', acid: '#dc2626', basic: '#2563eb', iridescentEnd: '#38bdf8'
  };
  const matBank = createMolMaterialBank(THREE, pal);
  try {
    const cftrGrp = buildProtein3dScene(THREE, {
      model: { key: 'workbench', quaternaryKind: 'cftr', isDeltaF508: true, residues: normalizeResidues('MVHLTPEEKSAVTALWGKVNVD') },
      level: 4, progress: 300, detailLevel: 'intermediate'
    }, matBank);
    assert.ok(cftrGrp.userData.annotations.some((a) => a.label === 'Sítio ΔF508'));
    assert.ok(cftrGrp.userData.focusPresets.some((f) => f.label === 'Sítio ΔF508'));

    const stopGrp = buildProtein3dScene(THREE, {
      model: { key: 'workbench', quaternaryKind: 'truncated', residues: normalizeResidues('MVHLTP') },
      level: 4, progress: 300, detailLevel: 'intermediate'
    }, matBank);
    assert.ok(stopGrp.userData.annotations.some((a) => a.label === 'Sítio STOP'));
    assert.ok(stopGrp.userData.focusPresets.some((f) => f.label === 'Sítio STOP'));
  } finally {
    matBank.dispose();
  }
});

test('v193: novas chaves i18n de Aula Pronta e Cascata existem em todos os 11 idiomas (incluindo ar RTL)', () => {
  const langs = ['ar', 'de', 'en', 'es', 'fr', 'hi', 'it', 'ja', 'ko', 'ru', 'zh-CN'];
  for (const lang of langs) {
    const core = JSON.parse(fs.readFileSync(path.join('assets', 'i18n', lang, 'core.json'), 'utf8'));
    const studios = JSON.parse(fs.readFileSync(path.join('assets', 'i18n', lang, 'studios.json'), 'utf8'));
    assert.ok(core.exact['Aula Pronta (Link & QR)'], `${lang}/core.json sem Aula Pronta`);
    assert.ok(core.exact['Baixar QR (SVG)'], `${lang}/core.json sem Baixar QR (SVG)`);
    assert.ok(studios.exact['Comparação WT vs. Mutante'], `${lang}/studios.json sem Comparação WT vs. Mutante`);
    assert.ok(studios.exact['Sítio ΔF508'], `${lang}/studios.json sem Sítio ΔF508`);
  }
});
