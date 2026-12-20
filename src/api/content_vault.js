/**
 * src/api/content_vault.js
 * Cofre de conteúdo pedagógico no servidor (Quiz 168 questões, 6 Casos Clínicos e 7 Roteiros BNCC)
 * com paginação limitada (anti-scraping), embaralhamento determinístico por sessão
 * e correção exclusivamente server-side (nunca expõe gabaritos nas listagens).
 */

import { STATIC_QUIZ_BANK_CORE } from '../../assets/js/beta/quiz_bank_static_core.js';
import { STATIC_QUIZ_BANK_CLINICAL } from '../../assets/js/beta/quiz_bank_static_clinical.js';
import {
  CLINICAL_CASE_TRAILS,
  BNCC_LESSON_PLANS,
  BNCC_SKILL_DESCRIPTIONS
} from '../../assets/js/beta/pedagogy_engines.js';

const MAX_QUIZ_PAGE_SIZE = 15;

function fnv1a(str = '') {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function deterministicShuffle(arr, seedKey) {
  const out = [...arr];
  let s = fnv1a(seedKey);
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const RAW_QUIZ = [...STATIC_QUIZ_BANK_CORE, ...STATIC_QUIZ_BANK_CLINICAL];
const QUIZ_LIST = RAW_QUIZ.map((item, idx) => ({
  id: `q_${String(idx + 1).padStart(3, '0')}`,
  cat: item.cat || 'molecular',
  diff: item.diff || 'medio',
  enem: Boolean(item.enem || item.cat === 'enem' || item.diff === 'enem'),
  q: String(item.q || ''),
  correct: String(item.correct || ''),
  distractors: Array.isArray(item.distractors) ? item.distractors.map(String) : [],
  hint: String(item.hint || ''),
  exp: String(item.exp || ''),
  visualSpec: item.visualSpec || null
}));
const QUIZ_BY_ID = new Map(QUIZ_LIST.map((item) => [item.id, item]));

function buildShuffledOpts(item, seed = '') {
  const raw = [item.correct, ...item.distractors].slice(0, 4);
  return deterministicShuffle(raw, `${item.id}|${String(seed || '')}`);
}

export function queryQuizPage({ cat = 'all', diff = 'all', limit = 10, cursor = 0, seed = '' } = {}) {
  const cleanCat = String(cat || 'all').trim().toLowerCase();
  const cleanDiff = String(diff || 'all').trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(MAX_QUIZ_PAGE_SIZE, Number.parseInt(String(limit), 10) || 10));
  const safeCursor = Math.max(0, Number.parseInt(String(cursor), 10) || 0);

  const filtered = QUIZ_LIST.filter((item) => {
    if (cleanCat !== 'all') {
      if (cleanCat === 'enem') {
        if (!item.enem) return false;
      } else if (item.cat.toLowerCase() !== cleanCat) {
        return false;
      }
    }
    if (cleanDiff !== 'all') {
      if (cleanDiff === 'em') {
        if (item.diff !== 'facil' && item.diff !== 'medio') return false;
      } else if (item.diff.toLowerCase() !== cleanDiff) {
        return false;
      }
    }
    return true;
  });

  const slice = filtered.slice(safeCursor, safeCursor + safeLimit);
  const nextCursor = safeCursor + slice.length < filtered.length ? safeCursor + slice.length : null;

  return {
    items: slice.map((item) => ({
      id: item.id,
      cat: item.cat,
      diff: item.diff,
      q: item.q,
      opts: buildShuffledOpts(item, seed),
      hint: item.hint,
      ...(item.visualSpec ? { visualSpec: item.visualSpec } : {})
    })),
    total: filtered.length,
    limit: safeLimit,
    cursor: safeCursor,
    nextCursor
  };
}

export function checkQuizAnswer({ id, chosenText, chosenIndex, seed = '' } = {}) {
  const item = QUIZ_BY_ID.get(String(id || '').trim());
  if (!item) return null;

  let resolvedChoice = '';
  if (typeof chosenText === 'string' && chosenText.length > 0) {
    resolvedChoice = chosenText;
  } else if (Number.isInteger(chosenIndex)) {
    const opts = buildShuffledOpts(item, seed);
    resolvedChoice = opts[chosenIndex] ?? '';
  }

  return {
    id: item.id,
    isCorrect: resolvedChoice === item.correct,
    correctText: item.correct,
    explanation: item.exp,
    hint: item.hint
  };
}

export function listClinicalCases() {
  return Object.values(CLINICAL_CASE_TRAILS).map((c) => ({
    id: c.id,
    title: c.title,
    atlasCh: c.atlasCh,
    summary: c.summary,
    evidence: c.evidence,
    jump: c.jump,
    steps: (c.steps || []).map((s, idx) => ({
      stepIdx: idx,
      stage: s.stage,
      prompt: s.prompt,
      opts: [...(s.opts || [])]
    }))
  }));
}

export function checkClinicalCaseStep({ caseId, stepIdx, chosenIdx } = {}) {
  const trail = CLINICAL_CASE_TRAILS[String(caseId || '').trim()];
  if (!trail) return null;
  const idx = Number.parseInt(String(stepIdx), 10);
  if (!Number.isInteger(idx) || idx < 0 || idx >= (trail.steps || []).length) return null;
  const step = trail.steps[idx];
  const chosen = Number.parseInt(String(chosenIdx), 10);
  return {
    caseId: trail.id,
    stepIdx: idx,
    isCorrect: Number.isInteger(chosen) && chosen === step.ans,
    correctIdx: step.ans,
    rationale: step.rationale
  };
}

export function getBnccCatalog({ id = '' } = {}) {
  const cleanId = String(id || '').trim();
  const plans = cleanId
    ? (BNCC_LESSON_PLANS[cleanId] ? [BNCC_LESSON_PLANS[cleanId]] : [])
    : Object.values(BNCC_LESSON_PLANS);
  return {
    skills: BNCC_SKILL_DESCRIPTIONS,
    plans
  };
}
