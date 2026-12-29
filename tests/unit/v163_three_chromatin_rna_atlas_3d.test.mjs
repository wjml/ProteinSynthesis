import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildChromatin3dScene, updateChromatin3dFrame } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { buildRna3dScene, updateRna3dFrame } from '../../assets/js/beta/three/scene_rna_3d.js';
import { foldRnaNussinov } from '../../assets/js/beta/genomics_nextgen_engines.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function assertValidMeshes(group, minMeshes = 5) {
  let meshCount = 0;
  group.traverse((obj) => {
    if (obj.isMesh || obj.isInstancedMesh) {
      meshCount++;
      const pos = obj.geometry?.attributes?.position;
      if (pos) {
        for (let i = 0; i < Math.min(pos.count, 300); i++) {
          assert.ok(Number.isFinite(pos.getX(i)), 'position X finite');
          assert.ok(Number.isFinite(pos.getY(i)), 'position Y finite');
          assert.ok(Number.isFinite(pos.getZ(i)), 'position Z finite');
        }
      }
    }
  });
  assert.ok(meshCount >= minMeshes, `expected >= ${minMeshes} meshes, got ${meshCount}`);
}

test('v163: Cromatina 3D gera nucleossomos, DNA enrolado e marcas Ac/Me em eucromatina e heterocromatina sem NaN', () => {
  const matBank = createMolMaterialBank(THREE);
  for (const cfg of [
    { meth: 10, acet: 90, opennessPct: 92, impKey: 'normal_15q' },
    { meth: 90, acet: 10, opennessPct: 12, impKey: 'pws_del_pat' },
    { meth: 50, acet: 50, opennessPct: 50, impKey: 'x_inactivation' }
  ]) {
    const grp = buildChromatin3dScene(THREE, cfg, matBank);
    assertValidMeshes(grp, 10);
    updateChromatin3dFrame(grp, 0.016, 1500);
  }
  matBank.dispose();
});

test('v163: RNA 3D gera stem-loop A-RNA, alças e pontes G≡C/A=U/G·U para trpL em 20–95 °C sem NaN', () => {
  const matBank = createMolMaterialBank(THREE);
  const seqs = [
    'GGCGUGGUUUCGCCACGCCUUUUUU',
    'CCGCUGGUUCAACCAGCGGAAUGCU'
  ];
  for (const seq of seqs) {
    const fold = foldRnaNussinov(seq, { minLoop: 3, maxLen: 80, filterLonely: true });
    for (const tempC of [20, 37, 85]) {
      const grp = buildRna3dScene(THREE, {
        rna: fold.rna,
        dotBracket: fold.dotBracket,
        pairs: fold.pairs || [],
        tempC
      }, matBank);
      assertValidMeshes(grp, 4);
      assert.ok(grp.userData.ntInst?.count >= fold.rna.length, 'RNA instanced nucleotides >= seq len');
      updateRna3dFrame(grp, 0.016, 2200);
    }
  }
  matBank.dispose();
});

test('v163: sw.js registra os 3 novos módulos lazy 3D e 11 idiomas cobrem Epigenética, RNA e Atlas 3D', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 163, 'sw.js must be >= v163');
  for (const f of ['scene_chromatin_3d.js', 'scene_rna_3d.js', 'atlas_3d_bridge.js']) {
    assert.ok(sw.includes(`./assets/js/beta/three/${f}`), `sw.js must register ${f}`);
  }
  const langs = ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko'];
  for (const lang of langs) {
    const labsRaw = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/labs.json`), 'utf8'));
    const atlasRaw = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/atlas.json`), 'utf8'));
    const labs = labsRaw.exact || labsRaw;
    const atlas = atlasRaw.exact || atlasRaw;
    assert.ok(labs['Cromatina e nucleossomos 3D interativos (arraste para girar, rolagem para zoom)'], `${lang}/labs.json chromatin 3d`);
    assert.ok(labs['Dobramento de RNA 3D interativo (arraste para girar, rolagem para zoom)'], `${lang}/labs.json rna 3d`);
    assert.ok(atlas['Explorar em 3D'], `${lang}/atlas.json Explorar em 3D`);
    assert.ok(atlas['2D'], `${lang}/atlas.json 2D`);
  }
});
