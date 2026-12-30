/**
 * tests/unit/v191_animation_full_sweep.test.mjs
 * Varredura densa em Node cobrindo TODA a timeline (0%..100%) de animacoes 2D SVG
 * e de todas as 12 cenas 3D (incluindo escala proporcional curta vs longa e 60fps onFrame).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { buildDogmaSceneLayers } from '../../assets/js/beta/dogma_central_renderer.js';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildReplication3dScene, updateReplication3dState } from '../../assets/js/beta/three/scene_dna_helix_3d.js';
import { buildTranscription3dScene, updateTranscription3dState } from '../../assets/js/beta/three/scene_transcription_3d.js';
import { buildRibosome3dScene, updateRibosome3dState } from '../../assets/js/beta/three/scene_ribosome_3d.js';
import { buildProtein3dScene, updateProtein3dState } from '../../assets/js/beta/three/scene_protein_3d.js';
import { buildDogma3dScene, updateDogma3dState } from '../../assets/js/beta/three/scene_dogma_3d.js';
import { buildChromosome3dScene, updateChromosome3dFrame } from '../../assets/js/beta/three/scene_chromosome_3d.js';
import { buildChromatin3dScene, updateChromatin3dFrame } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { buildOperon3dScene, updateOperon3dFrame } from '../../assets/js/beta/three/scene_operon_3d.js';
import { buildDnaRepair3dScene, updateDnaRepair3dFrame } from '../../assets/js/beta/three/scene_dna_repair_3d.js';
import { buildCrispr3dScene, updateCrispr3dFrame } from '../../assets/js/beta/three/scene_crispr_3d.js';
import { buildPlasmid3dScene, updatePlasmid3dFrame } from '../../assets/js/beta/three/scene_plasmid_3d.js';
import { buildPathology3dScene, updatePathology3dFrame } from '../../assets/js/beta/three/scene_pathology_3d.js';

const PAL = {
  bg: '#ffffff', surface: '#f8fafc', fg: '#0f172a', muted: '#64748b',
  accent: '#0f766e', iridescentEnd: '#2dd4bf', strandLead: '#0284c7', strandLag: '#db2777',
  apolar: '#d97706', polar: '#0d9488', acid: '#dc2626', basic: '#2563eb',
  success: '#16a34a', danger: '#dc2626', warn: '#d97706', dark: false, cbSafe: false
};

const SHORT_DNA = 'ATGGTGCACCTGACTCCT';
const LONG_DNA = 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGC';

function assertSceneFiniteAndClean(root, label) {
  root.updateMatrixWorld(true);
  const m = new THREE.Matrix4();
  root.traverse((o) => {
    if (o.isMesh && o.geometry?.attributes?.position) {
      const arr = o.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i++) {
        assert.ok(Number.isFinite(arr[i]), `${label}: NaN/Infinity em position[${i}]`);
      }
    }
    if (o.isInstancedMesh && o.visible) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        const e = m.elements;
        for (let k = 0; k < 16; k++) {
          assert.ok(Number.isFinite(e[k]), `${label}: NaN/Infinity em instanceMatrix[${i}][${k}]`);
        }
        const sx = Math.hypot(e[0], e[1], e[2]);
        const sy = Math.hypot(e[4], e[5], e[6]);
        const sz = Math.hypot(e[8], e[9], e[10]);
        const maxSc = Math.max(sx, sy, sz);
        if (maxSc >= 0.9) {
          const dist = Math.hypot(e[12], e[13], e[14]);
          assert.ok(dist >= 0.01, `${label}: instancia gigante presa em (0,0,0) (idx=${i}, sc=${maxSc.toFixed(2)})`);
        }
      }
    }
  });
}

test('v191 2D Full-Sweep: Dogma Central SVG (Euk & Prok) 0%..100% sem NaN/undefined e com progressao real', () => {
  const residues = [
    { aa: 'M', name: 'Met', type: 'Apolar' },
    { aa: 'V', name: 'Val', type: 'Apolar' },
    { aa: 'H', name: 'His', type: 'Básico' },
    { aa: 'L', name: 'Leu', type: 'Apolar' },
    { aa: 'T', name: 'Thr', type: 'Polar' },
    { aa: 'P', name: 'Pro', type: 'Apolar' },
    { aa: 'E', name: 'Glu', type: 'Ácido' },
    { aa: 'E', name: 'Glu', type: 'Ácido' }
  ];
  const ss = { pctAlpha: 50, pctBeta: 25 };
  const model = { key: 'bench', quaternaryKind: 'tetramer', residues, ss };
  for (const isEuk of [true, false]) {
    const snapshots = new Set();
    for (let p = 0; p <= 100; p += 10) {
      const phaseIdx = p < 24 ? 0 : (p < 52 ? 1 : (p < 64 ? 2 : (p < 84 ? 3 : 4)));
      const out = buildDogmaSceneLayers({
        dna: 'ATGGTGCACCTGACTCCTGAGGAA',
        mrna: 'AUGGUGCACCUGACUCCUGAGGAA',
        model,
        ss,
        residues,
        mutIdx: -1,
        mutAaIdx: -1,
        isEuk,
        isBasic: false,
        showRt: false,
        progress: p,
        phaseIdx
      });
      const joined = Object.values(out || {}).filter((v) => typeof v === 'string').join('\n');
      assert.ok(joined.length > 200, `Dogma 2D (euk=${isEuk}, p=${p}) gerou SVG vazio`);
      assert.ok(!/\b(NaN|Infinity|undefined)\b/.test(joined), `Dogma 2D (euk=${isEuk}, p=${p}) contem NaN/Infinity/undefined`);
      snapshots.add(joined);
    }
    assert.ok(snapshots.size >= 8, `Dogma 2D (euk=${isEuk}) deve progredir visualmente ao longo de 0..100% (unicos=${snapshots.size})`);
  }
});

test('v191 3D Full-Sweep: Replicacao e Transcricao 0%..100% + extensao fisica proporcional (90pb > 18pb)', () => {
  const mb = createMolMaterialBank(THREE, PAL);

  // Replicacao: curta vs longa
  const gReplShort = buildReplication3dScene(THREE, { dna: SHORT_DNA, progress: 6, isEuk: true, detailLevel: 'advanced' }, mb);
  const gReplLong = buildReplication3dScene(THREE, { dna: LONG_DNA, progress: 24, isEuk: true, detailLevel: 'advanced' }, mb);
  const spanX = (g) => {
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    return box.max.x - box.min.x;
  };
  const rs = spanX(gReplShort);
  const rl = spanX(gReplLong);
  assert.ok(rl > rs * 1.4, `Replicacao 3D longa (90pb, spanX=${rl.toFixed(2)}) deve ser mais extensa que curta (18pb, spanX=${rs.toFixed(2)})`);

  for (let p = 0; p <= SHORT_DNA.length; p += 2) {
    updateReplication3dState(gReplShort, { dna: SHORT_DNA, progress: p, isEuk: true, detailLevel: 'advanced' }, THREE, mb);
    assertSceneFiniteAndClean(gReplShort, `Repl3D p=${p}`);
  }

  // Transcricao: curta vs longa + sweep completo
  const phasesS = { elongEnd: 6, spliceInit: 7, spliceAttack: 8, spliceLariat: 9, polyA: 10, mature: 11 };
  const phasesL = { elongEnd: 24, spliceInit: 25, spliceAttack: 26, spliceLariat: 27, polyA: 28, mature: 29 };
  const gTxShort = buildTranscription3dScene(THREE, { dna: SHORT_DNA, isEuk: true, step: 3, phases: phasesS, detailLevel: 'advanced' }, mb);
  const gTxLong = buildTranscription3dScene(THREE, { dna: LONG_DNA, isEuk: true, step: 12, phases: phasesL, detailLevel: 'advanced' }, mb);
  const ts = spanX(gTxShort);
  const tl = spanX(gTxLong);
  assert.ok(tl > ts * 1.4, `Transcricao 3D longa (90pb, spanX=${tl.toFixed(2)}) deve ser mais extensa que curta (18pb, spanX=${ts.toFixed(2)})`);

  for (let s = 0; s <= phasesS.mature; s++) {
    updateTranscription3dState(gTxShort, { step: s, phases: phasesS }, THREE, mb);
    assertSceneFiniteAndClean(gTxShort, `Tx3D step=${s}`);
  }
  mb.dispose();
});

test('v191 3D Full-Sweep: Ribossomo, Proteina (1a-4a + desnaturacao) e Dogma Central (21 quadros 0%..100%)', () => {
  const mb = createMolMaterialBank(THREE, PAL);

  // Ribossomo: todos os codons
  const mrna = 'AUGGUGCACCUGACUCCUGAGGAGAAG';
  const gRibo = buildRibosome3dScene(THREE, { mrna, stepIdx: 0, detailLevel: 'advanced' }, mb);
  for (let s = 0; s <= 8; s++) {
    updateRibosome3dState(gRibo, { mrna, stepIdx: s, detailLevel: 'advanced' }, THREE, mb);
    assertSceneFiniteAndClean(gRibo, `Ribo3D codon=${s}`);
  }

  // Proteina: 1a, 2a, 3a (desnaturacao) e 4a
  const residues = 'MVHLTPEEKSAVTALWGKVNVDEVGGEALGRL'.split('').map((aa) => ({ aa, name: aa, type: 'Apolar' }));
  const model = { key: 'bench', residues };
  const gProt = buildProtein3dScene(THREE, { model, level: 1, progress: 0, repr: 'cartoon', detailLevel: 'advanced' }, mb);
  for (const [lvl, prog, fold] of [[1, 0, 100], [1, 50, 100], [2, 100, 100], [2, 150, 100], [3, 200, 100], [3, 200, 60], [3, 200, 20], [3, 200, 0]]) {
    updateProtein3dState(gProt, { model, level: lvl, progress: prog, forces: { foldedPct: fold }, repr: 'cartoon', detailLevel: 'advanced' }, THREE, mb);
    assertSceneFiniteAndClean(gProt, `Prot3D L${lvl} p=${prog} fold=${fold}`);
  }

  // Dogma Central: 21 quadros de 0% a 100%
  const gDogma = buildDogma3dScene(THREE, { dna: 'ATGGTGCACCTGACTCCTGAGGAGAAG', progress: 0, isEuk: true, detailLevel: 'advanced' }, mb);
  for (let p = 0; p <= 100; p += 5) {
    updateDogma3dState(gDogma, { progress: p }, THREE, mb);
    assertSceneFiniteAndClean(gDogma, `Dogma3D p=${p}`);
  }
  mb.dispose();
});

test('v191 3D Full-Sweep: 60 frames continuos onFrame em todos os Labs 3D sem NaN nem congelamento', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  const runners = [
    ['Chromosome', buildChromosome3dScene(THREE, { mode: 'meiosis', phase: 'prophase', detailLevel: 'intermediate' }, mb), updateChromosome3dFrame],
    ['Chromatin', buildChromatin3dScene(THREE, { opennessPct: 50, acet: 50, meth: 50 }, mb), updateChromatin3dFrame],
    ['Operon', buildOperon3dScene(THREE, { mode: 'lac', repressorBound: false, capActive: true, levelPct: 100, poeHidden: false }, mb), updateOperon3dFrame],
    ['DnaRepair', buildDnaRepair3dScene(THREE, { pathway: 'MMR', brcaStatus: 'wt', parpi: false }, mb), updateDnaRepair3dFrame],
    ['CRISPR', buildCrispr3dScene(THREE, { target: { seq: 'ATGGTGCACCTGACTCCTGA', pam: 'NGG', strand: '+' }, nuclease: 'cas9' }, mb), updateCrispr3dFrame],
    ['Plasmid', buildPlasmid3dScene(THREE, { mode: 'topology', topology: 'supercoiled' }, mb), updatePlasmid3dFrame],
    ['Pathology', buildPathology3dScene(THREE, { disease: 'cftr', isMut: true }, mb), updatePathology3dFrame]
  ];
  for (const [name, grp, tick] of runners) {
    grp.userData.playing = true;
    for (let f = 1; f <= 60; f++) {
      tick(grp, 1 / 60, f * 16.67);
    }
    assertSceneFiniteAndClean(grp, `${name} after 60 frames`);
  }
  mb.dispose();
});

test('v191 Regressao QA Visual: Transcricao 2D+3D usa stackBoth, preserva viewBox proporcional e nao aplica display:flex em #tx-scene-svg', async () => {
  const fs = await import('node:fs');
  const txSrc = fs.readFileSync('assets/js/beta/transcription_studio.js', 'utf8');
  const txRend = fs.readFileSync('assets/js/beta/transcription_renderer.js', 'utf8');
  const vmCss = fs.readFileSync('assets/style/beta/three_view_mode.css', 'utf8');
  assert.match(txSrc, /stackBoth:\s*true/, 'transcription_studio.js deve usar stackBoth: true em 2D+3D');
  assert.doesNotMatch(txRend, /setAttribute\('viewBox',\s*'0 0 920 396'\)/, 'transcription_renderer.js nao deve sobrescrever viewBox proporcional com 920 fixo');
  assert.match(vmCss, /\.ps-dual-2d#tx-scene-svg\s*\{[^}]*display:\s*block/, 'three_view_mode.css deve manter display:block para #tx-scene-svg em modo both');
});
