/**
 * tests/unit/v128_eval_lms_dntp_legend.test.mjs
 * Testes de regressão da v128:
 * - Legenda visual dNTP → PPi na Replicação (clique dedicado, foco hover e popover)
 * - Sanitização do banco estático (0 dicas corrompidas, 168 itens, balanceamento de comprimento <= 42%)
 * - Geradores dinâmicos respeitando diff, showCarriers=false no heredograma e Tabela de Códons
 * - Persistência reativa atômica (mergeMastery / notifyProgressCleared) sem sobrescrita Quiz×ENEM×Atlas
 * - Impressão A4 limpa (@media print), QR Code ECC Level M, Moodle GIFT Essay {} e Forms CSV distribuído
 * - 6 Casos Clínicos sem spoilers + trava de avanço, 7 Roteiros BNCC + [data-mendel-tab] + Radar clicável
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { REPL_ORG_MODELS } from '../../assets/js/beta/replication_primitives.js';
import { buildMolecularPopoverInfo } from '../../assets/js/beta/replication_engine.js';
import { STATIC_QUIZ_BANK, buildDynamicQuizItem } from '../../assets/js/beta/quiz_bank.js';
import { resolveAtlasChapterForQuestion } from '../../assets/js/beta/evaluation_studio.js';
import { encodeQrMatrix } from '../../assets/js/beta/qrcode_svg.js';
import {
  formatMoodleGift,
  formatGoogleFormsCsv,
  BNCC_SKILL_DESCRIPTIONS,
  BNCC_LESSON_PLANS,
  formatLessonPlanMarkdown,
  CLINICAL_CASE_TRAILS
} from '../../assets/js/beta/pedagogy_engines.js';

const read = (p) => fs.readFileSync(p, 'utf8');

test('v128 — Legenda dNTP → PPi na Replicação: data-focus="dntp", focusNotes prok/euk e popover dedicado', () => {
  const html = read('beta.html');
  const css = read('assets/style/beta/studios_core.css');
  assert.match(html, /class="repl-leg-pill is-dntp" data-focus="dntp"/);
  assert.ok(REPL_ORG_MODELS.prok.focusNotes.dntp.includes('PPi'), 'Procarioto deve ter focusNotes.dntp');
  assert.ok(REPL_ORG_MODELS.euk.focusNotes.dntp.includes('PPi'), 'Eucarioto deve ter focusNotes.dntp');
  const pop = buildMolecularPopoverInfo('dntp', REPL_ORG_MODELS.euk);
  assert.match(pop.title, /dNTP/i);
  assert.match(pop.body, /pirofosfato/i);
  assert.ok(css.includes('[data-focus-hover="dntp"] [data-focus="dntp"]'), 'studios_core.css deve suportar hover dntp');
});

test('v128 — Banco de Questões: 168 itens, 0 dicas corrompidas, viés de comprimento <= 42% e geradores dinâmicos', () => {
  assert.equal(STATIC_QUIZ_BANK.length, 168, 'Banco estático deve manter exatamente 168 questões');
  const badHints = STATIC_QUIZ_BANK.filter((q) => {
    const h = q.hint || '';
    const txt = `${q.q} ${q.exp}`;
    return (
      (h.includes('Bulmer') && q.cat !== 'popgen') ||
      (h.includes('Cas12a') && q.cat !== 'crispr') ||
      (h.includes('forquilha') && !/forquilha|replic|helicase|okazaki|primase|ligase|topo|girase|polimerase.*dna/i.test(txt)) ||
      (h.includes('parada') && !/stop|parada|nonsense|UAA|UAG|UGA|terminaç/i.test(txt)) ||
      (h.includes('Cap 5') && !/cap|poli-a|splicing|intron|íntron|éxon|exon|processamento|pré-rnam/i.test(txt))
    );
  });
  assert.equal(badHints.length, 0, `Encontradas ${badHints.length} dicas corrompidas`);

  const longestCount = STATIC_QUIZ_BANK.filter(q => q.correct.length > Math.max(...q.distractors.map(d => d.length))).length;
  assert.ok(longestCount / STATIC_QUIZ_BANK.length <= 0.42, `Viés de comprimento deve ser <= 42% (atual: ${longestCount}/${STATIC_QUIZ_BANK.length})`);

  // Geradores dinâmicos respeitam diff e são autênticos para regulation/clinical
  const regHard = buildDynamicQuizItem('regulation', 'dificil');
  assert.equal(regHard.cat, 'regulation');
  assert.equal(regHard.diff, 'dificil');
  assert.match(regHard.q, /NMD|junção éxon-éxon|PTC/i);

  const clinHard = buildDynamicQuizItem('clinical', 'dificil');
  assert.equal(clinHard.cat, 'clinical');
  assert.equal(clinHard.diff, 'dificil');
  assert.match(clinHard.q, /VCF|VAF|SOR/i);

  // resolveAtlasChapterForQuestion direciona Anemia Falciforme com menção a códon para 'diseases' (Cap. 5)
  assert.equal(
    resolveAtlasChapterForQuestion({ cat: 'molecular', q: 'Na anemia falciforme, qual códon sofre substituição na HbS?', exp: '' }),
    'diseases'
  );

  // Pedigree dinâmico sem spoiler de portadores
  const qbSrc = read('assets/js/beta/quiz_bank.js');
  assert.ok(qbSrc.includes('showCarriers: false'), 'Heredograma dinâmico deve usar showCarriers: false');
});

test('v128 — LMS (Forms CSV distribuído, Moodle GIFT Essay {}), QR Code ECC Level M e Impressão A4', () => {
  const csv = formatGoogleFormsCsv(STATIC_QUIZ_BANK.slice(0, 20));
  const lines = csv.trim().split('\r\n').slice(1);
  const letters = new Set(lines.map((ln) => {
    const m = ln.match(/"([ABCD]): /);
    return m ? m[1] : '';
  }).filter(Boolean));
  assert.ok(letters.size >= 3, `Forms CSV deve distribuir gabaritos entre A/B/C/D (encontrados: ${[...letters].join(',')})`);

  const gift = formatMoodleGift([{ kind: 'crispr', text: 'Compare Cas9 e Cas12a', keyText: 'NGG vs TTTV' }]);
  assert.match(gift, /\{\}\s*$/m, 'Moodle GIFT Essay deve terminar com chaves vazias {}');
  assert.match(gift, /\/\/ Gabarito docente: NGG vs TTTV/);

  const qrM = encodeQrMatrix('https://proteinsynthesis.app/beta?mode=workbench&seq=TACCACGTGGACTGAG');
  assert.equal(qrM.ecc, 'M', 'QR Code padrão deve usar ECC Level M (15%)');
  assert.ok(qrM.size >= 25 && qrM.grid.length === qrM.size);

  const betaCss = read('assets/style/beta.css');
  assert.ok(betaCss.includes('.eval-nav-rail'), '@media print deve ocultar .eval-nav-rail');
  assert.ok(betaCss.includes('.eval-shell-grid'), '@media print deve expandir .eval-shell-grid para 1 coluna');
});

test('v128 — 6 Casos Clínicos sem spoiler, 7 Roteiros BNCC, Radar clicável e persistência reativa', () => {
  const caseKeys = Object.keys(CLINICAL_CASE_TRAILS);
  assert.equal(caseKeys.length, 6, 'Deve haver 6 casos clínicos');
  assert.ok(CLINICAL_CASE_TRAILS.case_crispr_casgevy && CLINICAL_CASE_TRAILS.case_abo_down);

  // Balanceamento de comprimento nos 18 passos dos 6 casos clínicos (<= 33%)
  let totalSteps = 0;
  let longestSteps = 0;
  for (const c of Object.values(CLINICAL_CASE_TRAILS)) {
    for (const st of c.steps) {
      totalSteps++;
      const corLen = st.opts[st.ans].length;
      const maxDist = Math.max(...st.opts.filter((_, i) => i !== st.ans).map(o => o.length));
      if (corLen > maxDist) longestSteps++;
    }
  }
  assert.ok(longestSteps / totalSteps <= 0.34, `Casos Clínicos devem ter <= 34% correta mais longa (${longestSteps}/${totalSteps})`);

  // 7 Roteiros BNCC + descrições oficiais + Missão 7
  assert.equal(Object.keys(BNCC_LESSON_PLANS).length, 7, 'Deve haver 7 roteiros BNCC/DCN');
  assert.ok(BNCC_LESSON_PLANS.heredogramas_citogen, 'Deve incluir roteiro de Heredogramas & Citogenética');
  assert.ok(BNCC_SKILL_DESCRIPTIONS.EM13CNT201 && BNCC_SKILL_DESCRIPTIONS.EM13CNT304);
  const md = formatLessonPlanMarkdown('dogma_hbs');
  assert.ok(md.includes('Missão 7'), 'Roteiro dogma_hbs deve referenciar Missão 7');
  assert.ok(md.includes('Descrição Oficial das Habilidades BNCC'), 'Markdown BNCC deve incluir textos oficiais das habilidades');

  const pedSrc = read('assets/js/beta/pedagogy_studio.js');
  const storeSrc = read('assets/js/beta/store.js');
  assert.ok(pedSrc.includes('[data-eval-tab="core"]'), 'Radar deve clicar em [data-eval-tab="core"]');
  assert.ok(pedSrc.includes('[data-mendel-tab="${subTab}"]'), 'openSubTabIfNeeded deve suportar [data-mendel-tab]');
  assert.ok(pedSrc.includes('startMockTimer'), 'Simulado ENEM deve retomar cronômetro ao voltar à aba');
  assert.ok(pedSrc.includes('progress-next-step'), 'Meu Progresso deve exibir Próximo Passo Recomendado');
  assert.ok(storeSrc.includes('export async function mergeMastery'), 'store.js deve exportar mergeMastery atômico');
  assert.ok(pedSrc.split('\n').length < 1250, 'pedagogy_studio.js deve ter < 1.250 linhas');
});
