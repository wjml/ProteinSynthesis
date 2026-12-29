/**
 * assets/js/beta/store.js
 * Persistência local-first: localStorage (preferências) + IndexedDB (snapshots e caderno).
 */

const DB_NAME = 'proteinSynthesisBetaDB';
const DB_VERSION = 2;
const MASTERY_FALLBACK_KEY = 'proteinSynthesis.masteryV1';
const SRS_FALLBACK_KEY = 'proteinSynthesis.flashcardsSrsV1';
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      dbPromise = null;
      reject(new Error('IndexedDB indisponível'));
      return;
    }
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      dbPromise = null;
      reject(err);
      return;
    }
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB bloqueado por outra aba'));
    };
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('snapshots')) {
        db.createObjectStore('snapshots', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('notebook')) {
        db.createObjectStore('notebook', { keyPath: 'id', autoIncrement: true });
      }
      if (!db.objectStoreNames.contains('mastery')) {
        db.createObjectStore('mastery', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => { dbPromise = null; };
      db.onversionchange = () => {
        try { db.close(); } catch {}
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

export async function addRecord(storeName, record) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.onabort = () => reject(tx.error || new Error('Transação abortada'));
      tx.onerror = () => reject(tx.error);
      const req = tx.objectStore(storeName).add({ ...record, createdAt: Date.now() });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listRecords(storeName) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result || []).reverse());
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteRecord(storeName, id) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.onabort = () => reject(tx.error || new Error('Transação abortada'));
      tx.onerror = () => reject(tx.error);
      const req = tx.objectStore(storeName).delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

export function getPref(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v !== null ? v : fallback;
  } catch {
    return fallback;
  }
}

export function setPref(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Sem persistência disponível ou QuotaExceededError
    return false;
  }
}

export function getJsonPref(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function getJsonPrefArray(key, fallback = []) {
  const val = getJsonPref(key, fallback);
  return Array.isArray(val) ? val : fallback;
}

export async function saveMastery(profile) {
  const payload = { key: 'user', ...profile, updatedAt: Date.now() };
  setPref(MASTERY_FALLBACK_KEY, JSON.stringify(payload));
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('mastery', 'readwrite');
      const req = tx.objectStore('mastery').put(payload);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

export async function loadMastery() {
  try {
    const db = await openDb();
    const rec = await new Promise((resolve, reject) => {
      const tx = db.transaction('mastery', 'readonly');
      const req = tx.objectStore('mastery').get('user');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (rec) return rec;
  } catch {
    // Fallback localStorage
  }
  try {
    const raw = getPref(MASTERY_FALLBACK_KEY, '');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function saveFlashcardsSrs(srsMap) {
  const payload = { key: 'flashcardsSrs', cards: srsMap || {}, updatedAt: Date.now() };
  setPref(SRS_FALLBACK_KEY, JSON.stringify(payload));
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('mastery', 'readwrite');
      const req = tx.objectStore('mastery').put(payload);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

export async function loadFlashcardsSrs() {
  try {
    const db = await openDb();
    const rec = await new Promise((resolve, reject) => {
      const tx = db.transaction('mastery', 'readonly');
      const req = tx.objectStore('mastery').get('flashcardsSrs');
      req.onsuccess = () => resolve(req.result?.cards || null);
      req.onerror = () => reject(req.error);
    });
    if (rec && typeof rec === 'object') return rec;
  } catch {
    // Fallback localStorage
  }
  try {
    const raw = getPref(SRS_FALLBACK_KEY, '');
    return raw ? (JSON.parse(raw)?.cards || {}) : {};
  } catch {
    return {};
  }
}

/**
 * Mescla atômica serializada de maestria (Quiz + Simulado ENEM + Atlas) para evitar sobrescrita por stale closures/corridas.
 */
let masteryQueue = Promise.resolve();
export async function mergeMastery(delta = {}) {
  const run = async () => {
    const { bestScore, axisStatsDelta, axisStats, atlasSolved } = delta || {};
    const existing = (await loadMastery()) || {};
    const mergedStats = {};
    if (existing.axisStats && typeof existing.axisStats === 'object') {
      Object.entries(existing.axisStats).forEach(([k, v]) => {
        mergedStats[k] = { ok: Number(v?.ok) || 0, tot: Number(v?.tot) || 0 };
      });
    }
    if (axisStats && typeof axisStats === 'object') {
      Object.entries(axisStats).forEach(([k, v]) => {
        const prev = mergedStats[k] || { ok: 0, tot: 0 };
        mergedStats[k] = {
          ok: Math.max(prev.ok, Number(v?.ok) || 0),
          tot: Math.max(prev.tot, Number(v?.tot) || 0)
        };
      });
    }
    if (axisStatsDelta && typeof axisStatsDelta === 'object') {
      Object.entries(axisStatsDelta).forEach(([k, d]) => {
        const prev = mergedStats[k] || { ok: 0, tot: 0 };
        mergedStats[k] = {
          ok: prev.ok + (Number(d?.ok) || 0),
          tot: prev.tot + (Number(d?.tot) || 0)
        };
      });
    }
    const solvedUnion = new Set([
      ...(Array.isArray(existing.atlasSolved) ? existing.atlasSolved : []),
      ...(Array.isArray(atlasSolved) ? atlasSolved : [])
    ]);
    const merged = {
      bestScore: Math.max(Number(existing.bestScore) || 0, Number(bestScore) || 0),
      axisStats: mergedStats,
      atlasSolved: [...solvedUnion]
    };
    await saveMastery(merged);
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('ps:progress-updated', { detail: merged }));
    }
    return merged;
  };
  const next = masteryQueue.then(run, run);
  masteryQueue = next.catch(() => {});
  return next;
}

export function notifyProgressCleared() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent('ps:progress-cleared'));
  }
}
