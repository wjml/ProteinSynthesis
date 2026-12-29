import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildAminoAcid3dScene, updateAminoAcid3dState, computeAminoAcidNetCharge } from '../../assets/js/beta/three/scene_aminoacid_3d.js';
import { renderAminoAcidSvg } from '../../assets/js/beta/aa_svg_structures.js';
import { buildPathology3dScene, updatePathology3dState } from '../../assets/js/beta/three/scene_pathology_3d.js';
import { buildBdnaCanon3dScene, updateBdnaCanon3dState } from '../../assets/js/beta/three/scene_bdna_canon_3d.js';
import { buildOperon3dScene } from '../../assets/js/beta/three/scene_operon_3d.js';
import { buildDnaRepair3dScene } from '../../assets/js/beta/three/scene_dna_repair_3d.js';
import { buildChromosome3dScene, updateChromosome3dState } from '../../assets/js/beta/three/scene_chromosome_3d.js';
import { buildPlasmid3dScene } from '../../assets/js/beta/three/scene_plasmid_3d.js';
import { GOLDEN_GATE_PRESETS } from '../../assets/js/beta/synbio_phylo_engines.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('v178 E1: Quiralidade L-CORN / CIP (S) verdadeira, tetraedro ~109.5°, carga H-H exata e pH 2D/3D', () => {
  const bank = createMolMaterialBank(THREE);
  const ala = buildAminoAcid3dScene(THREE, { abbr: 'ALA', pH: 7.4, detailLevel: 'advanced' }, bank);
  const bp = ala.userData.backbonePos;
  const vN = new THREE.Vector3(...bp.n);
  const vC = new THREE.Vector3(...bp.c);
  const vR = new THREE.Vector3(...bp.cb);
  const vH = new THREE.Vector3(...bp.hAlpha);

  // Tetraedro ~109.5° (tolerância ±2°)
  const angNH = vN.angleTo(vH) * (180 / Math.PI);
  const angNC = vN.angleTo(vC) * (180 / Math.PI);
  const angNR = vN.angleTo(vR) * (180 / Math.PI);
  assert.ok(Math.abs(angNH - 109.5) < 2.5, `angle(N,H)=${angNH.toFixed(1)}°`);
  assert.ok(Math.abs(angNC - 109.5) < 2.5, `angle(N,C)=${angNC.toFixed(1)}°`);
  assert.ok(Math.abs(angNR - 109.5) < 2.5, `angle(N,R)=${angNR.toFixed(1)}°`);

  // Quiralidade CIP (S) = L-Alanina: det([N-H, C-H, R-H]) > 0
  const detL = new THREE.Vector3().subVectors(vN, vH)
    .cross(new THREE.Vector3().subVectors(vC, vH))
    .dot(new THREE.Vector3().subVectors(vR, vH));
  assert.ok(detL > 1.0, `L-Alanine CIP (S) determinant must be > 0 (got ${detL.toFixed(2)})`);

  // Henderson-Hasselbalch: Lys (+1 em pH 7.4), Asp (-1 em pH 7.4)
  assert.ok(computeAminoAcidNetCharge('LYS', 7.4) > 0.9);
  assert.ok(computeAminoAcidNetCharge('ASP', 7.4) < -0.9);

  // updateAminoAcid3dState alterna prótons in-place
  const cProton = ala.userData.phAtoms.find((p) => p.phRole === 'c_proton');
  assert.equal(cProton.mesh.visible, false, 'COOH deprotonated at pH 7.4');
  updateAminoAcid3dState(ala, { pH: 1.5 });
  assert.equal(cProton.mesh.visible, true, 'COOH protonated at pH 1.5');

  // 2D SVG sincronizado com pH
  const svgAcid = renderAminoAcidSvg('ALA', 'Apolar', { pH: 1.5 });
  assert.ok(svgAcid.includes('COOH'), '2D SVG shows COOH at pH 1.5');
  const svgBase = renderAminoAcidSvg('ALA', 'Apolar', { pH: 11.5 });
  assert.ok(svgBase.includes('H₂N'), '2D SVG shows H₂N at pH 11.5');
  bank.dispose();
});

test('v178 E2 & E3: Patologia (CFTR ΔF508 cutaway+proteassomo, HbA Oxi) e B/A/Z-DNA (quiralidade e rótulos)', () => {
  const bank = createMolMaterialBank(THREE);
  const cfMut = buildPathology3dScene(THREE, { diseaseKey: 'cftr', isMut: true, detailLevel: 'advanced' }, bank);
  assert.equal(cfMut.userData.supportsCutaway, true, 'CFTR ΔF508 supports cutaway');
  let hasProt = false;
  cfMut.traverse((o) => { if (o.userData?.pickMeta?.kind === 'proteasome') hasProt = true; });
  assert.equal(hasProt, true, 'CFTR ΔF508 renders 26S proteasome');
  updatePathology3dState(cfMut, { peel: 'macro' });
  assert.equal(cfMut.userData.microGroup.visible, false);

  const bdnaB = buildBdnaCanon3dScene(THREE, { pctA: 28, form: 'B', detailLevel: 'advanced' }, bank);
  const bdnaZ = buildBdnaCanon3dScene(THREE, { pctA: 28, form: 'Z', detailLevel: 'advanced' }, bank);
  const crossB = new THREE.Vector3(bdnaB.userData.ptsA[0].x, 0, bdnaB.userData.ptsA[0].z)
    .cross(new THREE.Vector3(bdnaB.userData.ptsA[1].x, 0, bdnaB.userData.ptsA[1].z));
  const crossZ = new THREE.Vector3(bdnaZ.userData.ptsA[0].x, 0, bdnaZ.userData.ptsA[0].z)
    .cross(new THREE.Vector3(bdnaZ.userData.ptsA[1].x, 0, bdnaZ.userData.ptsA[1].z));
  assert.ok(crossB.y > 0, 'B-DNA is right-handed');
  assert.ok(crossZ.y < 0, 'Z-DNA is left-handed');
  assert.equal(bdnaZ.userData.annotations.some((a) => a.label.includes('22 Å')), false, 'Z-DNA must not show B-DNA 22 Å groove');
  updateBdnaCanon3dState(bdnaB, { animated: true });
  assert.equal(bdnaB.userData.animating, true);
  bank.dispose();
});

test('v178 E4 & E5: Operons (POE, lacI-, merodiploide F\', trp no_translation) e Reparo (5 vias + PARPi sem curto-circuito)', () => {
  const bank = createMolMaterialBank(THREE);
  const poe = buildOperon3dScene(THREE, { mode: 'lac', poeHidden: true, repressorBound: true }, bank);
  assert.equal(poe.userData.poeHidden, true);
  assert.equal(poe.userData.lacIGroup, undefined, 'POE hidden must not spoil LacI');

  const lacIMin = buildOperon3dScene(THREE, { mode: 'lac', genotype: 'lacI-', repressorBound: false, capActive: true, levelPct: 100 }, bank);
  assert.equal(lacIMin.userData.lacIGroup, null, 'lacI- must omit LacI protein');

  const mero = buildOperon3dScene(THREE, { mode: 'lac', genotype: 'mero_oc_cis', repressorBound: true, capActive: true }, bank);
  assert.ok(mero.userData.episomeMesh, 'merodiploid builds F\' episome');

  const trpNo = buildOperon3dScene(THREE, { mode: 'trp', trpMode: 'no_translation' }, bank);
  assert.equal(trpNo.userData.hasRibosome, false, 'trp no_translation omits ribosome');

  const nerParpi = buildDnaRepair3dScene(THREE, { pathway: 'NER', brcaStatus: 'het', parpi: true, detailLevel: 'advanced' }, bank);
  let hasUv = false;
  let hasParp = false;
  nerParpi.traverse((o) => {
    if (o.userData?.pickMeta?.kind === 'uv_dimer') hasUv = true;
    if (o.userData?.pickMeta?.kind === 'parp') hasParp = true;
  });
  assert.equal(hasUv && hasParp, true, 'NER + PARPi renders BOTH UV dimer and PARP1');
  bank.dispose();
});

test('v178 E6 & E7: Cromossomos (0 cM sem quiasma, Meiose normal simétrica, t(9;22) progress) e Plasmídeo (circular->supercoiled, corte interno BsaI)', () => {
  const bank = createMolMaterialBank(THREE);
  const co0 = buildChromosome3dScene(THREE, { mode: 'crossover', cmDist: 0, phase: 'coupling' }, bank);
  assert.equal(co0.userData.chiasmaRing, null, '0 cM has no chiasma');
  const co25 = buildChromosome3dScene(THREE, { mode: 'crossover', cmDist: 25, phase: 'repulsion' }, bank);
  assert.ok(co25.userData.chiasmaRing, '25 cM builds chiasma');

  const meiNorm = buildChromosome3dScene(THREE, { mode: 'meiosis', phase: 'anaphase', nondisjunction: false }, bank);
  assert.ok(meiNorm.userData.c1.position.x < -1 && meiNorm.userData.c2.position.x > 1, 'normal meiosis segregates symmetrically to both poles');

  const phila = buildChromosome3dScene(THREE, { mode: 'philadelphia', progress: 0 }, bank);
  updateChromosome3dState(phila, { progress: 1 });
  assert.equal(phila.userData.philaSwap.fusionHalo.visible, true);

  // E7: 'circular' normaliza para 'supercoiled' SEM anel de corte!
  const ccc = buildPlasmid3dScene(THREE, { mode: 'topology', topology: 'circular' }, bank);
  assert.equal(ccc.userData.topology, 'supercoiled');
  assert.equal(ccc.userData.cutRing, null, 'circular/supercoiled plasmid must not have a red cut ring');

  // Golden Gate válido (5 partes na legenda) vs falha (corte interno BsaI na CDS)
  const ggOk = buildPlasmid3dScene(THREE, { mode: 'goldengate', valid: true, enzyme: 'BsaI', parts: GOLDEN_GATE_PRESETS.moclo_valid.parts }, bank);
  assert.equal(ggOk.userData.legend.length, 5, 'all 5 MoClo parts shown in legend');
  const ggFail = buildPlasmid3dScene(THREE, { mode: 'goldengate', valid: false, enzyme: 'BsaI', parts: GOLDEN_GATE_PRESETS.moclo_internal_bsai.parts }, bank);
  assert.ok(ggFail.userData.internalCutMarker, 'failed Golden Gate shows internal BsaI cut marker on CDS');

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 178, `sw.js version must be >= 178 (got ${verNum})`);
  bank.dispose();
});
