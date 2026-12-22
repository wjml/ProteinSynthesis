/**
 * assets/js/beta/core/i18n_dom.js
 * Tradutor DOM/SVG content-addressed (lazy-loaded apenas quando idioma !== pt-BR).
 * Usa WeakMap para preservar originais pt-BR (troca 100% reversível) e MutationObserver
 * leve loteado em microtask para traduzir renderizações dinâmicas (estúdios, labs, toasts, SVGs).
 */

const SKIP_SUBTREE_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']);
const SKIP_TEXT_PARENT_TAGS = new Set(['TEXTAREA', 'INPUT']);
const TRANSLATABLE_ATTRS = ['aria-label', 'title', 'placeholder', 'alt', 'data-tooltip'];
const NON_TEXT_RE = /^[ACGTUN\s\-–—0-9.,%'+/×:()→←↔≡=|•·✓✗★♥°µαβγδσΔ²³⁵⁷⁰]+$/i;

const origTextMap = new WeakMap();
const origAttrMap = new WeakMap();
const lastTranslatedText = new WeakMap();
const lastTranslatedAttr = new WeakMap();
let origDocTitle = '';
let observer = null;
let isMutating = false;
let pendingRoots = new Set();
let flushScheduled = false;
let activeTranslateFn = null;

function shouldSkipSubtree(el) {
  if (!el || el.nodeType !== 1) return false;
  if (SKIP_SUBTREE_TAGS.has(el.tagName)) return true;
  if (el.hasAttribute('data-i18n-skip')) return true;
  if (el.id === 'beta-lang-menu') return true;
  return false;
}

function translateTextNode(node, translateFn) {
  const parentTag = node.parentElement?.tagName;
  if (parentTag && SKIP_TEXT_PARENT_TAGS.has(parentTag)) return;
  const cur = node.nodeValue || '';
  let orig = origTextMap.get(node);
  if (orig === undefined) {
    if (!cur.trim() || NON_TEXT_RE.test(cur.trim())) return;
    orig = cur;
    origTextMap.set(node, orig);
  }
  const next = translateFn(orig);
  lastTranslatedText.set(node, next);
  if (next !== cur) node.nodeValue = next;
}

function translateAttrs(el, translateFn) {
  if (shouldSkipSubtree(el)) return;
  let saved = origAttrMap.get(el);
  let last = lastTranslatedAttr.get(el);
  for (const attr of TRANSLATABLE_ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    const cur = el.getAttribute(attr) || '';
    if (!cur.trim() || NON_TEXT_RE.test(cur.trim())) continue;
    if (!saved) {
      saved = Object.create(null);
      origAttrMap.set(el, saved);
    }
    if (!last) {
      last = Object.create(null);
      lastTranslatedAttr.set(el, last);
    }
    if (!(attr in saved)) saved[attr] = cur;
    const next = translateFn(saved[attr]);
    last[attr] = next;
    if (next !== cur) el.setAttribute(attr, next);
  }
}

export function translateSubtree(root, lang, translateFn) {
  if (!root || typeof translateFn !== 'function') return;
  if (observer && !isMutating) enqueueMutations(observer.takeRecords());
  isMutating = true;
  try {
    if (typeof document !== 'undefined' && root === document.body) {
      if (!origDocTitle) origDocTitle = document.title;
      if (origDocTitle) document.title = translateFn(origDocTitle);
    }
    if (root.nodeType === 1) translateAttrs(root, translateFn);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === 1) {
          return shouldSkipSubtree(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let cur = walker.nextNode();
    while (cur) {
      if (cur.nodeType === 3) translateTextNode(cur, translateFn);
      else if (cur.nodeType === 1) translateAttrs(cur, translateFn);
      cur = walker.nextNode();
    }
    if (root.nodeType === 1 && lang) root.dataset.i18nLang = lang;
  } finally {
    observer?.takeRecords();
    isMutating = false;
  }
}

export function restoreSubtree(root) {
  if (!root) return;
  isMutating = true;
  try {
    if (typeof document !== 'undefined' && root === document.body && origDocTitle) {
      document.title = origDocTitle;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let cur = walker.nextNode();
    while (cur) {
      if (cur.nodeType === 3) {
        const orig = origTextMap.get(cur);
        if (orig !== undefined && cur.nodeValue !== orig) cur.nodeValue = orig;
      } else if (cur.nodeType === 1) {
        const saved = origAttrMap.get(cur);
        if (saved) {
          for (const [attr, val] of Object.entries(saved)) {
            if (cur.getAttribute(attr) !== val) cur.setAttribute(attr, val);
          }
        }
      }
      cur = walker.nextNode();
    }
    if (root.nodeType === 1) root.dataset.i18nLang = 'pt-BR';
  } finally {
    observer?.takeRecords();
    isMutating = false;
  }
}

function enqueueMutations(mutations) {
  if (!mutations?.length || !activeTranslateFn) return;
  for (const m of mutations) {
    if (m.type === 'characterData' && m.target) {
      if (m.target.nodeValue === lastTranslatedText.get(m.target)) continue;
      origTextMap.delete(m.target);
      pendingRoots.add(m.target);
    } else if (m.type === 'attributes' && m.target && m.attributeName) {
      const curVal = m.target.getAttribute(m.attributeName) || '';
      const lastMap = lastTranslatedAttr.get(m.target);
      if (lastMap && curVal === lastMap[m.attributeName]) continue;
      const saved = origAttrMap.get(m.target);
      if (saved) delete saved[m.attributeName];
      pendingRoots.add(m.target);
    } else if (m.type === 'childList') {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 || n.nodeType === 3) pendingRoots.add(n);
      }
    }
  }
  if (pendingRoots.size && !flushScheduled) {
    flushScheduled = true;
    queueMicrotask(flushPending);
  }
}

function flushPending() {
  flushScheduled = false;
  if (!activeTranslateFn || !pendingRoots.size) return;
  const targets = [...pendingRoots];
  pendingRoots.clear();
  for (const node of targets) {
    if (!node?.isConnected) continue;
    if (node.nodeType === 3) {
      if (observer && !isMutating) enqueueMutations(observer.takeRecords());
      isMutating = true;
      try { translateTextNode(node, activeTranslateFn); } finally { observer?.takeRecords(); isMutating = false; }
    } else if (node.nodeType === 1 && !shouldSkipSubtree(node)) {
      translateSubtree(node, null, activeTranslateFn);
    }
  }
}

export function syncMutationObserver(active, translateFn) {
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  activeTranslateFn = active ? translateFn : null;
  if (!active) {
    observer?.disconnect();
    observer = null;
    pendingRoots.clear();
    return;
  }
  if (!observer) {
    observer = new MutationObserver((mutations) => {
      if (isMutating || !activeTranslateFn) return;
      enqueueMutations(mutations);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATABLE_ATTRS
    });
  }
}
