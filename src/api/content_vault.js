/**
 * src/api/content_vault.js
 * Cofre de conteúdo pedagógico no servidor (Quiz 168 questões, 6 Casos Clínicos,
 * 7 Roteiros BNCC, Simulado ENEM e Exportação LMS) com paginação limitada,
 * embaralhamento determinístico por sessão e correção exclusivamente server-side.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATIC_QUIZ_BANK_CORE } from '../../assets/js/beta/quiz_bank_static_core.js';

const __vaultDir = path.dirname(fileURLToPath(import.meta.url));
const VAULT_I18N_ROOT = path.resolve(__vaultDir, '..', 'i18n');
const SUPPORTED_VAULT_LANGS = new Set(['pt-BR', 'en', 'es', 'fr', 'it', 'de', 'ru', 'ar', 'hi', 'ja', 'zh-CN', 'ko']);
const vaultLocaleCache = new Map();

export function normalizeVaultLang(raw = 'pt-BR') {
  const s = String(raw || 'pt-BR').trim();
  if (SUPPORTED_VAULT_LANGS.has(s)) return s;
  const low = s.toLowerCase();
  if (low === 'zh' || low === 'zh-hans' || low === 'zh-cn') return 'zh-CN';
  if (low.startsWith('pt')) return 'pt-BR';
  const base = low.split('-')[0];
  return SUPPORTED_VAULT_LANGS.has(base) ? base : 'pt-BR';
}

export function loadVaultLocale(lang = 'pt-BR') {
  const code = normalizeVaultLang(lang);
  if (code === 'pt-BR') return null;
  if (vaultLocaleCache.has(code)) return vaultLocaleCache.get(code);
  const filePath = path.join(VAULT_I18N_ROOT, code, 'vault.json');
  let parsed = null;
  try {
    if (fs.existsSync(filePath)) {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    parsed = null;
  }
  vaultLocaleCache.set(code, parsed);
  return parsed;
}

export function clearVaultLocaleCache() {
  vaultLocaleCache.clear();
}

function projectQuizItem(item, loc) {
  const qLoc = loc?.quiz?.[item.id];
  if (!qLoc) return item;
  return {
    ...item,
    q: qLoc.q || item.q,
    correct: qLoc.correct || item.correct,
    distractors: Array.isArray(qLoc.distractors) && qLoc.distractors.length ? qLoc.distractors : item.distractors,
    hint: qLoc.hint || item.hint,
    exp: qLoc.exp || item.exp
  };
}

function projectCaseTrail(c, loc) {
  const cLoc = loc?.cases?.[c.id];
  if (!cLoc) return c;
  return {
    ...c,
    title: cLoc.title || c.title,
    summary: cLoc.summary || c.summary,
    evidence: cLoc.evidence ? { ...c.evidence, ...cLoc.evidence } : c.evidence,
    steps: (c.steps || []).map((s, idx) => {
      const sLoc = cLoc.steps?.[idx];
      return sLoc
        ? { ...s, stage: sLoc.stage || s.stage, prompt: sLoc.prompt || s.prompt, opts: sLoc.opts || s.opts, rationale: sLoc.rationale || s.rationale }
        : s;
    })
  };
}

function projectBnccPlan(p, loc) {
  const pLoc = loc?.bnccPlans?.[p.id];
  if (!pLoc) return p;
  return {
    ...p,
    title: pLoc.title || p.title,
    level: pLoc.level || p.level,
    objectives: Array.isArray(pLoc.objectives) ? pLoc.objectives : p.objectives,
    timeline: (p.timeline || []).map((st, idx) => {
      const sLoc = pLoc.timeline?.[idx];
      return sLoc ? { ...st, stage: sLoc.stage || st.stage, action: sLoc.action || st.action } : st;
    })
  };
}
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

export function issueQuizReviewToken(secret = '', id = '', sid = '', ttlSec = 1800, nowMs = Date.now()) {
  const qid = String(id || '').trim();
  if (!qid) return '';
  const exp = Math.floor(nowMs / 1000) + Math.max(60, Math.min(86_400, Number(ttlSec) || 1800));
  const sig = crypto
    .createHmac('sha256', String(secret || ''))
    .update(`review|${qid}|${String(sid || '')}|${exp}`)
    .digest('base64url')
    .slice(0, 24);
  return `${exp}.${sig}`;
}

export function verifyQuizReviewToken(secret = '', id = '', token = '', sid = '', nowMs = Date.now()) {
  const t = String(token || '').trim();
  const qid = String(id || '').trim();
  if (!t || !qid) return false;
  const parts = t.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const exp = Number.parseInt(parts[0], 10);
  if (!Number.isFinite(exp) || exp <= Math.floor(nowMs / 1000)) return false;
  const expectedSig = crypto
    .createHmac('sha256', String(secret || ''))
    .update(`review|${qid}|${String(sid || '')}|${exp}`)
    .digest('base64url')
    .slice(0, 24);
  const a = Buffer.from(parts[1], 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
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

export function queryQuizPage({ cat = 'all', diff = 'all', chapter = '', limit = 10, cursor = 0, seed = '', lang = 'pt-BR' } = {}) {
  const cleanCat = String(cat || 'all').trim().toLowerCase();
  const cleanDiff = String(diff || 'all').trim().toLowerCase();
  const cleanCh = String(chapter || '').trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(MAX_QUIZ_PAGE_SIZE, Number.parseInt(String(limit), 10) || 10));
  const safeCursor = Math.max(0, Number.parseInt(String(cursor), 10) || 0);
  const loc = loadVaultLocale(lang);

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
    items: slice.map((rawItem) => {
      const item = projectQuizItem(rawItem, loc);
      return {
        id: item.id,
        cat: item.cat,
        diff: item.diff,
        q: item.q,
        opts: buildShuffledOpts(item, seed),
        hint: item.hint,
        ...(item.visualSpec ? { visualSpec: item.visualSpec } : {})
      };
    }),
    total: filtered.length,
    limit: safeLimit,
    cursor: safeCursor,
    nextCursor
  };
}

export function checkQuizAnswer({ id, chosenText, chosenIndex, seed = '', lang = 'pt-BR' } = {}) {
  const rawItem = QUIZ_BY_ID.get(String(id || '').trim());
  if (!rawItem) return null;
  const item = projectQuizItem(rawItem, loadVaultLocale(lang));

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

export function startEnemExam({ count = 10, seedOffset = 0, sid = '', lang = 'pt-BR' } = {}) {
  const safeCount = Math.max(4, Math.min(30, Number.parseInt(String(count), 10) || 10));
  const safeOffset = Number.isFinite(Number(seedOffset)) ? Math.abs(Math.trunc(Number(seedOffset))) : Math.floor(Math.random() * RAW_QUIZ.length);
  const loc = loadVaultLocale(lang);
  const localizedBank = loc ? QUIZ_LIST.map((it) => projectQuizItem(it, loc)) : RAW_QUIZ;
  const exam = buildEnemMockExam(localizedBank, { count: safeCount, seedOffset: safeOffset % localizedBank.length });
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

export function gradeEnemExam({ examId = '', answers = {}, elapsedSec = 1, sid = '', nowMs = Date.now() } = {}) {
  const rec = activeEnemExams.get(String(examId || '').trim());
  if (!rec) return null;
  if (nowMs - rec.createdAt > EXAM_TTL_MS) {
    activeEnemExams.delete(rec.examId);
    return null;
  }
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

export function exportLmsPack({ axis = 'mixed', count = 10, format = 'gift', seed = 0, lang = 'pt-BR', maxCount = 50 } = {}) {
  const safeAxis = String(axis || 'mixed').trim().toLowerCase();
  const cap = Math.max(1, Math.min(50, Number.parseInt(String(maxCount), 10) || 50));
  const safeCount = Math.max(1, Math.min(cap, Number.parseInt(String(count), 10) || 10));
  const safeFormat = String(format || 'gift').trim().toLowerCase() === 'csv' ? 'csv' : 'gift';
  const offset = Math.max(0, Number.parseInt(String(seed), 10) || 0) * 3;
  const loc = loadVaultLocale(lang);
  const poolSource = loc ? QUIZ_LIST.map((it) => projectQuizItem(it, loc)) : RAW_QUIZ;

  let picked = [];
  if (safeAxis !== 'mixed') {
    const pool = poolSource.filter((q) => q.cat === safeAxis);
    if (pool.length) {
      const start = offset % pool.length;
      picked = [...pool.slice(start), ...pool.slice(0, start)].slice(0, safeCount);
    }
  } else {
    const cats = [...new Set(poolSource.map((q) => q.cat))];
    for (let round = 0; picked.length < safeCount && round < 20; round++) {
      for (const c of cats) {
        if (picked.length >= safeCount) break;
        const pool = poolSource.filter((q) => q.cat === c);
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

export function listClinicalCases({ lang = 'pt-BR' } = {}) {
  const loc = loadVaultLocale(lang);
  return Object.values(CLINICAL_CASE_TRAILS).map((rawC) => {
    const c = projectCaseTrail(rawC, loc);
    return {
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
    };
  });
}

export function checkClinicalCaseStep({ caseId, stepIdx, chosenIdx, lang = 'pt-BR' } = {}) {
  const rawTrail = CLINICAL_CASE_TRAILS[String(caseId || '').trim()];
  if (!rawTrail) return null;
  const trail = projectCaseTrail(rawTrail, loadVaultLocale(lang));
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

export function getBnccCatalog({ id = '', lang = 'pt-BR' } = {}) {
  const cleanId = String(id || '').trim();
  const loc = loadVaultLocale(lang);
  const rawPlans = cleanId
    ? (BNCC_LESSON_PLANS[cleanId] ? [BNCC_LESSON_PLANS[cleanId]] : [])
    : Object.values(BNCC_LESSON_PLANS);
  return {
    skills: loc?.bnccSkills ? { ...BNCC_SKILL_DESCRIPTIONS, ...loc.bnccSkills } : BNCC_SKILL_DESCRIPTIONS,
    plans: rawPlans.map((p) => projectBnccPlan(p, loc))
  };
}

export function getAdminOfflineContentPack({ lang = 'pt-BR' } = {}) {
  const loc = loadVaultLocale(lang);
  if (!loc) {
    return {
      quiz: RAW_QUIZ,
      cases: CLINICAL_CASE_TRAILS,
      bnccSkills: BNCC_SKILL_DESCRIPTIONS,
      bnccPlans: BNCC_LESSON_PLANS
    };
  }
  const cases = {};
  for (const [k, c] of Object.entries(CLINICAL_CASE_TRAILS)) cases[k] = projectCaseTrail(c, loc);
  const bnccPlans = {};
  for (const [k, p] of Object.entries(BNCC_LESSON_PLANS)) bnccPlans[k] = projectBnccPlan(p, loc);
  return {
    quiz: QUIZ_LIST.map((it) => projectQuizItem(it, loc)),
    cases,
    bnccSkills: loc.bnccSkills ? { ...BNCC_SKILL_DESCRIPTIONS, ...loc.bnccSkills } : BNCC_SKILL_DESCRIPTIONS,
    bnccPlans
  };
}
