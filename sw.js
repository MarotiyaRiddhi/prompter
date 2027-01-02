// Prompter service worker: network first, falls back to the saved copy so the app works offline.
const CACHE = 'prompter-v14';
const ASSETS = ['./', './app.js?v=14', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './privacy.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

// Only remove Prompter's own old copies: other sites on the same address keep theirs.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('prompter-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const home = req.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  const key = home ? './' : req;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); }
        return res;
      })
      .catch(async () => (await caches.match(key)) || (home ? caches.match('./') : Response.error()))
  );
});
