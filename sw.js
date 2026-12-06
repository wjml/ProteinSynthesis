const CACHE_NAME = 'protein-synthesis-v40';
const ASSETS = [
  './',
  './beta',
  './beta.html',
  './classic',
  './index.html',
  './assets/style/beta.css',
  './assets/js/beta/store.js',
  './assets/js/beta/bio.js',
  './assets/js/beta/labs.js',
  './assets/js/beta/labs_extra.js',
  './assets/js/beta/quiz_bank.js',
  './assets/js/beta/replication_engine.js',
  './assets/js/beta/dogma_engine.js',
  './assets/js/beta/transcription_studio.js',
  './assets/js/beta/visuals_mol.js',
  './assets/js/beta/visuals_atlas.js',
  './assets/js/beta/visuals_labs.js',
  './assets/js/beta/atlas_extras.js',
  './assets/js/beta/app.js',
  './manifest.json',
  './assets/style/fixed-elements.css',
  './assets/style/pages.css',
  './assets/style/app.css',
  './assets/js/dom.js',
  './assets/js/script.js',
  './assets/js/exercises.js',
  './assets/js/quiz.js',
  './assets/js/export.js',
  './assets/js/crispr.js',
  './assets/js/karyotype.js',
  './assets/js/popgen.js',
  './assets/js/mendel.js',
  './assets/js/simulator.js',
  './assets/images/Logo.svg',
  './assets/images/icon-beta.png',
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

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        // addAll falha se 1 asset der erro; wrap para falhar graciosamente
        return Promise.allSettled(
          ASSETS.map(function (url) {
            return cache.add(url).catch(function () {
              console.warn('[SW] Falha ao cachear: ' + url);
            });
          })
        );
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (key) {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin) || event.request.url.includes('/api/')) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then(function (networkResponse) {
        if (networkResponse && networkResponse.ok) {
          const responseClone = networkResponse.clone();
          event.waitUntil(
            caches.open(CACHE_NAME).then(function (cache) {
              return cache.put(event.request, responseClone);
            })
          );
        }
        return networkResponse;
      })
      .catch(function () {
        return caches.match(event.request).then(function (cached) {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            const isClassic = event.request.url.includes('/classic') || event.request.url.includes('/index.html');
            return caches.match(isClassic ? './index.html' : './beta.html');
          }
          return new Response('', { status: 503, statusText: 'Offline' });
        });
      })
  );
});
