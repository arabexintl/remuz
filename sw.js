// ReMuz Web service worker.
// 1. Keeps the app itself available offline (the AI model is cached by the worker).
// 2. Adds the two security headers browsers require before they allow
//    multi-threaded WebAssembly, so the AI runs several times faster on the CPU.
//    (Free static hosts such as GitHub Pages can't set these headers themselves.)

const VERSION = 'remuz-web-1.0.4';
const SHELL = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'js/app.js', 'js/worker.js', 'js/engine.js', 'js/dsp.js', 'js/resample.js', 'js/config.js',
  'vendor/ort.webgpu.bundle.min.mjs', 'vendor/ort-wasm-simd-threaded.asyncify.mjs',
  'vendor/ort-wasm-simd-threaded.asyncify.wasm', 'vendor/mediabunny.min.mjs',
  'vendor/mediabunny-aac-encoder.min.mjs', 'vendor/mediabunny-aac-encoder.worker.js',
  'vendor/mediabunny-mp3-encoder.min.mjs', 'vendor/mediabunny-mp3-encoder.worker.js',
];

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
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // the model download goes straight to the network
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
