/**
 * tests/unit/v161_three_dna_dogma_3d.test.mjs
 * Validação da Onda 2 Three.js WebGL 3D (v161):
 * - Dupla-Hélice B-DNA & Forquilha de Replicação 3D (Prok/Euk, trombone, mismatch, animação)
 * - Palco 3D Contínuo do Dogma Central (5 estações, NPC octogonal, RT, HbS)
 * - SW lazy, beta.html UI e traduções nos 11 studios.json
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import * as THREE from '../../assets/js/beta/three/three_bridge.js';
import { readThemePalette3d, createMolMaterialBank, disposeObject3dTree } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildReplication3dScene, updateReplication3dFrame } from '../../assets/js/beta/three/scene_dna_helix_3d.js';
import { buildDogma3dScene, updateDogma3dFrame, getDogma3dCameraTarget } from '../../assets/js/beta/three/scene_dogma_3d.js';

const ROOT = path.resolve(process.cwd());

function assertGroupFinite(group, label) {
  let meshes = 0;
  group.traverse((o) => {
    if (o.isMesh || o.isLineSegments || o.isInstancedMesh) {
      meshes++;
      const p = o.geometry?.attributes?.position;
      if (p) {
        for (let i = 0; i < p.count; i++) {
          assert.ok(Number.isFinite(p.getX(i)), `${label}: NaN X`);
          assert.ok(Number.isFinite(p.getY(i)), `${label}: NaN Y`);
          assert.ok(Number.isFinite(p.getZ(i)), `${label}: NaN Z`);
        }
      }
    }
  });
  assert.ok(meshes > 0, `${label}: deve gerar malhas 3D`);
}

test('v161 Replicação B-DNA 3D: gera forquilha sem NaN para prok/euk, trombone e mismatch', () => {
  const matBank = createMolMaterialBank(THREE, readThemePalette3d());
  try {
    for (const org of ['prok', 'euk']) {
      for (const progress of [0, 12]) {
        const g = buildReplication3dScene(THREE, {
          dna: 'TACAAACTGCTAGACTGTAA',
          wildDna: 'TACAAACAGCTAGACTGTAA',
          progress,
          org,
          trombone: progress > 0,
          mismatchCol: 4
        }, matBank);
        assertGroupFinite(g, `repl-${org}-${progress}`);
        updateReplication3dFrame(g, 0.016);
        disposeObject3dTree(g);
      }
    }
  } finally {
    matBank.dispose();
  }
});

test('v161 Dogma Central 3D: gera 5 estações (NPC, RT, HbS) sem NaN', () => {
  const matBank = createMolMaterialBank(THREE, readThemePalette3d());
  try {
    for (let phaseIdx = 0; phaseIdx < 5; phaseIdx++) {
      assert.ok(Number.isFinite(getDogma3dCameraTarget(phaseIdx)));
      const g = buildDogma3dScene(THREE, {
        progress: phaseIdx * 24,
        phaseIdx,
        isEuk: phaseIdx % 2 === 0,
        showRt: phaseIdx === 1,
        isSickle: phaseIdx === 4
      }, matBank);
      assertGroupFinite(g, `dogma-p${phaseIdx}`);
      updateDogma3dFrame(g, 0.016);
      disposeObject3dTree(g);
    }
  } finally {
    matBank.dispose();
  }
});

test('v161 SW lazy, beta.html UI e 11 packs studios.json', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const coreBlock = (sw.match(/const\s+BETA_CORE_ASSETS\s*=\s*\[([\s\S]*?)\];/) || [])[1] || '';
  const lazyBlock = (sw.match(/const\s+BETA_LAZY_ASSETS\s*=\s*\[([\s\S]*?)\];/) || [])[1] || '';
  for (const m of ['./assets/js/beta/three/scene_dna_helix_3d.js', './assets/js/beta/three/scene_dogma_3d.js']) {
    assert.ok(!coreBlock.includes(m));
    assert.ok(lazyBlock.includes(m));
  }

  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const id of ['repl-view-3d-btn', 'repl-stage-3d', 'dogma-view-3d-btn', 'dogma-stage-3d']) {
    assert.ok(html.includes(`id="${id}"`), `beta.html deve conter #${id}`);
  }

  for (const l of ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']) {
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n', l, 'studios.json'), 'utf8'));
    assert.ok(json.exact['Palco 3D interativo da forquilha de replicação — arraste para girar ou use as setas do teclado'], `studios.json (${l}) faltando chave repl 3D`);
    assert.ok(json.exact['Palco 3D interativo do Dogma Central — arraste para girar ou use as setas do teclado'], `studios.json (${l}) faltando chave dogma 3D`);
  }
});
