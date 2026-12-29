import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildTranscription3dScene, updateTranscription3dState } from '../../assets/js/beta/three/scene_transcription_3d.js';
import { buildCrispr3dScene, updateCrispr3dState } from '../../assets/js/beta/three/scene_crispr_3d.js';
import { buildChromatin3dScene, updateChromatin3dState } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { buildRna3dScene, updateRna3dState } from '../../assets/js/beta/three/scene_rna_3d.js';
import { buildTxPopoverInfo } from '../../assets/js/beta/dogma_engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('v177: Transcrição 3D (3 éxons, Exon 2 Skipping, terminação limpa, grampo 3\' procarioto e DNA real)', () => {
  const bank = createMolMaterialBank(THREE);
  const phases = { cap5: 2, spliceInit: 4, spliceLariat: 6, polyA: 8, done: 10 };

  // Canônico: 3 éxons visíveis após splicing + 2 EJCs
  const txCanon = buildTranscription3dScene(THREE, {
    org: 'euk', step: 7.5, phases, altSplice: false, dna: 'ATGCCCTTTGGGAAACCCGGGTTTATGCCCTTTGGG', detailLevel: 'advanced'
  }, bank);
  assert.ok(txCanon.userData.actors.rnaExon3Tube, 'must have rnaExon3Tube for 3-exon architecture');
  assert.equal(txCanon.userData.actors.rnaExon2Tube.visible, true, 'canonical keeps Exon 2');
  assert.equal(txCanon.userData.actors.rnaExon3Tube.visible, true, 'canonical keeps Exon 3');
  assert.equal(txCanon.userData.actors.ejcRing.visible, true);
  assert.equal(txCanon.userData.actors.ejcRing2.visible, true);
  assert.equal(txCanon.userData.dnaSeq.startsWith('ATGCCCTTT'), true, 'consumes custom workbench DNA');

  // Terminação (step === done): RNA Pol II e Spliceossomo saem, RNAm maduro livre acima
  updateTranscription3dState(txCanon, { step: 10, phases }, THREE, bank);
  assert.equal(txCanon.userData.actors.polGroup.visible, false, 'Pol II exits at termination');
  assert.equal(txCanon.userData.actors.spliceGroup.visible, false, 'Spliceosome exits at termination');
  assert.equal(txCanon.userData.actors.rnaExon1Tube.visible, true, 'mature mRNA stays visible');

  // Splicing Alternativo (Exon 2 Skipping): Exon 2 oculto após splicing, apenas 1 EJC (E1–E3)
  const txAlt = buildTranscription3dScene(THREE, {
    org: 'euk', step: 7.5, phases, altSplice: true, detailLevel: 'intermediate'
  }, bank);
  assert.equal(txAlt.userData.actors.rnaExon2Tube.visible, false, 'altSplice hides skipped Exon 2');
  assert.equal(txAlt.userData.actors.rnaExon3Tube.visible, true, 'altSplice welds Exon 1 to Exon 3');
  assert.equal(txAlt.userData.actors.ejcRing.visible, true);
  assert.equal(txAlt.userData.actors.ejcRing2.visible, false);

  // Procarioto: grampo terminador ancorado na ponta 3' (x > 0), NÃO na ponta 5' (x < -1)
  const txProk = buildTranscription3dScene(THREE, {
    org: 'prok', step: 8.0, phases: { done: 10 }, detailLevel: 'intermediate'
  }, bank);
  assert.equal(txProk.userData.actors.termHairpinTube.visible, true);
  txProk.userData.actors.termHairpinTube.geometry.computeBoundingBox();
  const hpCenterX = txProk.userData.actors.termHairpinTube.geometry.boundingBox.getCenter(new THREE.Vector3()).x;
  assert.ok(hpCenterX > 0, `prokaryotic hairpin must be on 3' end (got x=${hpCenterX.toFixed(2)})`);

  // Popover de fosfato dedicado
  const phPop = buildTxPopoverInfo('phosphate', 'euk');
  assert.ok(phPop.title.includes('Fosfato'));
  bank.dispose();
});

test('v177: CRISPR 3D (LbCas12a +18/+23, Base Editing sem DSB, e stage 1..4 in-place)', () => {
  const bank = createMolMaterialBank(THREE);

  // LbCas12a: c2 (+18 nt não-alvo) < c1 (+23 nt alvo)
  const cas12 = buildCrispr3dScene(THREE, {
    nuclease: 'cas12a',
    target: { protospacer: 'ATGGCCCTGTGGATGCGCCT', pam: 'TTTA', nuclease: 'cas12a' },
    detailLevel: 'advanced'
  }, bank);
  assert.ok(cas12.userData.cutX1 > cas12.userData.cutX2 + 1.5, 'Cas12a target cut (+23) must be 5 nt downstream of non-target cut (+18)');

  // Base Editing CBE: sem DSB (c2 oculto), desaminase visível mesmo no nível basic
  const be = buildCrispr3dScene(THREE, {
    nuclease: 'cas9',
    baseEditor: 'CBE',
    target: { protospacer: 'ATGGCCCTGTGGATGCGCCT', pam: 'TGG', nuclease: 'cas9' },
    detailLevel: 'basic'
  }, bank);
  assert.equal(be.userData.c2.visible, false, 'Base Editing must hide DSB cut ring c2');
  assert.ok(be.userData.deamGroup && be.userData.deamGroup.visible, 'Base Editing must show deaminase domain');

  // Stage 1..4 in-place
  const hdr = buildCrispr3dScene(THREE, {
    nuclease: 'cas9', repairMode: 'hdr', stage: 1, detailLevel: 'intermediate'
  }, bank);
  assert.equal(hdr.userData.cutGroup.visible, false, 'stage 1 hides cut markers');
  assert.equal(hdr.userData.donorGroup.visible, false, 'stage 1 hides HDR donor');
  updateCrispr3dState(hdr, { stage: 4, mismatches: [] }, THREE, bank);
  assert.equal(hdr.userData.cutGroup.visible, true, 'stage 4 shows cut markers');
  assert.equal(hdr.userData.donorGroup.visible, true, 'stage 4 shows HDR donor');
  bank.dispose();
});

test('v177: Cromatina 3D atualiza linkerRungs/XIST/15q in-place e suporta todos os 7 cenários clínicos', () => {
  const bank = createMolMaterialBank(THREE);
  const scenarios = ['normal_15q', 'pws_del_pat', 'pws_upd_mat', 'as_del_mat', 'as_upd_pat', 'as_ube3a_mut', 'x_inactivation'];
  for (const impKey of scenarios) {
    const chr = buildChromatin3dScene(THREE, { meth: 25, acet: 75, opennessPct: 78, impKey, detailLevel: 'advanced' }, bank);
    assert.ok(chr.userData.dnaRungInst?.count > 0, `${impKey} builds instanced superhelix+linker rungs`);
    if (impKey === 'x_inactivation') assert.ok(chr.userData.xistVeil, 'x_inactivation builds xistVeil');
    else if (impKey !== 'normal_15q') assert.ok(chr.userData.impMarkers.length > 0, `${impKey} builds imprinting marker(s)`);

    const mBefore = new THREE.Matrix4();
    const mAfter = new THREE.Matrix4();
    chr.userData.dnaRungInst.getMatrixAt(0, mBefore);
    updateChromatin3dState(chr, { meth: 88, acet: 12, opennessPct: 18, impKey }, THREE);
    chr.userData.dnaRungInst.getMatrixAt(0, mAfter);
    assert.notEqual(mBefore.elements[12], mAfter.elements[12], `${impKey} updates dnaRungInst in-place`);
    assert.ok(chr.userData.acMeshes[0].dot.userData.pickMeta.subtitle.includes('12%'), 'dynamic acet % in pickMeta');
    assert.ok(chr.userData.meMeshes[0].userData.pickMeta.subtitle.includes('88%'), 'dynamic meth % in pickMeta');
  }
  bank.dispose();
});

test('v177: RNA 3D destro (right-handed A-RNA), placas/pontes/pinos presos no melting e clique-para-mutar', () => {
  const bank = createMolMaterialBank(THREE);
  const rna = buildRna3dScene(THREE, {
    rna: 'GGCGUGGUUUCGCCACGCCUUUUUU',
    dotBracket: '((((((.....))))))........',
    tempC: 37,
    detailLevel: 'advanced'
  }, bank);

  // Verifica hélice A-RNA destra: de step 0 (ang=0 -> +u) para step 1 (ang=-2pi/11 -> +u, -v), cross(p0-c0, p1-c1) aponta em +y (axisDir)!
  const p0 = rna.userData.foldedPts[0];
  const p1 = rna.userData.foldedPts[1];
  const cross = new THREE.Vector3(p0.x, 0, p0.z).cross(new THREE.Vector3(p1.x, 0, p1.z));
  assert.ok(cross.y > 0, `A-RNA helix must be right-handed (cross.y=${cross.y.toFixed(3)} > 0)`);

  // Clique para mutar (InstancedMesh com pickItems)
  assert.equal(rna.userData.ntInst.userData.pickItems[0].kind, 'rna_nt');
  assert.equal(rna.userData.ntInst.userData.pickItems[0].ntIdx, 0);

  // Melting a 76 °C: anchor5 acompanha curPts[0] e placas/GC continuam visíveis e recalculadas
  const a5Before = rna.userData.anchor5.position.x;
  updateRna3dState(rna, { tempC: 76 }, THREE);
  const a5Mid = rna.userData.anchor5.position.x;
  assert.notEqual(a5Before, a5Mid, 'anchor5 tracks unwinding strand');
  assert.equal(rna.userData.gcBondInst.visible, true);

  // Desnaturado a 85 °C: rótulo muda para RNA Desnaturado
  updateRna3dState(rna, { tempC: 85 }, THREE);
  const stemAnno = rna.userData.annotations.find((a) => a.id === 'rna-stem');
  assert.ok(stemAnno.label.includes('Desnaturado'), 'stem annotation updates when denatured');

  // Co-transcricional (prefixLen < length): exibe esfera da RNA Pol na ponta 3'
  const rnaCoTx = buildRna3dScene(THREE, {
    rna: 'GGCGUGGUUUCGCCACGCCUUUUUU',
    dotBracket: '((((....))))',
    prefixLen: 12,
    tempC: 37,
    detailLevel: 'intermediate'
  }, bank);
  assert.ok(rnaCoTx.userData.polTipMesh, 'co-transcriptional RNA shows polTipMesh at 3\' tip');

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 177, `sw.js version must be >= 177 (got ${verNum})`);
  bank.dispose();
});
