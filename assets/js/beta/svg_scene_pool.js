/**
 * assets/js/beta/svg_scene_pool.js
 * Motor de camadas SVG retidas e cache de modelos bioquímicos fora do loop rAF.
 * Elimina tempestades de .innerHTML a 60 fps nos 5 estúdios moleculares da Beta 2.0.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Cache leve chaveado para memoizar modelos bioquímicos/estruturais pesados fora do rAF.
 */
export function createMemoCache() {
  let lastKey = null;
  let lastVal = undefined;
  let hasVal = false;
  let hits = 0;
  let misses = 0;

  return {
    get(key, computeFn) {
      if (hasVal && key === lastKey) {
        hits++;
        return lastVal;
      }
      misses++;
      lastKey = key;
      lastVal = computeFn();
      hasVal = true;
      return lastVal;
    },
    invalidate() {
      hasVal = false;
      lastKey = null;
      lastVal = undefined;
    },
    stats() {
      return { hits, misses };
    }
  };
}

/**
 * Gerencia camadas <g data-layer="..."> retidas e pool de nós SVG por ID dentro de `svgEl`.
 * Compatível com SVG DOM real e com mocks simples em ambiente Node (testes unitários).
 */
export function createSvgScenePool(svgEl, layerIds = []) {
  const layers = new Map();
  const staticKeys = new Map();
  const lastMarkup = new Map();
  const nodePools = new Map(); // layerName -> Map(id -> { node, attrs: Map, used: boolean })
  const attrCache = new WeakMap(); // node -> Map(attr -> value)
  const counters = {
    staticSkips: 0,
    dynamicPatches: 0,
    dynamicSkips: 0,
    nodeCreates: 0,
    nodeReuses: 0,
    attrSkips: 0
  };

  const resolveLayer = (name) => {
    if (layers.has(name)) return layers.get(name);
    if (!svgEl) return null;
    let el = svgEl.querySelector?.(`[data-layer="${name}"]`) || null;
    if (!el && typeof svgEl.ownerDocument?.createElementNS === 'function') {
      el = svgEl.ownerDocument.createElementNS(SVG_NS, 'g');
      el.setAttribute('data-layer', name);
      svgEl.appendChild(el);
    } else if (!el && typeof document !== 'undefined' && typeof document.createElementNS === 'function') {
      el = document.createElementNS(SVG_NS, 'g');
      el.setAttribute('data-layer', name);
      svgEl.appendChild?.(el);
    }
    if (el) layers.set(name, el);
    return el;
  };

  layerIds.forEach((id) => resolveLayer(id));

  const getAttrMap = (node) => {
    let map = attrCache.get(node);
    if (!map) {
      map = new Map();
      attrCache.set(node, map);
    }
    return map;
  };

  const setAttrs = (node, attrs = {}) => {
    if (!node || !attrs) return;
    const cache = getAttrMap(node);
    for (const [k, rawV] of Object.entries(attrs)) {
      if (rawV === undefined) continue;
      const v = rawV === null ? null : String(rawV);
      if (cache.get(k) === v) {
        counters.attrSkips++;
        continue;
      }
      cache.set(k, v);
      if (v === null) node.removeAttribute?.(k);
      else node.setAttribute?.(k, v);
    }
  };

  const setTransform = (layerOrNode, transformStr) => {
    const target = typeof layerOrNode === 'string' ? resolveLayer(layerOrNode) : layerOrNode;
    if (!target) return;
    setAttrs(target, { transform: transformStr || null });
  };

  /**
   * Renderiza uma camada estática apenas quando `key` muda.
   * Durante playback a 60 fps, retorna imediatamente (0 escrita no DOM).
   */
  const renderStaticLayer = (layerName, key, buildMarkupFn) => {
    const el = resolveLayer(layerName);
    if (!el) return false;
    if (staticKeys.get(layerName) === key) {
      counters.staticSkips++;
      return false;
    }
    const html = typeof buildMarkupFn === 'function' ? buildMarkupFn() : String(buildMarkupFn || '');
    staticKeys.set(layerName, key);
    lastMarkup.set(layerName, html);
    el.innerHTML = html;
    counters.dynamicPatches++;
    return true;
  };

  /**
   * Atualiza uma camada dinâmica apenas se `key` (ou o próprio HTML) tiver mudado.
   */
  const patchLayer = (layerName, markup, key = null) => {
    const el = resolveLayer(layerName);
    if (!el) return false;
    if (key !== null && staticKeys.get(layerName) === key) {
      counters.dynamicSkips++;
      return false;
    }
    const html = typeof markup === 'function' ? markup() : String(markup || '');
    if (key === null && lastMarkup.get(layerName) === html) {
      counters.dynamicSkips++;
      return false;
    }
    if (key !== null) staticKeys.set(layerName, key);
    lastMarkup.set(layerName, html);
    el.innerHTML = html;
    counters.dynamicPatches++;
    return true;
  };

  /**
   * Pool de nós SVG retidos por ID: preserva foco, hover e transições CSS a 60 fps.
   */
  const beginFrame = (layerName) => {
    let pool = nodePools.get(layerName);
    if (!pool) {
      pool = new Map();
      nodePools.set(layerName, pool);
    }
    for (const entry of pool.values()) {
      entry.used = false;
    }
  };

  const acquireNode = (layerName, id, tag = 'g', attrs = {}) => {
    const layer = resolveLayer(layerName);
    if (!layer) return null;
    let pool = nodePools.get(layerName);
    if (!pool) {
      pool = new Map();
      nodePools.set(layerName, pool);
    }
    let entry = pool.get(id);
    if (!entry) {
      const creator = layer.ownerDocument?.createElementNS
        ? (t) => layer.ownerDocument.createElementNS(SVG_NS, t)
        : (t) => document.createElementNS(SVG_NS, t);
      const node = creator(tag);
      node.setAttribute?.('data-pool-id', String(id));
      layer.appendChild?.(node);
      entry = { node, used: true };
      pool.set(id, entry);
      counters.nodeCreates++;
    } else {
      entry.used = true;
      counters.nodeReuses++;
    }
    setAttrs(entry.node, { display: null, ...attrs });
    return entry.node;
  };

  const endFrame = (layerName) => {
    const pool = nodePools.get(layerName);
    if (!pool) return;
    for (const entry of pool.values()) {
      if (!entry.used) {
        setAttrs(entry.node, { display: 'none' });
      }
    }
  };

  const clear = () => {
    for (const el of layers.values()) {
      if (el) el.innerHTML = '';
    }
    staticKeys.clear();
    lastMarkup.clear();
    nodePools.clear();
  };

  return {
    getLayer: resolveLayer,
    renderStaticLayer,
    patchLayer,
    beginFrame,
    acquireNode,
    endFrame,
    setAttrs,
    setTransform,
    clear,
    stats: () => ({ ...counters })
  };
}
