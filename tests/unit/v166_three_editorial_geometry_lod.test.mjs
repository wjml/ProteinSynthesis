import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import {
  buildBishopRibbonGeometry,
  buildOrganicSurfaceGeometry,
  buildPorphyrinHemeGroup
} from '../../assets/js/beta/three/mol_primitives_3d.js';
import { buildPdb3dScene } from '../../assets/js/beta/three/scene_pdb_3d.js';
import { buildProtein3dScene, updateThermalVibration } from '../../assets/js/beta/three/scene_protein_3d.js';
import { buildReplication3dScene, updateReplication3dFrame } from '../../assets/js/beta/three/scene_dna_helix_3d.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function assertFiniteGroup(group) {
  let count = 0;
  group.traverse((o) => {
    if (o.isMesh || o.isInstancedMesh) {
      count++;
      const pos = o.geometry?.attributes?.position;
      if (pos) {
        for (let i = 0; i < Math.min(pos.count, 250); i++) {
          assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)), 'finite pos');
        }
      }
    }
  });
  assert.ok(count >= 2, `expected >= 2 meshes, got ${count}`);
}

test('v166: mol_primitives_3d gera Bishop ribbon com vertex colors, superfície Cryo-EM e porfirina sem NaN', () => {
  const bank = createMolMaterialBank(THREE);
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0.5, 0), new THREE.Vector3(2, 0, 0.4), new THREE.Vector3(3, 0.5, 0)];
  const styles = pts.map((_, i) => ({ w: i === 3 ? 0.08 : 0.3, h: 0.08, flat: true, color: new THREE.Color(i % 2 ? '#14b8a6' : '#6366f1') }));
  const geo = buildBishopRibbonGeometry(THREE, pts, styles, 10);
  assert.ok(geo.attributes.position.count > 20);
  assert.ok(geo.attributes.color.count === geo.attributes.position.count, 'vertex colors present');

  const orgGeo = buildOrganicSurfaceGeometry(THREE, [{ dir: [1, 0, 0], r: 1.2, sharp: 1.8 }], 2);
  assert.ok(orgGeo.attributes.position.count > 40);

  const heme = buildPorphyrinHemeGroup(THREE, bank, { boundO2: true, detailLevel: 'advanced' });
  assertFiniteGroup(heme);
  bank.dispose();
});

test('v166: scene_pdb_3d usa Bishop Ribbon + vertex colors pLDDT reais e pickItems', () => {
  const bank = createMolMaterialBank(THREE);
  const parsed = {
    residues: Array.from({ length: 16 }, (_, i) => ({
      chain: 'A',
      resSeq: i + 1,
      resName: i % 2 ? 'ALA' : 'TRP',
      plddt: i < 4 ? 95 : (i < 8 ? 78 : (i < 12 ? 58 : 35)),
      N: { x: i * 1.4 - 0.5, y: Math.sin(i) * 1.1, z: Math.cos(i) * 1.1 },
      CA: { x: i * 1.4, y: Math.sin(i) * 1.2, z: Math.cos(i) * 1.2 },
      C: { x: i * 1.4 + 0.5, y: Math.sin(i) * 1.1, z: Math.cos(i) * 1.1 }
    }))
  };
  const grp = buildPdb3dScene(THREE, parsed, { repr: 'cartoon', colorMode: 'plddt', detailLevel: 'advanced' }, bank);
  assertFiniteGroup(grp);
  assert.ok(grp.userData.legend?.length === 4, 'pLDDT legend has 4 tiers');
  let hasColorVar = false;
  let hasPickItems = false;
  grp.traverse((o) => {
    const col = o.geometry?.attributes?.color;
    if (col && col.count > 10) {
      const r0 = col.getX(0);
      for (let i = 1; i < col.count; i++) {
        if (Math.abs(col.getX(i) - r0) > 0.1) { hasColorVar = true; break; }
      }
    }
    if (o.userData?.pickItems?.length === 16) hasPickItems = true;
  });
  assert.ok(hasColorVar, 'pLDDT ribbon must vary vertex colors along residues');
  assert.ok(hasPickItems, 'PDB InstancedMesh must expose pickItems');
  bank.dispose();
});

test('v166: scene_protein_3d e scene_dna_helix_3d suportam LOD basic/intermediate/advanced sem NaN', () => {
  const bank = createMolMaterialBank(THREE);
  const sampleModel = {
    quaternaryKind: 'hemoglobin',
    isSickleMode: true,
    residues: [
      { aa: 'M', name: 'Met', type: 'Apolar' }, { aa: 'V', name: 'Val', type: 'Apolar' },
      { aa: 'H', name: 'His', type: 'Básico' }, { aa: 'L', name: 'Leu', type: 'Apolar' },
      { aa: 'T', name: 'Thr', type: 'Polar' }, { aa: 'P', name: 'Pro', type: 'Apolar' },
      { aa: 'E', name: 'Glu', type: 'Ácido' }, { aa: 'C', name: 'Cys', type: 'Polar' },
      { aa: 'W', name: 'Trp', type: 'Apolar' }, { aa: 'C', name: 'Cys', type: 'Polar' }
    ]
  };
  for (const detailLevel of ['basic', 'intermediate', 'advanced']) {
    for (const level of [1, 2, 3, 4]) {
      const grp = buildProtein3dScene(THREE, { model: sampleModel, level, detailLevel, allostericT: 0.8 }, bank);
      assertFiniteGroup(grp);
      updateThermalVibration(grp, 1.2, 75);
    }
    const dnaGrp = buildReplication3dScene(THREE, { dna: 'ATGGCCCTGTGGATGCGCCTCCTG', progress: 12, org: 'euk', trombone: true, detailLevel }, bank);
    assertFiniteGroup(dnaGrp);
    assert.ok(dnaGrp.userData.annotations?.length >= 3);
    assert.ok(dnaGrp.userData.focusPresets?.length >= 3);
    updateReplication3dFrame(dnaGrp, 0.016);
  }
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes('./assets/js/beta/three/mol_primitives_3d.js'), 'sw.js registers mol_primitives_3d.js');
  bank.dispose();
});
