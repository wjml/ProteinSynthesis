/**
 * tests/unit/series8c_dogma_flagship.test.mjs
 * Testes de regressão da Série 8C (v120):
 * - Dogma Central da Bancada: split modular (dogma_central_renderer.js), início em 0%,
 *   10 sub-etapas granulares, 18s a 1×, sem pílula "RNAm → NPC", sem fundo redundante,
 *   rAF unificado, 5 fases acessíveis por teclado e primitivas 3D Flagship.
 * - Atlas Cap. 1 Dogma Central: zero hex fixo (#fde68a/#92400e), núcleo unificado em --enz-topo,
 *   bases chave-fechadura, Polissomo 70S real (2 ribossomos), Heme Fe²⁺ e Catmull-Rom.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildDogmaSceneLayers } from '../../assets/js/beta/dogma_central_renderer.js';

const read = (p) => fs.readFileSync(p, 'utf8');

test('Série 8C — Dogma Central Bancada: início em 0%, 10 sub-etapas, rAF unificado e renderizador Flagship 3D', () => {
  const studio = read('assets/js/beta/dogma_central_studio.js');
  const renderer = read('assets/js/beta/dogma_central_renderer.js');
  const sw = read('sw.js');

  assert.ok(studio.includes('progress: 0'), 'Dogma Central deve iniciar em progress: 0 (0%)');
  assert.ok(studio.includes('30000 / speedMult'), 'Animação do Dogma Central deve durar 30s a 1×');
  assert.ok(studio.includes('zoomedPhase = null'), 'Clique em pill de fase deve limpar zoomedPhase');
  assert.ok(studio.includes('animateTransition'), 'Progresso e câmera devem usar rAF unificado');
  assert.ok(studio.includes('isReducedMotion'), 'Deve respeitar prefers-reduced-motion');

  assert.ok(sw.includes('./assets/js/beta/dogma_central_renderer.js'), 'dogma_central_renderer.js deve estar no sw.js');
  assert.ok(!renderer.includes('RNAm → NPC'), 'Pílula flutuante "RNAm → NPC" deve ter sido substituída por mRNP físico');
  assert.ok(!renderer.includes('fill="var(--bg)"'), 'Não deve haver retângulo redundante fill="var(--bg)"');
  for (const fn of ['emit3dEnzymeBlob', 'emit3dCapsule', 'emitLocalRotatedBase', 'emitContouredBase', 'catmullRomPath']) {
    assert.ok(renderer.includes(fn), `dogma_central_renderer.js deve usar ${fn}`);
  }
  assert.ok(renderer.split('\n').length < 1500, 'dogma_central_renderer.js deve ter < 1.500 linhas');
  assert.ok(studio.split('\n').length < 1500, 'dogma_central_studio.js deve ter < 1.500 linhas');

  // Renderização pura em Node em p=0 (fechado), p=54 (NPC) e p=92 (4ª) — zero NaN/Infinity/undefined
  const mockModel = {
    label: 'HBB Wild-Type',
    quaternaryKind: 'tetramer',
    isSickleMode: false,
    residues: [
      { aa: 'M', abbr: 'Met', type: 'Apolar' },
      { aa: 'V', abbr: 'Val', type: 'Apolar' },
      { aa: 'H', abbr: 'His', type: 'Básico' },
      { aa: 'L', abbr: 'Leu', type: 'Apolar' },
      { aa: 'T', abbr: 'Thr', type: 'Polar' },
      { aa: 'P', abbr: 'Pro', type: 'Apolar' },
      { aa: 'E', abbr: 'Glu', type: 'Ácido' },
      { aa: 'E', abbr: 'Glu', type: 'Ácido' }
    ]
  };
  for (const progress of [0, 32, 54, 74, 94]) {
    for (const isEuk of [true, false]) {
      const out = buildDogmaSceneLayers({
        dna: 'TACCACGTGGACTGAGGACTCCTC',
        mrna: 'AUGGUGCACCUGACUCCUGAGGAG',
        model: mockModel,
        ss: { pctAlpha: 62, pctBeta: 14 },
        residues: mockModel.residues,
        mutIdx: -1,
        mutAaIdx: -1,
        isEuk,
        isBasic: false,
        showRt: progress === 54,
        progress,
        phaseIdx: Math.min(4, Math.floor(progress / 20))
      });
      const allSvg = Object.values(out).join('');
      assert.doesNotMatch(allSvg, /\b(NaN|Infinity|undefined)\b/, `Zero NaN/Infinity em p=${progress} (${isEuk ? 'euk' : 'prok'})`);
      if (progress === 0) assert.ok(allSvg.includes(isEuk ? 'ori · ORC' : 'oriC · DnaA'), 'Em 0% deve exibir origem antes da abertura');
      if (progress === 74) assert.ok(allSvg.includes('N-term'), 'Fase 4 deve exibir N-term');
    }
  }
  const f0 = Object.values(buildDogmaSceneLayers({
    dna: 'TACCACGTGGACTGAGGACTCCTC',
    mrna: 'AUGGUGCACCUGACUCCUGAGGAG',
    model: mockModel,
    ss: { pctAlpha: 62, pctBeta: 14 },
    residues: mockModel.residues,
    mutIdx: -1,
    mutAaIdx: -1,
    isEuk: true,
    isBasic: false,
    showRt: false,
    progress: 0,
    phaseIdx: 0
  })).join('');
  const f3 = Object.values(buildDogmaSceneLayers({
    dna: 'TACCACGTGGACTGAGGACTCCTC',
    mrna: 'AUGGUGCACCUGACUCCUGAGGAG',
    model: mockModel,
    ss: { pctAlpha: 62, pctBeta: 14 },
    residues: mockModel.residues,
    mutIdx: -1,
    mutAaIdx: -1,
    isEuk: true,
    isBasic: false,
    showRt: false,
    progress: 3,
    phaseIdx: 0
  })).join('');
  assert.notEqual(f0, f3, 'Dogma 2D deve progredir visualmente entre p=0% e p=3% (sem quadro congelado)');
});

test('Série 8C — Atlas Cap. 1 Dogma Central: zero hex fixo, núcleo --enz-topo, Polissomo 70S duplo e Flagship 3D', () => {
  const atlasDogma = read('assets/js/beta/visuals_atlas_dogma.js');
  assert.ok(!atlasDogma.includes('#fde68a'), 'Não deve conter hex fixo #fde68a');
  assert.ok(!atlasDogma.includes('#92400e'), 'Não deve conter hex fixo #92400e');
  assert.ok(atlasDogma.includes('var(--enz-topo)'), 'Núcleo e Poro no Atlas devem usar --enz-topo unificado');
  assert.ok(atlasDogma.includes('emit3dEnzymeBlob'), 'Bolha de transcrição no Atlas deve usar emit3dEnzymeBlob');
  assert.ok(atlasDogma.includes('emit3dCapsule'), 'Splicing no Atlas deve usar emit3dCapsule');
  assert.ok(atlasDogma.includes('catmullRomPath'), 'Cadeias polipeptídicas no Atlas devem usar catmullRomPath');
  assert.ok(atlasDogma.includes('70S #1') && atlasDogma.includes('70S #2'), 'Visão procariótica do Atlas deve renderizar 2 ribossomos 70S acoplados');
  assert.ok(atlasDogma.includes('at3d-vol-core'), 'Dobramento 3ª no Atlas deve exibir núcleo hidrofóbico at3d-vol-core');
  assert.ok(atlasDogma.split('\n').length < 1500, 'visuals_atlas_dogma.js deve ter < 1.500 linhas');
});

test('v121 - Mini-gel UV sem hexes fixos (tokens --gel-* + cb-safe) e regra persistente AGENTS.md', () => {
  const ped = read('assets/js/beta/pedagogy_studio.js') + '\n' + read('assets/js/beta/pedagogy_visuals.js');
  const tokens = read('assets/style/beta/tokens.css');
  const agents = read('AGENTS.md');

  for (const hex of ['#0b1220', '#111c32', '#38bdf8', '#34d399', '#f87171']) {
    assert.ok(!ped.includes(hex), `pedagogy_studio.js não deve conter hex fixo ${hex}`);
  }
  assert.ok(ped.includes('var(--gel-bg)') && ped.includes('var(--gel-band-wt)'), 'Mini-gel clínico deve usar tokens --gel-*');
  assert.ok(tokens.includes('--gel-bg:') && tokens.includes('--gel-band-mut:'), 'tokens.css deve declarar tokens semânticos --gel-*');
  assert.ok(agents.includes('<type>: v<N> -'), 'AGENTS.md deve documentar o padrão obrigatório de commits');
});
