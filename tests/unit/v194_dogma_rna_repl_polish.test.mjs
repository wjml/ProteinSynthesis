/**
 * tests/unit/v194_dogma_rna_repl_polish.test.mjs
 * Regressões permanentes das melhorias visuais no Dogma Central 2D e 3D:
 * 1. Replicação 2D: grossura das fitas filhas (líder/tardia) igual à fita molde aberta (4.9) + contas fosfato.
 * 2. Transcrição 2D: crescimento progressivo real 5'→3' (ponta 5'/Cap ancorada, zero arraste elástico).
 * 3. Dogma 3D RNA: material magenta canônico (rnaExon2), sem nó vertical no início do Ato 2A,
 *    sem bases flutuando no splicing (p=46), sem aglomeração (distância mínima >= 0.18),
 *    Poli-A com contas de Adenina e fita atravessando o ribossomo em p=74 (+Y).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { buildDogmaSceneLayers } from '../../assets/js/beta/dogma_central_renderer.js';
import { createMolMaterialBank } from '../../assets/js/beta/three/mol_materials_3d.js';
import { buildDogma3dScene, updateDogma3dState } from '../../assets/js/beta/three/scene_dogma_3d.js';

const PAL = {
  bg: '#ffffff', surface: '#f8fafc', fg: '#0f172a', muted: '#64748b',
  accent: '#0f766e', iridescentEnd: '#2dd4bf', strandLead: '#0284c7', strandLag: '#db2777',
  apolar: '#d97706', polar: '#0d9488', acid: '#dc2626', basic: '#2563eb',
  success: '#16a34a', danger: '#dc2626', warn: '#d97706', dark: false, cbSafe: false
};

const MOCK_RESIDUES = [
  { aa: 'M', abbr: 'Met', type: 'Apolar' },
  { aa: 'V', abbr: 'Val', type: 'Apolar' },
  { aa: 'H', abbr: 'His', type: 'Básico' },
  { aa: 'L', abbr: 'Leu', type: 'Apolar' },
  { aa: 'T', abbr: 'Thr', type: 'Polar' },
  { aa: 'P', abbr: 'Pro', type: 'Apolar' },
  { aa: 'E', abbr: 'Glu', type: 'Ácido' },
  { aa: 'E', abbr: 'Glu', type: 'Ácido' }
];

const MOCK_MODEL = {
  label: 'HBB Wild-Type',
  quaternaryKind: 'tetramer',
  isSickleMode: false,
  residues: MOCK_RESIDUES
};

const BASE_2D_ARGS = {
  dna: 'ATGGTGCACCTGACTCCTGAGGAGAAG',
  mrna: 'AUGGUGCACCUGACUCCUGAGGAGAAG',
  model: MOCK_MODEL,
  ss: { pctAlpha: 52, pctBeta: 20 },
  residues: MOCK_RESIDUES,
  mutIdx: -1,
  mutAaIdx: -1,
  isEuk: true,
  isBasic: false,
  showRt: false
};

function getActiveInstances(inst) {
  const out = [];
  if (!inst || !inst.isInstancedMesh) return out;
  const m = new THREE.Matrix4();
  for (let i = 0; i < inst.count; i++) {
    inst.getMatrixAt(i, m);
    const e = m.elements;
    const maxSc = Math.max(
      Math.hypot(e[0], e[1], e[2]),
      Math.hypot(e[4], e[5], e[6]),
      Math.hypot(e[8], e[9], e[10])
    );
    if (maxSc > 0.005) {
      out.push(new THREE.Vector3(e[12], e[13], e[14]));
    }
  }
  return out;
}

function minPairwiseDistance(points) {
  let minD = Infinity;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const d = points[i].distanceTo(points[j]);
      if (d < minD) minD = d;
    }
  }
  return minD;
}

function distanceToMeshVertices(point, mesh) {
  if (!mesh?.visible || !mesh.geometry?.attributes?.position) return Infinity;
  const pos = mesh.geometry.attributes.position;
  let minD = Infinity;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = point.distanceTo(v);
    if (d < minD) minD = d;
  }
  return minD;
}

test('v194 Dogma 2D Replicação: fitas filhas têm grossura 4.9 igual ao molde aberto e contas fosfato', () => {
  const out = buildDogmaSceneLayers({ ...BASE_2D_ARGS, progress: 14, phaseIdx: 0 });
  const leadLine = out.dnaFront.match(/<line[^>]*y1="122"[^>]*stroke="var\(--strand-lead\)"[^>]*>/);
  const lagLine = out.dnaFront.match(/<line[^>]*y1="106"[^>]*stroke="var\(--strand-lag\)"[^>]*>/);
  assert.ok(leadLine, 'Deve renderizar linha da fita líder em y=122');
  assert.ok(lagLine, 'Deve renderizar linha da fita tardia em y=106');
  assert.match(leadLine[0], /stroke-width="4\.9"/, 'Fita líder deve ter stroke-width="4.9" igual ao molde aberto');
  assert.match(lagLine[0], /stroke-width="4\.9"/, 'Fita tardia deve ter stroke-width="4.9" igual ao molde aberto');

  const leadPhos = out.dnaFront.match(/<circle[^>]*cy="122"[^>]*stroke="var\(--strand-lead\)"/g) || [];
  const lagPhos = out.dnaFront.match(/<circle[^>]*cy="106"[^>]*stroke="var\(--strand-lag\)"/g) || [];
  assert.ok(leadPhos.length >= 4, `Fita líder deve ter contas fosfato (encontradas: ${leadPhos.length})`);
  assert.ok(lagPhos.length >= 3, `Fita tardia deve ter contas fosfato (encontradas: ${lagPhos.length})`);
});

test('v194 Dogma 2D Transcrição: RNA cresce progressivamente 5\'→3\' com ponta 5\' / Cap m⁷G ancorada', () => {
  const stops = [28, 32, 36, 39];
  const pathSpans = [];
  const baseCounts = [];
  const capXs = [];

  for (const p of stops) {
    const out = buildDogmaSceneLayers({ ...BASE_2D_ARGS, progress: p, phaseIdx: 1 });
    const rnaPathMatch = out.rna.match(/<path d="M ([^"]+)" fill="none" stroke="var\(--base-u\)" stroke-width="4\.2"/);
    assert.ok(rnaPathMatch, `Em p=${p} deve renderizar o backbone de RNA stroke-width="4.2"`);
    const nums = rnaPathMatch[1].replace(/[A-Z]/g, ' ').trim().split(/\s+/).map(Number);
    const xs = [];
    for (let i = 0; i < nums.length; i += 2) xs.push(nums[i]);
    const spanX = Math.max(...xs) - Math.min(...xs);
    pathSpans.push(spanX);

    const bases = (out.rna.match(/<path transform="translate\(/g) || []).length;
    baseCounts.push(bases);

    const capMatch = out.rna.match(/<circle cx="([0-9.]+)" cy="[0-9.]+" r="8\.6" fill="url\(#dg3d-bead-topo\)"/);
    if (p >= 30) {
      assert.ok(capMatch, `Em p=${p} Cap m⁷G deve estar presente`);
      capXs.push(Number(capMatch[1]));
    }
  }

  for (let i = 1; i < pathSpans.length; i++) {
    assert.ok(pathSpans[i] > pathSpans[i - 1], `Comprimento X do RNA deve crescer monotonicamente: ${pathSpans.join(' -> ')}`);
    assert.ok(baseCounts[i] >= baseCounts[i - 1], `Contagem de bases emergentes não deve encolher: ${baseCounts.join(' -> ')}`);
  }
  assert.ok(baseCounts[baseCounts.length - 1] > baseCounts[0], `Contagem de bases emergentes deve aumentar entre p=28 e p=39: ${baseCounts.join(' -> ')}`);
  assert.ok(capXs.length >= 2);
  const capDrift = Math.abs(capXs[capXs.length - 1] - capXs[0]);
  assert.ok(capDrift < 2, `Cap m⁷G deve permanecer ancorada sem arraste elástico (drift=${capDrift.toFixed(2)}px)`);
});

test('v194 Dogma 3D RNA: material canônico, crescimento limpo Ato 2A, splicing sem bases soltas e travessia do ribossomo', () => {
  const mb = createMolMaterialBank(THREE, PAL);
  try {
    const g = buildDogma3dScene(THREE, {
      dna: 'ATGGTGCACCTGACTCCTGAGGAGAAG',
      progress: 28,
      phaseIdx: 1,
      isEuk: true,
      detailLevel: 'advanced'
    }, mb);
    const A = g.userData.actors;

    // Material canônico magenta igual a Transcrição 3D e Ribossomo 3D
    assert.equal(A.mrnaExon1Tube.material, mb.rnaExon2, 'mrnaExon1Tube deve usar matBank.rnaExon2 (magenta canônico)');
    assert.equal(A.ejcRing.rotation.y, Math.PI / 2, 'ejcRing deve abraçar o tubo horizontal (rotation.y = Math.PI/2)');
    assert.equal(A.mrnaPolyABeads.length, 5, 'Deve criar 5 contas de Adenina da cauda Poli-A');

    // Ato 2A (p=28 -> 34 -> 39): extensão cresce monotonicamente, sem nó vertical em p=28 e sem aglomeração
    const spans = [];
    for (const p of [28, 34, 39]) {
      updateDogma3dState(g, { progress: p, phaseIdx: 1 }, THREE, mb);
      g.updateMatrixWorld(true);
      for (const m of [A.mrnaExon1Tube, A.mrnaIntronTube, A.mrnaExon2Tube]) {
        if (m.visible && m.geometry?.attributes?.position) m.geometry.computeBoundingBox();
      }
      const box = new THREE.Box3().setFromObject(A.mrnaExon1Tube);
      if (A.mrnaIntronTube.visible) box.expandByObject(A.mrnaIntronTube);
      if (A.mrnaExon2Tube.visible) box.expandByObject(A.mrnaExon2Tube);
      const size = box.getSize(new THREE.Vector3());
      spans.push(Math.hypot(size.x, size.y));

      if (p === 28) {
        assert.ok(size.y < 0.7, `Em p=28 (rnaGrow < 0.1) RNA não deve formar nó vertical (dy=${size.y.toFixed(3)})`);
      }
      const pts = [...getActiveInstances(A.mrnaPurInst), ...getActiveInstances(A.mrnaPyrInst)];
      if (pts.length >= 2) {
        const minD = minPairwiseDistance(pts);
        assert.ok(minD >= 0.18, `Em p=${p} bases do RNA não devem se aglomerar (minDist=${minD.toFixed(3)})`);
      }
    }
    assert.ok(spans[1] > spans[0] && spans[2] > spans[1], `Extensão 3D do RNA deve crescer no Ato 2A: ${spans.map((v) => v.toFixed(2)).join(' -> ')}`);

    // Ato 2B splicing (p=46): zero bases flutuando distantes dos tubos de éxons
    updateDogma3dState(g, { progress: 46, phaseIdx: 1 }, THREE, mb);
    const spBases = [...getActiveInstances(A.mrnaPurInst), ...getActiveInstances(A.mrnaPyrInst)];
    assert.ok(spBases.length >= 8, `Splicing deve manter bases nos éxons (encontradas: ${spBases.length})`);
    for (const bp of spBases) {
      const dEx1 = distanceToMeshVertices(bp, A.mrnaExon1Tube);
      const dEx2 = distanceToMeshVertices(bp, A.mrnaExon2Tube);
      const minExD = Math.min(dEx1, dEx2);
      assert.ok(minExD < 0.65, `Base no splicing deve permanecer ancorada ao éxon (dist=${minExD.toFixed(3)})`);
    }

    // Ato 4 tradução (p=74): atravessa o ribossomo em cytoX=1.8, >=12 bases, dist>=0.18, avgY > -0.45 e Poli-A visível
    updateDogma3dState(g, { progress: 74, phaseIdx: 3 }, THREE, mb);
    g.updateMatrixWorld(true);
    for (const m of [A.mrnaExon1Tube, A.mrnaPolyA]) {
      if (m.visible && m.geometry?.attributes?.position) m.geometry.computeBoundingBox();
    }
    const rnaBox = new THREE.Box3().setFromObject(A.mrnaExon1Tube);
    if (A.mrnaPolyA.visible) rnaBox.expandByObject(A.mrnaPolyA);
    assert.ok(rnaBox.min.x < 0.5 && rnaBox.max.x > 3.5, `RNAm em p=74 deve atravessar o ribossomo x=1.8 (minX=${rnaBox.min.x.toFixed(2)}, maxX=${rnaBox.max.x.toFixed(2)})`);

    const p74Bases = [...getActiveInstances(A.mrnaPurInst), ...getActiveInstances(A.mrnaPyrInst)];
    assert.ok(p74Bases.length >= 12, `RNAm em p=74 deve ter >= 12 bases ativas (encontradas: ${p74Bases.length})`);
    const p74MinD = minPairwiseDistance(p74Bases);
    assert.ok(p74MinD >= 0.18, `Bases do RNAm em p=74 não devem se aglomerar (minDist=${p74MinD.toFixed(3)})`);
    const avgY = p74Bases.reduce((s, pt) => s + pt.y, 0) / p74Bases.length;
    assert.ok(avgY > -0.45, `Bases do RNAm em p=74 devem apontar +Y (avgY=${avgY.toFixed(3)})`);
    assert.ok(A.mrnaPolyABeads.every((b) => b.visible), 'Contas de Adenina da cauda Poli-A devem estar visíveis em p=74');
  } finally {
    mb.dispose();
  }
});
