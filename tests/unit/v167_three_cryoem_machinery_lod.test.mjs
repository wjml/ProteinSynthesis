import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildRibosome3dScene, updateRibosome3dFrame } from '../../assets/js/beta/three/scene_ribosome_3d.js';
import { buildTranscription3dScene, updateTranscription3dFrame } from '../../assets/js/beta/three/scene_transcription_3d.js';
import { buildCrispr3dScene, updateCrispr3dFrame } from '../../assets/js/beta/three/scene_crispr_3d.js';
import { buildChromatin3dScene, updateChromatin3dFrame } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { buildRna3dScene, updateRna3dFrame } from '../../assets/js/beta/three/scene_rna_3d.js';
import { buildDogma3dScene, updateDogma3dFrame } from '../../assets/js/beta/three/scene_dogma_3d.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function assertFiniteMeshes(group, min = 4) {
  let count = 0;
  group.traverse((o) => {
    if (o.isMesh || o.isInstancedMesh) {
      count++;
      const pos = o.geometry?.attributes?.position;
      if (pos) {
        for (let i = 0; i < Math.min(pos.count, 200); i++) {
          assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)), 'finite vertex');
        }
      }
    }
  });
  assert.ok(count >= min, `expected >= ${min} meshes, got ${count}`);
}

test('v167: Ribossomo, Transcrição e CRISPR Cryo-EM Fresnel (depthWrite:false) suportam LOD basic/intermediate/advanced', () => {
  const bank = createMolMaterialBank(THREE);
  for (const detailLevel of ['basic', 'intermediate', 'advanced']) {
    const ribo = buildRibosome3dScene(THREE, { org: 'euk', stepIdx: 4, protein: [], detailLevel }, bank);
    assertFiniteMeshes(ribo, 6);
    assert.ok(ribo.userData.annotations?.length >= 3);
    assert.ok(ribo.userData.focusPresets?.length >= 3);
    updateRibosome3dFrame(ribo, 0.016, 1200);

    const tx = buildTranscription3dScene(THREE, { org: 'euk', step: 7, phases: { spliceAttack: 5, polyA: 8, done: 10 }, detailLevel }, bank);
    assertFiniteMeshes(tx, 6);
    assert.ok(tx.userData.annotations?.length >= 2);
    updateTranscription3dFrame(tx, 0.016);

    for (const nuclease of ['cas9', 'cas12a']) {
      const cr = buildCrispr3dScene(THREE, { nuclease, mismatches: [2, 11], detailLevel }, bank);
      assertFiniteMeshes(cr, 6);
      assert.ok(cr.userData.annotations?.length >= 2);
      let hasDepthWriteFalse = false;
      cr.traverse((o) => { if (o.isMesh && o.material?.transparent && o.material?.depthWrite === false) hasDepthWriteFalse = true; });
      assert.ok(hasDepthWriteFalse, `${nuclease} shell must use depthWrite:false Fresnel`);
      updateCrispr3dFrame(cr, 0.016, 1500);
    }
  }
  bank.dispose();
});

test('v167: Cromatina (DNA local + H1), RNA multi-stem (2 hairpins) e Dogma Central (NPC + Envelope) sem NaN em todos os Níveis', () => {
  const bank = createMolMaterialBank(THREE);
  // Multi-stem RNA with 2 distinct hairpins (would collapse in old single-axis builder)
  const multiSeq = 'GGGGAAACCCCAAAAGGGGAAACCCC';
  const multiDb = '((((...))))....((((...))))';

  for (const detailLevel of ['basic', 'intermediate', 'advanced']) {
    const chr = buildChromatin3dScene(THREE, { meth: 75, acet: 25, opennessPct: 28, detailLevel }, bank);
    assertFiniteMeshes(chr, 8);
    assert.ok(chr.userData.annotations?.length >= 3);
    updateChromatin3dFrame(chr, 0.016, 1800);

    const rna = buildRna3dScene(THREE, { rna: multiSeq, dotBracket: multiDb, tempC: 37, detailLevel }, bank);
    assertFiniteMeshes(rna, 3);
    assert.ok(rna.userData.ntInst?.count === multiSeq.length, 'instanced nucleotides match seq length');
    assert.ok(rna.userData.annotations?.length >= 3);
    updateRna3dFrame(rna, 0.016, 2000);

    const dg = buildDogma3dScene(THREE, { phaseIdx: 2, isEuk: true, showRt: true, isSickle: true, detailLevel }, bank);
    assertFiniteMeshes(dg, 12);
    assert.ok(dg.userData.annotations?.length === 5);
    assert.ok(dg.userData.focusPresets?.length >= 4);
    updateDogma3dFrame(dg, 0.016, 2500);
  }

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 167, 'sw.js >= v167');
  bank.dispose();
});
