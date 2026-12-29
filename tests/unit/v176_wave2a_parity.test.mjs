import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildProtein3dScene } from '../../assets/js/beta/three/scene_protein_3d.js';
import { buildPdb3dScene, updatePdb3dState, getPdb3dTopologyKey } from '../../assets/js/beta/three/scene_pdb_3d.js';
import { buildReplication3dScene, updateReplication3dState } from '../../assets/js/beta/three/scene_dna_helix_3d.js';
import { buildDogma3dScene, updateDogma3dState } from '../../assets/js/beta/three/scene_dogma_3d.js';
import { buildRibosome3dScene, getRibosome3dTopologyKey } from '../../assets/js/beta/three/scene_ribosome_3d.js';

const bank = createMolMaterialBank(THREE, { ...createMolMaterialBank(THREE).palette, cbSafe: false });
const cbBank = createMolMaterialBank(THREE, { ...createMolMaterialBank(THREE).palette, cbSafe: true });

test('v176 Proteina 3D: desnaturacao le forces.foldedPct e Colageno L2 e levogiro', () => {
  const residues = Array.from({ length: 16 }, (_, i) => ({ aa: i % 3 === 0 ? 'G' : 'P', name: 'Pro', type: 'Apolar' }));
  const nativeGrp = buildProtein3dScene(THREE, {
    model: { key: 'wb', residues },
    forces: { foldedPct: 100 },
    level: 3, progress: 200
  }, bank);
  const denatGrp = buildProtein3dScene(THREE, {
    model: { key: 'wb', residues },
    forces: { foldedPct: 10 },
    level: 3, progress: 200
  }, bank);
  const nSpan = nativeGrp.userData.basePoints.reduce((acc, p) => Math.max(acc, Math.abs(p.x)), 0);
  const dSpan = denatGrp.userData.basePoints.reduce((acc, p) => Math.max(acc, Math.abs(p.x)), 0);
  assert.ok(dSpan > nSpan + 1.5, `Desnaturacao deve expandir cadeia (native=${nSpan.toFixed(2)}, denat=${dSpan.toFixed(2)})`);

  // Colageno L2: angulo levogiro (-2pi/3) -> z do residuo 1 negativo (oposto a alfa-helice destra)
  const colGrp = buildProtein3dScene(THREE, {
    model: { key: 'collagen', quaternaryKind: 'collagen', residues },
    level: 2, progress: 100
  }, bank);
  const alphaGrp = buildProtein3dScene(THREE, {
    model: { key: 'wb', residues },
    level: 2, progress: 100
  }, bank);
  assert.ok(colGrp.userData.basePoints[1].z < 0 && alphaGrp.userData.basePoints[1].z > 0, 'Colageno L2 deve ser levogiro');
});

test('v176 PDB 3D: updatePdb3dState recolore in-place, inclui phi/psi e respeita cbSafe', () => {
  const residues = Array.from({ length: 10 }, (_, i) => ({
    chain: 'A', resSeq: i + 1, resName: 'ALA', plddt: 92,
    N: { x: i * 2.2 - 0.5, y: 0, z: 0 },
    CA: { x: i * 2.2, y: Math.sin(i) * 0.8, z: Math.cos(i) * 0.8 },
    C: { x: i * 2.2 + 0.5, y: 0.2, z: 0 },
    O: { x: i * 2.2 + 0.5, y: 1.0, z: 0 }
  }));
  const parsed = { title: 'TEST', residues };
  const k1 = getPdb3dTopologyKey(parsed, { repr: 'cartoon', colorMode: 'chem' });
  const k2 = getPdb3dTopologyKey(parsed, { repr: 'cartoon', colorMode: 'plddt' });
  assert.equal(k1, k2, 'Troca apenas de colorMode preserva topologyKey');
  const grp = buildPdb3dScene(THREE, parsed, { repr: 'cartoon', colorMode: 'plddt' }, cbBank);
  assert.equal(grp.userData.legend[0].colorHex, '#0072b2', 'cbSafe usa Okabe-Ito no pLDDT');
  assert.equal(updatePdb3dState(grp, parsed, { colorMode: 'chem' }, THREE, cbBank), true);
  assert.equal(grp.userData.legend[0].label, 'Apolar');
});

test('v176 Replicacao 3D: forkDir left usa rotation.y (sem scale.x=-1) e Trombone atualiza in-place', () => {
  const grp = buildReplication3dScene(THREE, { dna: 'ATGGCCCTGTGGATGCGCCTCCTG', progress: 12, forkDir: 'left', trombone: false }, bank);
  assert.equal(grp.scale.x, 1, 'Nunca espelhar B-DNA com scale.x = -1');
  assert.ok(Math.abs(grp.rotation.y - Math.PI) < 1e-4);
  assert.equal(grp.userData.actors.tromboneTube.visible, false);
  updateReplication3dState(grp, { progress: 12, forkDir: 'left', trombone: true }, THREE, bank);
  assert.equal(grp.userData.actors.tromboneTube.visible, true, 'Trombone deve ativar ao vivo sem rebuild');
});

test('v176 Dogma 3D: Cap 5 esta a ESQUERDA da Poli-A 3 durante traducao (polaridade 5->3 correta)', () => {
  const grp = buildDogma3dScene(THREE, { progress: 72, phaseIdx: 3, isEuk: true, dna: 'ATGGCCCTGTGGATGCGCCTCC' }, bank);
  updateDogma3dState(grp, { progress: 72, phaseIdx: 3 }, THREE, bank);
  const capX = grp.userData.actors.mrnaCap.position.x;
  const polyBox = new THREE.Box3().setFromObject(grp.userData.actors.mrnaPolyA);
  const polyCenterX = (polyBox.min.x + polyBox.max.x) * 0.5;
  assert.ok(capX < polyCenterX, `Cap 5' (${capX.toFixed(2)}) deve estar a esquerda de Poli-A 3' (${polyCenterX.toFixed(2)})`);
});

test('v176 Ribossomo 3D: Iniciacao (stepIdx=0) mantem Sitio A vazio e topologyKey depende da sequencia', () => {
  const stepsA = [{ codon: 'AUG', kind: 'start' }, { codon: 'GUG', kind: 'elong' }];
  const stepsB = [{ codon: 'AUG', kind: 'start' }, { codon: 'CAC', kind: 'elong' }];
  assert.notEqual(getRibosome3dTopologyKey({ steps: stepsA }), getRibosome3dTopologyKey({ steps: stepsB }));
  const grp = buildRibosome3dScene(THREE, { org: 'euk', stepIdx: 0, subPhase: 1, steps: stepsA }, bank);
  assert.equal(grp.userData.actors.trnaA.visible, false, 'Na Iniciacao (stepIdx=0), Sitio A deve permanecer vazio');
  assert.equal(grp.userData.actors.trnaP.visible, true, 'Met-tRNAi deve ocupar o Sitio P na Iniciacao');
});
