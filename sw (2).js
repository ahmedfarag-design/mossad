/* حلواني مسعد — service worker
   versioned cache; navigation is network-first so a new deploy is picked up on the
   next open, assets are cache-first because their names carry a content hash. */
const CACHE = 'mossad-v4';
const INDEX = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            const keys = await caches.keys();
            await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
            await self.clients.claim();
        })()
    );
});

async function networkFirst(request) {
    const cache = await caches.open(CACHE);
    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const response = await fetch(request, { signal: controller.signal });
        clearTimeout(timer);
        if (response && response.ok) cache.put(INDEX, response.clone());
        return response;
    } catch (err) {
        const cached = await cache.match(INDEX);
        if (cached) return cached;
        return Response.error();
    }
}

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (request.mode === 'navigate') {
        event.respondWith(networkFirst(request));
        return;
    }
    event.respondWith(
        (async () => {
            const cache = await caches.open(CACHE);
            const hit = await cache.match(request);
            if (hit) return hit;
            try {
                const response = await fetch(request);
                if (response && response.ok) cache.put(request, response.clone());
                return response;
            } catch (err) {
                return hit || Response.error();
            }
        })()
    );
});
