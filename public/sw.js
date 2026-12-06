/*
 * unScam offline shell.
 *
 * Deliberately tiny and dependency-free: the app is a static bundle, so the
 * service worker only needs to keep the shell and hashed assets available when
 * the network drops. API responses are never cached — a stale verdict would be
 * worse than an honest offline message — and cross-origin requests pass
 * straight through.
 */

const CACHE_NAME = 'unscam-shell-v3';
const PRECACHE = [
  '/',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      // Individual adds, not addAll: one bad URL must not discard the shell.
      .then((cache) =>
        Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => undefined)))
      )
      .then(() => self.skipWaiting())
      .catch(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function cachePut(request, response) {
  if (!response || !response.ok || response.type === 'opaque') return;
  const copy = response.clone();
  caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navigations: network first, then the cached shell, so a deploy is picked
  // up immediately but the app still opens offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          cachePut(request, response);
          return response;
        })
        .catch(async () => {
          const cached =
            (await caches.match('/index.html')) ??
            (await caches.match('/')) ??
            (await caches.match(request));
          return cached ?? Response.error();
        })
    );
    return;
  }

  // Hashed static assets: cache first, refresh in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        cachePut(request, response);
        return response;
      });
    })
  );
});
