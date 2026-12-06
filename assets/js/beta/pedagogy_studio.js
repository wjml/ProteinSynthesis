/**
 * assets/js/beta/pedagogy_studio.js
 * Controlador modular da Rodada J2:
 * - Simulado ENEM Cronometrado
 * - Casos Clínicos Investigativos Multi-Etapa (3 etapas)
 * - Roteiros de Aula BNCC (50 min) & Exportação LMS (Moodle GIFT + Google Forms CSV)
 * - Painel "Meu Progresso"
 * - Helper reutilizável de TTS (Web Speech pt-BR) p/ Quiz & Simuladores
 */

import { STATIC_QUIZ_BANK } from './quiz_bank.js';
import { getPref, setPref, loadMastery, loadFlashcardsSrs } from './store.js';
import { hydrateIcons } from './icons.js';
import {
  formatMoodleGift,
  formatGoogleFormsCsv,
  BNCC_LESSON_PLANS,
  formatLessonPlanMarkdown,
  CLINICAL_CASE_TRAILS,
  evaluateClinicalCaseStep,
  buildEnemMockExam,
  gradeEnemMockExam,
  computeStudentProgressSummary
} from './pedagogy_engines.js';

const $ = (id) => document.getElementById(id);

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function bindTtsButton(btn, getTextFn, defaultHtml = '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir') {
  if (!btn || btn.dataset.ttsBound === '1') return;
  btn.dataset.ttsBound = '1';
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    btn.hidden = true;
    return;
  }
  const resetBtn = () => {
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = defaultHtml;
    hydrateIcons(btn);
  };
  btn.addEventListener('click', () => {
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      resetBtn();
      return;
    }
    const text = String(getTextFn?.() || '').trim();
    if (!text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR';
    u.rate = 1.02;
    u.onend = resetBtn;
    u.onerror = resetBtn;
    btn.setAttribute('aria-pressed', 'true');
    btn.innerHTML = '<i class="fas fa-stop" aria-hidden="true"></i> Parar';
    hydrateIcons(btn);
    window.speechSynthesis.speak(u);
  });
}

export function initPedagogyHub({
  setMode,
  selectAtlasChapter,
  openLab,
  getDocenteItems,
  getCurrentQuizItem,
  downloadBlob,
  showToast
} = {}) {
  // 1. Abas do Hub de Avaliação (Core default visível)
  const switchEvalTab = (tab) => {
    document.querySelectorAll('#eval-hub-tabs [data-eval-tab]').forEach((b) => {
      const active = b.dataset.evalTab === tab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    ['core', 'enem', 'cases', 'bncc', 'progress'].forEach((id) => {
      const el = $(`eval-tab-${id}`);
      if (el) el.hidden = id !== tab;
    });
    if (tab === 'progress') renderProgressDashboard();
  };
  document.querySelectorAll('#eval-hub-tabs [data-eval-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchEvalTab(btn.dataset.evalTab));
  });

  // 2. TTS no Quiz
  bindTtsButton($('beta-quiz-tts-btn'), () => {
    const item = getCurrentQuizItem?.();
    if (!item) return '';
    const optsTxt = (item.opts || []).map((o, i) => `Alternativa ${i + 1}: ${o}`).join('. ');
    return `${item.q}. ${optsTxt}`;
  }, '<i class="fas fa-volume-up" aria-hidden="true"></i> Ouvir');

  // 3. Exportação LMS (Moodle GIFT + Google Forms CSV)
  const gatherLmsQuestions = () => {
    const axis = $('docente-axis')?.value || 'mixed';
    const count = Math.max(1, Math.min(10, Number($('docente-count')?.value) || 4));
    const mcMatches = STATIC_QUIZ_BANK.filter(q => axis === 'mixed' || q.cat === axis).slice(0, count);
    if (mcMatches.length) return mcMatches;
    return getDocenteItems?.() || [];
  };
  $('docente-export-gift')?.addEventListener('click', () => {
    const qs = gatherLmsQuestions();
    const gift = formatMoodleGift(qs, { category: `ProteinSynthesis/${$('docente-axis')?.value || 'Genetica'}` });
    downloadBlob?.(new Blob([gift], { type: 'text/plain;charset=utf-8' }), 'questoes-moodle-gift.txt');
    showToast?.(`Exportado Moodle GIFT (${qs.length} questões).`);
  });
  $('docente-export-csv')?.addEventListener('click', () => {
    const qs = gatherLmsQuestions();
    const csv = formatGoogleFormsCsv(qs);
    downloadBlob?.(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'questoes-google-forms.csv');
    showToast?.(`Exportado Google Forms CSV (${qs.length} questões).`);
  });

  // 4. Simulado ENEM Cronometrado
  let mockExam = null;
  let mockIdx = 0;
  let mockAnswers = {};
  let mockTimerId = 0;
  let mockStartedAt = 0;
  let mockRemainingSec = 0;

  const formatMmSs = (sec) => {
    const s = Math.max(0, Math.round(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const stopMockTimer = () => {
    if (mockTimerId) {
      clearInterval(mockTimerId);
      mockTimerId = 0;
    }
  };

  const finishMockExam = () => {
    if (!mockExam) return;
    stopMockTimer();
    const elapsedSec = Math.max(1, Math.round((Date.now() - mockStartedAt) / 1000));
    const result = gradeEnemMockExam(mockExam, mockAnswers, elapsedSec);

    const history = safeJsonParse(getPref('proteinSynthesis.mockHistory', '[]'), []);
    history.unshift({
      date: new Date().toLocaleDateString('pt-BR'),
      score: result.score,
      total: result.total,
      pct: result.pct,
      avgSecPerQ: result.avgSecPerQ
    });
    if (history.length > 10) history.pop();
    setPref('proteinSynthesis.mockHistory', JSON.stringify(history));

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
        row.textContent = `${ax}: ${st.ok}/${st.tot} (${axPct}%)`;
        breakdown.appendChild(row);
      });
      resBox.append(h3, meta, breakdown);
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

    if ($('enem-q-meta')) $('enem-q-meta').textContent = `Questão ${q.num}/${mockExam.total} · ${q.cat} (${q.diff})`;
    if ($('enem-q-prompt')) $('enem-q-prompt').textContent = q.q;

    const optsHost = $('enem-q-options');
    if (optsHost) {
      optsHost.textContent = '';
      const letters = ['A', 'B', 'C', 'D'];
      q.opts.forEach((optText, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'eval-opt-btn';
        if (mockAnswers[mockIdx] === i) b.classList.add('active');
        b.textContent = `${letters[i] || i + 1}) ${optText}`;
        b.addEventListener('click', () => {
          mockAnswers[mockIdx] = i;
          renderMockQuestion();
        });
        optsHost.appendChild(b);
      });
    }
    if ($('enem-prev-btn')) $('enem-prev-btn').disabled = mockIdx === 0;
    if ($('enem-next-btn')) $('enem-next-btn').disabled = mockIdx >= mockExam.total - 1;
  };

  $('enem-start-btn')?.addEventListener('click', () => {
    stopMockTimer();
    const count = Number($('enem-count-select')?.value || 10);
    mockExam = buildEnemMockExam(STATIC_QUIZ_BANK, { count, seedOffset: Date.now() % STATIC_QUIZ_BANK.length });
    mockIdx = 0;
    mockAnswers = {};
    mockStartedAt = Date.now();
    mockRemainingSec = mockExam.durationSec;

    if ($('enem-timer-badge')) $('enem-timer-badge').textContent = formatMmSs(mockRemainingSec);
    if ($('enem-result-box')) $('enem-result-box').hidden = true;
    if ($('enem-stage')) $('enem-stage').hidden = false;
    renderMockQuestion();

    mockTimerId = setInterval(() => {
      mockRemainingSec--;
      if ($('enem-timer-badge')) $('enem-timer-badge').textContent = formatMmSs(mockRemainingSec);
      if (mockRemainingSec <= 0) finishMockExam();
    }, 1000);
  });
  $('enem-prev-btn')?.addEventListener('click', () => {
    if (mockIdx > 0) { mockIdx--; renderMockQuestion(); }
  });
  $('enem-next-btn')?.addEventListener('click', () => {
    if (mockExam && mockIdx < mockExam.total - 1) { mockIdx++; renderMockQuestion(); }
  });
  $('enem-finish-btn')?.addEventListener('click', finishMockExam);

  // 5. Casos Clínicos Multi-Etapa
  let activeCaseId = 'case_hbs';
  let activeCaseStep = 0;
  const renderClinicalCase = () => {
    activeCaseId = $('case-select')?.value || 'case_hbs';
    const c = CLINICAL_CASE_TRAILS[activeCaseId] || CLINICAL_CASE_TRAILS.case_hbs;
    const st = c.steps[activeCaseStep] || c.steps[0];
    if ($('case-summary-text')) $('case-summary-text').textContent = c.summary;

    const stepper = $('case-stepper-bar');
    if (stepper) {
      stepper.textContent = '';
      c.steps.forEach((s, idx) => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'beta-btn-mini';
        if (idx === activeCaseStep) pill.classList.add('active');
        pill.textContent = `Etapa ${idx + 1}`;
        pill.addEventListener('click', () => {
          activeCaseStep = idx;
          renderClinicalCase();
        });
        stepper.appendChild(pill);
      });
    }

    if ($('case-step-title')) $('case-step-title').textContent = st.stage;
    if ($('case-step-prompt')) $('case-step-prompt').textContent = st.prompt;
    if ($('case-step-feedback')) {
      $('case-step-feedback').hidden = true;
      $('case-step-feedback').textContent = '';
    }
    if ($('case-next-step-btn')) {
      $('case-next-step-btn').hidden = activeCaseStep >= c.steps.length - 1;
    }

    const optsHost = $('case-step-options');
    if (optsHost) {
      optsHost.textContent = '';
      st.opts.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'eval-opt-btn';
        btn.textContent = opt;
        btn.addEventListener('click', () => {
          const ev = evaluateClinicalCaseStep(c.id, activeCaseStep, i);
          optsHost.querySelectorAll('.eval-opt-btn').forEach(b => { b.disabled = true; b.classList.remove('is-right', 'is-wrong'); });
          btn.classList.add(ev.ok ? 'is-right' : 'is-wrong');
          if (!ev.ok) optsHost.querySelectorAll('.eval-opt-btn')[ev.correctIndex]?.classList.add('is-right');
          const fb = $('case-step-feedback');
          if (fb) {
            fb.hidden = false;
            fb.textContent = `${ev.ok ? 'Conduta correta!' : `Gabarito: ${ev.correctText}.`} — ${ev.rationale}`;
          }
          if (ev.ok && activeCaseStep === c.steps.length - 1) {
            const done = new Set(safeJsonParse(getPref('proteinSynthesis.casesCompleted', '[]'), []));
            done.add(c.id);
            setPref('proteinSynthesis.casesCompleted', JSON.stringify([...done]));
            showToast?.(`Caso concluído: ${c.title}!`);
          }
        });
        optsHost.appendChild(btn);
      });
    }
  };
  $('case-select')?.addEventListener('change', () => {
    activeCaseStep = 0;
    renderClinicalCase();
  });
  $('case-next-step-btn')?.addEventListener('click', () => {
    const c = CLINICAL_CASE_TRAILS[activeCaseId];
    if (c && activeCaseStep < c.steps.length - 1) {
      activeCaseStep++;
      renderClinicalCase();
    }
  });
  $('case-open-lab-btn')?.addEventListener('click', () => {
    const c = CLINICAL_CASE_TRAILS[activeCaseId];
    if (!c?.jump) return;
    setMode?.(c.jump.mode);
    if (c.jump.lab) openLab?.(c.jump.lab);
  });
  renderClinicalCase();

  // 6. Roteiros de Aula BNCC (50 min)
  const renderBnccPlan = () => {
    const id = $('bncc-plan-select')?.value || 'dogma_hbs';
    const plan = BNCC_LESSON_PLANS[id] || BNCC_LESSON_PLANS.dogma_hbs;
    if ($('bncc-codes-badge')) $('bncc-codes-badge').textContent = `${plan.bnccCodes.join(' · ')} (${plan.durationMin} min)`;
    if ($('bncc-plan-meta')) $('bncc-plan-meta').textContent = `${plan.level} — Objetivos: ${plan.objectives.join(' ')}`;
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
        tl.appendChild(card);
      });
    }
  };
  $('bncc-plan-select')?.addEventListener('change', renderBnccPlan);
  $('bncc-export-md')?.addEventListener('click', () => {
    const id = $('bncc-plan-select')?.value || 'dogma_hbs';
    const md = formatLessonPlanMarkdown(id);
    downloadBlob?.(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `roteiro-bncc-${id}.md`);
    showToast?.('Roteiro BNCC (Markdown) exportado.');
  });
  $('bncc-open-lab-btn')?.addEventListener('click', () => {
    const id = $('bncc-plan-select')?.value || 'dogma_hbs';
    const plan = BNCC_LESSON_PLANS[id];
    if (!plan?.deepLink) return;
    setMode?.(plan.deepLink.mode);
    if (plan.deepLink.lab) openLab?.(plan.deepLink.lab);
    if (plan.deepLink.ch && !plan.deepLink.lab) selectAtlasChapter?.(plan.deepLink.ch);
  });
  renderBnccPlan();

  // 7. Painel "Meu Progresso"
  const renderProgressDashboard = async () => {
    const [mastery, srsMap] = await Promise.all([loadMastery(), loadFlashcardsSrs()]);
    const mistakes = safeJsonParse(getPref('proteinSynthesis.quizMistakes', '[]'), []);
    const missionsArr = safeJsonParse(getPref('proteinSynthesis.missionsDone', '[]'), []);
    const casesCompleted = safeJsonParse(getPref('proteinSynthesis.casesCompleted', '[]'), []);
    const mockHistory = safeJsonParse(getPref('proteinSynthesis.mockHistory', '[]'), []);

    const sum = computeStudentProgressSummary({
      mastery,
      mistakes,
      missionsDone: Array.isArray(missionsArr) ? missionsArr.length : 0,
      totalMissions: 4,
      casesCompleted,
      totalCases: Object.keys(CLINICAL_CASE_TRAILS).length,
      mockHistory,
      srsMap
    });

    const kpiHost = $('progress-kpi-grid');
    if (kpiHost) {
      kpiHost.textContent = '';
      [
        ['Avanço Geral', `${sum.overallPct}%`],
        ['Acurácia Quiz', `${sum.quizAccuracyPct}% (${sum.quizOk}/${sum.quizTot})`],
        ['Atlas Vivo', `${sum.atlasSolved} / ${sum.atlasTotal} caps`],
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

    const detail = $('progress-axis-bars');
    if (detail) {
      detail.textContent = '';
      if (!sum.axisBreakdown.length) {
        const p = document.createElement('p');
        p.className = 'muted-text';
        p.textContent = 'Responda questões no Quiz ou Simulado ENEM para preencher a curva de maestria por eixo temático.';
        detail.appendChild(p);
      } else {
        sum.axisBreakdown.forEach((ax) => {
          const row = document.createElement('div');
          row.className = 'hw-bar-row mono';
          const lbl = document.createElement('span');
          lbl.textContent = ax.axis;
          const track = document.createElement('div');
          track.className = 'hw-bar-track';
          const fill = document.createElement('div');
          fill.className = 'hw-bar-exp';
          fill.style.width = `${ax.pct}%`;
          track.appendChild(fill);
          const pct = document.createElement('span');
          pct.textContent = `${ax.pct}% (${ax.ok}/${ax.tot})`;
          row.append(lbl, track, pct);
          detail.appendChild(row);
        });
      }
    }

    if ($('progress-footer-meta')) {
      $('progress-footer-meta').textContent =
        `Caderno de Erros pendentes: ${sum.mistakesPending} | Flashcards SRS revisados: ${sum.srsReviewed} (${sum.srsDue} para revisar hoje) | Simulados realizados: ${sum.mockCount} (Melhor: ${sum.mockBestPct}%)`;
    }
  };
  $('progress-refresh-btn')?.addEventListener('click', renderProgressDashboard);

  return {
    switchEvalTab,
    renderProgressDashboard
  };
}
