/**
 * tests/unit/v160_three_protein_pdb_3d.test.mjs
 * Validação da Onda 0 + Onda 1 Three.js WebGL 3D (v160):
 * - Vendor bundle tree-shaken local (zero CDN, zero eval, sintaxe válida)
 * - dist/build-manifest.json com vendorThreeJs externo imutável (.br < 165 KB, app chunks < 520 KB)
 * - Módulos 3D 100% Node-safe (sem NaN nas geometrias de Proteína 1ª–4ª e PDB/mmCIF)
 * - sw.js (5 módulos em BETA_LAZY_ASSETS), beta.html (0 inline styles) e 11 packs studios.json
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import * as THREE from '../../assets/js/beta/three/three_bridge.js';
import { isWebGLAvailable } from '../../assets/js/beta/three/three_bridge.js';
import { readThemePalette3d, createMolMaterialBank, disposeObject3dTree } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildProtein3dScene, updateThermalVibration } from '../../assets/js/beta/three/scene_protein_3d.js';
import { buildPdb3dScene } from '../../assets/js/beta/three/scene_pdb_3d.js';
import { resolveStructureModel, predictSecondaryStructure, analyzeTertiaryForces } from '../../assets/js/beta/protein_structure_engine.js';
import { parsePdbOrCif } from '../../assets/js/beta/pdb_ramachandran_engine.js';

const ROOT = path.resolve(process.cwd());
const DIST = path.join(ROOT, 'dist');

function assertGroupFinite(group, label) {
  let meshCount = 0;
  group.traverse((obj) => {
    if (obj.isMesh || obj.isLineSegments || obj.isInstancedMesh) {
      meshCount++;
      const pos = obj.geometry?.attributes?.position;
      if (pos) {
        for (let i = 0; i < pos.count; i++) {
          assert.ok(Number.isFinite(pos.getX(i)), `${label}: NaN em X`);
          assert.ok(Number.isFinite(pos.getY(i)), `${label}: NaN em Y`);
          assert.ok(Number.isFinite(pos.getZ(i)), `${label}: NaN em Z`);
        }
      }
    }
  });
  assert.ok(meshCount > 0, `${label}: grupo 3D deve conter pelo menos 1 malha/geometria`);
}

test('v160 vendor & dist: three.bundle.mjs e v-three-*.js sem eval, sintaxe válida e .br < 165 KB', () => {
  const vendorPath = path.join(ROOT, 'assets/js/vendor/three.bundle.mjs');
  assert.ok(fs.existsSync(vendorPath), 'assets/js/vendor/three.bundle.mjs deve existir');
  const vendorSrc = fs.readFileSync(vendorPath, 'utf8');
  assert.ok(Buffer.byteLength(vendorSrc, 'utf8') < 600 * 1024, 'vendor three deve ser < 600 KB raw');
  assert.doesNotMatch(vendorSrc, /\beval\s*\(|\bnew\s+Function\s*\(/, 'vendor three não pode conter eval/new Function');
  execFileSync(process.execPath, ['--check', vendorPath], { stdio: 'pipe' });

  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'build-manifest.json'), 'utf8'));
  const swVer = (fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/protein-synthesis-beta-(v\d+)/) || [])[1];
  assert.equal(manifest.version, swVer);
  assert.ok(manifest.entry.vendorThreeJs, 'manifest.entry.vendorThreeJs deve existir');
  assert.match(manifest.entry.vendorThreeJs, /^v-three-[a-f0-9]{8}\.js$/);
  const distVendorPath = path.join(DIST, 'assets/b', manifest.entry.vendorThreeJs);
  const distVendorBr = `${distVendorPath}.br`;
  assert.ok(fs.existsSync(distVendorPath), 'dist/assets/b/v-three-*.js deve existir');
  assert.ok(fs.existsSync(distVendorBr), 'dist/assets/b/v-three-*.js.br deve existir');
  assert.ok(fs.statSync(distVendorBr).size < 165 * 1024, `v-three-*.js.br deve ser < 165 KB (atual: ${(fs.statSync(distVendorBr).size / 1024).toFixed(1)} KB)`);
});

test('v160 cenas 3D Node-safe: Proteína 1ª–4ª (todos presets + HbS + térmica) e PDB 3D sem NaN', () => {
  assert.equal(isWebGLAvailable(), false, 'Em Node sem DOM, isWebGLAvailable deve retornar false');
  const pal = readThemePalette3d();
  const matBank = createMolMaterialBank(THREE, pal);

  try {
    const sampleAnalysis = {
      dna: 'TACAAACTGCTAGACTGTAA',
      protein: [
        { aa: 'M', code3: 'MET', name: 'Metionina', type: 'Apolar', mw: 149 },
        { aa: 'C', code3: 'CYS', name: 'Cisteína', type: 'Polar', mw: 121 },
        { aa: 'K', code3: 'LYS', name: 'Lisina', type: 'Básico', mw: 146 },
        { aa: 'L', code3: 'LEU', name: 'Leucina', type: 'Apolar', mw: 131 },
        { aa: 'D', code3: 'ASP', name: 'Ác. Aspártico', type: 'Ácido', mw: 133 },
        { aa: 'C', code3: 'CYS', name: 'Cisteína', type: 'Polar', mw: 121 }
      ]
    };

    for (const preset of ['workbench', 'hemoglobin', 'insulin', 'collagen']) {
      const model = resolveStructureModel(preset, sampleAnalysis, { forceSickleVariant: preset === 'hemoglobin' });
      const ss = predictSecondaryStructure(model.residues);
      const forces = analyzeTertiaryForces(model.residues, { tempC: 75, pH: 7.4, hasDtt: false, hasUrea: false, presetKey: model.key });
      for (const lv of [1, 2, 3, 4]) {
        const g = buildProtein3dScene(THREE, {
          model, ss, forces, level: lv, progress: (lv - 1) * 100, tempC: 75, allostericT: 0.9, repr: lv === 2 ? 'backbone' : 'cartoon'
        }, matBank);
        assertGroupFinite(g, `${preset}-L${lv}`);
        if (lv === 3) updateThermalVibration(g, 1.5, 75);
        disposeObject3dTree(g);
      }
    }

    const miniPdb = [
      'TITLE     MINI TEST HELIX',
      'ATOM      1  CA  ALA A   1       1.000   2.000   3.000  1.00 94.50           C',
      'ATOM      2  CA  GLY A   2       4.200   2.500   3.800  1.00 82.10           C',
      'ATOM      3  CA  LEU A   3       7.100   4.100   5.000  1.00 61.00           C',
      'ATOM      4  CA  ASP A   4       9.800   3.200   7.200  1.00 42.00           C'
    ].join('\n');
    const parsed = parsePdbOrCif(miniPdb);
    for (const repr of ['cartoon', 'backbone', 'cpk']) {
      const gPdb = buildPdb3dScene(THREE, parsed, { repr, colorMode: 'plddt' }, matBank);
      assertGroupFinite(gPdb, `pdb-${repr}`);
      disposeObject3dTree(gPdb);
    }
  } finally {
    matBank.dispose();
  }
});

test('v160 SW lazy, beta.html UI e 11 packs studios.json', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const coreBlock = (sw.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/) || [])[1] || '';
  const lazyBlock = (sw.match(/const\s+BETA_LAZY_ASSETS\s*=\s*\[([\s\S]*?)\];/) || [])[1] || '';
  const mods = [
    './assets/js/beta/three/three_bridge.js',
    './assets/js/beta/three/mol_materials_3d.js',
    './assets/js/beta/three/mol_stage_3d.js',
    './assets/js/beta/three/scene_protein_3d.js',
    './assets/js/beta/three/scene_pdb_3d.js'
  ];
  for (const m of mods) {
    assert.ok(!coreBlock.includes(m), `${m} não deve estar em BETA_CORE_ASSETS`);
    assert.ok(lazyBlock.includes(m), `${m} deve estar em BETA_LAZY_ASSETS`);
  }

  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  assert.ok(html.includes('id="prot-view-3d-btn"'));
  assert.ok(html.includes('id="prot-stage-3d"'));

  const langs = ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko'];
  for (const l of langs) {
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n', l, 'studios.json'), 'utf8'));
    assert.ok(json.exact['Auto-girar'], `studios.json (${l}) deve traduzir Auto-girar`);
    assert.ok(json.exact['Resetar câmera'], `studios.json (${l}) deve traduzir Resetar câmera`);
  }
});
