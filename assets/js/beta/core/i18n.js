/**
 * assets/js/beta/core/i18n.js
 * Motor leve de internacionalização (12 idiomas), persistência, RTL e lazy-load de namespaces.
 */

export const SUPPORTED_LANGS = Object.freeze([
  { code: 'pt-BR', short: 'PT', nativeName: 'Português (BR)', dir: 'ltr', ttsLang: 'pt-BR', locale: 'pt-BR' },
  { code: 'en', short: 'EN', nativeName: 'English', dir: 'ltr', ttsLang: 'en-US', locale: 'en-US' },
  { code: 'es', short: 'ES', nativeName: 'Español', dir: 'ltr', ttsLang: 'es-ES', locale: 'es-ES' },
  { code: 'fr', short: 'FR', nativeName: 'Français', dir: 'ltr', ttsLang: 'fr-FR', locale: 'fr-FR' },
  { code: 'it', short: 'IT', nativeName: 'Italiano', dir: 'ltr', ttsLang: 'it-IT', locale: 'it-IT' },
  { code: 'de', short: 'DE', nativeName: 'Deutsch', dir: 'ltr', ttsLang: 'de-DE', locale: 'de-DE' },
  { code: 'ru', short: 'RU', nativeName: 'Русский', dir: 'ltr', ttsLang: 'ru-RU', locale: 'ru-RU' },
  { code: 'ar', short: 'AR', nativeName: 'العربية', dir: 'rtl', ttsLang: 'ar-SA', locale: 'ar-SA' },
  { code: 'hi', short: 'HI', nativeName: 'हिन्दी', dir: 'ltr', ttsLang: 'hi-IN', locale: 'hi-IN' },
  { code: 'ja', short: 'JA', nativeName: '日本語', dir: 'ltr', ttsLang: 'ja-JP', locale: 'ja-JP' },
  { code: 'zh-CN', short: 'ZH', nativeName: '中文 (简体)', dir: 'ltr', ttsLang: 'zh-CN', locale: 'zh-CN' },
  { code: 'ko', short: 'KO', nativeName: '한국어', dir: 'ltr', ttsLang: 'ko-KR', locale: 'ko-KR' }
]);

const LANG_BY_CODE = new Map(SUPPORTED_LANGS.map((l) => [l.code, l]));
const LANG_ALIASES = {
  pt: 'pt-BR', 'pt-pt': 'pt-BR', 'pt-br': 'pt-BR',
  en: 'en', 'en-us': 'en', 'en-gb': 'en',
  es: 'es', 'es-es': 'es', 'es-419': 'es',
  fr: 'fr', 'fr-fr': 'fr', it: 'it', 'it-it': 'it',
  de: 'de', 'de-de': 'de', ru: 'ru', 'ru-ru': 'ru',
  ar: 'ar', 'ar-sa': 'ar', hi: 'hi', 'hi-in': 'hi',
  ja: 'ja', 'ja-jp': 'ja',
  zh: 'zh-CN', 'zh-cn': 'zh-CN', 'zh-hans': 'zh-CN',
  ko: 'ko', 'ko-kr': 'ko'
};

const STORAGE_KEY = 'proteinSynthesis.lang';
const I18N_REV = 'v147';
let currentLang = 'pt-BR';
const dictsByLang = new Map();
const loadedNamespaces = new Set();
const nsPromises = new Map();
const activeNamespaces = new Set(['core']);
let domModPromise = null;
let flagsModPromise = null;

export function normalizeLangCode(raw = '') {
  const s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
  if (!s) return 'pt-BR';
  if (LANG_ALIASES[s]) return LANG_ALIASES[s];
  const base = s.split('-')[0];
  return LANG_ALIASES[base] || 'pt-BR';
}

export function getLang() {
  return currentLang;
}

export function getLangMeta(code = currentLang) {
  return LANG_BY_CODE.get(normalizeLangCode(code)) || SUPPORTED_LANGS[0];
}

export function isRtl(code = currentLang) {
  return getLangMeta(code).dir === 'rtl';
}

export function getTtsLang(code = currentLang) {
  return getLangMeta(code).ttsLang;
}

export function formatNumber(n, opts) {
  try {
    return new Intl.NumberFormat(getLangMeta().locale, opts).format(n);
  } catch {
    return String(n);
  }
}

export function formatDate(d = new Date(), opts) {
  try {
    return new Intl.DateTimeFormat(getLangMeta().locale, opts).format(d instanceof Date ? d : new Date(d));
  } catch {
    return String(d);
  }
}

export function normalizeTextKey(str = '') {
  return String(str || '').replace(/\s+/g, ' ').trim();
}

export function hashTextKey(str = '') {
  const norm = normalizeTextKey(str);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < norm.length; i++) {
    h ^= norm.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function getBucket(lang) {
  let b = dictsByLang.get(lang);
  if (!b) {
    b = { exact: new Map(), hashes: new Map(), patterns: [], patternKeys: new Set() };
    dictsByLang.set(lang, b);
  }
  return b;
}

export function registerDict(lang, ns, data) {
  if (!data || typeof data !== 'object') return;
  const normLang = normalizeLangCode(lang);
  const b = getBucket(normLang);
  const exactObj = data.exact && typeof data.exact === 'object' ? data.exact : (!data.hashes && !data.patterns ? data : null);
  if (exactObj) {
    for (const [k, v] of Object.entries(exactObj)) {
      if (typeof v === 'string' && v) b.exact.set(normalizeTextKey(k), v);
    }
  }
  if (data.hashes && typeof data.hashes === 'object') {
    for (const [k, v] of Object.entries(data.hashes)) {
      if (typeof v === 'string' && v) b.hashes.set(String(k), v);
    }
  }
  if (Array.isArray(data.patterns)) {
    for (const entry of data.patterns) {
      if (Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'string' && !b.patternKeys.has(entry[0])) {
        try {
          b.patterns.push([new RegExp(entry[0]), entry[1]]);
          b.patternKeys.add(entry[0]);
        } catch { /* ignore invalid regex */ }
      }
    }
  }
  if (ns) loadedNamespaces.add(`${normLang}:${ns}`);
}

const COMPOUND_SEPS = [' — ', ' • ', ' | ', ' · ', ' → '];

function splitTopLevel(str, sep) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i <= str.length - sep.length; i++) {
    const ch = str[i];
    if (ch === '(' || ch === '[') depth++;
    else if ((ch === ')' || ch === ']') && depth > 0) depth--;
    else if (depth === 0 && str.startsWith(sep, i)) {
      out.push(str.slice(start, i));
      i += sep.length - 1;
      start = i + 1;
    }
  }
  out.push(str.slice(start));
  return out;
}

function translateAtom(norm, b, depth = 0) {
  if (!norm || depth > 5) return norm;
  let hit = b.exact.get(norm);
  if (hit) return hit;
  if (b.hashes.size) {
    hit = b.hashes.get(hashTextKey(norm));
    if (hit) return hit;
  }
  if (b.patterns.length) {
    for (const [re, repl] of b.patterns) {
      const m = re.exec(norm);
      if (m) {
        return repl.replace(/\$(\d+)/g, (_, idxStr) => {
          const rawG = m[Number(idxStr)] ?? '';
          if (depth >= 5 || !/[A-Za-zÀ-ÿ]/.test(rawG)) return rawG;
          const trimG = rawG.trim();
          if (!trimG || trimG === norm) return rawG;
          const tG = translateAtom(trimG, b, depth + 1);
          if (tG === trimG) return rawG;
          const l = rawG.match(/^\s*/)?.[0] || '';
          const r = rawG.match(/\s*$/)?.[0] || '';
          return `${l}${tG}${r}`;
        });
      }
    }
  }
  if (depth < 4) {
    const colonIdxPre = norm.indexOf(': ');
    if (colonIdxPre > 1 && colonIdxPre < norm.length - 2) {
      const lhsPre = norm.slice(0, colonIdxPre).trim();
      const rhsPre = norm.slice(colonIdxPre + 2).trim();
      if (!COMPOUND_SEPS.some((sep) => lhsPre.includes(sep)) && b.exact.has(rhsPre)) {
        const tLhsPre = translateAtom(lhsPre, b, depth + 1);
        const tRhsPre = b.exact.get(rhsPre);
        return `${tLhsPre}: ${tRhsPre}`;
      }
    }
    for (const sep of COMPOUND_SEPS) {
      if (!norm.includes(sep)) continue;
      const parts = splitTopLevel(norm, sep);
      if (parts.length < 2) continue;
      let changed = false;
      const out = parts.map((p) => {
        const tp = translateAtom(p.trim(), b, depth + 1);
        if (tp !== p.trim()) changed = true;
        return tp;
      });
      if (changed) return out.join(sep);
    }
    const colonIdx = norm.indexOf(': ');
    if (colonIdx > 1 && colonIdx < norm.length - 2) {
      const lhs = norm.slice(0, colonIdx).trim();
      const rhs = norm.slice(colonIdx + 2).trim();
      const tLhs = translateAtom(lhs, b, depth + 1);
      const tRhs = translateAtom(rhs, b, depth + 1);
      if (tLhs !== lhs || tRhs !== rhs) return `${tLhs}: ${tRhs}`;
    }
  }
  if (depth < 4 && norm.endsWith(':') && norm.length > 2) {
    const baseKey = norm.slice(0, -1).trim();
    const tBase = translateAtom(baseKey, b, depth + 1);
    if (tBase !== baseKey) return `${tBase}:`;
  }
  return norm;
}

export function translateText(raw = '') {
  if (currentLang === 'pt-BR') return String(raw ?? '');
  const str = String(raw ?? '');
  const b = dictsByLang.get(currentLang);
  if (!b) return str;
  const norm = normalizeTextKey(str);
  if (!norm) return str;
  const direct = b.exact.get(norm) || (b.hashes.size ? b.hashes.get(hashTextKey(norm)) : null);
  if (direct) {
    const lead = str.match(/^\s*/)?.[0] || '';
    const trail = str.match(/\s*$/)?.[0] || '';
    return `${lead}${direct}${trail}`;
  }
  if (str.includes('\n')) {
    let anyChanged = false;
    const lines = str.split('\n').map((line) => {
      const ln = normalizeTextKey(line);
      if (!ln) return line;
      const lh = translateAtom(ln, b, 0);
      if (!lh || lh === ln) return line;
      anyChanged = true;
      const lead = line.match(/^\s*/)?.[0] || '';
      const trail = line.match(/\s*$/)?.[0] || '';
      return `${lead}${lh}${trail}`;
    });
    if (anyChanged) return lines.join('\n');
  }
  const hit = translateAtom(norm, b, 0);
  if (!hit || hit === norm) return str;
  const lead = str.match(/^\s*/)?.[0] || '';
  const trail = str.match(/\s*$/)?.[0] || '';
  return `${lead}${hit}${trail}`;
}

function interpolate(str, vars) {
  if (!vars || typeof vars !== 'object') return str;
  return String(str).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

export function t(ptSource = '', vars = null) {
  const translated = currentLang === 'pt-BR' ? String(ptSource) : translateText(ptSource);
  return interpolate(translated, vars);
}

function loadDomMod() {
  domModPromise ||= import('./i18n_dom.js').catch(() => { domModPromise = null; return null; });
  return domModPromise;
}

function loadFlagsMod() {
  flagsModPromise ||= import('./i18n_flags.js').catch(() => { flagsModPromise = null; return null; });
  return flagsModPromise;
}

export async function ensureNamespace(ns = 'core', lang = currentLang, targetEl = null) {
  const normLang = normalizeLangCode(lang);
  activeNamespaces.add(ns);
  if (normLang === 'pt-BR') return false;
  const key = `${normLang}:${ns}`;
  if (loadedNamespaces.has(key)) return true;
  let job = nsPromises.get(key);
  if (!job) {
    job = (async () => {
      try {
        const res = await fetch(`/assets/i18n/${encodeURIComponent(normLang)}/${encodeURIComponent(ns)}.json?v=${I18N_REV}`, { credentials: 'same-origin' });
        if (!res.ok) return false;
        const data = await res.json();
        registerDict(normLang, ns, data);
        return true;
      } catch {
        return false;
      } finally {
        nsPromises.delete(key);
      }
    })();
    nsPromises.set(key, job);
  }
  const ok = await job;
  if (ok && normLang === currentLang && typeof document !== 'undefined') {
    const domMod = await loadDomMod();
    const scope = targetEl && targetEl.isConnected ? targetEl : document.body;
    domMod?.translateSubtree?.(scope, currentLang, translateText);
  }
  return ok;
}

export async function translateElementIfNeeded(el) {
  if (!el || currentLang === 'pt-BR') return;
  const domMod = await loadDomMod();
  domMod?.translateSubtree?.(el, currentLang, translateText);
}

async function syncTopbarButton(lang) {
  if (typeof document === 'undefined') return;
  const meta = getLangMeta(lang);
  const codeEl = document.getElementById('beta-lang-code');
  if (codeEl) codeEl.textContent = meta.short;
  const flagSlot = document.getElementById('beta-lang-flag');
  if (flagSlot) {
    const fm = await loadFlagsMod();
    if (fm?.getFlagSvg) flagSlot.innerHTML = fm.getFlagSvg(meta.code);
  }
  const cfgSel = document.getElementById('cfg-lang');
  if (cfgSel && cfgSel.value !== meta.code) cfgSel.value = meta.code;
}

export async function setLang(code, { persist = true } = {}) {
  const next = normalizeLangCode(code);
  const meta = getLangMeta(next);
  currentLang = next;
  if (persist) {
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
    if (next === 'pt-BR') {
      const domMod = domModPromise ? await domModPromise : null;
      domMod?.syncMutationObserver?.(false, translateText);
      domMod?.restoreSubtree?.(document.body);
    } else {
      await Promise.all([...activeNamespaces].map((ns) => ensureNamespace(ns, next)));
      const domMod = await loadDomMod();
      domMod?.translateSubtree?.(document.body, next, translateText);
      domMod?.syncMutationObserver?.(true, translateText);
    }
    await syncTopbarButton(next);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ps:lang-changed', { detail: { lang: meta.code, dir: meta.dir } }));
  }
  return meta;
}

export function initI18n() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const btn = document.getElementById('beta-lang-btn');
  const menu = document.getElementById('beta-lang-menu');

  const closeMenu = () => {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    btn?.setAttribute('aria-expanded', 'false');
  };

  if (btn && menu && btn.dataset.i18nBound !== '1') {
    btn.dataset.i18nBound = '1';
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const opening = menu.hidden;
      if (!opening) { closeMenu(); return; }
      const fm = await loadFlagsMod();
      fm?.renderLanguageMenu?.(menu, {
        langs: SUPPORTED_LANGS,
        currentLang,
        onPick: (picked) => {
          closeMenu();
          setLang(picked);
          btn.focus();
        }
      });
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      menu.querySelector('[aria-checked="true"]')?.focus?.();
    });
    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) { closeMenu(); btn.focus(); }
    });
  }

  let initial = 'pt-BR';
  try {
    const urlLang = new URLSearchParams(window.location.search).get('lang');
    const saved = localStorage.getItem(STORAGE_KEY);
    if (urlLang) initial = normalizeLangCode(urlLang);
    else if (saved) initial = normalizeLangCode(saved);
  } catch { /* ignore */ }

  if (initial !== 'pt-BR') {
    setLang(initial, { persist: false });
  } else {
    document.documentElement.lang = 'pt-BR';
    document.documentElement.dir = 'ltr';
  }
}
