/* Service Worker — GoRide mobile PWA
   Habilita uso sin conexión tras la primera visita y acelera el arranque.
   No cachea respuestas del API (siempre datos reales del servidor). */
const CACHE_VERSION = 'goride-mobile-v1';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css?v=1',
  './js/api.js?v=1',
  './js/app.js?v=1',
  './vendor/lima-map.svg',
  './vendor/leaflet/leaflet.css',
  './vendor/leaflet/leaflet.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Solo GETs de archivos de la app; el API (http://localhost:3000) siempre va a la red
  if (event.request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/') && url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: false }).then((cached) => {
      const network = fetch(event.request).then((resp) => {
        if (resp.ok && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_VERSION).then(c => c.put(event.request, copy));
        }
        return resp;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
