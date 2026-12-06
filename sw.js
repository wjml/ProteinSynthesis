const CACHE_BETA = 'protein-synthesis-beta-v44';
const CACHE_CLASSIC = 'protein-synthesis-classic-v44';
const ACTIVE_CACHES = new Set([CACHE_BETA, CACHE_CLASSIC]);

const BETA_CORE_ASSETS = [
  './',
  './beta',
  './beta.html',
  './manifest.json',
  './assets/style/fonts.css',
  './assets/style/beta.css',
  './assets/fonts/ibm-plex-mono-400-latin.woff2',
  './assets/fonts/ibm-plex-mono-400-latin-ext.woff2',
  './assets/fonts/ibm-plex-mono-500-latin.woff2',
  './assets/fonts/ibm-plex-mono-500-latin-ext.woff2',
  './assets/fonts/ibm-plex-mono-600-latin.woff2',
  './assets/fonts/ibm-plex-mono-600-latin-ext.woff2',
  './assets/fonts/ibm-plex-mono-700-latin.woff2',
  './assets/fonts/ibm-plex-mono-700-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-400-italic-latin.woff2',
  './assets/fonts/ibm-plex-serif-400-italic-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-500-latin.woff2',
  './assets/fonts/ibm-plex-serif-500-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-600-latin.woff2',
  './assets/fonts/ibm-plex-serif-600-latin-ext.woff2',
  './assets/fonts/ibm-plex-serif-700-latin.woff2',
  './assets/fonts/ibm-plex-serif-700-latin-ext.woff2',
  './assets/fonts/inter-400-latin.woff2',
  './assets/fonts/inter-400-latin-ext.woff2',
  './assets/js/shared/bioinformatics.js',
  './assets/js/beta/icons.js',
  './assets/js/beta/qrcode_svg.js',
  './assets/js/beta/store.js',
  './assets/js/beta/bio.js',
  './assets/js/beta/labs.js',
  './assets/js/beta/labs_extra.js',
  './assets/js/beta/quiz_bank.js',
  './assets/js/beta/replication_engine.js',
  './assets/js/beta/dogma_engine.js',
  './assets/js/beta/transcription_studio.js',
  './assets/js/beta/ribosome_studio.js',
  './assets/js/beta/replication_studio.js',
  './assets/js/beta/visuals_mol.js',
  './assets/js/beta/visuals_atlas.js',
  './assets/js/beta/visuals_labs.js',
  './assets/js/beta/atlas_extras.js',
  './assets/js/beta/atlas_studio.js',
  './assets/js/beta/evaluation_studio.js',
  './assets/js/beta/research_engines.js',
  './assets/js/beta/research_studio.js',
  './assets/js/beta/app.js',
  './assets/images/Logo.svg',
  './assets/images/icon-beta.png',
  './assets/images/icon-192.png',
  './assets/images/icon-512.png',
  './assets/images/aminoacids/ALA.png',
  './assets/images/aminoacids/ARG.png',
  './assets/images/aminoacids/ASN.png',
  './assets/images/aminoacids/ASP.png',
  './assets/images/aminoacids/CYS.png',
  './assets/images/aminoacids/GLN.png',
  './assets/images/aminoacids/GLU.png',
  './assets/images/aminoacids/GLY.png',
  './assets/images/aminoacids/HIS.png',
  './assets/images/aminoacids/ILE.png',
  './assets/images/aminoacids/LEU.png',
  './assets/images/aminoacids/LYS.png',
  './assets/images/aminoacids/MET.png',
  './assets/images/aminoacids/PHE.png',
  './assets/images/aminoacids/PRO.png',
  './assets/images/aminoacids/SER.png',
  './assets/images/aminoacids/THR.png',
  './assets/images/aminoacids/TRP.png',
  './assets/images/aminoacids/TYR.png',
  './assets/images/aminoacids/VAL.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_BETA)
      .then((cache) => Promise.allSettled(
        BETA_CORE_ASSETS.map((url) => cache.add(url).catch(() => {
          console.warn('[SW] Falha ao cachear:', url);
        }))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => (!ACTIVE_CACHES.has(k) ? caches.delete(k) : null))))
      .then(() => self.clients.claim())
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
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  const targetCache = isClassicRequest(url) ? CACHE_CLASSIC : CACHE_BETA;

  // Navegação HTML: Network-First com fallback instantâneo para cache offline
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(targetCache).then((c) => c.put(event.request, copy)));
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((hit) => {
          if (hit) return hit;
          const isCls = url.pathname.includes('/classic') || url.pathname.includes('/index.html');
          return caches.match(isCls ? './index.html' : './beta.html');
        }))
    );
    return;
  }

  // Assets estáticos (/assets/, imagens, JS, CSS): Stale-While-Revalidate (instantâneo + atualização em segundo plano)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          event.waitUntil(caches.open(targetCache).then((c) => c.put(event.request, copy)));
        }
        return res;
      }).catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));
      return cached || networkFetch;
    })
  );
});
