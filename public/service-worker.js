/**
 * IPL Auction Arena — Service Worker (Static Assets ONLY)
 *
 * IMPORTANT:
 *  - NEVER caches Firebase Realtime Database traffic (*.firebaseio.com, *.firebasedatabase.app).
 *  - Uses Network-First for HTML pages so users always get fresh app code.
 *  - Uses Cache-First only for static assets (CSS, icons, placeholders, team PNGs, local fonts).
 */

const CACHE_NAME = 'ipl-arena-static-v1';

const STATIC_ASSETS = [
  './',
  './index.html',
  './teams.html',
  './lobby.html',
  './arena.html',
  './results.html',
  './manifest.json',
  './css/variables.css',
  './css/base.css',
  './css/components.css',
  './css/pages.css',
  './css/mobile.css',
  './assets/favicon.svg',
  './assets/placeholders/player-placeholder.svg',
  './assets/placeholders/team-placeholder.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

function isFirebaseOrExternalApi(url) {
  const host = url.hostname.toLowerCase();
  return (
    host.includes('firebaseio.com') ||
    host.includes('firebasedatabase.app') ||
    host.includes('googleapis.com') ||
    host.includes('gstatic.com')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // NEVER cache live Firebase RTDB or external SDK endpoints
  if (isFirebaseOrExternalApi(url)) {
    return;
  }

  // Only handle same-origin requests
  if (url.origin !== self.location.origin) {
    return;
  }

  // HTML & JS: Network-first so updates land immediately
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !url.pathname.includes('data/')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Static images/CSS: Cache-first with background refresh
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
