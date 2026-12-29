/**
 * assets/js/beta/pedagogy_enem.js
 * Subsistema lazy do Simulado ENEM Cronometrado (Padrão / +50% AEE / Sem Cronômetro + Revisão + Erros/Maestria).
 */

import { STATIC_QUIZ_BANK, buildVisualRendererFromSpec } from './quiz_bank.js';
import { getPref, setPref, mergeMastery, getJsonPrefArray } from './store.js';
import { ATLAS_CHAPTER_META } from './atlas_meta.js';
import { resolveAtlasChapterForQuestion } from './evaluation_studio.js';
import { buildEnemMockExam, gradeEnemMockExam } from './pedagogy_engines.js';
import { bindTtsButton, cancelAllTts } from './a11y_tts.js';
import { $ } from './core/dom_utils.js';
import { startEnemExamVault, gradeEnemExamVault } from './core/content_client.js';

export function initEnemMockExam({ axisLabelsPt, setMode, selectAtlasChapter, showToast }) {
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

    try {
      const mistakes = getJsonPrefArray('proteinSynthesis.quizMistakes', []);
      const axisStatsDelta = {};
      mockExam.questions.forEach((q, idx) => {
        axisStatsDelta[q.cat] = axisStatsDelta[q.cat] || { ok: 0, tot: 0 };
        axisStatsDelta[q.cat].tot++;
        const ok = mockAnswers[idx] !== undefined && Number(mockAnswers[idx]) === q.ans;
        if (ok) {
          axisStatsDelta[q.cat].ok++;
        } else if (!mistakes.some((m) => m.q === q.q)) {
          mistakes.push({
            id: q.id || '',
            fromVault: Boolean(q.fromVault),
            cat: q.cat,
            diff: q.diff,
            box: 1,
            q: q.q,
            correct: q.opts[q.ans],
            distractors: q.opts.filter((_o, i2) => i2 !== q.ans),
            hint: q.hint || '',
            visualSpec: q.visualSpec || null,
            exp: q.exp || ''
          });
          if (mistakes.length > 30) mistakes.shift();
        }
      });
      setPref('proteinSynthesis.quizMistakes', JSON.stringify(mistakes));
      await mergeMastery({ bestScore: result.score, axisStatsDelta });
    } catch { /* noop */ }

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
        row.textContent = `${axisLabelsPt[ax] || ax}: ${st.ok}/${st.tot} (${axPct}%)`;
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

    if ($('enem-q-meta')) $('enem-q-meta').textContent = `Questão ${q.num}/${mockExam.total} · ${axisLabelsPt[q.cat] || q.cat} (${q.diff})`;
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
    const layer = document.body?.getAttribute('data-layer') || 'intermediate';
    try {
      mockExam = await startEnemExamVault({ count });
    } catch {
      if (!STATIC_QUIZ_BANK.length) {
        showToast?.('Não foi possível iniciar o simulado ENEM.');
        return;
      }
      mockExam = buildEnemMockExam(STATIC_QUIZ_BANK, { count, layer, seedOffset: Date.now() % STATIC_QUIZ_BANK.length });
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

  return { startMockTimer, stopMockTimer };
}
