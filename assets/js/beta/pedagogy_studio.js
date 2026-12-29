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
import { ATLAS_CHAPTER_META } from './atlas_meta.js';
import { MISSION_CATALOG, MISSION_TOTAL } from './workbench/missions_engine.js';
import { getPref, setPref, loadMastery, mergeMastery, loadFlashcardsSrs, getJsonPrefArray } from './store.js';
import { hydrateIcons } from './icons.js';
import {
  formatMoodleGift,
  formatGoogleFormsCsv,
  BNCC_SKILL_DESCRIPTIONS,
  BNCC_LESSON_PLANS,
  formatLessonPlanMarkdown,
  CLINICAL_CASE_TRAILS,
  CASE_AXIS_MAP,
  evaluateClinicalCaseStep,
  computeStudentProgressSummary,
  formatStudentProgressMarkdown
} from './pedagogy_engines.js';
import { buildCaseEvidenceSvg, renderMasteryRadarSvg } from './pedagogy_visuals.js';

import { bindTtsButton, cancelAllTts } from './a11y_tts.js';
import { exportSvgAsPng } from './core/svg_export.js';
import { $ } from './core/dom_utils.js';
import {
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

  // 4. Simulado ENEM Cronometrado (carregado lazy em pedagogy_enem.js)
  let enemApi = null;
  let enemPromise = null;
  const ensureEnemMounted = () => {
    if (enemApi) return Promise.resolve(enemApi);
    enemPromise ||= import('./pedagogy_enem.js')
      .then(({ initEnemMockExam }) => (
        enemApi = initEnemMockExam({ axisLabelsPt: AXIS_LABELS_PT, setMode, selectAtlasChapter, showToast })
      ))
      .catch((err) => { enemPromise = null; throw err; });
    return enemPromise;
  };
  function stopMockTimer() { enemApi?.stopMockTimer?.(); }
  function startMockTimer() { ensureEnemMounted().then((api) => api?.startMockTimer?.()).catch(() => {}); }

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
          const caseAxis = CASE_AXIS_MAP[c.id] || 'molecular';
          mergeMastery({ axisStatsDelta: { [caseAxis]: { ok: ev.ok ? 1 : 0, tot: 1 } } }).catch(() => {});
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
        ['Atlas', `${atlasVisited.length}/${sum.atlasTotal} lidos · ${sum.atlasSolved}/${sum.atlasTotal} check-ups`],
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
      renderMasteryRadarSvg(radarHost, {
        axes: RADAR_AXES,
        axisBreakdown: sum.axisBreakdown,
        lastAxis: getPref('proteinSynthesis.lastUpdatedAxis', ''),
        onPickAxis: (axKey) => {
          document.querySelector('#eval-hub-tabs [data-eval-tab="core"]')?.click();
          const catSel = $('beta-quiz-cat');
          if (catSel && axKey) {
            catSel.value = axKey;
            catSel.dispatchEvent(new Event('change'));
          }
        }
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
