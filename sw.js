const CACHE_BETA = 'protein-synthesis-beta-v193';
const CACHE_CLASSIC = 'protein-synthesis-classic-v193';
const CACHE_STATIC = 'protein-synthesis-static-v193';
const CACHE_META = 'protein-synthesis-meta-v193';
const ACTIVE_CACHES = new Set([CACHE_BETA, CACHE_CLASSIC, CACHE_STATIC, CACHE_META]);
const OFFLINE_AUTH_KEY = '/_ps_offline_auth';
let offlineAuthCache = null;

const BETA_CORE_ASSETS = [
  './',
  './manifest.json',
  './assets/style/fonts.css',
  './assets/style/beta.css',
  './assets/style/beta/tokens.css',
  './assets/style/beta/base.css',
  './assets/style/beta/layout.css',
  './assets/style/beta/topbar.css',
  './assets/style/beta/workbench.css',
  './assets/style/beta/workbench_tracks.css',
  './assets/style/beta/dialogs.css',
  './assets/style/beta/responsive.css',
  './assets/style/beta/utilities.css',
  './assets/fonts/ibm-plex-mono-400-latin.woff2',
  './assets/fonts/inter-400-latin.woff2',
  './assets/js/shared/bioinformatics.js',
  './assets/js/beta/icons.js',
  './assets/js/beta/store.js',
  './assets/js/beta/bio.js',
  './assets/js/beta/core/dom_utils.js',
  './assets/js/beta/core/theme_boot.js',
  './assets/js/beta/core/app_prefs.js',
  './assets/js/beta/core/i18n.js',
  './assets/js/beta/core/dom_shelf.js',
  './assets/js/beta/core/router.js',
  './assets/js/beta/workbench/molecular_tracks.js',
  './assets/js/beta/workbench/molecular_editor.js',
  './assets/js/beta/workbench/molecular_controller.js',
  './assets/js/beta/app.js'
];

// Módulos lazy e subconjuntos de fontes aquecidos em segundo plano após ativação (PWA 100% offline sem atrasar o install)
const BETA_LAZY_ASSETS = [
  './assets/fonts/ibm-plex-mono-600-latin.woff2',
  './assets/fonts/ibm-plex-mono-700-latin.woff2',
  './assets/fonts/ibm-plex-serif-700-latin.woff2',
  './assets/fonts/inter-600-latin.woff2',
  './assets/fonts/inter-600-latin-ext.woff2',
  './assets/fonts/inter-700-latin.woff2',
  './assets/fonts/inter-700-latin-ext.woff2',
  './assets/images/icon-beta.png',
  './assets/style/beta/studios_core.css',
  './assets/style/beta/studios.css',
  './assets/style/beta/labs.css',
  './assets/style/beta/labs_research.css',
  './assets/style/beta/atlas_eval.css',
  './assets/style/beta/eval_pedagogy.css',
  './assets/style/beta/guides.css',
  './assets/style/beta/three_view_mode.css',
  './assets/js/beta/a11y_tts.js',
  './assets/js/beta/bio_worker.js',
  './assets/js/beta/ribosome_aa_meta.js',
  './assets/js/beta/atlas_meta.js',
  './assets/js/beta/core/svg_export.js',
  './assets/js/beta/core/projector.js',
  './assets/js/beta/core/search_palette.js',
  './assets/js/beta/core/glossary_tooltips.js',
  './assets/js/beta/core/session_client.js',
  './assets/js/beta/core/telemetry.js',
  './assets/js/beta/workbench/missions_engine.js',
  './assets/js/beta/aa_svg_structures.js',
  './assets/js/beta/atlas_extras.js',
  './assets/js/beta/audio_synth.js',
  './assets/js/beta/advanced_genomics_engines.js',
  './assets/js/beta/advanced_genomics_renderers.js',
  './assets/js/beta/advanced_genomics_studio.js',
  './assets/js/beta/atlas_studio.js',
  './assets/js/beta/core/content_client.js',
  './assets/js/beta/core/i18n_dom.js',
  './assets/js/beta/core/i18n_flags.js',
  './assets/js/beta/core/view_mode_3d.js',
  './assets/js/beta/core/onboarding_hints.js',
  './assets/js/beta/settings_modal.js',
  './assets/js/beta/dna_glyphs.js',
  './assets/js/beta/dogma_central_renderer.js',
  './assets/js/beta/dogma_central_studio.js',
  './assets/js/beta/dogma_engine.js',
  './assets/js/beta/evaluation_studio.js',
  './assets/js/beta/genomics_nextgen_engines.js',
  './assets/js/beta/guides_data.js',
  './assets/js/beta/guides_hub.js',
  './assets/js/beta/labs.js',
  './assets/js/beta/labs_extra.js',
  './assets/js/beta/pedagogy_engines.js',
  './assets/js/beta/pedagogy_enem.js',
  './assets/js/beta/pedagogy_studio.js',
  './assets/js/beta/protein_structure_engine.js',
  './assets/js/beta/protein_structure_renderer.js',
  './assets/js/beta/protein_structure_studio.js',
  './assets/js/beta/qrcode_svg.js',
  './assets/js/beta/share_lesson_modal.js',
  './assets/js/beta/quiz_bank_static_core.js',
  './assets/js/beta/quiz_bank_static_clinical.js',
  './assets/js/beta/quiz_bank.js',
  './assets/js/beta/replication_engine.js',
  './assets/js/beta/replication_primitives.js',
  './assets/js/beta/replication_renderer.js',
  './assets/js/beta/replication_studio.js',
  './assets/js/beta/research_engines_bio.js',
  './assets/js/beta/research_engines.js',
  './assets/js/beta/research_svg_renderers.js',
  './assets/js/beta/research_lab_extensions.js',
  './assets/js/beta/research_studio.js',
  './assets/js/beta/ribosome_renderer.js',
  './assets/js/beta/ribosome_studio.js',
  './assets/js/beta/studio_transport.js',
  './assets/js/beta/svg_3d_defs.js',
  './assets/js/beta/svg_scene_pool.js',
  './assets/js/beta/synbio_phylo_engines.js',
  './assets/js/beta/nextgen_synbio_svg_renderers.js',
  './assets/js/beta/nextgen_synbio_studio.js',
  './assets/js/beta/motion_springs.js',
  './assets/js/beta/canvas_fx_layer.js',
  './assets/js/beta/core/explorable_runtime.js',
  './assets/js/beta/linked_lens_bus.js',
  './assets/js/beta/pedagogy_visuals.js',
  './assets/js/beta/clinical_triad_visuals.js',
  './assets/js/beta/pdb_ramachandran_engine.js',
  './assets/js/beta/three/three_bridge.js',
  './assets/js/beta/three/mol_materials_3d.js',
  './assets/js/beta/three/mol_geom_pool_3d.js',
  './assets/js/beta/three/mol_primitives_3d.js',
  './assets/js/beta/three/mol_choreo_3d.js',
  './assets/js/beta/three/mol_dogma_actors_3d.js',
  './assets/js/beta/three/mol_annotations_3d.js',
  './assets/js/beta/three/mol_export_3d.js',
  './assets/js/beta/three/mol_stage_3d.js',
  './assets/js/beta/three/scene_protein_3d.js',
  './assets/js/beta/three/scene_pdb_3d.js',
  './assets/js/beta/three/scene_dna_helix_3d.js',
  './assets/js/beta/three/scene_dogma_3d.js',
  './assets/js/beta/three/scene_ribosome_3d.js',
  './assets/js/beta/three/scene_transcription_3d.js',
  './assets/js/beta/three/scene_crispr_3d.js',
  './assets/js/beta/three/scene_chromatin_3d.js',
  './assets/js/beta/three/scene_rna_3d.js',
  './assets/js/beta/three/scene_aminoacid_3d.js',
  './assets/js/beta/three/scene_pathology_3d.js',
  './assets/js/beta/three/scene_bdna_canon_3d.js',
  './assets/js/beta/three/scene_operon_3d.js',
  './assets/js/beta/three/scene_dna_repair_3d.js',
  './assets/js/beta/three/scene_chromosome_3d.js',
  './assets/js/beta/three/scene_plasmid_3d.js',
  './assets/js/beta/three/atlas_3d_bridge.js',
  './assets/js/beta/tour_engine.js',
  './assets/js/beta/transcription_renderer.js',
  './assets/js/beta/transcription_studio.js',
  './assets/js/beta/visuals_atlas_dogma.js',
  './assets/js/beta/visuals_atlas.js',
  './assets/js/beta/visuals_atlas_genetics.js',
  './assets/js/beta/visuals_atlas_cytogen.js',
  './assets/js/beta/visuals_atlas_clinical.js',
  './assets/js/beta/visuals_labs.js',
  './assets/js/beta/visuals_mol.js',
  './assets/js/beta/workbench/basic_labs_controller.js',
  './assets/js/beta/workbench/lab_mendel_popgen.js',
  './assets/js/beta/workbench/lab_crispr_karyo.js',
  './assets/fonts/ibm-plex-mono-400-latin-ext.woff2',
  './assets/fonts/ibm-plex-mono-500-latin-ext.woff2',
  './assets/fonts/ibm-plex-mono-500-latin.woff2',
  './assets/fonts/ibm-plex-mono-600-latin-ext.woff2',
  './assets/fonts/ibm-plex-mono-700-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-400-italic-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-400-italic-latin.woff2',
  './assets/fonts/ibm-plex-serif-500-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-500-latin.woff2',
  './assets/fonts/ibm-plex-serif-600-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-600-latin.woff2',
  './assets/fonts/ibm-plex-serif-700-latin-ext.woff2',
  './assets/fonts/inter-400-latin-ext.woff2',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png'
];

async function isOfflineAuthorized() {
  if (offlineAuthCache !== null) {
    if (!offlineAuthCache.authorized) return false;
    if (offlineAuthCache.exp && Date.now() >= offlineAuthCache.exp) {
      offlineAuthCache = { authorized: false, exp: 0 };
      return false;
    }
    return true;
  }
  try {
    const meta = await caches.open(CACHE_META);
    const res = await meta.match(OFFLINE_AUTH_KEY);
    if (!res) { offlineAuthCache = { authorized: false, exp: 0 }; return false; }
    const data = await res.json();
    const exp = Number(data?.exp) || 0;
    const ok = Boolean(data && data.authorized === true && (!exp || Date.now() < exp));
    offlineAuthCache = { authorized: ok, exp };
    return ok;
  } catch {
    return false;
  }
}

async function setOfflineAuthorizationState({ authorized, offlineToken = '' }) {
  offlineAuthCache = null;
  const meta = await caches.open(CACHE_META);
  if (!authorized || !offlineToken) {
    await meta.delete(OFFLINE_AUTH_KEY);
    await caches.delete(CACHE_BETA);
    return false;
  }
  // Validação obrigatória no servidor dentro do próprio SW (impede bypass via DevTools postMessage)
  try {
    const checkRes = await fetch('/api/v1/offline/status', {
      headers: { 'X-PS-Offline-Token': String(offlineToken) },
      cache: 'no-store'
    });
    if (!checkRes.ok) throw new Error('status_failed');
    const checkData = await checkRes.json();
    if (!checkData || checkData.authorized !== true) {
      await meta.delete(OFFLINE_AUTH_KEY);
      await caches.delete(CACHE_BETA);
      return false;
    }
    const body = JSON.stringify({
      authorized: true,
      exp: Number(checkData.expiresAt) || 0,
      jti: String(checkData.jti || '')
    });
    offlineAuthCache = { authorized: true, exp: Number(checkData.expiresAt) || 0 };
    await meta.put(OFFLINE_AUTH_KEY, new Response(body, { headers: { 'Content-Type': 'application/json' } }));
    const cache = await caches.open(CACHE_BETA);
    await Promise.allSettled(BETA_CORE_ASSETS.map((url) => cache.add(url).catch(() => null)));
    await warmupLazyAssets(cache);
    // Busca manifesto privado de chunks lazy + fragmentos (em produção dist/)
    const manRes = await fetch('/api/v1/offline/fragments-manifest', {
      headers: { 'X-PS-Offline-Token': String(offlineToken) },
      cache: 'no-store'
    }).catch(() => null);
    if (manRes && manRes.ok) {
      const man = await manRes.json().catch(() => ({}));
      const extraLazy = Array.isArray(man.lazyAssets) ? man.lazyAssets : [];
      for (let i = 0; i < extraLazy.length; i += 4) {
        await Promise.allSettled(
          extraLazy.slice(i, i + 4).map((url) => cache.match(url).then((hit) => (hit ? null : cache.add(url).catch(() => null))))
        );
      }
      const frags = Array.isArray(man.fragments) ? man.fragments : [];
      for (let i = 0; i < frags.length; i += 4) {
        await Promise.allSettled(
          frags.slice(i, i + 4).map(async (fragUrl) => {
            const r = await fetch(fragUrl, { headers: { 'X-PS-Offline-Token': String(offlineToken) } }).catch(() => null);
            if (r && r.ok) await cache.put(new Request(fragUrl), r);
          })
        );
      }
    }
    const packRes = await fetch('/api/v1/offline/content-pack', {
      headers: { 'X-PS-Offline-Token': String(offlineToken) },
      cache: 'no-store'
    }).catch(() => null);
    if (packRes && packRes.ok) {
      await cache.put(new Request('/api/v1/offline/content-pack'), packRes);
    }
    return true;
  } catch {
    return false;
  }
}

async function warmupLazyAssets(cache) {
  const BATCH = 4;
  for (let i = 0; i < BETA_LAZY_ASSETS.length; i += BATCH) {
    const slice = BETA_LAZY_ASSETS.slice(i, i + BATCH);
    await Promise.allSettled(
      slice.map((url) => cache.match(url).then((hit) => (hit ? null : cache.add(url).catch(() => null))))
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    isOfflineAuthorized().then((allowed) => {
      if (!allowed) return;
      return caches.open(CACHE_BETA).then((cache) => Promise.allSettled(
        BETA_CORE_ASSETS.map((url) => cache.add(url).catch(() => {
          console.warn('[SW] Falha ao cachear:', url);
        }))
      ));
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (event.data && event.data.type === 'SET_OFFLINE_AUTH') {
    event.waitUntil(
      setOfflineAuthorizationState(event.data).then((ok) => {
        event.source?.postMessage({ type: 'OFFLINE_AUTH_SYNCED', authorized: Boolean(ok) });
      })
    );
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => (!ACTIVE_CACHES.has(k) ? caches.delete(k) : null))))
      .then(() => self.clients.claim())
      .then(() => isOfflineAuthorized())
      .then((allowed) => (allowed ? caches.open(CACHE_BETA).then(warmupLazyAssets) : null))
  );
});

function isClassicRequest(url) {
  return url.pathname === '/classic' || url.pathname === '/index.html' ||
    url.pathname.startsWith('/assets/style/app.css') ||
    url.pathname.startsWith('/assets/style/pages.css') ||
    url.pathname.startsWith('/assets/style/fixed-elements.css') ||
    (url.pathname.startsWith('/assets/js/') && !url.pathname.startsWith('/assets/js/beta/') && !url.pathname.startsWith('/assets/js/shared/'));
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/admin')) return;
  if (event.request.cache === 'no-store' || url.searchParams.has('_boot') || url.searchParams.has('_frag')) return;
  if (url.pathname.startsWith('/api/')) {
    const isOfflineFrag = url.pathname.startsWith('/api/v1/fragments/');
    const isOfflinePack = url.pathname === '/api/v1/offline/content-pack';
    if (!isOfflineFrag && !isOfflinePack) return;
    event.respondWith(
      fetch(event.request).catch(async (err) => {
        if (!(await isOfflineAuthorized())) throw err;
        const hit = (await caches.match(event.request))
          || (await caches.match(new Request(url.pathname)));
        return hit || new Response('', { status: 503, statusText: 'Offline' });
      })
    );
    return;
  }

  const targetCache = isClassicRequest(url) ? CACHE_CLASSIC : CACHE_BETA;

  // Fontes e imagens estáticas imutáveis: Cache-First em CACHE_STATIC (nunca limpo no boot comum)
  if (url.pathname.startsWith('/assets/fonts/') || url.pathname.startsWith('/assets/images/')) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE_STATIC).then((c) => c.put(event.request, copy)));
          }
          return res;
        }).catch(() => new Response('', { status: 503, statusText: 'Offline' }));
      })
    );
    return;
  }

  // Navegação HTML: cache offline completo restrito a dispositivos com autorização Admin ativa
  if (event.request.mode === 'navigate') {
    event.respondWith(
      isOfflineAuthorized().then((allowed) => {
        if (!allowed) {
          return fetch(event.request).catch(() =>
            new Response('Modo offline completo restrito a administradores autorizados.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            })
          );
        }
        return fetch(event.request)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              event.waitUntil(caches.open(targetCache).then((c) => c.put(event.request, copy)));
            }
            return res;
          })
          .catch(async () => {
            const hit = await caches.match(event.request, { ignoreSearch: true });
            if (hit) return hit;
            const isCls = url.pathname.includes('/classic') || url.pathname.includes('/index.html');
            return (await caches.match(isCls ? './index.html' : './beta.html'))
              || (await caches.match('./'))
              || new Response('Offline — conecte-se para carregar este modo.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
          });
      })
    );
    return;
  }

  // Bundles JS/CSS: Network-First com fallback de cache (elimina version skew de chunks/exports entre deploys)
  event.respondWith(
    isOfflineAuthorized().then((allowed) => {
      if (!allowed) return fetch(event.request);
      return fetch(event.request)
        .then((res) => {
          const ct = String(res?.headers?.get('content-type') || '');
          const isCodeAsset = /\.(?:m?js|css)(?:$|\?)/i.test(url.pathname);
          if (res && res.status === 200 && (!isCodeAsset || !/text\/html/i.test(ct))) {
            const copy = res.clone();
            event.waitUntil(caches.open(targetCache).then((c) => c.put(event.request, copy)));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          return cached || new Response('', { status: 503, statusText: 'Offline' });
        });
    })
  );
});
