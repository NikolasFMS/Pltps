const CACHE_PREFIX = 'kto-zhe-tut-platypus-vanilka-';
const CACHE_NAME = CACHE_PREFIX + 'v3';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icon.svg',
  './apple-touch-icon.png',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
  './js/data.js',
  './js/i18n.js',
  './js/storage.js',
  './js/sound.js',
  './js/icons.js',
  './js/engine.js',
  './js/app.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  // Strictly limit handling to this app's own scope (protects other GitHub Pages apps)
  const scopeUrl = self.registration.scope;
  if (!reqUrl.href.startsWith(scopeUrl)) return;

  // Allow connectivity checks to bypass cache
  if (reqUrl.searchParams.has('ping')) return;

  // Normalize cache key (strip ?reinstall=... query strings)
  const cleanUrl = new URL(reqUrl.href);
  cleanUrl.search = '';
  const cacheKey = new Request(cleanUrl.href);

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(cacheKey).then((cached) => {
        const networkPromise = fetch(event.request)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              cache.put(cacheKey, res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          // Serve instantly from this app's isolated cache and update in background
          event.waitUntil(networkPromise);
          return cached;
        }

        return networkPromise.then((networkRes) => {
          if (networkRes) return networkRes;
          if (event.request.mode === 'navigate') {
            return cache.match(new Request(new URL('./index.html', scopeUrl).href));
          }
          return Response.error();
        });
      })
    )
  );
});
