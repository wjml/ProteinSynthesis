/**
 * assets/js/beta/core/dom_shelf.js
 * Orçamento de DOM ativo (< 2.500 nós): hidratação lazy de <template data-lazy-tpl>
 * e prateleira (DocumentFragment shelf) para mover views/labs/diálogos inativos fora
 * do documento sem destruir listeners, closures ou valores de formulário.
 */

import { hydrateIcons } from '../icons.js';
import { vaultFetch, fetchTimed } from './session_client.js';
import { getLang, ensureNamespace, translateElementIfNeeded } from './i18n.js';

const loadedStyles = new Map();

export function ensureStylesheet(href) {
  if (!href || typeof document === 'undefined' || !document.head) return Promise.resolve(false);
  if (loadedStyles.has(href)) return loadedStyles.get(href);
  const existing = [...document.querySelectorAll('link[rel="stylesheet"]')].find((l) => l.getAttribute('href') === href);
  if (existing) {
    const p = Promise.resolve(true);
    loadedStyles.set(href, p);
    return p;
  }
  const p = new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve(true);
    link.onerror = () => resolve(false);
    document.head.appendChild(link);
  });
  loadedStyles.set(href, p);
  return p;
}

export function stylesForHost(host) {
  const id = String(host?.id || '');
  if (!id) return [];
  if (id === 'view-atlas') return ['/assets/style/beta/atlas_eval.css'];
  if (id === 'view-evaluation') return ['/assets/style/beta/atlas_eval.css', '/assets/style/beta/eval_pedagogy.css'];
  if (id === 'guides-dialog') return ['/assets/style/beta/guides.css'];
  if (id === 'lab-panel-dogma' || /^(?:replication|transcription|ribosome|protein(?:-structure)?)-dialog$/.test(id)) {
    return ['/assets/style/beta/studios_core.css', '/assets/style/beta/studios.css'];
  }
  if (id === 'lab-panel-research' || id === 'lab-panel-karyotype') return ['/assets/style/beta/labs.css', '/assets/style/beta/labs_research.css'];
  if (id.startsWith('lab-panel-')) return ['/assets/style/beta/labs.css'];
  return [];
}

export function ensureStylesForHost(host) {
  const list = stylesForHost(host);
  if (!list.length) return Promise.resolve(true);
  return Promise.all(list.map((href) => ensureStylesheet(href))).then(() => true);
}

function namespaceForHost(host) {
  const id = String(host?.id || '');
  if (!id) return '';
  if (id === 'view-atlas') return 'atlas';
  if (id === 'view-evaluation') return 'eval_ui';
  if (id === 'guides-dialog') return 'guides';
  if (id === 'lab-panel-dogma' || /^(?:replication|transcription|ribosome|protein(?:-structure)?)-dialog$/.test(id)) return 'studios';
  if (id.startsWith('lab-panel-')) return 'labs';
  return '';
}

const shelfMap = new WeakMap();
const inFlightMap = new WeakMap();
const fragmentCache = new Map();
let packPromise = null;
const STALE_MODULE_RE = /(?:failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|chunkloaderror|does not provide an export named|http 404)/i;
const EXPORT_MISMATCH_RE = /does not provide an export named/i;
const RELOAD_GUARD_KEY = 'ps_chunk_reload_at';

export function isStaleModuleError(err) {
  const msg = String(err?.message || err || '');
  return STALE_MODULE_RE.test(msg);
}

/**
 * Pré-carrega o pacote único de 17 fragmentos HTML (~38 KB .br) em RAM enquanto o servidor está quente no boot.
 */
export function prefetchFragmentPack() {
  if (typeof document === 'undefined' || !document.querySelector('template[data-lazy-tpl^="f-"]')) {
    return Promise.resolve(false);
  }
  if (fragmentCache.size >= 17) return Promise.resolve(true);
  if (packPromise) return packPromise;
  packPromise = vaultFetch('/api/v1/fragments-pack', { timeoutMs: 18_000 })
    .then((res) => (res && res.ok ? res.json() : null))
    .then((data) => {
      const frags = data?.fragments;
      if (!frags || typeof frags !== 'object') return false;
      for (const [id, html] of Object.entries(frags)) {
        if (/^f-[a-f0-9]{8}$/.test(id) && typeof html === 'string') fragmentCache.set(id, html);
      }
      return fragmentCache.size > 0;
    })
    .catch(() => { packPromise = null; return false; });
  return packPromise;
}

/**
 * Carregador resiliente para import() dinâmicos (estúdios, labs e views):
 * - Faz backoff progressivo em falhas de rede/502/503 (cold start Render)
 * - Só aciona reload por build defasado após esgotar retries (ou imediatamente em mismatch de export)
 */
export async function loadLazyModule(importFn, label = '') {
  let lastErr = null;
  try {
    return await importFn();
  } catch (err) {
    lastErr = err;
    const msg = String(err?.message || err || '');
    if (!EXPORT_MISMATCH_RE.test(msg)) {
      const delays = isStaleModuleError(err) ? [350, 1200, 3000] : [300];
      for (const ms of delays) {
        await new Promise((r) => setTimeout(r, ms));
        try {
          return await importFn();
        } catch (retryErr) {
          lastErr = retryErr;
        }
      }
    }
    if (!isStaleModuleError(lastErr)) {
      if (typeof console !== 'undefined') console.error('[ProteinSynthesis] Falha ao carregar módulo:', label, lastErr);
      throw lastErr;
    }
    if (typeof console !== 'undefined') console.error('[ProteinSynthesis] Módulo/chunk defasado detectado:', label, lastErr);
    if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined' && navigator?.onLine !== false) {
      try {
        const lastAt = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
        if (!lastAt || Date.now() - lastAt > 20_000) {
          sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
          navigator.serviceWorker?.getRegistration?.().then((r) => r?.update?.()).catch(() => {});
          if (lastErr && typeof lastErr === 'object') lastErr.reloadingForUpdate = true;
          setTimeout(() => window.location.reload(), 120);
        }
      } catch { /* ignore storage restrictions */ }
    }
    throw lastErr;
  }
}

function clearHostStatusBanners(host) {
  host?.querySelectorAll(':scope > .lazy-loading-state, :scope > .lazy-error-state').forEach((n) => n.remove());
}

function finalizeHydration(host, tpl, frag) {
  clearHostStatusBanners(host);
  host.appendChild(frag);
  tpl.remove();
  hydrateIcons(host);
  host.querySelectorAll('i.fas, i.far, i.fab').forEach((ic) => ic.setAttribute('aria-hidden', 'true'));
  const lang = getLang();
  host.dataset.i18nLang = lang;
  if (lang !== 'pt-BR') {
    const ns = namespaceForHost(host);
    if (ns) {
      ensureNamespace(ns, lang, host).then((loaded) => {
        if (loaded) translateElementIfNeeded(host);
      });
    } else {
      translateElementIfNeeded(host);
    }
  }
  return true;
}

async function recoverFragmentIdFromFreshHtml(hostId) {
  if (!hostId || typeof DOMParser !== 'function') return null;
  try {
    const res = await fetchTimed(`/?_frag=${Date.now()}`, { credentials: 'same-origin', cache: 'no-store' }, 12_000);
    if (!res.ok) return null;
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const freshHost = doc.getElementById(hostId);
    const freshTpl = freshHost?.querySelector(':scope > template[data-lazy-tpl]');
    if (!freshTpl) return null;
    const inlineHtml = freshTpl.innerHTML?.trim() ? freshTpl.innerHTML : '';
    const newFragId = String(freshTpl.getAttribute('data-lazy-tpl') || '').trim();
    return { inlineHtml, newFragId };
  } catch {
    return null;
  }
}

/**
 * Hidrata <template data-lazy-tpl> filho direto de `host`:
 * - Em dev: clona tpl.content imediatamente (síncrono no mesmo tick)
 * - Em produção (dist/): usa cache em RAM (0 ms) do /api/v1/fragments-pack ou busca sob demanda via /api/v1/fragments/:id
 */
export async function hydrateLazyHost(host) {
  if (!host) return false;
  const tpl = host.querySelector(':scope > template[data-lazy-tpl]');
  if (!tpl) {
    await ensureStylesForHost(host);
    return false;
  }
  const cssP = ensureStylesForHost(host);
  if (tpl.content && tpl.content.childNodes.length > 0) {
    await cssP;
    return finalizeHydration(host, tpl, tpl.content.cloneNode(true));
  }
  const fragId = String(tpl.getAttribute('data-lazy-tpl') || '').trim();
  const hasValidFragId = /^f-[a-f0-9]{8}$/.test(fragId);
  if (!hasValidFragId && !host.id) return false;
  if (hasValidFragId && fragmentCache.has(fragId)) {
    await cssP;
    const tmp = document.createElement('template');
    tmp.innerHTML = fragmentCache.get(fragId);
    return finalizeHydration(host, tpl, tmp.content);
  }
  if (inFlightMap.has(host)) return inFlightMap.get(host);
  clearHostStatusBanners(host);
  const loader = document.createElement('div');
  loader.className = 'lazy-loading-state';
  loader.setAttribute('role', 'status');
  loader.setAttribute('aria-live', 'polite');
  loader.textContent = 'Carregando módulo…';
  host.appendChild(loader);
  const onRetry = () => { loader.textContent = 'Reconectando ao servidor…'; };
  const job = (async () => {
    if (hasValidFragId && packPromise) {
      await packPromise.catch(() => {});
      if (fragmentCache.has(fragId)) {
        const curTpl = host.querySelector(':scope > template[data-lazy-tpl]');
        if (!curTpl) return false;
        const tmp = document.createElement('template');
        tmp.innerHTML = fragmentCache.get(fragId);
        return finalizeHydration(host, curTpl, tmp.content);
      }
    }
    let res = null;
    let fetchErr = null;
    if (hasValidFragId) {
      try {
        res = await vaultFetch(`/api/v1/fragments/${fragId}`, { onRetry });
      } catch (e) {
        fetchErr = e;
      }
    }
    let html = '';
    const needsRecovery = !hasValidFragId || (res && (res.status === 404 || res.status === 401 || res.status === 403));
    if (needsRecovery && host.id) {
      const recovered = await recoverFragmentIdFromFreshHtml(host.id);
      if (recovered?.inlineHtml) {
        html = recovered.inlineHtml;
      } else if (recovered?.newFragId && /^f-[a-f0-9]{8}$/.test(recovered.newFragId) && (recovered.newFragId !== fragId || res?.status !== 404)) {
        tpl.setAttribute('data-lazy-tpl', recovered.newFragId);
        res = await vaultFetch(`/api/v1/fragments/${recovered.newFragId}`, { onRetry });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        html = await res.text();
        fragmentCache.set(recovered.newFragId, html);
      } else {
        throw fetchErr || new Error(`HTTP ${res?.status || 404}`);
      }
    } else if (res && res.ok) {
      html = await res.text();
      if (hasValidFragId) fragmentCache.set(fragId, html);
    } else {
      throw fetchErr || new Error(`HTTP ${res?.status || 500}`);
    }
    const currentTpl = host.querySelector(':scope > template[data-lazy-tpl]');
    if (!currentTpl) return false;
    await cssP;
    const tmp = document.createElement('template');
    tmp.innerHTML = html;
    return finalizeHydration(host, currentTpl, tmp.content);
  })().catch((err) => {
    if (typeof console !== 'undefined') console.error('[ProteinSynthesis] Falha ao hidratar módulo:', host.id || fragId, err);
    clearHostStatusBanners(host);
    const box = document.createElement('div');
    box.className = 'lazy-error-state';
    box.setAttribute('role', 'alert');
    box.dataset.errorCode = String(err?.code || err?.message || 'LOAD_ERR').slice(0, 48);
    const msg = document.createElement('span');
    msg.textContent = 'Não foi possível carregar este módulo agora.';
    msg.title = box.dataset.errorCode;
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'beta-btn-secondary';
    retryBtn.textContent = 'Tentar novamente';
    retryBtn.addEventListener('click', () => {
      const ev = new CustomEvent('ps:retry-lazy-host', {
        bubbles: true,
        cancelable: true,
        detail: { hostId: host.id || '' }
      });
      if (host.dispatchEvent(ev)) {
        hydrateLazyHost(host).catch(() => window.location.reload());
      }
    });
    box.append(msg, retryBtn);
    host.appendChild(box);
    throw err;
  }).finally(() => {
    loader.remove();
    inFlightMap.delete(host);
  });
  inFlightMap.set(host, job);
  return job;
}

/**
 * Move os childNodes vivos de `host` para um DocumentFragment em memória,
 * liberando-os do DOM ativo (document.querySelectorAll('*')) sem perder listeners nem estado.
 */
export function shelveHost(host) {
  if (!host || shelfMap.has(host)) return false;
  // Não guarda um host ainda não hidratado (que só tem <template data-lazy-tpl>)
  if (host.querySelector(':scope > template[data-lazy-tpl]')) return false;
  if (!host.childNodes.length) return false;
  const frag = document.createDocumentFragment();
  while (host.firstChild) {
    frag.appendChild(host.firstChild);
  }
  shelfMap.set(host, frag);
  return true;
}

/**
 * Restaura sincronamente o DocumentFragment guardado para dentro de `host`.
 */
export function unshelveHost(host) {
  if (!host) return false;
  const frag = shelfMap.get(host);
  if (!frag) return false;
  shelfMap.delete(host);
  host.appendChild(frag);
  const lang = getLang();
  if (host.dataset.i18nLang !== lang) {
    host.dataset.i18nLang = lang;
    const ns = namespaceForHost(host);
    if (ns && lang !== 'pt-BR') {
      ensureNamespace(ns, lang, host).then((loaded) => {
        if (loaded) translateElementIfNeeded(host);
      });
    } else {
      translateElementIfNeeded(host);
    }
  }
  return true;
}

export function isHostShelved(host) {
  return Boolean(host && shelfMap.has(host));
}

/**
 * Limpa conteúdo SVG pesado de seletores internos (ex.: ao sair de uma view ou fechar estúdio).
 */
export function purgeSvgContainers(rootEl, selectors = []) {
  if (!rootEl || !selectors.length) return;
  for (const sel of selectors) {
    rootEl.querySelectorAll(sel).forEach((el) => {
      if (el) el.innerHTML = '';
    });
  }
}
