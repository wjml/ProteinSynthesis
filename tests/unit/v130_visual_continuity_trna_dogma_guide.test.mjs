/**
 * tests/unit/v130_visual_continuity_trna_dogma_guide.test.mjs
 * Testes de regressão da v130:
 * - Primitivas compartilhadas emitTrnaCloverleaf e emitRibosomeSubunits em svg_3d_defs.js
 * - tRNA no Estúdio 3 com braço aceptor largo para "CCA", barra 3'—5' e letras de anticódons U/A/C sem corte
 * - Botão "Guia" alinhado à direita em .lab-head-title-row (guides.css + #lab-panel-dogma em beta.html)
 * - Atlas Cap. 1: drawRnaWave com passo fixo em px e exclusão sem colisão de bases no mRNA
 * - Replicação & dna_glyphs: passo B-DNA real (10,4 pb/volta) e letras legíveis sem buracos
 * - Dogma Central da Bancada: cronologia estritamente sequencial (0→24→42→52→64→84→100),
 *   mRNA único contínuo Núcleo→NPC→Ribossomo e 0 NaN em todos os 17 stops
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { emitTrnaCloverleaf, emitRibosomeSubunits } from '../../assets/js/beta/svg_3d_defs.js';
import { buildDogmaSceneLayers } from '../../assets/js/beta/dogma_central_renderer.js';

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('v130 — Primitivas compartilhadas emitTrnaCloverleaf e emitRibosomeSubunits sem corte em CCA/3\'-5\'/U', () => {
  const trnaOut = [];
  emitTrnaCloverleaf(trnaOut, {
    cx: 380, cy: 132, scale: 1, clr: 'var(--base-t)',
    antiBases: ['U', 'A', 'C'], basePitch: 32, cargo: 'Met'
  });
  const trnaSvg = trnaOut.join('');
  assert.ok(trnaSvg.includes('M -11 -27 H 11'), 'Braço aceptor do tRNA deve ter 22 px de largura para CCA');
  assert.ok(trnaSvg.includes('>CCA<'), 'Deve exibir CCA dentro do braço aceptor');
  assert.ok(trnaSvg.includes(">3'—5'<"), 'Deve exibir 3\'—5\' dentro da barra anticódon');
  assert.ok(!trnaSvg.includes('y="38.2"'), 'Não deve usar y=38.2 fixo que corta a base côncava U');
  assert.ok(!/\b(NaN|Infinity|undefined)\b/.test(trnaSvg));

  const riboOut = [];
  emitRibosomeSubunits(riboOut, { cx: 700, mrnaY: 186, scale: 0.96, gradPrefix: 'dg3d', smallLabel: '40S · 60S' });
  const riboSvg = riboOut.join('');
  assert.ok(riboSvg.includes('40S · 60S'));
  assert.ok(!/\b(NaN|Infinity|undefined)\b/.test(riboSvg));

  assert.match(read('assets/js/beta/ribosome_renderer.js'), /emitTrnaCloverleaf\(/);
  assert.match(read('assets/js/beta/dogma_central_renderer.js'), /emitTrnaCloverleaf\(/);
  assert.match(read('assets/js/beta/dogma_central_renderer.js'), /emitRibosomeSubunits\(/);
  assert.match(read('assets/js/beta/visuals_atlas_dogma.js'), /emitTrnaCloverleaf\(/);
  assert.match(read('assets/js/beta/visuals_atlas_dogma.js'), /emitRibosomeSubunits\(/);
});

test('v130 — Botão Guia agrupado à direita em todos os laboratórios da Bancada (guides.css + beta.html)', () => {
  const guidesCss = read('assets/style/beta/guides.css');
  assert.match(guidesCss, /\.lab-head-title-row\s*\{[^}]*justify-content:\s*flex-start/);
  assert.match(guidesCss, /\.lab-head-title-row\s*>\s*h2\s*\{[^}]*margin-right:\s*auto/);

  const html = read('beta.html');
  const dogmaSlice = html.slice(html.indexOf('id="lab-panel-dogma"'), html.indexOf('id="dogma-seq-banner"'));
  assert.match(dogmaSlice, /class="lab-head-title-row"[\s\S]*?data-guide-open="dogma"/, 'Dogma Central deve agrupar Guia dentro de .lab-head-title-row');
});

test('v130 — Atlas Cap. 1 drawRnaWave sem sobreposição e B-DNA legível na Replicação', () => {
  const atlasDogma = read('assets/js/beta/visuals_atlas_dogma.js');
  assert.match(atlasDogma, /const basePitch = 14;/, 'drawRnaWave deve usar passo fixo em px');
  assert.match(atlasDogma, /px >= a - 6 && px <= b \+ 6/, 'drawRnaWave deve aplicar margem de segurança na exclusão do códon');

  const glyphs = read('assets/js/beta/dna_glyphs.js');
  assert.match(glyphs, /smoothstep\(6\.8,\s*10\.8/);

  const replPrim = read('assets/js/beta/replication_primitives.js');
  assert.match(replPrim, /if \(gap < 9\.0/);

  const replRend = read('assets/js/beta/replication_renderer.js');
  assert.match(replRend, /Math\.PI \/ \(5\.2 \* pitch\)/);
  assert.match(replRend, /Math\.PI \/ \(5\.0 \* pitch\)/);
});

test('v130 — Dogma Central da Bancada: cronologia estritamente sequencial e continuidade física única do mRNA', () => {
  const mockModel = { label: 'HBB', quaternaryKind: 'hba', isSickleMode: false };
  const mockSs = { pctAlpha: 45, pctBeta: 22 };
  const mockRes = [
    { aa: 'M', type: 'Apolar' }, { aa: 'V', type: 'Apolar' }, { aa: 'H', type: 'Básico' },
    { aa: 'L', type: 'Apolar' }, { aa: 'T', type: 'Polar' }, { aa: 'P', type: 'Apolar' },
    { aa: 'E', type: 'Ácido' }, { aa: 'E', type: 'Ácido' }
  ];
  const baseArgs = {
    dna: 'TACGTAGACCTTGAACCCGGG',
    mrna: 'AUGCAUCUGGAACUUGGGCCC',
    model: mockModel,
    ss: mockSs,
    residues: mockRes,
    mutIdx: 5,
    mutAaIdx: 1,
    isEuk: true,
    isBasic: false,
    showRt: false
  };

  // p=18: ainda em Replicação — RNA Pol II da Fase 2 NÃO deve ter começado!
  const f18 = buildDogmaSceneLayers({ ...baseArgs, progress: 18, phaseIdx: 0 });
  assert.ok(!f18.dnaFront.includes('RNA Pol II'), 'Fase 2 não deve iniciar antes de p=24');
  assert.ok(!f18.rna.includes('Lariat'), 'Splicing não deve ocorrer durante Replicação');

  // p=34: em Transcrição — RNA Pol II ativa, mas Splicing ainda NÃO começou!
  const f34 = buildDogmaSceneLayers({ ...baseArgs, progress: 34, phaseIdx: 1 });
  assert.ok(f34.dnaFront.includes('RNA Pol II'), 'Transcrição deve estar ativa em p=34');
  assert.ok(!f34.rna.includes('Lariat'), 'Splicing não deve iniciar antes do fim da Transcrição (p=42)');

  // p=46: em Splicing — Lariat ativo, mRNA ainda NÃO foi para o citoplasma (zero fita fantasma no ribossomo!)
  const f46 = buildDogmaSceneLayers({ ...baseArgs, progress: 46, phaseIdx: 1 });
  assert.ok(f46.rna.includes('Lariat'), 'Splicing deve estar ativo em p=46');
  assert.ok(f46.ribo.includes('Aguardando'), 'Ribossomo deve aguardar chegada do mRNA em p=46');
  assert.ok(!f46.ribo.includes('N-term'), 'Tradução não deve iniciar antes da chegada do mRNA');

  // p=58: em Exportação — pista de splicing nuclear esvaziou e a MESMA molécula cruza o NPC
  const f58 = buildDogmaSceneLayers({ ...baseArgs, progress: 58, phaseIdx: 2 });
  assert.ok(!f58.rna.includes('Éxon 1'), 'Cápsulas estáticas de splicing devem sumir quando o mRNA parte');
  assert.ok(f58.npc.includes('m⁷G'), 'A mesma molécula com m⁷G deve atravessar o NPC em p=58');

  // p=74: em Tradução — o mRNA está estacionado no canal do ribossomo e a cadeia N-term cresce
  const f74 = buildDogmaSceneLayers({ ...baseArgs, progress: 74, phaseIdx: 3 });
  assert.ok(f74.ribo.includes('N-term'), 'Tradução ativa em p=74 deve exibir cadeia N-term');
  assert.ok(f74.ribo.includes('40S · 60S'), 'Ribossomo 80S deve estar acoplado em p=74');

  // Todos os 17 stops em Euk e Prok sem NaN/Infinity/undefined
  const stops = [0, 6, 12, 18, 24, 30, 36, 42, 47, 52, 58, 64, 70, 76, 84, 92, 100];
  for (const isEuk of [true, false]) {
    for (const progress of stops) {
      const layers = buildDogmaSceneLayers({ ...baseArgs, isEuk, progress, phaseIdx: Math.min(4, Math.floor(progress / 20)) });
      const all = Object.values(layers).join('');
      assert.ok(!/\b(NaN|Infinity|undefined)\b/.test(all), `Detectado NaN/Infinity/undefined em isEuk=${isEuk} p=${progress}`);
    }
  }
});
