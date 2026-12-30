/**
 * tests/unit/v190_3d_invariants.test.mjs
 * Portão permanente de invariantes geométricos, polaridade molecular, continuidade Lipschitz
 * na desnaturação proteica e animação contínua 60fps em todas as cenas 3D.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildDogma3dScene, updateDogma3dState } from '../../assets/js/beta/three/scene_dogma_3d.js';
import { buildReplication3dScene } from '../../assets/js/beta/three/scene_dna_helix_3d.js';
import { buildTranscription3dScene, updateTranscription3dState } from '../../assets/js/beta/three/scene_transcription_3d.js';
import { buildRibosome3dScene } from '../../assets/js/beta/three/scene_ribosome_3d.js';
import { buildProtein3dScene, updateProtein3dState } from '../../assets/js/beta/three/scene_protein_3d.js';
import { buildChromosome3dScene, updateChromosome3dState, updateChromosome3dFrame } from '../../assets/js/beta/three/scene_chromosome_3d.js';
import { buildChromatin3dScene, updateChromatin3dFrame } from '../../assets/js/beta/three/scene_chromatin_3d.js';
import { buildRna3dScene } from '../../assets/js/beta/three/scene_rna_3d.js';
import { buildBdnaCanon3dScene } from '../../assets/js/beta/three/scene_bdna_canon_3d.js';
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

// Usa norma real das colunas da matriz (Matrix4.decompose retorna [1,1,1] para makeScale(0,0,0)!)
function inspectInstancedMesh(inst) {
  if (!inst || !inst.isInstancedMesh) return { active: 0, giantOrigin: 0 };
  const m = new THREE.Matrix4();
  let active = 0;
  let giantOrigin = 0;
  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, m);
    const e = m.elements;
    const sx = Math.hypot(e[0], e[1], e[2]);
    const sy = Math.hypot(e[4], e[5], e[6]);
    const sz = Math.hypot(e[8], e[9], e[10]);
    const maxSc = Math.max(sx, sy, sz);
    if (maxSc > 0.005) {
      active++;
      const dist = Math.hypot(e[12], e[13], e[14]);
      if (maxSc >= 0.9 && dist < 0.01) giantOrigin++;
    }
  }
  return { active, giantOrigin };
}

test('v190 Dogma 3D: DNA tem bases reais, zero artefato gigante em (0,0,0), RNAm aponta +Y no ribossomo e NPC faz fade suave', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  const g = buildDogma3dScene(THREE, { dna: 'ATGGTGCACCTGACTCCTGAGGAGAAG', progress: 8, isEuk: true, detailLevel: 'advanced' }, mb);
  const A = g.userData.actors;

  // Ato 1 (p=8): DNA precisa ter bases nitrogenadas ativas e ZERO instância gigante (escala >= 0.9) em (0,0,0)
  const pur8 = inspectInstancedMesh(A.purInst);
  const pyr8 = inspectInstancedMesh(A.pyrInst);
  const hb8 = inspectInstancedMesh(A.hbInst);
  const po8 = inspectInstancedMesh(A.poInst);
  assert.ok(pur8.active >= 10 && pyr8.active >= 10, `Dogma Ato 1 deve renderizar bases no B-DNA (pur=${pur8.active}, pyr=${pyr8.active})`);
  assert.equal(pur8.giantOrigin + pyr8.giantOrigin + hb8.giantOrigin + po8.giantOrigin, 0, 'Zero instâncias gigantes presas na origem (0,0,0)');

  // Ato 3 (p=49.5): NPC faz fade suave (opacidade < 0.45 na entrada, nunca 1.0 instantâneo)
  updateDogma3dState(g, { progress: 49.8 }, THREE, mb);
  if (A.npcGroup.visible) {
    assert.ok((A.npcGroup.userData.poreMat?.opacity ?? 1) < 0.45, 'NPC deve entrar com opacidade gradual, não 1.0 abrupto');
  }

  // Ato 4 (p=74): bases do RNAm devem apontar para CIMA (+Y) em direção aos anticódons dos tRNAs
  updateDogma3dState(g, { progress: 74 }, THREE, mb);
  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const baseYs = [];
  for (const inst of [A.mrnaPurInst, A.mrnaPyrInst]) {
    for (let i = 0; i < inst.count; i++) {
      inst.getMatrixAt(i, m);
      m.decompose(pos, q, sc);
      if (Math.max(Math.abs(sc.x), Math.abs(sc.y), Math.abs(sc.z)) > 0.01) baseYs.push(pos.y);
    }
  }
  assert.ok(baseYs.length >= 6, 'RNAm no Ato 4 deve ter bases nitrogenadas ativas');
  const avgBaseY = baseYs.reduce((a, b) => a + b, 0) / baseYs.length;
  // Backbone no Ato 4 fica em cytoY = -0.47; bases voltadas +Y ficam acima de -0.47
  assert.ok(avgBaseY > -0.45, `Bases do RNAm no Ato 4 devem apontar para cima (+Y > -0.45), obtido avgY=${avgBaseY.toFixed(3)}`);
  mb.dispose();
});

test('v190 Transcrição 3D: 2 spliceossomos ancorados às junções deslizantes e Poli-A no mesmo lado (-Y) das bases do RNAm', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  const phases = { elongEnd: 10, spliceInit: 11, spliceAttack: 12, spliceLariat: 13, polyA: 14, mature: 15 };
  const g = buildTranscription3dScene(THREE, {
    dna: 'ATGGTGCACCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCC',
    isEuk: true,
    altSplice: false,
    step: 11,
    phases,
    detailLevel: 'advanced'
  }, mb);
  const A = g.userData.actors;
  assert.ok(A.spliceGroup && A.spliceGroup2, 'Modo canônico deve ter 2 spliceossomos (Íntron 1 e Íntron 2)');
  // Em spliceInit (step=11), Lariat ainda não deve ter sido formado
  const piv1 = A.spliceGroup.userData.lariatMesh?.parent;
  assert.equal(piv1?.visible, false, 'Lariat não deve aparecer antes de spliceAttack');

  // Em spliceLariat (step=13), Lariat visível e ambos spliceossomos acompanham o RNAm
  updateTranscription3dState(g, { step: 13, phases }, THREE, mb);
  assert.equal(piv1?.visible, true, 'Lariat deve estar visível em spliceLariat');
  assert.ok(A.spliceGroup.visible && A.spliceGroup2.visible, 'Ambos spliceossomos devem estar visíveis em spliceLariat');

  // Em mature (step=15), Cauda Poli-A deve ter pérolas de Adenina no mesmo lado (-Y) abaixo do tubo Poli-A
  updateTranscription3dState(g, { step: 15, phases }, THREE, mb);
  const visibleBeads = A.polyABeads.filter((b) => b.visible);
  assert.ok(visibleBeads.length >= 4, 'Cauda Poli-A deve exibir pérolas de Adenina em mature');
  const polyBox = new THREE.Box3().setFromObject(A.polyATube);
  const tubeMidY = (polyBox.min.y + polyBox.max.y) * 0.5;
  const avgBeadY = visibleBeads.reduce((s, b) => s + b.position.y, 0) / visibleBeads.length;
  assert.ok(avgBeadY < tubeMidY, `Bases da Poli-A devem ficar do mesmo lado (-Y) do RNAm (beadY=${avgBeadY.toFixed(3)} < tubeY=${tubeMidY.toFixed(3)})`);
  mb.dispose();
});

test('v190 Proteína 3D: desnaturação 3ª ordem contínua (Lipschitz), zero mutRings em presets e zero vazamento de esferas Cα na 2ª ordem', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  const residues = 'MVHLTPEEKSAVTALWGKVNVDEVGGEALGRLLVVYPWTQR'.slice(0, 24).split('').map((aa) => ({ aa, name: aa, type: 'Apolar' }));
  const model = { key: 'insulin', residues };

  // 1ª ordem sem wildRes: zero mutRings, hbInst zerado e ZERO malhas desconectadas/flutuantes (anéis aromáticos, ramificações ou átomos soltos)
  const g1 = buildProtein3dScene(THREE, { model, level: 1, progress: 0, repr: 'cartoon', detailLevel: 'advanced' }, mb);
  assert.equal(g1.userData.dynamicExtras.mutRings.length, 0, 'Preset sem mutação não deve ter anéis vermelhos mutRings');
  const hb1 = inspectInstancedMesh(g1.userData.dynamicExtras.hbInst);
  assert.equal(hb1.active, 0, 'hbInst deve iniciar 100% zerado na 1ª ordem');

  g1.updateMatrixWorld(true);
  const visBoxes = [];
  g1.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || o.material === mb.hitProxy || !o.geometry) return;
    let vis = true;
    for (let p = o.parent; p; p = p.parent) if (!p.visible) vis = false;
    if (!vis) return;
    o.geometry.computeBoundingBox();
    if (!o.geometry.boundingBox || o.geometry.boundingBox.isEmpty()) return;
    const wb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    visBoxes.push({ wb, diag: wb.getSize(new THREE.Vector3()).length() });
  });
  let detachedCount = 0;
  for (let i = 0; i < visBoxes.length; i++) {
    const a = visBoxes[i];
    if (a.diag > 0.95) continue;
    let minGap = Infinity;
    for (let j = 0; j < visBoxes.length; j++) {
      if (i === j) continue;
      const b = visBoxes[j];
      const gap = Math.hypot(
        Math.max(0, a.wb.min.x - b.wb.max.x, b.wb.min.x - a.wb.max.x),
        Math.max(0, a.wb.min.y - b.wb.max.y, b.wb.min.y - a.wb.max.y),
        Math.max(0, a.wb.min.z - b.wb.max.z, b.wb.min.z - a.wb.max.z)
      );
      if (gap < minGap) minGap = gap;
    }
    if (minGap > 0.015) detachedCount++;
  }
  assert.equal(detachedCount, 0, `Proteína 1ª ordem não pode ter malhas desconectadas flutuando (encontradas: ${detachedCount})`);

  // Transição para 2ª ordem (effP=45 -> 100): esferas Cα devem trocar para hitProxy (zero vazamento opaco)
  updateProtein3dState(g1, { model, level: 2, progress: 100, repr: 'cartoon', detailLevel: 'advanced' }, THREE, mb);
  const leakedOpaque = g1.userData.residueMeshes.filter((m) => m.material !== mb.hitProxy).length;
  assert.equal(leakedOpaque, 0, 'Zero esferas Cα opacas devem vazar para dentro do ribbon na 2ª ordem');

  // Varredura densa de desnaturação 3ª ordem (foldedPct 100 -> 0 de 2 em 2): continuidade Lipschitz na largura do ribbon!
  const g3 = buildProtein3dScene(THREE, { model, level: 3, progress: 200, forces: { foldedPct: 100 }, repr: 'cartoon', detailLevel: 'advanced' }, mb);
  const measureMaxCrossRadius = (geo, radialSegs) => {
    const arr = geo.attributes.position.array;
    const rings = Math.floor((geo.attributes.position.count - 2 * (radialSegs + 1)) / radialSegs);
    let maxR = 0;
    for (let i = 0; i < rings; i++) {
      let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j < radialSegs; j++) {
        const o = (i * radialSegs + j) * 3;
        cx += arr[o]; cy += arr[o + 1]; cz += arr[o + 2];
      }
      cx /= radialSegs; cy /= radialSegs; cz /= radialSegs;
      for (let j = 0; j < radialSegs; j++) {
        const o = (i * radialSegs + j) * 3;
        const r = Math.hypot(arr[o] - cx, arr[o + 1] - cy, arr[o + 2] - cz);
        if (r > maxR) maxR = r;
      }
    }
    return maxR;
  };
  const rSegs = g3.userData.ribbonRadialSegs || 12;
  let prevR = measureMaxCrossRadius(g3.userData.ribbonMesh.geometry, rSegs);
  let maxJump = 0;
  for (let pct = 98; pct >= 0; pct -= 2) {
    updateProtein3dState(g3, { model, level: 3, progress: 200, forces: { foldedPct: pct }, repr: 'cartoon', detailLevel: 'advanced' }, THREE, mb);
    const curR = measureMaxCrossRadius(g3.userData.ribbonMesh.geometry, rSegs);
    maxJump = Math.max(maxJump, Math.abs(curR - prevR));
    prevR = curR;
  }
  assert.ok(maxJump <= 0.04, `Ribbon na desnaturação 3ª ordem teve salto abrupto de largura (${maxJump.toFixed(4)} > 0.04)`);
  mb.dispose();
});

test('v190 Citogenética, Regulação, CRISPR, Plasmídeo e Patologia: rig celular e movimento contínuo 60fps em onFrame', () => {
  const mb = createMolMaterialBank(THREE, PAL);

  // Citogenética: possui córtex celular 3D e anima continuamente sem rebuild
  const gChr = buildChromosome3dScene(THREE, { mode: 'meiosis', phase: 'prophase', nondisjunction: false, detailLevel: 'intermediate' }, mb);
  assert.ok(gChr.userData.cellCortex && gChr.userData.cellRig, 'Citogenética 3D deve incluir córtex celular completo');
  gChr.userData.playing = true;
  const x0 = gChr.userData.c1.position.x;
  for (let f = 1; f <= 30; f++) updateChromosome3dFrame(gChr, 1 / 60, f * 16.67);
  assert.ok(Math.abs(gChr.userData.c1.position.x - x0) > 0.02, 'Citogenética 3D deve animar continuamente os cromossomos em 60fps');

  // Cromatina: playing altera abertura continuamente
  const gEpi = buildChromatin3dScene(THREE, { opennessPct: 50, acet: 50, meth: 50 }, mb);
  gEpi.userData.playing = true;
  const n0 = gEpi.userData.nucGroups[0].position.x;
  for (let f = 1; f <= 30; f++) updateChromatin3dFrame(gEpi, 1 / 60, f * 16.67);
  assert.ok(Math.abs(gEpi.userData.nucGroups[0].position.x - n0) > 0.02, 'Cromatina 3D deve abrir/fechar continuamente em 60fps');

  // Operon lac ON: RNA Pol desliza continuamente
  const gOp = buildOperon3dScene(THREE, { mode: 'lac', repressorBound: false, capActive: true, levelPct: 100, poeHidden: false }, mb);
  gOp.userData.playing = true;
  const polX0 = gOp.userData.rnaPol.position.x;
  for (let f = 1; f <= 30; f++) updateOperon3dFrame(gOp, 1 / 60, f * 16.67);
  assert.ok(Math.abs(gOp.userData.rnaPol.position.x - polX0) > 0.1, 'Operon 3D deve mover RNA Pol continuamente em 60fps');

  // Reparo de DNA: complexo enzimático varre continuamente
  const gRep = buildDnaRepair3dScene(THREE, { pathway: 'MMR', brcaStatus: 'wt', parpi: false }, mb);
  gRep.userData.playing = true;
  const enz = gRep.children.find((c) => c.userData?.animRole === 'repair-enz');
  const repX0 = enz.position.x;
  for (let f = 1; f <= 30; f++) updateDnaRepair3dFrame(gRep, 1 / 60, f * 16.67);
  assert.ok(Math.abs(enz.position.x - repX0) > 0.1, 'Reparo 3D deve animar complexo enzimático continuamente em 60fps');

  // CRISPR, Plasmídeo topologia e Patologia CFTR ΔF508 animam continuamente sem NaN
  const gCr = buildCrispr3dScene(THREE, { target: { seq: 'ATGGTGCACCTGACTCCTGA', pam: 'NGG', strand: '+' }, nuclease: 'cas9' }, mb);
  gCr.userData.playing = true;
  for (let f = 1; f <= 30; f++) updateCrispr3dFrame(gCr, 1 / 60, f * 16.67);

  const gPl = buildPlasmid3dScene(THREE, { mode: 'topology', topology: 'supercoiled' }, mb);
  const plR0 = gPl.rotation.y;
  for (let f = 1; f <= 20; f++) updatePlasmid3dFrame(gPl, 1 / 60, f * 16.67);
  assert.ok(gPl.rotation.y > plR0, 'Plasmídeo topologia deve rotacionar continuamente em onFrame');

  const gPat = buildPathology3dScene(THREE, { disease: 'cftr', isMut: true }, mb);
  const patR0 = gPat.userData.macroGroup?.rotation.y ?? 0;
  for (let f = 1; f <= 20; f++) updatePathology3dFrame(gPat, 1 / 60, f * 16.67);
  assert.ok((gPat.userData.macroGroup?.rotation.y ?? 0) > patR0, 'Patologia CFTR ΔF508 deve animar continuamente em onFrame');

  // Frota completa: zero instâncias gigantes presas em (0,0,0) em TODAS as cenas com InstancedMesh
  const fleet = [
    ['Replication', buildReplication3dScene(THREE, { dna: 'ATGGTGCACCTGACTCCTGAGGAG', progress: 12, isEuk: true, detailLevel: 'advanced' }, mb)],
    ['Ribosome', buildRibosome3dScene(THREE, { mrna: 'AUGGUGCACCUGACUCCUGAGGAG', stepIdx: 3, detailLevel: 'advanced' }, mb)],
    ['RNA', buildRna3dScene(THREE, { seq: 'GGGAAACCCGGGAAACCC', detailLevel: 'advanced' }, mb)],
    ['B-DNA', buildBdnaCanon3dScene(THREE, { form: 'B', detailLevel: 'advanced' }, mb)],
    ['CRISPR', gCr], ['Chromatin', gEpi], ['Operon', gOp], ['Repair', gRep]
  ];
  for (const [label, sceneGrp] of fleet) {
    sceneGrp.traverse((o) => {
      if (!o.isInstancedMesh || !o.visible) return;
      const { giantOrigin } = inspectInstancedMesh(o);
      assert.equal(giantOrigin, 0, `${label}: zero instâncias gigantes presas em (0,0,0)`);
    });
  }
  mb.dispose();
});
