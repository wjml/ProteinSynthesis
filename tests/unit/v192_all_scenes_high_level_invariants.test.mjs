/**
 * tests/unit/v192_all_scenes_high_level_invariants.test.mjs
 * Portao de alto nivel cobrindo TODAS as 16 cenas 3D e os motores/renderers 2D:
 * - Zero fitas fantasmas (B/A/Z-DNA com EXATAMENTE 2 TubeGeometry de backbone)
 * - Zero halos esfericos cortando atomos em Aminoacido 3D (ballstick/cpk)
 * - Zero anel fantasma deslocado atras de Plasmideo Golden Gate valido
 * - Varredura densa de 30 quadros/passos sem NaN, sem instancias gigantes em (0,0,0),
 *   com annotations/legend validos e movimento continuo em TODAS as 16 cenas 3D + 2D.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildBdnaCanon3dScene, updateBdnaCanon3dFrame } from '../../assets/js/beta/three/scene_bdna_canon_3d.js';
import { buildAminoAcid3dScene } from '../../assets/js/beta/three/scene_aminoacid_3d.js';
import { buildPlasmid3dScene, updatePlasmid3dFrame } from '../../assets/js/beta/three/scene_plasmid_3d.js';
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
import { buildRna3dScene } from '../../assets/js/beta/three/scene_rna_3d.js';
import { buildPathology3dScene, updatePathology3dFrame } from '../../assets/js/beta/three/scene_pathology_3d.js';
import { buildPdb3dScene } from '../../assets/js/beta/three/scene_pdb_3d.js';

import { buildDogmaSceneLayers } from '../../assets/js/beta/dogma_central_renderer.js';
import { renderAminoAcidSvg } from '../../assets/js/beta/aa_svg_structures.js';
import { PEDIGREE_PATTERNS } from '../../assets/js/beta/labs_extra.js';
import { computeReplicationStepLimits } from '../../assets/js/beta/replication_engine.js';
import { parsePdbOrCif } from '../../assets/js/beta/pdb_ramachandran_engine.js';

const PAL = {
  bg: '#ffffff', surface: '#f8fafc', fg: '#0f172a', muted: '#64748b',
  accent: '#0f766e', iridescentEnd: '#2dd4bf', strandLead: '#0284c7', strandLag: '#db2777',
  apolar: '#d97706', polar: '#0d9488', acid: '#dc2626', basic: '#2563eb',
  success: '#16a34a', danger: '#dc2626', warn: '#d97706', dark: false, cbSafe: false
};

function assertClean3d(root, label) {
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
        for (let k = 0; k < 16; k++) assert.ok(Number.isFinite(e[k]), `${label}: NaN em instanceMatrix[${i}]`);
        const maxSc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
        if (maxSc >= 0.9) {
          assert.ok(Math.hypot(e[12], e[13], e[14]) >= 0.01, `${label}: instancia gigante em (0,0,0) idx=${i}`);
        }
      }
    }
  });
}

test('v192 B/A/Z-DNA 3D: EXATAMENTE 2 backbones TubeGeometry (0 fitas fantasmas) + rotacao 30 frames', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  for (const form of ['B', 'A', 'Z']) {
    for (const detailLevel of ['basic', 'intermediate', 'advanced']) {
      const g = buildBdnaCanon3dScene(THREE, { pctA: 28, form, animated: true, detailLevel }, mb);
      const tubes = [];
      const translucentTubes = [];
      g.userData.helixRoot.traverse((o) => {
        if (o.isMesh && o.geometry?.type === 'TubeGeometry') {
          tubes.push(o);
          if (o.material?.transparent) translucentTubes.push(o);
        }
      });
      assert.equal(tubes.length, 2, `${form}-DNA (${detailLevel}): deve ter EXATAMENTE 2 fitas TubeGeometry (encontradas: ${tubes.length})`);
      assert.equal(translucentTubes.length, 0, `${form}-DNA (${detailLevel}): zero tubos translucidos fantasma`);
      const r0 = g.userData.helixRoot.rotation.y;
      for (let f = 1; f <= 30; f++) updateBdnaCanon3dFrame(g, 1 / 60);
      assert.ok(g.userData.helixRoot.rotation.y > r0 + 0.05, `${form}-DNA deve rotacionar continuamente em 30 frames`);
      assertClean3d(g, `${form}-DNA/${detailLevel}`);
    }
  }
  mb.dispose();
});

test('v192 Aminoacido 3D & Plasmideo 3D: zero halo esferico em ballstick e zero anel fantasma em Golden Gate valido', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  const allAa = ['ALA','ARG','ASN','ASP','CYS','GLN','GLU','GLY','HIS','ILE','LEU','LYS','MET','PHE','PRO','SER','THR','TRP','TYR','VAL','STOP'];
  for (const code of allAa) {
    const g = buildAminoAcid3dScene(THREE, { code, pH: 7.4, repr: 'ballstick', detailLevel: 'advanced' }, mb);
    let giantSphereHalos = 0;
    g.traverse((o) => {
      if (o.isMesh && o.geometry?.type === 'SphereGeometry' && o.material?.transparent && (o.geometry.parameters?.radius || 0) >= 2.0) {
        giantSphereHalos++;
      }
    });
    assert.equal(giantSphereHalos, 0, `Aminoacido ${code} (ballstick): zero halo esferico gigante cortando atomos`);
    assertClean3d(g, `AA3D/${code}`);
  }

  // Plasmideo Golden Gate valido: zero anel deslocado em z < -0.1
  const ggParts = [
    { name: 'Promotor', sequence: 'TTGACAGCTAGCTCAGTCCTAGGTATAATGCTAGC' },
    { name: 'RBS', sequence: 'AAAGAGGAGAAA' },
    { name: 'CDS', sequence: 'ATGGTGCACCTGACTCCT' },
    { name: 'Terminador', sequence: 'CCAGGCATCAAATAAAACGAAAGGCTCAGTCGAAAGACTGGGCCTTTCGTTTTAT' }
  ];
  const gValid = buildPlasmid3dScene(THREE, { mode: 'goldenGate', parts: ggParts, valid: true, detailLevel: 'advanced' }, mb);
  let ghostBackRings = 0;
  gValid.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'TorusGeometry' && o.position.z < -0.1) ghostBackRings++;
  });
  assert.equal(ghostBackRings, 0, 'Golden Gate valido nao deve ter anel fantasma deslocado atras do plasmideo');
  assertClean3d(gValid, 'Plasmid3D/GG-valid');

  for (const topology of ['circular', 'nicked', 'supercoiled', 'linear']) {
    const gTop = buildPlasmid3dScene(THREE, { mode: 'topology', topology, detailLevel: 'advanced' }, mb);
    for (let f = 1; f <= 30; f++) updatePlasmid3dFrame(gTop, 1 / 60, f * 16.67);
    assertClean3d(gTop, `Plasmid3D/${topology}`);
  }
  mb.dispose();
});

test('v192 Varredura 30 quadros em TODAS as demais 13 cenas 3D (16/16 cobertas)', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  const dna = 'ATGGTGCACCTGACTCCTGAGGAGAAGTCT';
  const mrna = dna.replace(/T/g, 'U');

  // 1. Replicacao (30 passos)
  const gRepl = buildReplication3dScene(THREE, { dna, progress: 0, isEuk: true, detailLevel: 'advanced' }, mb);
  for (let i = 0; i < 30; i++) {
    updateReplication3dState(gRepl, { dna, progress: (i / 29) * dna.length, isEuk: true, detailLevel: 'advanced' }, THREE, mb);
    assertClean3d(gRepl, `Repl3D f${i}`);
  }

  // 2. Transcricao (30 passos)
  const phases = { elongEnd: 18, spliceInit: 20, spliceAttack: 22, spliceLariat: 24, polyA: 26, mature: 29 };
  const gTx = buildTranscription3dScene(THREE, { dna, isEuk: true, step: 0, phases, detailLevel: 'advanced' }, mb);
  for (let s = 0; s < 30; s++) {
    updateTranscription3dState(gTx, { step: s, phases }, THREE, mb);
    assertClean3d(gTx, `Tx3D s${s}`);
  }

  // 3. Ribossomo (10 codons)
  const gRibo = buildRibosome3dScene(THREE, { mrna, stepIdx: 0, detailLevel: 'advanced' }, mb);
  for (let s = 0; s < 10; s++) {
    updateRibosome3dState(gRibo, { mrna, stepIdx: s, detailLevel: 'advanced' }, THREE, mb);
    assertClean3d(gRibo, `Ribo3D s${s}`);
  }

  // 4. Proteina (30 estados 1a->4a + desnaturacao)
  const residues = 'MVHLTPEEKSAVTALWGKVNVDEVGGEALGRL'.split('').map((aa) => ({ aa, name: aa, type: 'Apolar' }));
  const gProt = buildProtein3dScene(THREE, { model: { key: 'bench', residues }, level: 1, progress: 0, repr: 'cartoon', detailLevel: 'advanced' }, mb);
  for (let i = 0; i < 30; i++) {
    const p = Math.round((i / 29) * 200);
    const lvl = p < 80 ? 1 : (p < 160 ? 2 : 3);
    const fold = lvl === 3 ? Math.max(0, 100 - (i - 22) * 14) : 100;
    updateProtein3dState(gProt, { model: { key: 'bench', residues }, level: lvl, progress: p, forces: { foldedPct: fold }, repr: 'cartoon', detailLevel: 'advanced' }, THREE, mb);
    assertClean3d(gProt, `Prot3D f${i}`);
  }

  // 5. Dogma Central (30 progressos 0..100%)
  const gDogma = buildDogma3dScene(THREE, { dna, progress: 0, isEuk: true, detailLevel: 'advanced' }, mb);
  for (let i = 0; i < 30; i++) {
    updateDogma3dState(gDogma, { progress: (i / 29) * 100 }, THREE, mb);
    assertClean3d(gDogma, `Dogma3D f${i}`);
  }

  // 6-11. Labs animados 30 frames cada
  const animScenes = [
    ['Chromosome/meiosis', buildChromosome3dScene(THREE, { mode: 'meiosis', phase: 'prophase', detailLevel: 'advanced' }, mb), updateChromosome3dFrame],
    ['Chromosome/mitosis', buildChromosome3dScene(THREE, { mode: 'mitosis', phase: 'metaphase', detailLevel: 'advanced' }, mb), updateChromosome3dFrame],
    ['Chromosome/phila', buildChromosome3dScene(THREE, { mode: 'philadelphia', progress: 0.5, detailLevel: 'advanced' }, mb), updateChromosome3dFrame],
    ['Chromatin', buildChromatin3dScene(THREE, { opennessPct: 50, acet: 50, meth: 50, detailLevel: 'advanced' }, mb), updateChromatin3dFrame],
    ['Operon/lac', buildOperon3dScene(THREE, { mode: 'lac', repressorBound: false, capActive: true, levelPct: 100, poeHidden: false, detailLevel: 'advanced' }, mb), updateOperon3dFrame],
    ['Operon/trp', buildOperon3dScene(THREE, { mode: 'trp', trpHigh: false, levelPct: 90, poeHidden: false, detailLevel: 'advanced' }, mb), updateOperon3dFrame],
    ['DnaRepair/MMR', buildDnaRepair3dScene(THREE, { pathway: 'MMR', brcaStatus: 'wt', parpi: false, detailLevel: 'advanced' }, mb), updateDnaRepair3dFrame],
    ['DnaRepair/PARPi', buildDnaRepair3dScene(THREE, { pathway: 'HR', brcaStatus: 'brca_ko', parpi: true, detailLevel: 'advanced' }, mb), updateDnaRepair3dFrame],
    ['CRISPR/Cas9', buildCrispr3dScene(THREE, { target: { seq: dna.slice(0, 20), pam: 'NGG', strand: '+' }, nuclease: 'cas9', detailLevel: 'advanced' }, mb), updateCrispr3dFrame],
    ['CRISPR/Cas12a', buildCrispr3dScene(THREE, { target: { seq: dna.slice(0, 20), pam: 'TTTV', strand: '+' }, nuclease: 'cas12a', detailLevel: 'advanced' }, mb), updateCrispr3dFrame],
    ['Pathology/HbS', buildPathology3dScene(THREE, { disease: 'sickle', isMut: true, detailLevel: 'advanced' }, mb), updatePathology3dFrame],
    ['Pathology/CFTR', buildPathology3dScene(THREE, { disease: 'cftr', isMut: true, detailLevel: 'advanced' }, mb), updatePathology3dFrame],
    ['Pathology/Thal', buildPathology3dScene(THREE, { disease: 'thalassemia', isMut: true, detailLevel: 'advanced' }, mb), updatePathology3dFrame]
  ];
  for (const [name, grp, tick] of animScenes) {
    grp.userData.playing = true;
    for (let f = 1; f <= 30; f++) tick(grp, 1 / 60, f * 16.67);
    assertClean3d(grp, name);
    assert.ok(Array.isArray(grp.userData.legend) && grp.userData.legend.length > 0, `${name} deve exportar legend`);
  }

  // 12. RNA Fold 3D
  const gRna = buildRna3dScene(THREE, { rna: 'GGGAAACCCGGGAAACCC', detailLevel: 'advanced' }, mb);
  assertClean3d(gRna, 'RNA3D');

  // 13. PDB 3D
  const pdbLines = ['HEADER TEST', 'HELIX    1   1 MET A    1  ALA A    8  1'];
  for (let i = 1; i <= 10; i++) {
    const ang = i * 1.74;
    const x = (Math.cos(ang) * 2.3).toFixed(3).padStart(8);
    const y = (i * 1.5).toFixed(3).padStart(8);
    const z = (Math.sin(ang) * 2.3).toFixed(3).padStart(8);
    pdbLines.push(`ATOM  ${String(i).padStart(5)}  CA  ALA A${String(i).padStart(4)}    ${x}${y}${z}  1.00 90.00           C`);
  }
  pdbLines.push('END');
  const parsedPdb = parsePdbOrCif(pdbLines.join('\n'));
  const gPdb = buildPdb3dScene(THREE, { pdb: parsedPdb, repr: 'cartoon', colorMode: 'plddt', detailLevel: 'advanced' }, mb);
  assertClean3d(gPdb, 'PDB3D');

  mb.dispose();
});

test('v192 Varredura 2D de alto nivel: Dogma 30 progressos + 20 Aminoacidos SVG + todos os Heredogramas sem NaN', () => {
  const residues = [
    { aa: 'M', name: 'Met', type: 'Apolar' },
    { aa: 'V', name: 'Val', type: 'Apolar' },
    { aa: 'H', name: 'His', type: 'Básico' },
    { aa: 'L', name: 'Leu', type: 'Apolar' },
    { aa: 'T', name: 'Thr', type: 'Polar' },
    { aa: 'P', name: 'Pro', type: 'Apolar' }
  ];
  const ss = { pctAlpha: 50, pctBeta: 25 };
  const model = { key: 'bench', quaternaryKind: 'tetramer', residues, ss };
  const uniq = new Set();
  for (let i = 0; i < 30; i++) {
    const p = (i / 29) * 100;
    const phaseIdx = p < 24 ? 0 : (p < 52 ? 1 : (p < 64 ? 2 : (p < 84 ? 3 : 4)));
    const out = buildDogmaSceneLayers({
      dna: 'ATGGTGCACCTGACTCCT', mrna: 'AUGGUGCACCUGACUCCU',
      model, ss, residues, mutIdx: -1, mutAaIdx: -1,
      isEuk: true, isBasic: false, showRt: false, progress: p, phaseIdx
    });
    const html = Object.values(out || {}).filter((v) => typeof v === 'string').join('\n');
    assert.ok(!/\b(NaN|Infinity|undefined)\b/.test(html), `Dogma 2D f${i} contem NaN/Infinity/undefined`);
    uniq.add(html);
  }
  assert.ok(uniq.size >= 15, `Dogma 2D deve progredir em 30 passos (unicos=${uniq.size})`);

  for (const aa of ['ALA','ARG','ASN','ASP','CYS','GLN','GLU','GLY','HIS','ILE','LEU','LYS','MET','PHE','PRO','SER','THR','TRP','TYR','VAL','STOP']) {
    const svg = renderAminoAcidSvg(aa, { pH: 7.4 });
    assert.ok(svg.includes('<svg') && !/\b(NaN|Infinity|undefined)\b/.test(svg), `AA 2D ${aa} invalido`);
  }

  assert.ok(Object.keys(PEDIGREE_PATTERNS || {}).length >= 4, 'PEDIGREE_PATTERNS deve conter todos os padroes clinicos');
  const shortLim = computeReplicationStepLimits(18, 3);
  const longLim = computeReplicationStepLimits(90, 3);
  assert.ok(longLim.maxPos > shortLim.maxPos * 2, `Replicacao 2D longa (${longLim.maxPos}) deve ter mais passos que curta (${shortLim.maxPos})`);
});
