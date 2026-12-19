// ReMuz Web service worker.
// 1. Keeps the app itself available offline (the AI model is cached by the worker).
// 2. Adds the two security headers browsers require before they allow
//    multi-threaded WebAssembly, so the AI runs several times faster on the CPU.
//    (Free static hosts such as GitHub Pages can't set these headers themselves.)

const VERSION = 'remuz-web-1.1.0';
// Only the small page itself is stored when someone visits. Everything else is
// stored the first time it is actually used, so a visit costs very little data.
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'js/app.js'];
// The AI (model pieces + runtime) is downloaded and stored by the worker itself.
const AI_FILES = /\/model\/|\.wasm\.gz$/;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('remuz-web-') && key !== VERSION) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

function isolate(response) {
  if (!response || response.status === 0 || response.type === 'opaqueredirect') return response;
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (AI_FILES.test(url.pathname)) return;     // stored once by the worker, not twice
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return isolate(cached);
    try {
      const fresh = await fetch(req);
      if (fresh.ok) cache.put(req, fresh.clone());
      return isolate(fresh);
    } catch (e) {
      if (req.mode === 'navigate') {
        const shell = await cache.match('index.html');
        if (shell) return isolate(shell);
      }
      throw e;
    }
  })());
});
