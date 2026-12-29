import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildTopoisomeraseGroup } from '../../assets/js/beta/three/mol_choreo_3d.js';
import { buildDogma3dScene, updateDogma3dState } from '../../assets/js/beta/three/scene_dogma_3d.js';
import { buildRibosome3dScene } from '../../assets/js/beta/three/scene_ribosome_3d.js';
import { buildCrispr3dScene } from '../../assets/js/beta/three/scene_crispr_3d.js';
import { buildRna3dScene, updateRna3dState } from '../../assets/js/beta/three/scene_rna_3d.js';
import { buildChromatin3dScene } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { parsePdbOrCif } from '../../assets/js/beta/pdb_ramachandran_engine.js';
import { buildPdb3dScene, highlightPdbResidue } from '../../assets/js/beta/three/scene_pdb_3d.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('v170: Topoisomerase arch sem vertexColors (sem arco preto) + cb-safe + DoubleSide cutaway', () => {
  const cbBank = createMolMaterialBank(THREE, { ...createMolMaterialBank(THREE).palette, cbSafe: true });
  cbBank.setClipPlane(new THREE.Plane(new THREE.Vector3(0, 0, -1), 999));
  const topo = buildTopoisomeraseGroup(THREE, cbBank, { isEuk: true, detailLevel: 'advanced' });
  const arch = topo.children[0];
  assert.equal(Boolean(arch.material.vertexColors), false, 'TorusGeometry arch must not use vertexColors:true');
  assert.equal(arch.material.side, THREE.DoubleSide, 'clipped bio domain mat uses DoubleSide for solid section');
  assert.ok(cbBank.acMark && cbBank.meMark && cbBank.h1Linker && cbBank.basePlate && cbBank.bases?.A);
  cbBank.dispose();
});

test('v170: Dogma Central oculta enzimas Atos 1-2 mesmo quando construído direto em p=96 (zero empilhamento)', () => {
  const bank = createMolMaterialBank(THREE);
  const dg = buildDogma3dScene(THREE, { progress: 96, phaseIdx: 4, isEuk: true, detailLevel: 'basic' }, bank);
  const A = dg.userData.actors;
  assert.equal(A.heroDna.visible, false);
  assert.equal(A.helicase.visible, false);
  assert.equal(A.dnaPol.visible, false);
  assert.equal(A.topo.visible, false);
  assert.equal(A.rnaPol.visible, false);
  assert.equal(A.heroPeptide.visible, true);

  // Procarioto acoplado no Ato 3 (p=58): RNA Pol e Ribossomo 70S ativos simultaneamente!
  const dgProk = buildDogma3dScene(THREE, { progress: 58, phaseIdx: 2, isEuk: false, detailLevel: 'intermediate' }, bank);
  assert.equal(dgProk.userData.actors.rnaPol.visible, true);
  assert.equal(dgProk.userData.actors.riboGroup.visible, true);
  updateDogma3dState(dgProk, { progress: 96, phaseIdx: 4, isEuk: false }, THREE, bank);
  assert.equal(dgProk.userData.actors.rnaPol.visible, false);
  bank.dispose();
});

test('v170: Ribossomo fitObject + Polissomo, LbCas12a canal aberto, RNA Tm 50/62/82°C sem scale no InstancedMesh', () => {
  const bank = createMolMaterialBank(THREE);
  const ribo = buildRibosome3dScene(THREE, { org: 'euk', stepIdx: 1, polysome: false, detailLevel: 'intermediate' }, bank);
  assert.equal(ribo.userData.fitObject, ribo.userData.actors.riboModel);
  const poly = buildRibosome3dScene(THREE, { org: 'euk', stepIdx: 1, polysome: true, detailLevel: 'intermediate' }, bank);
  assert.equal(poly.userData.fitObject, poly);

  const cas12 = buildCrispr3dScene(THREE, {
    nuclease: 'cas12a',
    target: { protospacer: 'ATGGCCCTGTGGATGCGCCT', pam: 'TTTA', nuclease: 'cas12a' },
    repairMode: 'hdr',
    detailLevel: 'advanced'
  }, bank);
  let mmCount = 0;
  cas12.traverse((o) => { if (o.userData?.pickMeta?.kind === 'crispr_mm') mmCount++; });
  assert.equal(mmCount, 20);

  const rna = buildRna3dScene(THREE, { rna: 'GGCGUGGUUUCGCCACGCCUUUUUU', dotBracket: '((((((.....))))))........', tempC: 37, detailLevel: 'advanced' }, bank);
  updateRna3dState(rna, { tempC: 84 }, THREE);
  assert.equal(rna.userData.auBondInst?.visible ?? false, false);
  assert.equal(rna.userData.gcBondInst?.visible ?? false, false);
  if (rna.userData.gcBondInst) assert.equal(rna.userData.gcBondInst.scale.x, 1, 'InstancedMesh must never shrink to origin');

  // Cromatina XIST + PDB _struct_conf/SSBOND/HETATM + highlightPdbResidue
  const chrXist = buildChromatin3dScene(THREE, { meth: 85, acet: 15, opennessPct: 25, impKey: 'xist', detailLevel: 'advanced' }, bank);
  let hasXist = false;
  chrXist.traverse((o) => { if (o.userData?.pickMeta?.kind === 'xist') hasXist = true; });
  assert.equal(hasXist, true);

  const pdbTxt = [
    'HEADER    TEST',
    'SSBOND   1 CYS A    1    CYS A    4',
    'ATOM      1  CA  CYS A   1       0.000   0.000   0.000  1.00 92.00           C',
    'ATOM      2  CA  ALA A   2       3.800   0.000   0.000  1.00 92.00           C',
    'ATOM      3  CA  ALA A   3       7.600   0.000   0.000  1.00 92.00           C',
    'ATOM      4  CA  CYS A   4      11.400   0.000   0.000  1.00 92.00           C',
    'HETATM    5  FE  HEM A 100       5.000   2.000   0.000  1.00 99.00          FE',
    'END'
  ].join('\n');
  const parsed = parsePdbOrCif(pdbTxt);
  assert.equal(parsed.ssBonds.length, 1);
  assert.equal(parsed.hetAtoms.length, 1);
  const pdbGrp = buildPdb3dScene(THREE, parsed, { repr: 'cartoon', colorMode: 'plddt', detailLevel: 'advanced' }, bank);
  assert.ok(highlightPdbResidue(pdbGrp, 2));
  assert.equal(pdbGrp.userData.highlightRing.visible, true);

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.ok(sw.includes('./assets/js/beta/three/mol_export_3d.js'));
  bank.dispose();
});
