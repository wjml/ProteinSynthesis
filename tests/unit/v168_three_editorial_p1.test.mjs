import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../assets/js/vendor/three.bundle.mjs';
import { createMolMaterialBank, disposeObject3dTree } from '../../assets/js/beta/three/mol_materials_3d.js';
import { getMolGeomPool } from '../../assets/js/beta/three/mol_geom_pool_3d.js';
import { buildOrganicSurfaceGeometry, weldAndComputeSmoothNormals } from '../../assets/js/beta/three/mol_primitives_3d.js';
import { buildProtein3dScene } from '../../assets/js/beta/three/scene_protein_3d.js';
import { buildPdb3dScene } from '../../assets/js/beta/three/scene_pdb_3d.js';
import { parsePdbOrCif } from '../../assets/js/beta/pdb_ramachandran_engine.js';
import { buildRibosome3dScene } from '../../assets/js/beta/three/scene_ribosome_3d.js';
import { buildTranscription3dScene } from '../../assets/js/beta/three/scene_transcription_3d.js';
import { buildCrispr3dScene } from '../../assets/js/beta/three/scene_crispr_3d.js';
import { buildChromatin3dScene, getChromatin3dTopologyKey, updateChromatin3dState } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { buildRna3dScene, getRna3dTopologyKey, updateRna3dState } from '../../assets/js/beta/three/scene_rna_3d.js';
import { buildDogma3dScene, getDogma3dTopologyKey, updateDogma3dState } from '../../assets/js/beta/three/scene_dogma_3d.js';

function assertFiniteGeo(geo, label) {
  const pos = geo?.attributes?.position;
  assert.ok(pos && pos.count >= 3, `${label}: position attribute present`);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)), `${label}: finite pos`);
  }
  const norm = geo?.attributes?.normal;
  if (norm) {
    for (let i = 0; i < Math.min(norm.count, 100); i++) {
      assert.ok(Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)), `${label}: finite normal`);
    }
  }
}

test('v168: mol_geom_pool_3d gera purina/pirimidina finitas, pooled e protegidas no disposeObject3dTree', () => {
  const pool = getMolGeomPool(THREE);
  assert.equal(pool.purinePlate.userData.pooled, true);
  assert.equal(pool.pyrimidinePlate.userData.pooled, true);
  assertFiniteGeo(pool.purinePlate, 'purinePlate');
  assertFiniteGeo(pool.pyrimidinePlate, 'pyrimidinePlate');

  let disposed = false;
  const orig = pool.purinePlate.dispose.bind(pool.purinePlate);
  pool.purinePlate.dispose = () => { disposed = true; orig(); };
  const g = new THREE.Group();
  g.add(new THREE.Mesh(pool.purinePlate, new THREE.MeshBasicMaterial()));
  disposeObject3dTree(g);
  assert.equal(disposed, false, 'pooled geometry must not be disposed by disposeObject3dTree');
  pool.purinePlate.dispose = orig;
});

test('v168: Cryo-EM soldada (indexed smooth normals + AO color) e Fresnel dual claro/escuro + hitProxy', () => {
  const geo = buildOrganicSurfaceGeometry(THREE, [{ dir: [1, 0, 0], r: 1.5, sharp: 1.8 }, { dir: [-1, 0.5, 0], r: 1.2, sharp: 1.6 }], 2);
  assert.ok(geo.index && geo.index.count > 0, 'Cryo-EM surface must be indexed for smooth normals');
  assert.ok(geo.attributes.color && geo.attributes.color.count === geo.attributes.position.count, 'Cryo-EM cavity AO color attribute');
  assertFiniteGeo(geo, 'organicSurface');
  geo.dispose();

  const welded = weldAndComputeSmoothNormals(THREE, new THREE.IcosahedronGeometry(1, 1));
  assert.ok(welded.index && welded.attributes.position.count < 60, 'welded icosahedron reduces duplicated vertices');
  welded.dispose();

  const darkBank = createMolMaterialBank(THREE, { ...createMolMaterialBank(THREE).palette, dark: true });
  const lightBank = createMolMaterialBank(THREE, { ...createMolMaterialBank(THREE).palette, dark: false });
  assert.equal(darkBank.hitProxy.colorWrite, false);
  assert.equal(darkBank.hitProxy.userData.shared, true);
  const shDark = darkBank.makeEnzymeShell('#0ea5e9', { vertexColors: true });
  const shLight = lightBank.makeEnzymeShell('#0ea5e9', { vertexColors: true });
  assert.ok(shLight.opacity > shDark.opacity, 'light theme enzyme shell has higher base opacity for visibility');
  assert.equal(shDark.customProgramCacheKey(), 'ps-enz-vc-noclip-v3');
  shDark.dispose();
  shLight.dispose();
  darkBank.dispose();
  lightBank.dispose();
});

test('v168: cenas P1 (Proteína curta/HbS/Insulina+DTT, PDB HELIX/Cα, Cutaway, CRISPR 3D mm, anti-rebuild)', () => {
  const bank = createMolMaterialBank(THREE);
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 999);
  bank.setClipPlane(clipPlane);

  const shortRes = Array.from({ length: 8 }, (_, i) => ({ aa: 'VALECYSM'[i], name: 'Res', type: i % 2 ? 'Polar' : 'Apolar' }));
  for (const level of [2, 3]) {
    const p = buildProtein3dScene(THREE, { model: { residues: shortRes }, level, detailLevel: 'advanced' }, bank);
    assert.ok(p.userData.basePoints.length >= 22, `level ${level} short peptide uses canonical motif >= 22 pts`);
  }
  const hb = buildProtein3dScene(THREE, { model: { key: 'hemoglobin', quaternaryKind: 'hemoglobin', isSickleMode: true }, level: 4, allostericT: 0.8 }, bank);
  assert.ok(hb.children.length >= 2);
  const insDtt = buildProtein3dScene(THREE, { model: { key: 'insulin', quaternaryKind: 'insulin' }, level: 4, hasDtt: true }, bank);
  assert.ok(insDtt.children.length >= 4);

  const samplePdb = [
    'HEADER    TEST',
    'HELIX    1   1 ALA A    1  ALA A    6  1',
    ...Array.from({ length: 8 }, (_, i) => {
      const ang = i * (2 * Math.PI / 3.6);
      const x = (Math.cos(ang) * 2.3).toFixed(3).padStart(8);
      const y = (i * 1.5).toFixed(3).padStart(8);
      const z = (Math.sin(ang) * 2.3).toFixed(3).padStart(8);
      return `ATOM  ${String(i + 1).padStart(5)}  CA  ALA A${String(i + 1).padStart(4)}    ${x}${y}${z}  1.00 92.00           C`;
    }),
    'END'
  ].join('\n');
  const parsed = parsePdbOrCif(samplePdb);
  assert.equal(parsed.ssHints['A:2'], 'H');
  const pdbGrp = buildPdb3dScene(THREE, parsed, { repr: 'cartoon', colorMode: 'plddt', detailLevel: 'advanced' }, bank);
  assert.ok(pdbGrp.children.length >= 2);

  const ribo = buildRibosome3dScene(THREE, { org: 'euk', stepIdx: 0, detailLevel: 'advanced' }, bank);
  assert.equal(ribo.userData.supportsCutaway, true);
  const riboE = ribo.userData.annotations.find((a) => a.id === 'ribo-e');
  assert.ok(!riboE || riboE.visibleWhen?.() === false, 'E-site label hidden when stepIdx === 0');

  const tx = buildTranscription3dScene(THREE, { org: 'euk', step: 6, phases: { spliceAttack: 5, done: 10 }, detailLevel: 'advanced' }, bank);
  assert.equal(tx.userData.supportsCutaway, true);

  const cr = buildCrispr3dScene(THREE, { nuclease: 'cas9', mismatches: [3], detailLevel: 'advanced' }, bank);
  assert.equal(cr.userData.supportsCutaway, true);
  let mmPickable = 0;
  cr.traverse((o) => { if (o.userData?.pickMeta?.kind === 'crispr_mm') mmPickable++; });
  assert.equal(mmPickable, 20, 'all 20 R-Loop protospacer positions clickable in 3D');

  // Anti-rebuild contracts
  const chrOpts = { meth: 20, acet: 80, opennessPct: 75, impKey: 'normal_15q', detailLevel: 'intermediate' };
  assert.ok(getChromatin3dTopologyKey(chrOpts).includes('normal_15q'));
  const chr = buildChromatin3dScene(THREE, chrOpts, bank);
  updateChromatin3dState(chr, { ...chrOpts, meth: 85, acet: 10, opennessPct: 30 });

  const rnaOpts = { rna: 'GGGGAAACCCCAAAAGGGGAAACCCC', dotBracket: '((((...))))....((((...))))', tempC: 37, detailLevel: 'intermediate' };
  assert.ok(getRna3dTopologyKey(rnaOpts).includes('GGGG'));
  const rna = buildRna3dScene(THREE, rnaOpts, bank);
  updateRna3dState(rna, { ...rnaOpts, tempC: 85 });
  assert.equal(rna.userData.auBondInst?.visible ?? false, false);

  const dgOpts = { phaseIdx: 0, isEuk: true, showRt: false, isSickle: false, detailLevel: 'intermediate' };
  assert.ok(getDogma3dTopologyKey(dgOpts).length > 3);
  const dg = buildDogma3dScene(THREE, dgOpts, bank);
  updateDogma3dState(dg, { ...dgOpts, phaseIdx: 3 });
  assert.ok(dg.userData.focusRing.position.x > 0);

  bank.dispose();
});

test('v168: sw.js em >= v168 registra mol_geom_pool_3d.js em BETA_LAZY_ASSETS e 11 idiomas traduzem Corte / Voltar ao 2D', () => {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const verNum = Number(sw.match(/protein-synthesis-beta-v(\d+)/)?.[1] || 0);
  assert.ok(verNum >= 168, `sw.js must be >= v168 (found v${verNum})`);
  const lazyBlock = sw.slice(sw.indexOf('BETA_LAZY_ASSETS'));
  const coreBlock = sw.slice(0, sw.indexOf('BETA_LAZY_ASSETS'));
  assert.ok(!coreBlock.includes('mol_geom_pool_3d.js'), 'mol_geom_pool_3d.js must not be in BETA_CORE_ASSETS');
  assert.ok(lazyBlock.includes('./assets/js/beta/three/mol_geom_pool_3d.js'), 'mol_geom_pool_3d.js must be in BETA_LAZY_ASSETS');

  for (const lang of ['en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']) {
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n', lang, 'studios.json'), 'utf8'));
    assert.ok(json.exact?.['Corte'], `${lang}/studios.json must translate Corte`);
    assert.ok(json.exact?.['Voltar ao 2D'], `${lang}/studios.json must translate Voltar ao 2D`);
    assert.ok(json.exact?.['Haste A-RNA'], `${lang}/studios.json must translate Haste A-RNA`);
  }
});
