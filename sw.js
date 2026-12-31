
const CACHE_NAME = 'hydrolibya-v29';

const CORE_ASSETS = [
  './',
  './index.html',
  './lang.js',
  './dams.js',
  './tabs.js',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

const OPTIONAL_ASSETS = [
  './basins.geojson'
];

const CACHEABLE_PATHS = new Set(
  [...CORE_ASSETS, ...OPTIONAL_ASSETS].map(
    asset => new URL(asset, self.registration.scope).pathname
  )
);

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      // Essential application files must be cached.
      await cache.addAll(CORE_ASSETS);

      // Basin data is cached when available, without blocking installation.
      await Promise.allSettled(
        OPTIONAL_ASSETS.map(asset => cache.add(asset))
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key =>
            key.startsWith('hydrolibya-') &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;

  // Do not cache requests that can change server-side data.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Leave external services, map tiles and weather APIs to the browser.
  if (url.origin !== self.location.origin) return;

  const isNavigation = request.mode === 'navigate';
  const isAppAsset = CACHEABLE_PATHS.has(url.pathname);

  // Do not intercept unrelated requests.
  if (!isNavigation && !isAppAsset) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      try {
        const response = await fetch(request);

        if (response && response.ok && response.type === 'basic') {
          const cacheKey = isNavigation
            ? './index.html'
            : request;

          await cache.put(cacheKey, response.clone());
        }

        return response;
      } catch (error) {
        const cached = await cache.match(
          isNavigation ? './index.html' : request
        );

        if (cached) return cached;

        return new Response(
          isNavigation
            ? 'HydroLibya is unavailable offline. Please reconnect and try again.'
            : 'This resource is not available offline.',
          {
            status: 503,
            statusText: 'Service Unavailable',
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          }
        );
      }
    })()
  );
});
