/**
 * assets/js/beta/pedagogy_studio.js
 * Controlador modular da Rodada J2:
 * - Simulado ENEM Cronometrado
 * - Casos Clínicos Investigativos Multi-Etapa (3 etapas)
 * - Roteiros de Aula BNCC (50 min) & Exportação LMS (Moodle GIFT + Google Forms CSV)
 * - Painel "Meu Progresso"
 * - Helper reutilizável de TTS (Web Speech pt-BR) p/ Quiz & Simuladores
 */

import { STATIC_QUIZ_BANK, buildVisualRendererFromSpec } from './quiz_bank.js';
import { MISSION_CATALOG, MISSION_TOTAL } from './workbench/missions_engine.js';
import { getPref, setPref, loadMastery, mergeMastery, loadFlashcardsSrs, getJsonPrefArray } from './store.js';
import { hydrateIcons } from './icons.js';
import { ATLAS_CHAPTER_META } from './atlas_extras.js';
import { resolveAtlasChapterForQuestion } from './evaluation_studio.js';
import {
  formatMoodleGift,
  formatGoogleFormsCsv,
  BNCC_SKILL_DESCRIPTIONS,
  BNCC_LESSON_PLANS,
  formatLessonPlanMarkdown,
  CLINICAL_CASE_TRAILS,
  evaluateClinicalCaseStep,
  buildEnemMockExam,
  gradeEnemMockExam,
  computeStudentProgressSummary,
  formatStudentProgressMarkdown
} from './pedagogy_engines.js';

import { bindTtsButton, cancelAllTts } from './a11y_tts.js';
import { exportSvgAsPng } from './core/svg_export.js';
import { $ } from './core/dom_utils.js';
import {
  startEnemExamVault,
  gradeEnemExamVault,
  fetchClinicalCasesVault,
  gradeClinicalCaseVault,
  fetchBnccCatalogVault,
  exportLmsVault
} from './core/content_client.js';
export { bindTtsButton };


const AXIS_LABELS_PT = {
  molecular: 'Genética Molecular',
  crispr: 'CRISPR & Biotecnologia',
  mendel: 'Genética Mendeliana',
  pedigree: 'Heredogramas',
  popgen: 'Genética Populacional',
  karyotype: 'Cariótipo & Citogenética',
  regulation: 'Regulação, Reparo & NMD',
  clinical: 'Genômica Clínica & VCF'
};

export function initPedagogyHub({
  setMode,
  selectAtlasChapter,
  openLab,
  onSelectRef,
  onOpenStudio,
  onStartMission,
  showCaseReturnBanner,
  openQuizMistakes,
  openAtlasFlashcards,
  getDocenteItems,
  ensureDocenteRendered,
  getCurrentQuizItem,
  downloadBlob,
  showToast
} = {}) {
  let casesLoaded = false;
  let bnccLoaded = false;
  let ensureCasesLoaded = () => {};
  let ensureBnccLoaded = () => {};

  // 1. Abas do Hub de Avaliação (Core default visível)
  const switchEvalTab = (tab) => {
    cancelAllTts();
    if (tab !== 'enem') stopMockTimer();
    document.querySelectorAll('#eval-hub-tabs [data-eval-tab]').forEach((b) => {
      const active = b.dataset.evalTab === tab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    ['core', 'enem', 'cases', 'bncc', 'progress', 'docente'].forEach((id) => {
      const el = $(`eval-tab-${id}`);
      if (el) el.hidden = id !== tab;
    });
    if (tab === 'enem') startMockTimer();
    else if (tab === 'docente') ensureDocenteRendered?.();
    else if (tab === 'cases') ensureCasesLoaded();
    else if (tab === 'bncc') ensureBnccLoaded();
    else if (tab === 'progress') renderProgressDashboard();
  };
  document.querySelectorAll('#eval-hub-tabs [data-eval-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchEvalTab(btn.dataset.evalTab));
  });

  const openSubTabIfNeeded = (subTab) => {
    if (!subTab) return;
    const btn = document.querySelector(`[data-mendel-tab="${subTab}"], [data-reg-tab="${subTab}"], [data-clin-tab="${subTab}"], [data-res-tab="${subTab}"]`);
    btn?.click();
  };

  // 2. TTS no Quiz, ENEM e Casos Clínicos
  bindTtsButton($('beta-quiz-tts-btn'), () => {
    const item = getCurrentQuizItem?.();
    if (!item) return '';
    const optsTxt = (item.opts || []).map((o, i) => `Alternativa ${i + 1}: ${o}`).join('. ');
    return `${item.q}. ${optsTxt}`;
  }, '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir');

  // 3. Exportação LMS (Moodle GIFT + Google Forms CSV — Objetivas do Banco Quiz ou Dissertativas da Lista A4)
  let lmsShuffleSeed = 0;
  $('docente-generate-btn')?.addEventListener('click', () => { lmsShuffleSeed++; });
  const gatherLmsQuestions = () => {
    const srcMode = $('docente-lms-source')?.value || 'quiz';
    if (srcMode === 'docente') {
      const allDrawn = getDocenteItems?.() || [];
      const drawn = allDrawn.filter(q => q && q.kind !== 'pedigree' && q.kind !== 'karyotype' && !/heredograma abaixo|cariótipo abaixo/i.test(q.text || ''));
      if (drawn.length) return drawn;
      if (allDrawn.length) {
        showToast?.('Questões visuais (Heredograma/Cariótipo) não são suportadas em GIFT/CSV; exportando banco objetivo equivalente.');
      }
    }
    const axis = $('docente-axis')?.value || 'mixed';
    const count = Math.max(1, Math.min(50, Number($('docente-count')?.value) || 4));
    const offset = lmsShuffleSeed * 3;
    if (axis !== 'mixed') {
      const pool = STATIC_QUIZ_BANK.filter(q => q.cat === axis);
      if (!pool.length) return [];
      const start = offset % pool.length;
      const rotated = [...pool.slice(start), ...pool.slice(0, start)];
      return rotated.slice(0, count);
    }
    const cats = [...new Set(STATIC_QUIZ_BANK.map(q => q.cat))];
    const picked = [];
    for (let round = 0; picked.length < count && round < 20; round++) {
      cats.forEach((c) => {
        if (picked.length >= count) return;
        const pool = STATIC_QUIZ_BANK.filter(q => q.cat === c);
        if (pool.length) {
          const item = pool[(round + lmsShuffleSeed) % pool.length];
          if (item && !picked.includes(item)) picked.push(item);
        }
      });
    }
    return picked;
  };
  const runLmsExport = async (format) => {
    const srcMode = $('docente-lms-source')?.value || 'quiz';
    const axis = $('docente-axis')?.value || 'mixed';
    const count = Math.max(1, Math.min(50, Number($('docente-count')?.value) || 4));
    const isGift = format === 'gift';
    const fname = isGift ? 'questoes-moodle-gift.txt' : 'questoes-google-forms.csv';
    const mime = isGift ? 'text/plain;charset=utf-8' : 'text/csv;charset=utf-8';
    if (srcMode === 'docente') {
      const allDrawn = getDocenteItems?.() || [];
      const drawn = allDrawn.filter(q => q && q.kind !== 'pedigree' && q.kind !== 'karyotype' && !/heredograma abaixo|cariótipo abaixo/i.test(q.text || ''));
      if (drawn.length) {
        const out = isGift ? formatMoodleGift(drawn, { category: `ProteinSynthesis/${axis}` }) : formatGoogleFormsCsv(drawn);
        downloadBlob?.(new Blob([out], { type: mime }), fname);
        showToast?.(isGift ? `Exportado Moodle GIFT nativo (${drawn.length} questões da lista).` : `Exportado CSV padronizado (${drawn.length} questões).`);
        return;
      }
      if (allDrawn.length) showToast?.('Questões visuais (Heredograma/Cariótipo) não são suportadas em GIFT/CSV; exportando banco objetivo equivalente.');
    }
    try {
      const res = await exportLmsVault({ axis, count, format, seed: lmsShuffleSeed });
      if (res?.content) {
        downloadBlob?.(new Blob([res.content], { type: mime }), fname);
        showToast?.(isGift ? `Exportado Moodle GIFT nativo (${res.count} questões).` : `Exportado CSV padronizado (${res.count} questões).`);
        return;
      }
    } catch { /* fallback local abaixo */ }
    const qs = gatherLmsQuestions();
    const out = isGift ? formatMoodleGift(qs, { category: `ProteinSynthesis/${axis}` }) : formatGoogleFormsCsv(qs);
    downloadBlob?.(new Blob([out], { type: mime }), fname);
    showToast?.(isGift ? `Exportado Moodle GIFT nativo (${qs.length} questões da lista).` : `Exportado CSV padronizado (${qs.length} questões).`);
  };
  $('docente-export-gift')?.addEventListener('click', () => runLmsExport('gift'));
  $('docente-export-csv')?.addEventListener('click', () => runLmsExport('csv'));

  // 4. Simulado ENEM Cronometrado (Padrão / +50% AEE / Sem Cronômetro + Revisão + Erros/Maestria)
  let mockExam = null;
  let mockIdx = 0;
  let mockAnswers = {};
  let mockTimerId = 0;
  let mockStartedPerf = 0;
  let mockEndPerf = 0;
  let mockUntimed = false;

  const formatMmSs = (sec) => {
    const s = Math.max(0, Math.round(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  function stopMockTimer() {
    if (mockTimerId) {
      clearInterval(mockTimerId);
      mockTimerId = 0;
    }
  }
  function startMockTimer() {
    if (!mockExam || mockUntimed || mockTimerId) return;
    const stage = $('enem-stage');
    if (!stage || stage.hidden) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((mockEndPerf - performance.now()) / 1000));
      if ($('enem-timer-badge')) $('enem-timer-badge').textContent = formatMmSs(rem);
      if (rem <= 0) finishMockExam();
    };
    tick();
    mockTimerId = setInterval(tick, 500);
  }
  window.addEventListener('pagehide', stopMockTimer);

  bindTtsButton($('enem-tts-btn'), () => {
    const q = mockExam?.questions?.[mockIdx];
    if (!q) return '';
    return `${q.q}. ${q.opts.map((o, i) => `Alternativa ${i + 1}: ${o}`).join('. ')}`;
  }, '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir');

  const finishMockExam = async () => {
    if (!mockExam) return;
    stopMockTimer();
    cancelAllTts();
    const elapsedSec = Math.max(1, Math.round((performance.now() - mockStartedPerf) / 1000));
    let result;
    if (mockExam.fromVault) {
      try {
        result = await gradeEnemExamVault({ examId: mockExam.examId, answers: mockAnswers, elapsedSec });
        for (const r of (result.review || [])) {
          const q = mockExam.questions[r.num - 1];
          if (q) { q.ans = r.ans; q.exp = r.exp || ''; }
        }
      } catch {
        showToast?.('Falha ao corrigir simulado no servidor.');
        return;
      }
    } else {
      result = gradeEnemMockExam(mockExam, mockAnswers, elapsedSec);
    }

    const history = getJsonPrefArray('proteinSynthesis.mockHistory', []);
    history.unshift({
      date: new Date().toLocaleDateString('pt-BR'),
      score: result.score,
      total: result.total,
      pct: result.pct,
      avgSecPerQ: result.avgSecPerQ
    });
    if (history.length > 10) history.pop();
    setPref('proteinSynthesis.mockHistory', JSON.stringify(history));

    // Persiste erros no Caderno de Erros & atualiza Maestria de forma atômica (sem sobrescrever Quiz/Atlas)
    try {
      const mistakes = getJsonPrefArray('proteinSynthesis.quizMistakes', []);
      const axisStatsDelta = {};
      mockExam.questions.forEach((q, idx) => {
        axisStatsDelta[q.cat] = axisStatsDelta[q.cat] || { ok: 0, tot: 0 };
        axisStatsDelta[q.cat].tot++;
        const ok = mockAnswers[idx] !== undefined && Number(mockAnswers[idx]) === q.ans;
        if (ok) {
          axisStatsDelta[q.cat].ok++;
        } else if (!mistakes.some(m => m.q === q.q)) {
          mistakes.push({
            cat: q.cat,
            diff: q.diff,
            box: 1,
            q: q.q,
            correct: q.opts[q.ans],
            distractors: q.opts.filter((_o, i2) => i2 !== q.ans),
            hint: '',
            exp: q.exp || ''
          });
          if (mistakes.length > 30) mistakes.shift();
        }
      });
      setPref('proteinSynthesis.quizMistakes', JSON.stringify(mistakes));
      await mergeMastery({ bestScore: result.score, axisStatsDelta });
    } catch {
      // Falha não-crítica de persistência local
    }

    if ($('enem-stage')) $('enem-stage').hidden = true;
    const resBox = $('enem-result-box');
    if (resBox) {
      resBox.hidden = false;
      resBox.textContent = '';
      const h3 = document.createElement('h3');
      h3.textContent = `Resultado: ${result.score} / ${result.total} (${result.pct}%) — ${result.passedBadge}`;
      const meta = document.createElement('p');
      meta.className = 'muted-text mono';
      meta.textContent = `Tempo total: ${formatMmSs(result.elapsedSec)} (${result.avgSecPerQ} s/questão)`;
      const breakdown = document.createElement('div');
      breakdown.className = 'progress-axis-list u-mt-10';
      Object.entries(result.byAxis).forEach(([ax, st]) => {
        const axPct = st.tot ? Math.round((st.ok / st.tot) * 100) : 0;
        const row = document.createElement('div');
        row.className = 'progress-axis-row mono';
        row.textContent = `${AXIS_LABELS_PT[ax] || ax}: ${st.ok}/${st.tot} (${axPct}%)`;
        breakdown.appendChild(row);
      });

      const wrongCount = mockExam.questions.reduce((acc, q, idx) => {
        const picked = mockAnswers[idx];
        return acc + (picked !== undefined && Number(picked) === q.ans ? 0 : 1);
      }, 0);
      const reviewWrap = document.createElement('details');
      reviewWrap.className = 'lab-formulas-box u-mt-10';
      reviewWrap.open = wrongCount > 0;
      const sumEl = document.createElement('summary');
      sumEl.textContent = `Revisão comentada (${result.total} questões · ${wrongCount} erro${wrongCount === 1 ? '' : 's'})`;
      reviewWrap.appendChild(sumEl);

      const filterBar = document.createElement('div');
      filterBar.className = 'enem-review-filter';
      filterBar.setAttribute('role', 'group');
      filterBar.setAttribute('aria-label', 'Filtrar revisão do simulado');
      const btnAll = document.createElement('button');
      btnAll.type = 'button';
      btnAll.className = 'beta-btn-mini';
      btnAll.dataset.enemFilter = 'all';
      btnAll.textContent = `Todas (${result.total})`;
      const btnErr = document.createElement('button');
      btnErr.type = 'button';
      btnErr.className = 'beta-btn-mini';
      btnErr.dataset.enemFilter = 'errors';
      btnErr.textContent = `Apenas erros (${wrongCount})`;
      btnErr.disabled = wrongCount === 0;
      filterBar.append(btnAll, btnErr);
      reviewWrap.appendChild(filterBar);

      const cards = [];
      mockExam.questions.forEach((q, idx) => {
        const picked = mockAnswers[idx];
        const ok = picked !== undefined && Number(picked) === q.ans;
        const card = document.createElement('div');
        card.className = 'mendel-summary u-mt-8';
        card.dataset.ok = ok ? '1' : '0';
        const txt = document.createElement('div');
        txt.textContent = `${ok ? '✓' : '✗'} Q${q.num}: ${q.q}\nSua resposta: ${picked !== undefined ? q.opts[picked] : 'Em branco'} | Gabarito: ${q.opts[q.ans]}${q.exp ? `\nComentário: ${q.exp}` : ''}`;
        card.appendChild(txt);
        if (!ok) {
          const targetCh = resolveAtlasChapterForQuestion(q);
          if (targetCh && ATLAS_CHAPTER_META[targetCh]) {
            const revBtn = document.createElement('button');
            revBtn.type = 'button';
            revBtn.className = 'beta-btn-mini u-mt-6';
            revBtn.textContent = `Revisar ${ATLAS_CHAPTER_META[targetCh].tag} no Atlas →`;
            revBtn.addEventListener('click', () => {
              setMode?.('atlas');
              selectAtlasChapter?.(targetCh);
            });
            card.appendChild(revBtn);
          }
        }
        cards.push(card);
        reviewWrap.appendChild(card);
      });

      const applyReviewFilter = (mode) => {
        btnAll.classList.toggle('active', mode === 'all');
        btnErr.classList.toggle('active', mode === 'errors');
        btnAll.setAttribute('aria-pressed', String(mode === 'all'));
        btnErr.setAttribute('aria-pressed', String(mode === 'errors'));
        cards.forEach((c) => {
          c.hidden = mode === 'errors' && c.dataset.ok === '1';
        });
      };
      btnAll.addEventListener('click', () => applyReviewFilter('all'));
      btnErr.addEventListener('click', () => applyReviewFilter('errors'));
      applyReviewFilter(wrongCount > 0 ? 'errors' : 'all');

      resBox.append(h3, meta, breakdown, reviewWrap);
    }
  };

  const renderMockQuestion = () => {
    if (!mockExam) return;
    const q = mockExam.questions[mockIdx];
    if (!q) return;

    const nav = $('enem-nav-pills');
    if (nav) {
      nav.textContent = '';
      mockExam.questions.forEach((_, idx) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'beta-btn-mini enem-nav-pill mono';
        if (idx === mockIdx) pill.classList.add('active');
        if (mockAnswers[idx] !== undefined) pill.classList.add('is-answered');
        pill.textContent = String(idx + 1);
        pill.addEventListener('click', () => {
          mockIdx = idx;
          renderMockQuestion();
        });
        nav.appendChild(pill);
      });
    }

    if ($('enem-q-meta')) $('enem-q-meta').textContent = `Questão ${q.num}/${mockExam.total} · ${AXIS_LABELS_PT[q.cat] || q.cat} (${q.diff})`;
    if ($('enem-q-prompt')) $('enem-q-prompt').textContent = q.q;
    let visHost = $('enem-q-visual');
    if (!visHost && $('enem-q-prompt')?.parentElement) {
      visHost = document.createElement('div');
      visHost.id = 'enem-q-visual';
      visHost.className = 'eval-visual-host';
      $('enem-q-prompt').insertAdjacentElement('afterend', visHost);
    }
    if (visHost) {
      visHost.textContent = '';
      const fn = q.visualSpec ? buildVisualRendererFromSpec?.(q.visualSpec) : null;
      visHost.hidden = !fn;
      if (fn) { try { fn(visHost); } catch { visHost.hidden = true; } }
      else import('./pedagogy_visuals.js').then((m) => { const sp = m.inferVisualSpecForQuestion?.(q); if (sp && visHost.isConnected) { visHost.hidden = false; m.renderEnemMicroVisual?.(visHost, sp); } }).catch(() => {});
    }

    const optsHost = $('enem-q-options');
    if (optsHost) {
      optsHost.textContent = '';
      const letters = ['A', 'B', 'C', 'D', 'E'];
      q.opts.forEach((optText, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'eval-opt-btn';
        if (mockAnswers[mockIdx] === i) b.classList.add('active');
        const keyBadge = document.createElement('span');
        keyBadge.className = 'eval-opt-key mono';
        keyBadge.setAttribute('aria-hidden', 'true');
        keyBadge.textContent = letters[i] || String(i + 1);
        const txtSpan = document.createElement('span');
        txtSpan.textContent = optText;
        b.append(keyBadge, txtSpan);
        b.addEventListener('click', () => {
          mockAnswers[mockIdx] = i;
          renderMockQuestion();
        });
        optsHost.appendChild(b);
      });
    }
    if ($('enem-prev-btn')) $('enem-prev-btn').disabled = mockIdx === 0;
    if ($('enem-next-btn')) $('enem-next-btn').disabled = mockIdx >= mockExam.total - 1;
    const ansStatus = $('enem-answered-status');
    if (ansStatus) {
      const answered = Object.keys(mockAnswers).length;
      const blank = Math.max(0, mockExam.total - answered);
      ansStatus.textContent = blank > 0 ? `Respondidas: ${answered}/${mockExam.total} · ${blank} em branco` : `Todas respondidas (${answered}/${mockExam.total})`;
    }
  };

  const enemTimerSel = $('enem-timer-mode');
  if (enemTimerSel) {
    const savedTimer = getPref('proteinSynthesis.enemTimerMode', 'standard');
    enemTimerSel.value = (savedTimer === 'aee' || savedTimer === 'aee50') ? 'aee' : (savedTimer === 'untimed' ? 'untimed' : 'standard');
    enemTimerSel.addEventListener('change', () => {
      setPref('proteinSynthesis.enemTimerMode', enemTimerSel.value || 'standard');
    });
    window.addEventListener('beta:settings-changed', (ev) => {
      if (ev?.detail && 'enemTimerMode' in ev.detail) {
        const m = ev.detail.enemTimerMode;
        enemTimerSel.value = (m === 'aee' || m === 'aee50') ? 'aee' : (m === 'untimed' ? 'untimed' : 'standard');
      }
    });
  }

  $('enem-start-btn')?.addEventListener('click', async () => {
    stopMockTimer();
    const count = Number($('enem-count-select')?.value || 10);
    const timerMode = $('enem-timer-mode')?.value || 'standard';
    try {
      mockExam = await startEnemExamVault({ count });
    } catch {
      if (!STATIC_QUIZ_BANK.length) {
        showToast?.('Não foi possível iniciar o simulado ENEM.');
        return;
      }
      mockExam = buildEnemMockExam(STATIC_QUIZ_BANK, { count, seedOffset: Date.now() % STATIC_QUIZ_BANK.length });
    }
    mockIdx = 0;
    mockAnswers = {};
    mockStartedPerf = performance.now();
    mockUntimed = timerMode === 'untimed';
    const mult = timerMode === 'aee' ? 1.5 : 1.0;
    const totalSec = Math.round(mockExam.durationSec * mult);
    mockEndPerf = mockStartedPerf + totalSec * 1000;

    if ($('enem-timer-badge')) {
      $('enem-timer-badge').textContent = mockUntimed ? 'Livre (Sem Tempo)' : formatMmSs(totalSec);
    }
    if ($('enem-result-box')) $('enem-result-box').hidden = true;
    if ($('enem-stage')) $('enem-stage').hidden = false;
    renderMockQuestion();
    startMockTimer();
  });
  $('enem-prev-btn')?.addEventListener('click', () => {
    if (mockIdx > 0) { mockIdx--; renderMockQuestion(); }
  });
  $('enem-next-btn')?.addEventListener('click', () => {
    if (mockExam && mockIdx < mockExam.total - 1) { mockIdx++; renderMockQuestion(); }
  });
  $('enem-finish-btn')?.addEventListener('click', finishMockExam);

  // 5. Casos Clínicos Multi-Etapa (Embaralhamento + Progressão Sequencial + Persistência localStorage + Mini-Evidência)
  let casesMap = Object.keys(CLINICAL_CASE_TRAILS).length ? { ...CLINICAL_CASE_TRAILS } : {};
  let activeCaseId = 'case_hbs';
  let activeCaseStep = 0;
  let caseProgress = {};
  try {
    const saved = JSON.parse(getPref('proteinSynthesis.caseProgressMap', '{}'));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) caseProgress = saved;
  } catch { caseProgress = {}; }
  const persistCaseProgress = () => {
    try { setPref('proteinSynthesis.caseProgressMap', JSON.stringify(caseProgress)); } catch { /* noop */ }
  };
  const caseOptOrders = {};
  window.addEventListener('ps:progress-cleared', () => {
    caseProgress = {};
    activeCaseStep = 0;
    renderClinicalCase();
  });

  bindTtsButton($('case-tts-btn'), () => {
    const c = casesMap[activeCaseId];
    const st = c?.steps?.[activeCaseStep];
    if (!st) return '';
    const order = caseOptOrders[`${activeCaseId}:${activeCaseStep}`] || st.opts.map((_, idx) => idx);
    return `${c.summary} ${st.prompt}. ${order.map((oi, k) => `Alternativa ${k + 1}: ${st.opts[oi]}`).join('. ')}`;
  }, '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir');

  const buildCaseEvidenceSvg = (caseId) => {
    if (caseId === 'case_hbs') {
      return `<svg class="case-ev-svg" viewBox="0 0 220 92" role="img" aria-label="Mini-gel UV PCR-RFLP DdeI comparando Ladder, HbA e HbS">
        <rect x="2" y="2" width="216" height="88" rx="8" fill="var(--gel-bg)" stroke="var(--gel-border)"/>
        <text x="34" y="16" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--gel-ink-muted)">Ladder</text>
        <text x="104" y="16" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--gel-band-wt-ink)">HbA (WT)</text>
        <text x="176" y="16" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--gel-band-mut-ink)">HbS (SS)</text>
        <rect x="18" y="21" width="32" height="54" rx="4" fill="var(--gel-lane)" stroke="var(--gel-border)"/>
        <rect x="78" y="21" width="52" height="54" rx="4" fill="var(--gel-lane)" stroke="var(--gel-border)"/>
        <rect x="150" y="21" width="52" height="54" rx="4" fill="var(--gel-lane)" stroke="var(--gel-border)"/>
        <rect x="23" y="30" width="22" height="2.8" rx="1" fill="var(--gel-ladder)"/><rect x="23" y="45" width="22" height="2.6" rx="1" fill="var(--gel-ladder)"/><rect x="23" y="61" width="22" height="2.4" rx="1" fill="var(--gel-ladder)"/>
        <rect x="86" y="46" width="36" height="3.8" rx="1.5" fill="var(--gel-band-wt)"/><text x="104" y="42" text-anchor="middle" font-size="7.8" font-family="var(--font-mono)" fill="var(--gel-band-wt-ink)">175 pb</text>
        <rect x="86" y="62" width="36" height="3.4" rx="1.5" fill="var(--gel-band-wt)" opacity="0.88"/><text x="104" y="72" text-anchor="middle" font-size="7.8" font-family="var(--font-mono)" fill="var(--gel-band-wt-ink)">119 pb</text>
        <rect x="158" y="33" width="36" height="4.4" rx="1.5" fill="var(--gel-band-mut)"/><text x="176" y="29.5" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--gel-band-mut-ink)">294 pb</text>
        <text x="110" y="85" text-anchor="middle" font-size="7.6" font-family="var(--font-mono)" fill="var(--gel-ink-muted)">Gel UV 302 nm · Digestão DdeI</text>
      </svg>`;
    }
    if (caseId === 'case_lynch') {
      return `<svg class="case-ev-svg" viewBox="0 0 220 92" role="img" aria-label="Painel IHQ MMR e marcadores Bethesda da Síndrome de Lynch">
        <rect x="2" y="2" width="216" height="88" rx="8" fill="var(--surface)" stroke="var(--border)"/>
        <text x="110" y="17" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">IHQ Tumoral · Painel Proteico</text>
        <rect x="14" y="26" width="44" height="22" rx="5" fill="var(--success-soft)" stroke="var(--success)"/><text x="36" y="40" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--success)">MLH1+</text>
        <rect x="64" y="26" width="44" height="22" rx="5" fill="var(--success-soft)" stroke="var(--success)"/><text x="86" y="40" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--success)">PMS2+</text>
        <rect x="114" y="26" width="44" height="22" rx="5" fill="var(--danger-soft)" stroke="var(--danger)"/><text x="136" y="40" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">MSH2−</text>
        <rect x="164" y="26" width="44" height="22" rx="5" fill="var(--danger-soft)" stroke="var(--danger)"/><text x="186" y="40" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">MSH6−</text>
        <rect x="14" y="58" width="194" height="20" rx="5" fill="var(--danger-soft)" stroke="var(--danger)" stroke-opacity="0.6"/>
        <text x="110" y="71" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Bethesda: 5/5 marcadores alterados</text>
      </svg>`;
    }
    if (caseId === 'case_codeine' || caseId === 'case_pgx' || caseId === 'case_cyp2d6') {
      return `<svg class="case-ev-svg" viewBox="0 0 220 92" role="img" aria-label="Escala Activity Score CYP2D6 CPIC">
        <rect x="2" y="2" width="216" height="88" rx="8" fill="var(--surface)" stroke="var(--border)"/>
        <text x="110" y="17" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">CPIC · CYP2D6 Activity Score</text>
        <rect x="18" y="31" width="44" height="12" rx="3" fill="var(--base-a)" opacity="0.65"/>
        <rect x="64" y="31" width="66" height="12" rx="3" fill="var(--accent)" opacity="0.78"/>
        <rect x="132" y="31" width="70" height="12" rx="3" fill="var(--danger)" opacity="0.85"/>
        <circle cx="174" cy="37" r="6" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.6"/>
        <text x="18" y="55" text-anchor="start" font-size="7.8" font-family="var(--font-mono)" fill="var(--muted)">0</text>
        <text x="64" y="55" text-anchor="middle" font-size="7.8" font-family="var(--font-mono)" fill="var(--accent)">1,25</text>
        <text x="132" y="55" text-anchor="middle" font-size="7.8" font-family="var(--font-mono)" fill="var(--danger)">2,25</text>
        <text x="202" y="55" text-anchor="end" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">3+</text>
        <text x="110" y="76" text-anchor="middle" font-size="8.0" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">Amostra: *1/*1×N · AS ≥ 3,0</text>
      </svg>`;
    }
    if (caseId === 'case_crispr_casgevy') {
      return `<svg class="case-ev-svg" viewBox="0 0 220 92" role="img" aria-label="Edição ex vivo CRISPR no enhancer BCL11A e elevação de HbF">
        <rect x="2" y="2" width="216" height="88" rx="8" fill="var(--surface)" stroke="var(--border)"/>
        <text x="110" y="16" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">CD34⁺ · Enhancer BCL11A (PAM 5'-NGG-3')</text>
        <rect x="20" y="26" width="84" height="24" rx="5" fill="var(--danger-soft)" stroke="var(--danger)"/><text x="62" y="41" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">Pré: HbF 4%</text>
        <text x="110" y="41" text-anchor="middle" font-size="10" font-weight="800" fill="var(--accent)">→</text>
        <rect x="116" y="26" width="84" height="24" rx="5" fill="var(--success-soft)" stroke="var(--success)"/><text x="158" y="41" text-anchor="middle" font-size="7.8" font-weight="800" font-family="var(--font-mono)" fill="var(--success)">Pós: HbF 42%</text>
        <text x="110" y="72" text-anchor="middle" font-size="7.6" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)">SpCas9 + NHEJ em células somáticas</text>
      </svg>`;
    }
    if (caseId === 'case_abo_down') {
      return `<svg class="case-ev-svg" viewBox="0 0 220 92" role="img" aria-label="Tipagem ABO familiar e cromossomo 21 trissômico">
        <rect x="2" y="2" width="216" height="88" rx="8" fill="var(--surface)" stroke="var(--border)"/>
        <text x="110" y="16" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">ABO Familiar &amp; Cariótipo Fetal</text>
        <rect x="16" y="26" width="86" height="44" rx="6" fill="var(--surface-alt)" stroke="var(--border)"/>
        <text x="59" y="42" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--fg)">Mãe A × Pai B</text>
        <text x="59" y="58" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--accent)">Filho 1: Tipo O</text>
        <rect x="114" y="26" width="90" height="44" rx="6" fill="var(--surface-alt)" stroke="var(--danger)"/>
        <text x="159" y="42" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">47,XY,+21</text>
        <text x="159" y="58" text-anchor="middle" font-size="7.6" font-family="var(--font-mono)" fill="var(--muted)">3× chr21 (2 mat.)</text>
      </svg>`;
    }
    return `<svg class="case-ev-svg" viewBox="0 0 220 92" role="img" aria-label="Faixas de expansão de trincas CGG em FMR1 com casos I-1, II-2 e III-1">
      <rect x="2" y="2" width="216" height="88" rx="8" fill="var(--surface)" stroke="var(--border)"/>
      <text x="110" y="16" text-anchor="middle" font-size="8.0" font-weight="800" font-family="var(--font-mono)" fill="var(--muted)">FMR1 · Contagem CGG (5'-UTR)</text>
      <rect x="14" y="34" width="36" height="12" rx="3" fill="var(--accent)" opacity="0.75"/>
      <rect x="52" y="34" width="24" height="12" rx="3" fill="var(--muted)" opacity="0.5"/>
      <rect x="78" y="34" width="60" height="12" rx="3" fill="var(--warn)" opacity="0.82"/>
      <rect x="140" y="34" width="66" height="12" rx="3" fill="var(--danger)" opacity="0.86"/>
      <circle cx="96" cy="40" r="3.6" fill="var(--fg)" stroke="var(--surface)" stroke-width="1"/><text x="96" y="29" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--fg)">85×</text>
      <circle cx="116" cy="40" r="3.6" fill="var(--fg)" stroke="var(--surface)" stroke-width="1"/><text x="116" y="29" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--fg)">95×</text>
      <circle cx="176" cy="40" r="4.2" fill="var(--danger)" stroke="var(--surface)" stroke-width="1.2"/><text x="176" y="29" text-anchor="middle" font-size="7.5" font-weight="800" font-family="var(--font-mono)" fill="var(--danger)">&gt;240×</text>
      <text x="32" y="59" text-anchor="middle" font-size="7.5" font-family="var(--font-mono)" fill="var(--muted)">&lt;45</text>
      <text x="64" y="59" text-anchor="middle" font-size="7.5" font-family="var(--font-mono)" fill="var(--muted)">45–54</text>
      <text x="108" y="59" text-anchor="middle" font-size="7.5" font-family="var(--font-mono)" fill="var(--warn)">55–200</text>
      <text x="173" y="59" text-anchor="middle" font-size="7.5" font-weight="700" font-family="var(--font-mono)" fill="var(--danger)">&gt;200 CGG</text>
      <text x="110" y="79" text-anchor="middle" font-size="7.8" font-weight="700" font-family="var(--font-mono)" fill="var(--muted)">TP-PCR · I-1 (85×) · II-2 (95×) · III-1 (&gt;240×)</text>
    </svg>`;
  };

  const renderClinicalCase = () => {
    activeCaseId = $('case-select')?.value || 'case_hbs';
    const c = casesMap[activeCaseId] || Object.values(casesMap)[0];
    if (!c) return;
    const cProg = (caseProgress[c.id] = caseProgress[c.id] || { unlocked: 0, scores: {}, answers: {}, graded: {} });
    cProg.answers = cProg.answers || {};
    cProg.graded = cProg.graded || {};
    const st = c.steps[activeCaseStep] || c.steps[0];
    if ($('case-summary-text')) $('case-summary-text').textContent = c.summary;
    const evBox = $('case-evidence-box');
    if (evBox) {
      evBox.textContent = '';
      if (c.evidence) {
        const grid = document.createElement('div');
        grid.className = 'case-evidence-grid';
        const txtCol = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = c.evidence.tag;
        txtCol.appendChild(strong);
        (c.evidence.lines || []).forEach((line) => {
          const div = document.createElement('div');
          div.textContent = `• ${line}`;
          txtCol.appendChild(div);
        });
        const svgCol = document.createElement('div');
        svgCol.className = 'case-evidence-svg';
        svgCol.innerHTML = buildCaseEvidenceSvg(c.id);
        grid.append(txtCol, svgCol);
        evBox.appendChild(grid);
        evBox.hidden = false;
      } else {
        evBox.hidden = true;
      }
    }

    const stepper = $('case-stepper-bar');
    if (stepper) {
      stepper.textContent = '';
      c.steps.forEach((s, idx) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'beta-btn-mini';
        if (idx === activeCaseStep) pill.classList.add('active');
        pill.disabled = idx > cProg.unlocked;
        const doneState = cProg.scores[idx];
        pill.textContent = doneState === true ? `✓ Etapa ${idx + 1}` : (doneState === false ? `✗ Etapa ${idx + 1}` : `Etapa ${idx + 1}`);
        pill.addEventListener('click', () => {
          activeCaseStep = idx;
          renderClinicalCase();
        });
        stepper.appendChild(pill);
      });
    }

    if ($('case-step-title')) $('case-step-title').textContent = st.stage;
    if ($('case-step-prompt')) $('case-step-prompt').textContent = st.prompt;
    const fbEl = $('case-step-feedback');
    if (fbEl) {
      fbEl.hidden = true;
      fbEl.textContent = '';
    }
    const alreadyAnswered = cProg.scores[activeCaseStep] !== undefined;
    const nextBtn = $('case-next-step-btn');
    if (nextBtn) {
      nextBtn.hidden = activeCaseStep >= c.steps.length - 1;
      nextBtn.disabled = !alreadyAnswered && activeCaseStep >= cProg.unlocked;
    }

    const orderKey = `${c.id}:${activeCaseStep}`;
    if (!caseOptOrders[orderKey]) {
      const idxs = st.opts.map((_, idx) => idx);
      for (let i = idxs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
      }
      caseOptOrders[orderKey] = idxs;
    }
    const order = caseOptOrders[orderKey];

    const renderCaseFeedback = (ev, showMastery) => {
      if (!fbEl) return;
      const answeredCount = Object.keys(cProg.scores).length;
      const okCount = Object.values(cProg.scores).filter(Boolean).length;
      const masteryMsg = showMastery && answeredCount === c.steps.length
        ? (okCount >= 2 ? `\n✓ Caso consolidado (${okCount}/${c.steps.length} acertos).` : `\nReprovado para domínio (${okCount}/${c.steps.length} — mínimo 2/3 para concluir).`)
        : '';
      fbEl.hidden = false;
      fbEl.textContent = `${ev.ok ? '✓ Conduta correta!' : `✗ Gabarito: ${ev.correctText}.`} — ${ev.rationale}${masteryMsg}`;
      if (!ev.ok && c.atlasCh && ATLAS_CHAPTER_META[c.atlasCh]) {
        const revBtn = document.createElement('button');
        revBtn.type = 'button';
        revBtn.className = 'beta-btn-mini';
        revBtn.style.marginLeft = '10px';
        revBtn.textContent = `Revisar ${ATLAS_CHAPTER_META[c.atlasCh].tag} no Atlas →`;
        revBtn.addEventListener('click', () => {
          setMode?.('atlas');
          selectAtlasChapter?.(c.atlasCh);
        });
        fbEl.appendChild(revBtn);
      }
    };

    const optsHost = $('case-step-options');
    if (optsHost) {
      optsHost.textContent = '';
      const CASE_LETTERS = ['A', 'B', 'C', 'D'];
      const savedOrigIdx = cProg.answers[activeCaseStep];
      const savedGraded = cProg.graded[activeCaseStep];
      const rightIdxSaved = savedGraded ? savedGraded.correctIndex : st.ans;
      order.forEach((origIdx, dispIdx) => {
        const opt = st.opts[origIdx];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'eval-opt-btn';
        const keyBadge = document.createElement('span');
        keyBadge.className = 'eval-opt-key mono';
        keyBadge.setAttribute('aria-hidden', 'true');
        keyBadge.textContent = CASE_LETTERS[dispIdx] || String(dispIdx + 1);
        const txtSpan = document.createElement('span');
        txtSpan.textContent = opt;
        btn.append(keyBadge, txtSpan);
        if (alreadyAnswered) {
          btn.disabled = true;
          if (origIdx === rightIdxSaved) {
            btn.classList.add('is-right');
            keyBadge.textContent = '✓';
          } else if (savedOrigIdx === origIdx) {
            btn.classList.add('is-wrong');
            keyBadge.textContent = '✗';
          }
        }
        btn.addEventListener('click', async () => {
          if (cProg.scores[activeCaseStep] !== undefined) return;
          const allBtns = [...optsHost.querySelectorAll('.eval-opt-btn')];
          allBtns.forEach(b => { b.disabled = true; b.classList.remove('is-right', 'is-wrong'); });
          let ev;
          if (c.fromVault) {
            try {
              const g = await gradeClinicalCaseVault({ caseId: c.id, stepIdx: activeCaseStep, chosenIdx: origIdx });
              ev = { ok: g.ok, correctIndex: g.correctIndex, correctText: st.opts[g.correctIndex] || '', rationale: g.rationale };
            } catch {
              allBtns.forEach(b => { b.disabled = false; });
              showToast?.('Falha ao corrigir etapa do caso clínico.');
              return;
            }
          } else {
            ev = evaluateClinicalCaseStep(c.id, activeCaseStep, origIdx);
          }
          btn.classList.add(ev.ok ? 'is-right' : 'is-wrong');
          keyBadge.textContent = ev.ok ? '✓' : '✗';
          if (!ev.ok) {
            const dispRight = order.indexOf(ev.correctIndex);
            if (dispRight >= 0 && allBtns[dispRight]) {
              allBtns[dispRight].classList.add('is-right');
              const rightKey = allBtns[dispRight].querySelector('.eval-opt-key');
              if (rightKey) rightKey.textContent = '✓';
            }
          }

          cProg.scores[activeCaseStep] = ev.ok;
          cProg.answers[activeCaseStep] = origIdx;
          cProg.graded[activeCaseStep] = ev;
          cProg.unlocked = Math.min(c.steps.length - 1, Math.max(cProg.unlocked, activeCaseStep + 1));
          persistCaseProgress();
          const pills = stepper?.querySelectorAll('button');
          if (pills && pills[activeCaseStep + 1]) pills[activeCaseStep + 1].disabled = false;
          if (nextBtn) nextBtn.disabled = false;

          renderCaseFeedback(ev, true);
          const answeredCount = Object.keys(cProg.scores).length;
          const okCount = Object.values(cProg.scores).filter(Boolean).length;
          if (answeredCount === c.steps.length && okCount >= 2) {
            const done = new Set(getJsonPrefArray('proteinSynthesis.casesCompleted', []));
            done.add(c.id);
            setPref('proteinSynthesis.casesCompleted', JSON.stringify([...done]));
            showToast?.(`Caso concluído (${okCount}/3): ${c.title}!`);
          }
        });
        optsHost.appendChild(btn);
      });
      if (alreadyAnswered) {
        const evPrev = savedGraded || (typeof st.ans === 'number'
          ? evaluateClinicalCaseStep(c.id, activeCaseStep, savedOrigIdx !== undefined ? savedOrigIdx : (cProg.scores[activeCaseStep] ? st.ans : -1))
          : null);
        if (evPrev) renderCaseFeedback(evPrev, true);
      }
    }
  };
  $('case-select')?.addEventListener('change', () => {
    activeCaseStep = 0;
    renderClinicalCase();
  });
  $('case-next-step-btn')?.addEventListener('click', () => {
    const c = casesMap[activeCaseId];
    const cProg = caseProgress[activeCaseId] || { unlocked: 0, scores: {} };
    if (c && activeCaseStep < c.steps.length - 1 && (cProg.scores?.[activeCaseStep] !== undefined || activeCaseStep < cProg.unlocked)) {
      activeCaseStep++;
      renderClinicalCase();
    }
  });
  $('case-open-lab-btn')?.addEventListener('click', async () => {
    const c = casesMap[activeCaseId];
    if (!c?.jump) return;
    showCaseReturnBanner?.(c);
    await setMode?.(c.jump.mode);
    if (c.jump.lab) await openLab?.(c.jump.lab);
    if (c.jump.subTab) setTimeout(() => openSubTabIfNeeded(c.jump.subTab), 60);
  });
  $('case-reset-btn')?.addEventListener('click', () => {
    const c = casesMap[activeCaseId];
    if (!c) return;
    delete caseProgress[c.id];
    persistCaseProgress();
    Object.keys(caseOptOrders).forEach((k) => {
      if (k.startsWith(`${c.id}:`)) delete caseOptOrders[k];
    });
    activeCaseStep = 0;
    renderClinicalCase();
    showToast?.(`Caso reiniciado: ${c.title}.`, 'fa-undo');
  });
  ensureCasesLoaded = () => {
    if (casesLoaded) return;
    casesLoaded = true;
    renderClinicalCase();
    fetchClinicalCasesVault().then((m) => { if (m && Object.keys(m).length) { casesMap = m; renderClinicalCase(); } });
  };

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
    if (document.querySelector('dialog[open]')) return;
    const evalView = $('view-evaluation');
    if (!evalView?.classList.contains('active')) return;
    const k = String(e.key || '').toLowerCase();
    const map = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
    if (!(k in map)) return;
    const idx = map[k];
    const casesTab = $('eval-tab-cases');
    if (casesTab && !casesTab.hidden) {
      const btn = $('case-step-options')?.querySelectorAll('.eval-opt-btn')[idx];
      if (btn && !btn.disabled) {
        e.preventDefault();
        btn.click();
      }
      return;
    }
    const enemTab = $('eval-tab-enem');
    const enemStage = $('enem-stage');
    if (enemTab && !enemTab.hidden && enemStage && !enemStage.hidden) {
      const btn = $('enem-q-options')?.querySelectorAll('.eval-opt-btn')[idx];
      if (btn && !btn.disabled) {
        e.preventDefault();
        btn.click();
      }
    }
  });

  // 6. Roteiros de Aula BNCC / DCN (50–90 min com etapas clicáveis + descritores oficiais BNCC)
  let bnccPlansMap = Object.keys(BNCC_LESSON_PLANS).length ? { ...BNCC_LESSON_PLANS } : {};
  let bnccSkillsMap = Object.keys(BNCC_SKILL_DESCRIPTIONS).length ? { ...BNCC_SKILL_DESCRIPTIONS } : {};
  const renderBnccPlan = () => {
    const id = $('bncc-plan-select')?.value || 'dogma_hbs';
    const plan = bnccPlansMap[id] || Object.values(bnccPlansMap)[0];
    if (!plan) return;
    if ($('bncc-codes-badge')) $('bncc-codes-badge').textContent = `${plan.bnccCodes.join(' · ')} (${plan.durationMin} min)`;
    if ($('bncc-plan-meta')) {
      const skillTxt = plan.bnccCodes
        .filter(c => bnccSkillsMap[c])
        .map(c => `${c}: ${bnccSkillsMap[c]}`)
        .join(' | ');
      $('bncc-plan-meta').textContent = `${plan.level} — Objetivos: ${plan.objectives.join(' ')}${skillTxt ? ` — Habilidades BNCC: ${skillTxt}` : ''}`;
    }
    const tl = $('bncc-timeline-host');
    if (tl) {
      tl.textContent = '';
      plan.timeline.forEach((step) => {
        const card = document.createElement('div');
        card.className = 'bncc-step-card';
        const tm = document.createElement('span');
        tm.className = 'badge mono';
        tm.textContent = `${step.min} · ${step.stage}`;
        const act = document.createElement('p');
        act.className = 'u-mt-6 u-mb-0';
        act.textContent = step.action;
        card.append(tm, act);
        if (step.nav) {
          const goBtn = document.createElement('button');
          goBtn.type = 'button';
          goBtn.className = 'beta-btn-mini u-mt-6';
          const navDestLabel = /protein|structure/i.test(step.nav.studio || '')
            ? 'Abrir Estrutura 1ª–4ª →'
            : (step.nav.mode === 'atlas'
              ? 'Abrir no Atlas →'
              : (step.nav.mode === 'evaluation' ? 'Abrir na Avaliação →' : 'Abrir na Bancada →'));
          goBtn.textContent = navDestLabel;
          goBtn.addEventListener('click', async () => {
            await setMode?.(step.nav.mode);
            if (step.nav.refId) onSelectRef?.(step.nav.refId);
            if (step.nav.lab) await openLab?.(step.nav.lab);
            if (step.nav.ch && step.nav.mode === 'atlas') selectAtlasChapter?.(step.nav.ch);
            if (step.nav.subTab) setTimeout(() => openSubTabIfNeeded(step.nav.subTab), 80);
            if (step.nav.studio) setTimeout(() => onOpenStudio?.(step.nav.studio), 120);
          });
          card.appendChild(goBtn);
        }
        tl.appendChild(card);
      });
    }
  };
  $('bncc-plan-select')?.addEventListener('change', renderBnccPlan);
  $('bncc-export-md')?.addEventListener('click', () => {
    const id = $('bncc-plan-select')?.value || 'dogma_hbs';
    const md = formatLessonPlanMarkdown(id, bnccPlansMap, bnccSkillsMap);
    downloadBlob?.(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `roteiro-bncc-${id}.md`);
    showToast?.('Roteiro BNCC (Markdown) exportado.');
  });
  $('bncc-open-lab-btn')?.addEventListener('click', async () => {
    const id = $('bncc-plan-select')?.value || 'dogma_hbs';
    const plan = bnccPlansMap[id];
    if (!plan?.deepLink) return;
    await setMode?.(plan.deepLink.mode);
    if (plan.deepLink.lab) await openLab?.(plan.deepLink.lab);
    if (plan.deepLink.subTab) setTimeout(() => openSubTabIfNeeded(plan.deepLink.subTab), 80);
    if (plan.deepLink.ch && !plan.deepLink.lab) selectAtlasChapter?.(plan.deepLink.ch);
  });
  ensureBnccLoaded = () => {
    if (bnccLoaded) return;
    bnccLoaded = true;
    renderBnccPlan();
    fetchBnccCatalogVault().then((d) => {
      if (d?.plansMap && Object.keys(d.plansMap).length) {
        bnccPlansMap = d.plansMap;
        if (d.skills) bnccSkillsMap = d.skills;
        renderBnccPlan();
      }
    });
  };
  window.addEventListener('ps:lang-changed', () => {
    if (casesLoaded) fetchClinicalCasesVault().then((m) => { if (m && Object.keys(m).length) { casesMap = m; renderClinicalCase(); } });
    if (bnccLoaded) fetchBnccCatalogVault().then((d) => { if (d?.plansMap && Object.keys(d.plansMap).length) { bnccPlansMap = d.plansMap; if (d.skills) bnccSkillsMap = d.skills; renderBnccPlan(); } });
  });

  // 7. Painel "Meu Progresso"
  let lastProgressSummary = null;
  const renderProgressDashboard = async () => {
    const [mastery, srsMap] = await Promise.all([loadMastery(), loadFlashcardsSrs()]);
    const mistakes = getJsonPrefArray('proteinSynthesis.quizMistakes', []);
    const missionsArr = getJsonPrefArray('proteinSynthesis.missionsDone', []);
    const casesCompleted = getJsonPrefArray('proteinSynthesis.casesCompleted', []);
    const mockHistory = getJsonPrefArray('proteinSynthesis.mockHistory', []);

    const extraAtlasSolved = getJsonPrefArray('proteinSynthesis.atlasQuizDone', []);
    const atlasVisited = getJsonPrefArray('proteinSynthesis.atlasVisited', []);

    const sum = computeStudentProgressSummary({
      mastery,
      extraAtlasSolved,
      mistakes,
      missionsDone: Array.isArray(missionsArr) ? missionsArr.length : 0,
      totalMissions: MISSION_TOTAL,
      casesCompleted,
      totalCases: Object.keys(casesMap).length || 6,
      mockHistory,
      srsMap
    });
    lastProgressSummary = sum;

    const ringArc = $('progress-ring-arc');
    const ringPct = $('progress-ring-pct');
    if (ringArc) {
      const circ = 263.9;
      ringArc.setAttribute('stroke-dashoffset', (circ * (1 - (sum.overallPct || 0) / 100)).toFixed(1));
    }
    if (ringPct) ringPct.textContent = `${sum.overallPct}%`;

    const badgeHost = $('progress-mission-badges');
    if (badgeHost) {
      badgeHost.textContent = '';
      const doneSet = new Set(Array.isArray(missionsArr) ? missionsArr : []);
      MISSION_CATALOG.forEach((m) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        const isDone = doneSet.has(m.id);
        chip.className = `prog-mission-chip mono${isDone ? ' is-done' : ''}`;
        chip.textContent = isDone ? `✓ ${m.chip}` : `○ ${m.chip}`;
        chip.title = isDone
          ? `${m.title} — concluída (clique para revisar)`
          : `${m.title}: ${m.desc} (clique para iniciar)`;
        chip.addEventListener('click', () => onStartMission?.(m.id));
        badgeHost.appendChild(chip);
      });
    }

    const kpiHost = $('progress-kpi-grid');
    if (kpiHost) {
      kpiHost.textContent = '';
      [
        ['Avanço Geral', `${sum.overallPct}%`],
        ['Acurácia Quiz', `${sum.quizAccuracyPct}% (${sum.quizOk}/${sum.quizTot})`],
        ['Atlas Vivo', `${atlasVisited.length}/${sum.atlasTotal} lidos · ${sum.atlasSolved}/${sum.atlasTotal} check-ups`],
        ['Casos & Missões', `${sum.casesDone}/${sum.totalCases} casos · ${sum.missionsDone}/${sum.totalMissions} missões`]
      ].forEach(([lbl, val]) => {
        const tile = document.createElement('div');
        tile.className = 'metric-tile';
        const s = document.createElement('span');
        s.textContent = lbl;
        const st = document.createElement('strong');
        st.className = 'mono';
        st.textContent = val;
        tile.append(s, st);
        kpiHost.appendChild(tile);
      });
    }

    let actionBar = $('progress-action-bar');
    if (!actionBar && kpiHost?.parentElement) {
      actionBar = document.createElement('div');
      actionBar.id = 'progress-action-bar';
      actionBar.className = 'progress-action-bar';
      kpiHost.insertAdjacentElement('afterend', actionBar);
    }
    if (actionBar) {
      actionBar.textContent = '';
      const revBtn = document.createElement('button');
      revBtn.type = 'button';
      revBtn.id = 'progress-review-mistakes-btn';
      revBtn.className = 'beta-btn-secondary';
      revBtn.textContent = sum.mistakesPending > 0
        ? `Revisar Erros no Quiz (${sum.mistakesPending})`
        : 'Praticar no Quiz';
      revBtn.addEventListener('click', () => openQuizMistakes?.());

      const srsBtn = document.createElement('button');
      srsBtn.type = 'button';
      srsBtn.id = 'progress-practice-srs-btn';
      srsBtn.className = 'beta-btn-secondary';
      srsBtn.textContent = sum.srsDue > 0
        ? `Praticar Flashcards Pendentes (${sum.srsDue})`
        : 'Praticar Flashcards SRS no Atlas';
      srsBtn.addEventListener('click', () => openAtlasFlashcards?.());

      actionBar.append(revBtn, srsBtn);
    }

    const radarHost = $('progress-radar-host');
    if (radarHost) {
      const RADAR_AXES = [
        ['molecular', 'Molecular'],
        ['mendel', 'Mendel'],
        ['crispr', 'CRISPR'],
        ['popgen', 'Populações'],
        ['pedigree', 'Heredogramas'],
        ['karyotype', 'Cariótipo'],
        ['regulation', 'Regulação'],
        ['clinical', 'Clínica']
      ];
      const byAxisMap = Object.fromEntries((sum.axisBreakdown || []).map(a => [a.axis, Number(a.pct) || 0]));
      const attemptedSet = new Set((sum.axisBreakdown || []).filter(a => Number(a.tot) > 0).map(a => a.axis));
      const cx = 155;
      const cy = 123;
      const maxR = 72;
      const polar = (i, r) => {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / RADAR_AXES.length;
        return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
      };
      const ringSvg = [0.25, 0.5, 0.75, 1.0].map((f) => {
        const pts = RADAR_AXES.map((_, i) => polar(i, maxR * f).map(n => n.toFixed(1)).join(',')).join(' ');
        return `<polygon points="${pts}" fill="none" stroke="var(--border)" stroke-width="1" stroke-dasharray="${f < 1 ? '3 2' : 'none'}"/>` +
          `<text x="${cx + 3}" y="${(cy - maxR * f + 3).toFixed(1)}" font-size="7.5" font-family="var(--font-mono)" fill="var(--muted)">${Math.round(f * 100)}%</text>`;
      }).join('') + `<polygon points="${RADAR_AXES.map((_, i) => polar(i, maxR * 0.7).map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--success)" stroke-width="1.1" stroke-dasharray="4 3" opacity="0.65"/>`;
      const spokesSvg = RADAR_AXES.map(([key, lbl], i) => {
        const [x2, y2] = polar(i, maxR);
        const [lx, ly] = polar(i, maxR + 18);
        const anchor = Math.abs(lx - cx) < 8 ? 'middle' : (lx > cx ? 'start' : 'end');
        return `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--border)" stroke-width="0.9"/>
          <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" text-anchor="${anchor}" font-size="9.2" font-weight="700" font-family="var(--font-sans)" fill="var(--muted)" data-radar-axis="${key}">${lbl}</text>`;
      }).join('');
      const dataCoords = RADAR_AXES.map(([key], i) => {
        const pct = Math.max(0, Math.min(100, byAxisMap[key] || 0));
        const r = attemptedSet.has(key) ? maxR * (Math.max(4, pct) / 100) : 0;
        return polar(i, r);
      });
      const dataPoly = dataCoords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      const lastAxis = getPref('proteinSynthesis.lastUpdatedAxis', '');
      const dataDots = dataCoords.map(([x, y], i) => {
        const [key, lbl] = RADAR_AXES[i];
        const pct = Math.max(0, Math.min(100, byAxisMap[key] || 0));
        const tried = attemptedSet.has(key);
        const isLast = key === lastAxis;
        const tip = tried ? `${lbl}: ${pct}% de acerto` : `${lbl}: ainda não praticado (0%)`;
        if (isLast && tried) {
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.2" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.4"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.8" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.3" data-radar-dot="${key}"><title>${tip}</title></circle>`;
        }
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${tried ? '3.5' : '3.0'}" fill="${tried ? 'var(--accent)' : 'var(--surface)'}" stroke="${tried ? 'var(--surface)' : 'var(--muted)'}" stroke-width="1.3" data-radar-dot="${key}"><title>${tip}</title></circle>`;
      }).join('');
      radarHost.innerHTML = `<svg class="progress-radar-svg" viewBox="0 0 310 246" role="img" aria-label="Radar octogonal de maestria por eixo temático (8 eixos)">
        ${ringSvg}
        ${spokesSvg}
        <polygon points="${dataPoly}" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round"/>
        ${dataDots}
      </svg>`;
      radarHost.querySelectorAll('[data-radar-axis], [data-radar-dot]').forEach((el) => {
        el.addEventListener('click', () => {
          const axKey = el.dataset.radarAxis || el.dataset.radarDot;
          document.querySelector('#eval-hub-tabs [data-eval-tab="core"]')?.click();
          const catSel = $('beta-quiz-cat');
          if (catSel && axKey) {
            catSel.value = axKey;
            catSel.dispatchEvent(new Event('change'));
          }
        });
      });
    }

    const ALL_AXES = ['molecular', 'mendel', 'crispr', 'popgen', 'pedigree', 'karyotype', 'regulation', 'clinical'];
    const axMap = Object.fromEntries((sum.axisBreakdown || []).map(a => [a.axis, a]));
    const detail = $('progress-axis-bars');
    if (detail) {
      detail.textContent = '';
      if (!sum.axisBreakdown.length) {
        const p = document.createElement('p');
        p.className = 'muted-text u-mb-6';
        p.textContent = 'Responda questões no Quiz ou Simulado ENEM para preencher a curva de maestria por eixo temático:';
        detail.appendChild(p);
      }
      ALL_AXES.forEach((axKey) => {
        const ax = axMap[axKey];
        const row = document.createElement('div');
        row.className = 'hw-bar-row mono';
        const lbl = document.createElement('span');
        lbl.textContent = AXIS_LABELS_PT[axKey] || axKey;
        const track = document.createElement('div');
        track.className = 'hw-bar-track';
        const fill = document.createElement('div');
        fill.className = ax && ax.tot > 0 ? 'hw-bar-exp' : 'hw-bar-exp is-ghost';
        fill.style.width = ax && ax.tot > 0 ? `${ax.pct}%` : '6%';
        track.appendChild(fill);
        const pctEl = document.createElement('span');
        if (ax && ax.tot > 0) {
          pctEl.textContent = `${ax.pct}% (${ax.ok}/${ax.tot})`;
        } else {
          pctEl.className = 'muted-text';
          pctEl.textContent = '0% (0/0)';
        }
        row.append(lbl, track, pctEl);
        detail.appendChild(row);
      });
    }

    // Próximo Passo Recomendado (acionável com 1 clique)
    let nextStepBox = $('progress-next-step');
    if (!nextStepBox && $('progress-footer-meta')) {
      nextStepBox = document.createElement('div');
      nextStepBox.id = 'progress-next-step';
      nextStepBox.className = 'eval-hint u-mb-8';
      $('progress-footer-meta').insertAdjacentElement('beforebegin', nextStepBox);
    }
    if (nextStepBox) {
      nextStepBox.textContent = '';
      const weakest = ALL_AXES.reduce((best, k) => {
        const st = axMap[k];
        const score = st && st.tot > 0 ? st.pct : -1;
        return (!best || score < best.score) ? { key: k, score } : best;
      }, null);
      const doneSet = new Set(Array.isArray(missionsArr) ? missionsArr : []);
      const nextMission = MISSION_CATALOG.find(m => !doneSet.has(m.id));
      const labelEl = document.createElement('span');
      const ctaBtn = document.createElement('button');
      ctaBtn.type = 'button';
      ctaBtn.className = 'beta-btn-mini';
      ctaBtn.style.marginLeft = '10px';
      if (sum.srsDue > 0) {
        labelEl.textContent = `Próximo passo recomendado: revisar ${sum.srsDue} flashcard(s) SRS pendente(s) no Atlas.`;
        ctaBtn.textContent = 'Revisar Flashcards →';
        ctaBtn.addEventListener('click', () => openAtlasFlashcards?.());
      } else if (weakest) {
        const axName = AXIS_LABELS_PT[weakest.key] || weakest.key;
        labelEl.textContent = weakest.score < 0
          ? `Próximo passo recomendado: iniciar prática no eixo ${axName} (ainda não avaliado).`
          : `Próximo passo recomendado: reforçar ${axName} (${weakest.score}% no Radar).`;
        ctaBtn.textContent = `Praticar ${axName} →`;
        ctaBtn.addEventListener('click', () => {
          document.querySelector('#eval-hub-tabs [data-eval-tab="core"]')?.click();
          const catSel = $('beta-quiz-cat');
          if (catSel) { catSel.value = weakest.key; catSel.dispatchEvent(new Event('change')); }
        });
      } else if (nextMission) {
        labelEl.textContent = `Próximo passo recomendado: concluir missão prática "${nextMission.title}".`;
        ctaBtn.textContent = 'Iniciar Missão →';
        ctaBtn.addEventListener('click', () => onStartMission?.(nextMission.id));
      }
      nextStepBox.append(labelEl, ctaBtn);
    }

    if ($('progress-footer-meta')) {
      const trnaBest = Number(getPref('proteinSynthesis.trnaBestStreak', '0')) || 0;
      $('progress-footer-meta').textContent =
        `Caderno de Erros pendentes: ${sum.mistakesPending} | Flashcards SRS revisados: ${sum.srsReviewed} (${sum.srsDue} para revisar hoje) | Simulados realizados: ${sum.mockCount} (Melhor: ${sum.mockBestPct}%) | Recorde Desafio tRNA: ×${trnaBest}`;
    }
    import('./pedagogy_visuals.js').then((m) => m.renderProgressInsightsSvg?.($('progress-insights-svg'), { mockHistory: getJsonPrefArray('proteinSynthesis.mockHistory', []), atlasVisited: getJsonPrefArray('proteinSynthesis.atlasVisited', ['dogma']), atlasQuizDone: getJsonPrefArray('proteinSynthesis.atlasQuizDone', []) })).catch(() => {});
  };
  $('progress-refresh-btn')?.addEventListener('click', renderProgressDashboard);
  $('progress-export-md')?.addEventListener('click', async () => {
    if (!lastProgressSummary) await renderProgressDashboard();
    const md = formatStudentProgressMarkdown(lastProgressSummary || computeStudentProgressSummary({}), AXIS_LABELS_PT);
    downloadBlob?.(new Blob([md], { type: 'text/markdown;charset=utf-8' }), 'meu-progresso-genetica.md');
    showToast?.('Relatório "Meu Progresso" (.md) exportado.');
  });
  $('progress-radar-png-btn')?.addEventListener('click', () => {
    exportSvgAsPng($('progress-radar-host')?.querySelector('svg'), 'radar-maestria-proteinsynthesis.png');
    showToast?.('Radar de Maestria exportado em PNG.');
  });
  $('progress-print-btn')?.addEventListener('click', () => window.print());

  return {
    switchEvalTab,
    renderProgressDashboard,
    stopMockTimer
  };
}
