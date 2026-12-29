import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildOperon3dScene, getOperon3dTopologyKey, updateOperon3dFrame } from '../../assets/js/beta/three/scene_operon_3d.js';
import { buildDnaRepair3dScene, getDnaRepair3dTopologyKey, updateDnaRepair3dFrame } from '../../assets/js/beta/three/scene_dna_repair_3d.js';
import { buildChromosome3dScene, getChromosome3dTopologyKey, updateChromosome3dFrame } from '../../assets/js/beta/three/scene_chromosome_3d.js';
import { buildPlasmid3dScene, getPlasmid3dTopologyKey, updatePlasmid3dFrame } from '../../assets/js/beta/three/scene_plasmid_3d.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function assertFiniteGroup(group, label) {
  let meshes = 0;
  group.traverse((o) => {
    if (o.isMesh && o.geometry?.attributes?.position) {
      meshes++;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < Math.min(p.count, 120); i++) {
        assert.ok(Number.isFinite(p.getX(i)) && Number.isFinite(p.getY(i)) && Number.isFinite(p.getZ(i)), `${label}: finite pos`);
      }
    }
  });
  assert.ok(meshes > 0, `${label}: has meshes`);
}

test('v172 E4 & E5: Operons lac/trp e Reparo de DNA (5 vias + BRCA/PARPi) sem NaN em todos os Níveis', () => {
  const bank = createMolMaterialBank(THREE);
  for (const cfg of [
    { mode: 'lac', repressorBound: true, capActive: true, levelPct: 1 },
    { mode: 'lac', repressorBound: false, capActive: true, levelPct: 100 },
    { mode: 'trp', trpHigh: false },
    { mode: 'trp', trpHigh: true }
  ]) {
    const g = buildOperon3dScene(THREE, { ...cfg, detailLevel: 'advanced' }, bank);
    assertFiniteGroup(g, `operon:${cfg.mode}`);
    updateOperon3dFrame(g, 0.016, 1500);
  }
  assert.ok(getOperon3dTopologyKey({ mode: 'trp', trpHigh: true }).startsWith('trp|'));

  for (const pw of ['MMR', 'BER', 'NER', 'HR', 'NHEJ']) {
    const g = buildDnaRepair3dScene(THREE, { pathway: pw, brcaStatus: 'wt', parpi: false, detailLevel: 'advanced' }, bank);
    assertFiniteGroup(g, `repair:${pw}`);
    updateDnaRepair3dFrame(g, 0.016, 1500);
  }
  const lethal = buildDnaRepair3dScene(THREE, { pathway: 'HR', brcaStatus: 'hom', parpi: true, detailLevel: 'advanced' }, bank);
  assertFiniteGroup(lethal, 'repair:synthetic_lethality');
  assert.ok(getDnaRepair3dTopologyKey({ pathway: 'NER', parpi: true }).includes('NER|'));
  bank.dispose();
});

test('v172 E6 & E7: Cromossomos (Filadélfia/Robertsoniana/Meiose/Crossover) e Plasmídeo (Golden Gate + Topologia) + sw.js v172', () => {
  const bank = createMolMaterialBank(THREE);
  for (const mode of ['philadelphia', 'robertsonian', 'meiosis', 'crossover']) {
    const g = buildChromosome3dScene(THREE, { mode, cmDist: 30, phase: 'meiosis1', detailLevel: 'advanced' }, bank);
    assertFiniteGroup(g, `chrom:${mode}`);
    updateChromosome3dFrame(g, 0.016, 1500);
  }
  assert.ok(getChromosome3dTopologyKey({ mode: 'crossover', cmDist: 32 }).includes('crossover|'));

  for (const cfg of [
    { mode: 'goldengate', valid: true, enzyme: 'BsaI' },
    { mode: 'goldengate', valid: false, enzyme: 'BsmBI' },
    { mode: 'topology', topology: 'supercoiled' },
    { mode: 'topology', topology: 'nicked' },
    { mode: 'topology', topology: 'linear' }
  ]) {
    const g = buildPlasmid3dScene(THREE, { ...cfg, detailLevel: 'advanced' }, bank);
    assertFiniteGroup(g, `plasmid:${cfg.mode}:${cfg.topology || cfg.valid}`);
    updatePlasmid3dFrame(g, 0.016);
  }
  assert.ok(getPlasmid3dTopologyKey({ mode: 'topology', topology: 'supercoiled' }).includes('supercoiled'));

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  for (const f of ['scene_operon_3d.js', 'scene_dna_repair_3d.js', 'scene_chromosome_3d.js', 'scene_plasmid_3d.js']) {
    assert.ok(sw.includes(`./assets/js/beta/three/${f}`), `sw.js must register ${f}`);
  }
  bank.dispose();
});
