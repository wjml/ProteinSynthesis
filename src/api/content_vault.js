/**
 * src/api/content_vault.js
 * Cofre de conteúdo pedagógico no servidor (Quiz 168 questões, 6 Casos Clínicos,
 * 7 Roteiros BNCC, Simulado ENEM e Exportação LMS) com paginação limitada,
 * embaralhamento determinístico por sessão e correção exclusivamente server-side.
 */

import crypto from 'node:crypto';
import { STATIC_QUIZ_BANK_CORE } from '../../assets/js/beta/quiz_bank_static_core.js';
import { STATIC_QUIZ_BANK_CLINICAL } from '../../assets/js/beta/quiz_bank_static_clinical.js';
import {
  CLINICAL_CASE_TRAILS,
  BNCC_LESSON_PLANS,
  BNCC_SKILL_DESCRIPTIONS,
  buildEnemMockExam,
  gradeEnemMockExam,
  formatMoodleGift,
  formatGoogleFormsCsv
} from '../../assets/js/beta/pedagogy_engines.js';

const MAX_QUIZ_PAGE_SIZE = 15;
const MAX_ACTIVE_EXAMS = 500;
const EXAM_TTL_MS = 3 * 3600_000;
const MAX_DEALT_SESSIONS = 2_000;
const DEALT_SESSION_TTL_MS = 30 * 60_000;
const activeEnemExams = new Map();
const sessionDealtQuestions = new Map();

function recordDealtQuestions(sid = '', ids = []) {
  const key = String(sid || '').trim();
  if (!key || !Array.isArray(ids) || !ids.length) return;
  const now = Date.now();
  let rec = sessionDealtQuestions.get(key);
  if (!rec || now - rec.updatedAt > DEALT_SESSION_TTL_MS) {
    if (!rec && sessionDealtQuestions.size >= MAX_DEALT_SESSIONS) {
      const oldest = sessionDealtQuestions.keys().next().value;
      if (oldest !== undefined) sessionDealtQuestions.delete(oldest);
    }
    rec = { ids: new Set(), updatedAt: now };
    sessionDealtQuestions.set(key, rec);
  }
  rec.updatedAt = now;
  for (const id of ids) rec.ids.add(String(id));
}

export function wasQuestionDealtToSession(sid = '', id = '') {
  const key = String(sid || '').trim();
  const qid = String(id || '').trim();
  if (!key || !qid) return false;
  const rec = sessionDealtQuestions.get(key);
  if (!rec) return false;
  if (Date.now() - rec.updatedAt > DEALT_SESSION_TTL_MS) {
    sessionDealtQuestions.delete(key);
    return false;
  }
  return rec.ids.has(qid);
}

export function issueQuizReviewToken(secret = '', id = '') {
  const qid = String(id || '').trim();
  if (!qid) return '';
  return crypto.createHmac('sha256', String(secret || '')).update(`review|${qid}`).digest('base64url').slice(0, 24);
}

export function verifyQuizReviewToken(secret = '', id = '', token = '') {
  const t = String(token || '').trim();
  if (!t || !id) return false;
  const expected = issueQuizReviewToken(secret, id);
  const a = Buffer.from(t, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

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

const CHAPTER_MATCHERS = {
  dogma: (it) => it.cat === 'molecular' && /dogma|transcriç|traduç|ribossom|polimerase/i.test(`${it.q} ${it.exp}`),
  dna: (it) => it.cat === 'molecular' && /Chargaff|antiparalel|desoxirribose|purin|pirimidin|Okazaki|helicase|dupla[- ]hélice|Tm|replic/i.test(`${it.q} ${it.exp}`),
  rna: (it) => it.cat === 'molecular' && /splicing|lariat|íntron|éxon|spliceossomo|Cap 5'|poli-A|pré-mRNA/i.test(`${it.q} ${it.exp}`),
  codons: (it) => it.cat === 'molecular' && /wobble|degener|códon|anticódon|trinca|AUG|mitocondrial/i.test(`${it.q} ${it.exp}`),
  diseases: (it) => it.cat === 'molecular' && /falciforme|HbS|talassemia|fibrose|CFTR|ΔF508|missense|nonsense|frameshift/i.test(`${it.q} ${it.exp}`),
  crispr: (it) => it.cat === 'crispr',
  mendel: (it) => it.cat === 'mendel',
  popgen: (it) => it.cat === 'popgen',
  cytogen: (it) => it.cat === 'pedigree' || it.cat === 'karyotype',
  regulation: (it) => it.cat === 'regulation',
  clinical: (it) => it.cat === 'clinical'
};

function buildShuffledOpts(item, seed = '') {
  const raw = [item.correct, ...item.distractors].slice(0, 4);
  return deterministicShuffle(raw, `${item.id}|${String(seed || '')}`);
}

export function queryQuizPage({ cat = 'all', diff = 'all', chapter = '', limit = 10, cursor = 0, seed = '' } = {}) {
  const cleanCat = String(cat || 'all').trim().toLowerCase();
  const cleanDiff = String(diff || 'all').trim().toLowerCase();
  const cleanCh = String(chapter || '').trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(MAX_QUIZ_PAGE_SIZE, Number.parseInt(String(limit), 10) || 10));
  const safeCursor = Math.max(0, Number.parseInt(String(cursor), 10) || 0);

  const filterByDiff = (list) => {
    if (cleanDiff === 'all') return list;
    return list.filter((item) => {
      if (cleanDiff === 'em') return item.diff === 'facil' || item.diff === 'medio';
      return item.diff.toLowerCase() === cleanDiff;
    });
  };

  let baseList = QUIZ_LIST;
  if (cleanCh && CHAPTER_MATCHERS[cleanCh]) {
    const chList = QUIZ_LIST.filter(CHAPTER_MATCHERS[cleanCh]);
    if (chList.length) baseList = chList;
  } else if (cleanCat !== 'all') {
    baseList = QUIZ_LIST.filter((item) => (cleanCat === 'enem' ? item.enem : item.cat.toLowerCase() === cleanCat));
  }

  let filtered = filterByDiff(baseList);
  if (!filtered.length && cleanDiff !== 'all') filtered = baseList;

  const slice = filtered.slice(safeCursor, safeCursor + safeLimit);
  const nextCursor = safeCursor + slice.length < filtered.length ? safeCursor + slice.length : null;
  if (seed) recordDealtQuestions(seed, slice.map((it) => it.id));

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

export function startEnemExam({ count = 10, seedOffset = 0, sid = '' } = {}) {
  const safeCount = Math.max(4, Math.min(30, Number.parseInt(String(count), 10) || 10));
  const safeOffset = Number.isFinite(Number(seedOffset)) ? Math.abs(Math.trunc(Number(seedOffset))) : Math.floor(Math.random() * RAW_QUIZ.length);
  const exam = buildEnemMockExam(RAW_QUIZ, { count: safeCount, seedOffset: safeOffset % RAW_QUIZ.length });
  const examId = `ex_${crypto.randomBytes(10).toString('hex')}`;

  const now = Date.now();
  if (activeEnemExams.size >= MAX_ACTIVE_EXAMS) {
    for (const [k, rec] of activeEnemExams.entries()) {
      if (now - rec.createdAt > EXAM_TTL_MS || activeEnemExams.size >= MAX_ACTIVE_EXAMS) {
        activeEnemExams.delete(k);
        if (activeEnemExams.size < MAX_ACTIVE_EXAMS) break;
      }
    }
  }
  activeEnemExams.set(examId, { examId, sid: String(sid || ''), exam, createdAt: now });

  return {
    examId,
    total: exam.total,
    durationSec: exam.durationSec,
    questions: exam.questions.map((q, idx) => ({
      idx,
      cat: q.cat,
      diff: q.diff,
      q: q.q,
      opts: q.opts
    }))
  };
}

export function gradeEnemExam({ examId = '', answers = {}, elapsedSec = 1, sid = '' } = {}) {
  const rec = activeEnemExams.get(String(examId || '').trim());
  if (!rec) return null;
  if (rec.sid && sid && rec.sid !== sid) return null;
  activeEnemExams.delete(rec.examId);
  const graded = gradeEnemMockExam(rec.exam, answers || {}, Math.max(1, Number(elapsedSec) || 1));
  return {
    ...graded,
    review: rec.exam.questions.map((q, idx) => ({
      idx,
      cat: q.cat,
      diff: q.diff,
      q: q.q,
      opts: q.opts,
      ans: q.ans,
      exp: q.exp || ''
    }))
  };
}

export function exportLmsPack({ axis = 'mixed', count = 10, format = 'gift', seed = 0 } = {}) {
  const safeAxis = String(axis || 'mixed').trim().toLowerCase();
  const safeCount = Math.max(1, Math.min(50, Number.parseInt(String(count), 10) || 10));
  const safeFormat = String(format || 'gift').trim().toLowerCase() === 'csv' ? 'csv' : 'gift';
  const offset = Math.max(0, Number.parseInt(String(seed), 10) || 0) * 3;

  let picked = [];
  if (safeAxis !== 'mixed') {
    const pool = RAW_QUIZ.filter((q) => q.cat === safeAxis);
    if (pool.length) {
      const start = offset % pool.length;
      picked = [...pool.slice(start), ...pool.slice(0, start)].slice(0, safeCount);
    }
  } else {
    const cats = [...new Set(RAW_QUIZ.map((q) => q.cat))];
    for (let round = 0; picked.length < safeCount && round < 20; round++) {
      for (const c of cats) {
        if (picked.length >= safeCount) break;
        const pool = RAW_QUIZ.filter((q) => q.cat === c);
        if (pool.length) {
          const item = pool[(round + Math.floor(offset / 3)) % pool.length];
          if (item && !picked.includes(item)) picked.push(item);
        }
      }
    }
  }

  const content = safeFormat === 'csv'
    ? formatGoogleFormsCsv(picked)
    : formatMoodleGift(picked, { category: `ProteinSynthesis/${safeAxis}` });
  return { format: safeFormat, count: picked.length, content };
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

export function getAdminOfflineContentPack() {
  return {
    quiz: RAW_QUIZ,
    cases: CLINICAL_CASE_TRAILS,
    bnccSkills: BNCC_SKILL_DESCRIPTIONS,
    bnccPlans: BNCC_LESSON_PLANS
  };
}
