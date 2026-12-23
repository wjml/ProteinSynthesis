/**
 * assets/js/beta/core/dom_shelf.js
 * Orçamento de DOM ativo (< 2.500 nós): hidratação lazy de <template data-lazy-tpl>
 * e prateleira (DocumentFragment shelf) para mover views/labs/diálogos inativos fora
 * do documento sem destruir listeners, closures ou valores de formulário.
 */

import { hydrateIcons } from '../icons.js';
import { vaultFetch } from './session_client.js';
import { getLang, ensureNamespace, translateElementIfNeeded } from './i18n.js';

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
const STALE_MODULE_RE = /(?:failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|chunkloaderror|does not provide an export named|http 404)/i;
const RELOAD_GUARD_KEY = 'ps_chunk_reload_at';

export function isStaleModuleError(err) {
  const msg = String(err?.message || err || '');
  return STALE_MODULE_RE.test(msg);
}

/**
 * Carregador resiliente para import() dinâmicos (estúdios, labs e views):
 * - Faz 1 retry transitório em falhas de rede pontuais
 * - Em erro de chunk/build defasado (404 após rebuild/deploy), aciona atualização SW + reload único (cooldown 20s)
 * - Sempre registra o erro real no console para diagnóstico imediato
 */
export async function loadLazyModule(importFn, label = '') {
  try {
    return await importFn();
  } catch (err) {
    if (!isStaleModuleError(err)) {
      await new Promise((r) => setTimeout(r, 300));
      try {
        return await importFn();
      } catch (err2) {
        if (typeof console !== 'undefined') console.error('[ProteinSynthesis] Falha ao carregar módulo:', label, err2);
        throw err2;
      }
    }
    if (typeof console !== 'undefined') console.error('[ProteinSynthesis] Módulo/chunk defasado detectado:', label, err);
    if (typeof window !== 'undefined' && typeof sessionStorage !== 'undefined') {
      try {
        const lastAt = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
        if (!lastAt || Date.now() - lastAt > 20_000) {
          sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
          navigator.serviceWorker?.getRegistration?.().then((r) => r?.update?.()).catch(() => {});
          if (err && typeof err === 'object') err.reloadingForUpdate = true;
          setTimeout(() => window.location.reload(), 120);
        }
      } catch { /* ignore storage restrictions */ }
    }
    throw err;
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
    const res = await fetch(`/?_frag=${Date.now()}`, { credentials: 'same-origin', cache: 'no-store' });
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
 * - Em produção (dist/): busca o fragmento sob demanda via /api/v1/fragments/:id (X-PS-Session)
 *   com auto-recuperação transparente quando um rebuild altera o hash do fragmento (404).
 */
export async function hydrateLazyHost(host) {
  if (!host) return false;
  const tpl = host.querySelector(':scope > template[data-lazy-tpl]');
  if (!tpl) return false;
  if (tpl.content && tpl.content.childNodes.length > 0) {
    return finalizeHydration(host, tpl, tpl.content.cloneNode(true));
  }
  const fragId = String(tpl.getAttribute('data-lazy-tpl') || '').trim();
  const hasValidFragId = /^f-[a-f0-9]{8}$/.test(fragId);
  if (!hasValidFragId && !host.id) return false;
  if (inFlightMap.has(host)) return inFlightMap.get(host);
  clearHostStatusBanners(host);
  const loader = document.createElement('div');
  loader.className = 'lazy-loading-state';
  loader.setAttribute('role', 'status');
  loader.setAttribute('aria-live', 'polite');
  loader.textContent = 'Carregando módulo…';
  host.appendChild(loader);
  const job = (async () => {
    let res = null;
    let fetchErr = null;
    if (hasValidFragId) {
      try {
        res = await vaultFetch(`/api/v1/fragments/${fragId}`);
      } catch (e) {
        fetchErr = e;
      }
    }
    let html = '';
    const needsRecovery = !hasValidFragId || Boolean(fetchErr) || !res || res.status === 404 || res.status === 401 || res.status === 403;
    if (needsRecovery && host.id) {
      const recovered = await recoverFragmentIdFromFreshHtml(host.id);
      if (recovered?.inlineHtml) {
        html = recovered.inlineHtml;
      } else if (recovered?.newFragId && /^f-[a-f0-9]{8}$/.test(recovered.newFragId)) {
        tpl.setAttribute('data-lazy-tpl', recovered.newFragId);
        res = await vaultFetch(`/api/v1/fragments/${recovered.newFragId}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        html = await res.text();
      } else if (fetchErr) {
        throw fetchErr;
      } else {
        throw new Error(`HTTP ${res?.status || 404}`);
      }
    } else if (res && res.ok) {
      html = await res.text();
    } else {
      throw fetchErr || new Error(`HTTP ${res?.status || 500}`);
    }
    const currentTpl = host.querySelector(':scope > template[data-lazy-tpl]');
    if (!currentTpl) return false;
    const tmp = document.createElement('template');
    tmp.innerHTML = html;
    return finalizeHydration(host, currentTpl, tmp.content);
  })().catch((err) => {
    clearHostStatusBanners(host);
    const box = document.createElement('div');
    box.className = 'lazy-error-state';
    box.setAttribute('role', 'alert');
    const msg = document.createElement('span');
    msg.textContent = 'Não foi possível carregar este módulo agora.';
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
