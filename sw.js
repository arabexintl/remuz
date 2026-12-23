// ReMuz Web service worker.
// 1. Keeps the app itself available offline (the AI model is cached by the worker).
// 2. Adds the two security headers browsers require before they allow
//    multi-threaded WebAssembly, so the AI runs several times faster on the CPU.
//    (Free static hosts such as GitHub Pages can't set these headers themselves.)

const VERSION = 'remuz-web-1.4.2';
// Only the small page itself is stored when someone visits. Everything else is
// stored the first time it is actually used, so a visit costs very little data.
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'js/app.js'];
// The AI (model pieces + runtime) is downloaded and stored by the worker itself.
const AI_FILES = /\/model\/|\.wasm\.gz$/;

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's own HTTP cache, so an update never stores old files
  event.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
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

// Newest file first (a quick check with the server; unchanged files cost almost
// nothing), the saved copy only when offline or when the network is very slow.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (AI_FILES.test(url.pathname)) return;     // stored once by the worker, not twice
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const saved = () => cache.match(req, { ignoreSearch: true })
      .then((r) => r || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
    const network = fetch(req.url, { cache: 'no-cache' }).then((fresh) => {
      if (fresh.ok) cache.put(req, fresh.clone()).catch(() => {});
      return fresh;
    });
    network.catch(() => {});                   // handled below; avoids noise when the saved copy wins
    try {
      // Wait up to 5 s for the network; if a saved copy exists, use it after that
      const slow = new Promise((resolve) => setTimeout(resolve, 5000)).then(saved);
      const first = await Promise.race([network, slow.then((r) => r || network)]);
      return isolate(first);
    } catch (e) {
      const r = await saved();
      if (r) return isolate(r);
      throw e;
    }
  })());
});
