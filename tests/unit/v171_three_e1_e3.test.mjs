import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildLipidBilayerInstanced, buildOrganicSurfaceGeometry } from '../../assets/js/beta/three/mol_primitives_3d.js';
import { buildAminoAcid3dScene, getAminoAcid3dTopologyKey, updateAminoAcid3dFrame } from '../../assets/js/beta/three/scene_aminoacid_3d.js';
import { buildPathology3dScene, getPathology3dTopologyKey, updatePathology3dFrame } from '../../assets/js/beta/three/scene_pathology_3d.js';
import { buildBdnaCanon3dScene, getBdnaCanon3dTopologyKey, updateBdnaCanon3dFrame } from '../../assets/js/beta/three/scene_bdna_canon_3d.js';
import { buildCrispr3dScene, getCrispr3dTopologyKey, updateCrispr3dState } from '../../assets/js/beta/three/scene_crispr_3d.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function assertFiniteGroup(group, label) {
  let meshes = 0;
  group.traverse((o) => {
    if (o.isMesh && o.geometry?.attributes?.position) {
      meshes++;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < Math.min(p.count, 120); i++) {
        assert.ok(Number.isFinite(p.getX(i)) && Number.isFinite(p.getY(i)) && Number.isFinite(p.getZ(i)), `${label}: finite pos`);
      }
    }
  });
  assert.ok(meshes > 0, `${label}: has meshes`);
}

test('v171: Cryo-EM AO [0.58..1.0], buildLipidBilayerInstanced e CRISPR anti-rebuild in-place', () => {
  const bank = createMolMaterialBank(THREE);
  const surf = buildOrganicSurfaceGeometry(THREE, [{ dir: [1, 0, 0], r: 1.5, sharp: 1.8 }, { dir: [-1, 0, 0], r: 0.9, sharp: 1.8 }], 2);
  const col = surf.attributes.color;
  let minC = 1;
  for (let i = 0; i < col.count; i++) minC = Math.min(minC, col.getX(i));
  assert.ok(minC < 0.72, `Cryo-EM AO reaches deep cavity shade (<0.72, got ${minC.toFixed(2)})`);
  surf.dispose();

  const bilayer = buildLipidBilayerInstanced(THREE, bank, { width: 6, depth: 3, holeRadius: 1.0, detailLevel: 'intermediate' });
  assertFiniteGroup(bilayer, 'lipidBilayer');

  const k1 = getCrispr3dTopologyKey({ nuclease: 'cas9', mismatches: [] });
  const k2 = getCrispr3dTopologyKey({ nuclease: 'cas9', mismatches: [2, 5] });
  assert.equal(k1, k2, 'CRISPR mismatch toggles must not trigger full rebuild');
  const cr = buildCrispr3dScene(THREE, { nuclease: 'cas9', mismatches: [] }, bank);
  updateCrispr3dState(cr, { mismatches: [3] }, THREE, bank);
  assert.equal(cr.userData.scanRange.hasMm, true);
  bank.dispose();
});

test('v171 E1: scene_aminoacid_3d suporta todos 20 aa + STOP, L/D espelho, WT->Mut e pH', () => {
  const bank = createMolMaterialBank(THREE);
  const all20 = ['GLY', 'ALA', 'VAL', 'LEU', 'ILE', 'MET', 'PHE', 'TYR', 'TRP', 'PRO', 'SER', 'THR', 'CYS', 'ASN', 'GLN', 'ASP', 'GLU', 'LYS', 'ARG', 'HIS'];
  for (const abbr of all20) {
    const g = buildAminoAcid3dScene(THREE, { abbr, pH: 7.4, repr: 'ballstick', detailLevel: 'intermediate' }, bank);
    assertFiniteGroup(g, `aa:${abbr}`);
  }
  const mir = buildAminoAcid3dScene(THREE, { abbr: 'VAL', showMirror: true, repr: 'cpk', pH: 2.0, detailLevel: 'advanced' }, bank);
  assertFiniteGroup(mir, 'aa:mirror');
  const mut = buildAminoAcid3dScene(THREE, { abbr: 'VAL', wildAbbr: 'GLU', pH: 11.0, detailLevel: 'basic' }, bank);
  assertFiniteGroup(mut, 'aa:wt_mut');
  const stop = buildAminoAcid3dScene(THREE, { abbr: 'STOP' }, bank);
  assertFiniteGroup(stop, 'aa:STOP');
  updateAminoAcid3dFrame(mir, 0.016);
  assert.ok(getAminoAcid3dTopologyKey({ abbr: 'TRP', showMirror: true }).includes('TRP'));
  bank.dispose();
});

test('v171 E2 & E3: Patologia (sickle/cftr/thalassemia) e B-DNA Canônico (B/A/Z) sem NaN + sw.js v171', () => {
  const bank = createMolMaterialBank(THREE);
  for (const diseaseKey of ['sickle', 'cftr', 'thalassemia']) {
    for (const isMut of [false, true]) {
      const g = buildPathology3dScene(THREE, { diseaseKey, isMut, deoxy: true, detailLevel: 'advanced' }, bank);
      assertFiniteGroup(g, `patho:${diseaseKey}:${isMut}`);
      updatePathology3dFrame(g, 0.016, 1500);
    }
  }
  assert.ok(getPathology3dTopologyKey({ diseaseKey: 'cftr', isMut: true }).includes('cftr|1'));

  for (const form of ['B', 'A', 'Z']) {
    const g = buildBdnaCanon3dScene(THREE, { pctA: 30, form, detailLevel: 'advanced' }, bank);
    assertFiniteGroup(g, `bdna:${form}`);
    updateBdnaCanon3dFrame(g, 0.016);
  }
  assert.ok(getBdnaCanon3dTopologyKey({ pctA: 24, form: 'Z' }).includes('24|Z'));

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for (const f of ['scene_aminoacid_3d.js', 'scene_pathology_3d.js', 'scene_bdna_canon_3d.js']) {
    assert.ok(sw.includes(`./assets/js/beta/three/${f}`), `sw.js must register ${f}`);
  }
  bank.dispose();
});
