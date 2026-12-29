import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import {
  createMolMaterialBank,
  readDetailLevel3d,
  disposeObject3dTree
} from '../../assets/js/beta/three/mol_materials_3d.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

test('v165: three.bundle.mjs exporta primitivas de estúdio PBR (< 600 KB raw, 0 eval)', () => {
  const bundlePath = path.join(ROOT, 'assets/js/vendor/three.bundle.mjs');
  const code = fs.readFileSync(bundlePath, 'utf8');
  assert.ok(Buffer.byteLength(code, 'utf8') < 600 * 1024, 'three.bundle.mjs must stay < 600 KB raw');
  assert.ok(!/\beval\s*\(|\bnew\s+Function\s*\(/.test(code), 'zero eval/new Function');
  for (const sym of [
    'ACESFilmicToneMapping',
    'SRGBColorSpace',
    'PMREMGenerator',
    'MeshPhysicalMaterial',
    'PCFSoftShadowMap',
    'ShadowMaterial',
    'IcosahedronGeometry',
    'PlaneGeometry',
    'BoxGeometry',
    'Plane'
  ]) {
    assert.ok(THREE[sym] !== undefined, `THREE.${sym} must be exported`);
  }
});

test('v165: mol_materials_3d usa MeshPhysicalMaterial, Fresnel depthWrite:false, safe-dispose e LOD Node-safe', () => {
  assert.equal(readDetailLevel3d(), 'intermediate');
  const bank = createMolMaterialBank(THREE);
  assert.ok(bank.helix instanceof THREE.MeshPhysicalMaterial, 'helix uses MeshPhysicalMaterial');
  assert.equal(bank.helix.userData.shared, true, 'bank materials marked shared');
  assert.ok(bank.vertexRibbon.vertexColors === true, 'vertexRibbon enables vertexColors');

  const shell = bank.makeEnzymeShell('#0ea5e9');
  assert.equal(shell.transparent, true);
  assert.equal(shell.depthWrite, false, 'enzyme shell must disable depthWrite');
  assert.equal(typeof shell.onBeforeCompile, 'function', 'Fresnel onBeforeCompile hook present');

  // Verify disposeObject3dTree preserves shared bank materials
  let sharedDisposed = false;
  const origDispose = bank.helix.dispose.bind(bank.helix);
  bank.helix.dispose = () => { sharedDisposed = true; origDispose(); };
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), bank.helix));
  disposeObject3dTree(grp);
  assert.equal(sharedDisposed, false, 'shared bank material must NOT be disposed by disposeObject3dTree');
  bank.helix.dispose = origDispose;
  shell.dispose();
  bank.dispose();
});

test('v165: atlas_3d_bridge corrige Cap. 2 (buildReplication3dScene) e sw.js registra mol_annotations_3d.js', () => {
  const bridge = fs.readFileSync(path.join(ROOT, 'assets/js/beta/three/atlas_3d_bridge.js'), 'utf8');
  assert.ok(bridge.includes('m.buildBdnaCanon3dScene') || bridge.includes('m.buildReplication3dScene'), 'atlas_3d_bridge Cap. 2 uses valid DNA 3D builder');
  assert.ok(!bridge.includes('m.buildDnaHelix3dScene'), 'no broken buildDnaHelix3dScene reference');

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 165, 'sw.js >= v165');
  assert.ok(sw.includes('./assets/js/beta/three/mol_annotations_3d.js'), 'sw.js registers mol_annotations_3d.js');
});
