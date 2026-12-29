import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildDogma3dScene, updateDogma3dState, updateDogma3dFrame } from '../../assets/js/beta/three/scene_dogma_3d.js';
import { buildReplication3dScene, getReplication3dTopologyKey, updateReplication3dState, updateReplication3dFrame } from '../../assets/js/beta/three/scene_dna_helix_3d.js';
import { buildRibosome3dScene, getRibosome3dTopologyKey, updateRibosome3dState, updateRibosome3dFrame } from '../../assets/js/beta/three/scene_ribosome_3d.js';
import { buildTranscription3dScene, getTranscription3dTopologyKey, updateTranscription3dState, updateTranscription3dFrame } from '../../assets/js/beta/three/scene_transcription_3d.js';
import { buildProtein3dScene } from '../../assets/js/beta/three/scene_protein_3d.js';
import { buildChromatin3dScene, getChromatin3dTopologyKey, updateChromatin3dState } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { buildRna3dScene, updateRna3dState } from '../../assets/js/beta/three/scene_rna_3d.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('v169: Dogma Central entra/sai atores por Ato e reaproveita Hero DNA -> Hero RNAm -> Hero Polipeptídeo', () => {
  const bank = createMolMaterialBank(THREE);
  const dg = buildDogma3dScene(THREE, { progress: 12, phaseIdx: 0, isEuk: true, detailLevel: 'advanced' }, bank);
  const A = dg.userData.actors;

  // Ato 1 (Replicação): DNA e Helicase visíveis; RNAm, NPC, Ribossomo e Peptídeo fora de cena!
  assert.equal(A.heroDna.visible, true);
  assert.equal(A.helicase.visible, true);
  assert.equal(A.heroMrna.visible, false);
  assert.equal(A.riboGroup.visible, false);
  assert.equal(A.heroPeptide.visible, false);

  // Ato 2 (Transcrição): Helicase saiu; RNA Pol II e Hero RNAm entraram sobre o mesmo DNA!
  updateDogma3dState(dg, { progress: 38, phaseIdx: 1, isEuk: true }, THREE, bank);
  assert.equal(A.helicase.visible, false);
  assert.equal(A.rnaPol.visible, true);
  assert.equal(A.heroMrna.visible, true);

  // Ato 3 (Poro Nuclear): NPC em cena com o mesmo Hero RNAm atravessando!
  updateDogma3dState(dg, { progress: 58, phaseIdx: 2, isEuk: true }, THREE, bank);
  assert.equal(A.npcGroup.visible, true);
  assert.equal(A.heroMrna.visible, true);

  // Ato 4 (Tradução): NPC saiu; Ribossomo entrou sobre o mesmo Hero RNAm e gera Hero Polipeptídeo!
  updateDogma3dState(dg, { progress: 74, phaseIdx: 3, isEuk: true }, THREE, bank);
  assert.equal(A.npcGroup.visible, false);
  assert.equal(A.riboGroup.visible, true);
  assert.equal(A.heroPeptide.visible, true);

  // Ato 5 (Dobramento): Ribossomo dissociou e saiu; o mesmo Hero Polipeptídeo dobra no centro!
  updateDogma3dState(dg, { progress: 96, phaseIdx: 4, isEuk: true }, THREE, bank);
  assert.equal(A.riboGroup.visible, false);
  assert.equal(A.heroPeptide.visible, true);
  updateDogma3dFrame(dg, 0.016, 1500);
  bank.dispose();
});

test('v169: Replicação 3D sem rebuild por passo com replissoma completo (Líder, Tardia, Primase, Topo +ΔLk, Ligase, dNTPs)', () => {
  const bank = createMolMaterialBank(THREE);
  const k0 = getReplication3dTopologyKey({ dna: 'TACAAACTGCTAGACTGTAA', org: 'prok', trombone: true, progress: 0, detailLevel: 'advanced' });
  const k8 = getReplication3dTopologyKey({ dna: 'TACAAACTGCTAGACTGTAA', org: 'prok', trombone: true, progress: 8.4, detailLevel: 'advanced' });
  assert.equal(k0, k8, 'topology key must not change on progress for zero-rebuild continuous animation');

  const rep = buildReplication3dScene(THREE, { dna: 'TACAAACTGCTAGACTGTAA', org: 'prok', trombone: true, progress: 0.2, detailLevel: 'advanced' }, bank);
  const A = rep.userData.actors;
  assert.ok(A.polLeadGroup && A.polLagGroup && A.primaseGroup && A.ligaseGroup && A.topoGroup && A.torsionGroup);

  updateReplication3dState(rep, { progress: 6.5 }, THREE, bank);
  assert.equal(A.polLeadGroup.visible, true);
  assert.equal(A.polLagGroup.visible, true);
  assert.equal(A.torsionGroup.visible, true, 'positive supercoiling halo visible ahead of fork');
  updateReplication3dFrame(rep, 0.016, 2000);
  bank.dispose();
});

test('v169: Transcrição 3D oculta pré-RNAm em step=0 (zero RNA do além) e cresce a partir da bolha em step>0', () => {
  const bank = createMolMaterialBank(THREE);
  const k0 = getTranscription3dTopologyKey({ org: 'euk', step: 0, altSplice: false, detailLevel: 'advanced' });
  const k5 = getTranscription3dTopologyKey({ org: 'euk', step: 5.2, altSplice: false, detailLevel: 'advanced' });
  assert.equal(k0, k5);

  const tx = buildTranscription3dScene(THREE, { org: 'euk', step: 0, phases: { cap5: 2, spliceAttack: 5, polyA: 8, done: 10 }, detailLevel: 'advanced' }, bank);
  assert.equal(tx.userData.actors.rnaExon1Tube.visible, false, 'pre-mRNA must not appear out of thin air at step 0');
  assert.equal(tx.userData.actors.capMesh.visible, false);

  updateTranscription3dState(tx, { step: 6.2, phases: { cap5: 2, spliceAttack: 5, polyA: 8, done: 10 } }, THREE, bank);
  assert.equal(tx.userData.actors.rnaExon1Tube.visible, true);
  assert.equal(tx.userData.actors.capMesh.visible, true);
  assert.equal(tx.userData.actors.spliceGroup.visible, true);
  updateTranscription3dFrame(tx, 0.016, 2000);
  bank.dispose();
});

test('v169: Ribossomo 3D desliza mRNA por códon e anima tRNA/EF-Tu em subPhase ∈ [0..1] sem rebuild', () => {
  const bank = createMolMaterialBank(THREE);
  const steps = [
    { codon: 'AUG', kind: 'start', aa: { aa: 'M', type: 'Apolar' } },
    { codon: 'GGC', kind: 'sense', aa: { aa: 'G', type: 'Polar' } },
    { codon: 'GAU', kind: 'sense', aa: { aa: 'D', type: 'Ácido' } },
    { codon: 'UGA', kind: 'stop', aa: null }
  ];
  const k1 = getRibosome3dTopologyKey({ org: 'euk', steps, stepIdx: 0, subPhase: 0.1, detailLevel: 'advanced' });
  const k2 = getRibosome3dTopologyKey({ org: 'euk', steps, stepIdx: 2, subPhase: 0.85, detailLevel: 'advanced' });
  assert.equal(k1, k2);

  const ribo = buildRibosome3dScene(THREE, { org: 'euk', steps, stepIdx: 1, subPhase: 0.15, detailLevel: 'advanced' }, bank);
  const xBefore = ribo.userData.actors.mrnaGroup.position.x;
  updateRibosome3dState(ribo, { steps, stepIdx: 1, subPhase: 0.95 }, THREE, bank);
  const xAfter = ribo.userData.actors.mrnaGroup.position.x;
  assert.ok(xAfter < xBefore - 0.8, 'mRNA tape must smoothly translocate left by ~1 codon');
  updateRibosome3dFrame(ribo, 0.016, 1200);
  bank.dispose();
});

test('v169: Dobramento Proteico contínuo 0->100->200->300, Cromatina/RNA contínuos e alinhamento 2D da Replicação', () => {
  const bank = createMolMaterialBank(THREE);
  const res = Array.from({ length: 12 }, (_, i) => ({ aa: 'MALECYSVKDFG'[i], name: 'AA', type: i % 2 ? 'Polar' : 'Apolar' }));
  const p0 = buildProtein3dScene(THREE, { model: { residues: res }, level: 1, progress: 0 }, bank);
  const p50 = buildProtein3dScene(THREE, { model: { residues: res }, level: 1, progress: 50 }, bank);
  const p100 = buildProtein3dScene(THREE, { model: { residues: res }, level: 2, progress: 100 }, bank);
  assert.equal(p0.userData.basePoints.length, p50.userData.basePoints.length);
  assert.equal(p50.userData.basePoints.length, p100.userData.basePoints.length);
  assert.notEqual(p0.userData.basePoints[0].y, p50.userData.basePoints[0].y, 'continuous morph moves residues smoothly at progress=50');

  // Cromatina: mesma topologyKey independente de opennessPct
  assert.equal(
    getChromatin3dTopologyKey({ opennessPct: 20, impKey: 'normal_15q', detailLevel: 'advanced' }),
    getChromatin3dTopologyKey({ opennessPct: 90, impKey: 'normal_15q', detailLevel: 'advanced' })
  );
  const chr = buildChromatin3dScene(THREE, { meth: 20, acet: 80, opennessPct: 80, detailLevel: 'advanced' }, bank);
  const xOpen = chr.userData.nucGroups[0].position.x;
  updateChromatin3dState(chr, { meth: 85, acet: 15, opennessPct: 20 }, THREE);
  assert.ok(Math.abs(chr.userData.nucGroups[0].position.x) < Math.abs(xOpen), 'chromatin nucleosomes compact smoothly in-place');

  const rna = buildRna3dScene(THREE, { rna: 'GGGGAAACCCC', dotBracket: '((((...))))', tempC: 37, detailLevel: 'intermediate' }, bank);
  updateRna3dState(rna, { tempC: 80 });
  assert.ok(rna.userData.rnaGroup.scale.x > 1.05, 'RNA stem expands thermally during melting');

  // 2D Replication exact reflection symmetry (y' = 330 - y) & sw.js v169 registration
  const replRend = fs.readFileSync(path.join(ROOT, 'assets/js/beta/replication_renderer.js'), 'utf8');
  assert.ok(replRend.includes('translate(${totalW}, 330) scale(-1, -1)'), 'left-fork reflection must use 330 for exact 0px shift');
  assert.ok(replRend.includes('--repl-svg-top') && replRend.includes('--repl-svg-h'), '2D replication syncs exact SVG metrics to left labels');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 169 && sw.includes('./assets/js/beta/three/mol_choreo_3d.js'));
  bank.dispose();
});
