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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function assertValidMeshes(group, minMeshes = 4) {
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

test('v162: Ribossomo 3D gera subunidades 80S/70S, sítios E/P/A e cadeia peptídica sem NaN', () => {
  const matBank = createMolMaterialBank(THREE);
  const sampleProt = [
    { three: 'Met', name: 'Metionina', cat: 'nonpolar' },
    { three: 'Val', name: 'Valina', cat: 'nonpolar' },
    { three: 'His', name: 'Histidina', cat: 'basic' },
    { three: 'Leu', name: 'Leucina', cat: 'nonpolar' },
    { three: 'Thr', name: 'Treonina', cat: 'polar' }
  ];
  for (const org of ['euk', 'prok']) {
    const grp = buildRibosome3dScene(THREE, { org, stepIdx: 5, protein: sampleProt }, matBank);
    assertValidMeshes(grp);
    updateRibosome3dFrame(grp, 0.016, 1200);
  }
  matBank.dispose();
});

test('v162: Transcrição & Splicing 3D gera bolha, RNA Pol II/σ70, spliceossomo e lariat sem NaN', () => {
  const matBank = createMolMaterialBank(THREE);
  const phases = { spliceInit: 4, spliceLariat: 6, polyA: 8, done: 10 };
  for (const cfg of [
    { org: 'euk', step: 2, phases, altSplice: false, rnaLen: 24 },
    { org: 'euk', step: 6, phases, altSplice: true, rnaLen: 24 },
    { org: 'euk', step: 10, phases, altSplice: false, rnaLen: 24 },
    { org: 'prok', step: 5, phases, altSplice: false, rnaLen: 24 }
  ]) {
    const grp = buildTranscription3dScene(THREE, cfg, matBank);
    assertValidMeshes(grp);
    updateTranscription3dFrame(grp, 0.016, 2000);
  }
  matBank.dispose();
});

test('v162: CRISPR-Cas9 e LbCas12a 3D geram R-loop, PAM, cortes DSB e mismatches sem NaN', () => {
  const matBank = createMolMaterialBank(THREE);
  for (const cfg of [
    { nuclease: 'cas9', target: { pam: 'TGG', strand: '+', nuclease: 'cas9' }, mismatches: [2, 14] },
    { nuclease: 'cas12a', target: { pam: 'TTTA', strand: '-', nuclease: 'cas12a' }, mismatches: [0] },
    { nuclease: 'cas9', target: null, mismatches: [] }
  ]) {
    const grp = buildCrispr3dScene(THREE, cfg, matBank);
    assertValidMeshes(grp);
    updateCrispr3dFrame(grp, 0.016, 3000);
  }
  matBank.dispose();
});

test('v162: beta.html, sw.js e i18n (11 idiomas) registram cenas 3D do Ribossomo, Transcrição e CRISPR', () => {
  const html = fs.readFileSync(path.join(ROOT, 'beta.html'), 'utf8');
  for (const id of [
    'ribo-view-3d-btn', 'ribo-stage-3d',
    'tx-view-3d-btn', 'tx-stage-3d',
    'crispr-view-3d-btn', 'crispr-stage-3d'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `beta.html must include #${id}`);
  }
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 162, 'sw.js must be >= v162');
  for (const f of ['scene_ribosome_3d.js', 'scene_transcription_3d.js', 'scene_crispr_3d.js']) {
    assert.ok(sw.includes(`./assets/js/beta/three/${f}`), `sw.js must register ${f}`);
  }
  const langs = ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko'];
  for (const lang of langs) {
    const studiosRaw = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/studios.json`), 'utf8'));
    const labsRaw = JSON.parse(fs.readFileSync(path.join(ROOT, `assets/i18n/${lang}/labs.json`), 'utf8'));
    const studios = studiosRaw.exact || studiosRaw;
    const labs = labsRaw.exact || labsRaw;
    assert.ok(studios['Ribossomo 3D interativo (arraste para girar, rolagem para zoom)'], `${lang}/studios.json ribo 3d`);
    assert.ok(studios['Transcrição e Splicing 3D interativo (arraste para girar, rolagem para zoom)'], `${lang}/studios.json tx 3d`);
    assert.ok(labs['Complexo CRISPR-Cas9 / Cas12a 3D interativo (arraste para girar, rolagem para zoom)'], `${lang}/labs.json crispr 3d`);
    assert.ok(labs['3D'], `${lang}/labs.json 3D`);
  }
});
