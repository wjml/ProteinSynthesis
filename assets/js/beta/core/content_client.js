/**
 * assets/js/beta/core/content_client.js
 * Adaptador frontend para o cofre de conteúdo no servidor (/api/v1/content/*)
 * com correção server-side e fallback transparente para o pacote offline autorizado do Admin.
 */

import { vaultFetch } from './session_client.js';
import { getLang } from './i18n.js';

let cachedCasesMap = null;
let cachedBncc = null;
let cachedOfflinePack = null;

if (typeof window !== 'undefined') {
  window.addEventListener('ps:lang-changed', () => {
    cachedCasesMap = null;
    cachedBncc = null;
    cachedOfflinePack = null;
  });
}

function langHeaders(extra = {}) {
  return { ...extra, 'X-PS-Lang': getLang() };
}

async function loadAdminOfflinePack() {
  if (cachedOfflinePack) return cachedOfflinePack;
  try {
    const res = await fetch(`/api/v1/offline/content-pack?lang=${encodeURIComponent(getLang())}`, { credentials: 'same-origin' });
    if (res.ok) {
      cachedOfflinePack = await res.json();
      return cachedOfflinePack;
    }
  } catch { /* offline without admin pack */ }
  return null;
}

export async function fetchQuizDeck({ cat = 'all', diff = 'all', chapter = '', limit = 15, cursor = 0 } = {}) {
  const qs = new URLSearchParams({
    cat: String(cat || 'all'),
    diff: String(diff || 'all'),
    limit: String(Math.max(1, Math.min(15, Number(limit) || 15))),
    cursor: String(Math.max(0, Number(cursor) || 0))
  });
  if (chapter) qs.set('chapter', String(chapter));
  try {
    const res = await vaultFetch(`/api/v1/content/quiz?${qs.toString()}`, { headers: langHeaders() });
    if (res.ok) {
      const data = await res.json();
      return {
        items: (data.items || []).map((it) => ({ ...it, fromVault: true })),
        total: Number(data.total) || (data.items || []).length,
        nextCursor: data.nextCursor ?? null
      };
    }
  } catch { /* fallback below */ }
  const pack = await loadAdminOfflinePack();
  if (pack?.quiz?.length) {
    return { items: pack.quiz.slice(0, limit), total: pack.quiz.length, nextCursor: null, fromOfflinePack: true };
  }
  return { items: [], total: 0, nextCursor: null };
}

export async function gradeQuizAnswer({ id, chosenText, chosenIndex, reviewToken } = {}) {
  const res = await vaultFetch('/api/v1/content/quiz/check', {
    method: 'POST',
    headers: langHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ id, chosenText, chosenIndex, ...(reviewToken ? { reviewToken } : {}) })
  });
  if (!res.ok) throw new Error('Falha ao corrigir questão no servidor.');
  return res.json();
}

export async function startEnemExamVault({ count = 10 } = {}) {
  const res = await vaultFetch('/api/v1/content/enem/start', {
    method: 'POST',
    headers: langHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ count, seedOffset: Date.now() % 168 })
  });
  if (!res.ok) throw new Error('Falha ao iniciar simulado ENEM.');
  const data = await res.json();
  return { ...data, fromVault: true };
}

export async function gradeEnemExamVault({ examId, answers, elapsedSec } = {}) {
  const res = await vaultFetch('/api/v1/content/enem/grade', {
    method: 'POST',
    headers: langHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ examId, answers, elapsedSec })
  });
  if (!res.ok) throw new Error('Falha ao corrigir simulado ENEM.');
  return res.json();
}

export async function fetchClinicalCasesVault() {
  if (cachedCasesMap) return cachedCasesMap;
  try {
    const res = await vaultFetch('/api/v1/content/cases', { headers: langHeaders() });
    if (res.ok) {
      const data = await res.json();
      const map = {};
      for (const c of (data.items || [])) map[c.id] = { ...c, fromVault: true };
      if (Object.keys(map).length) {
        cachedCasesMap = map;
        return cachedCasesMap;
      }
    }
  } catch { /* fallback below */ }
  const pack = await loadAdminOfflinePack();
  if (pack?.cases && Object.keys(pack.cases).length) {
    cachedCasesMap = pack.cases;
    return cachedCasesMap;
  }
  return null;
}

export async function gradeClinicalCaseVault({ caseId, stepIdx, chosenIdx } = {}) {
  const res = await vaultFetch('/api/v1/content/cases/check', {
    method: 'POST',
    headers: langHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ caseId, stepIdx, chosenIdx })
  });
  if (!res.ok) throw new Error('Falha ao corrigir etapa do caso clínico.');
  const data = await res.json();
  return {
    ok: Boolean(data.isCorrect),
    correctIndex: data.correctIdx,
    rationale: data.rationale || ''
  };
}

export async function fetchBnccCatalogVault() {
  if (cachedBncc) return cachedBncc;
  try {
    const res = await vaultFetch('/api/v1/content/bncc', { headers: langHeaders() });
    if (res.ok) {
      const data = await res.json();
      const plansMap = {};
      for (const p of (data.plans || [])) plansMap[p.id] = p;
      if (Object.keys(plansMap).length) {
        cachedBncc = { skills: data.skills || {}, plansMap };
        return cachedBncc;
      }
    }
  } catch { /* fallback below */ }
  const pack = await loadAdminOfflinePack();
  if (pack?.bnccPlans && Object.keys(pack.bnccPlans).length) {
    cachedBncc = { skills: pack.bnccSkills || {}, plansMap: pack.bnccPlans };
    return cachedBncc;
  }
  return null;
}

export async function exportLmsVault({ axis = 'mixed', count = 10, format = 'gift', seed = 0 } = {}) {
  const res = await vaultFetch('/api/v1/content/lms/export', {
    method: 'POST',
    headers: langHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ axis, count, format, seed })
  });
  if (!res.ok) throw new Error('Falha ao exportar pacote LMS.');
  return res.json();
}
