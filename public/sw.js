/* Youth Bridge service worker: lets the student app and its lessons work without internet. */
const CACHE = 'yb-shell-v5';
const SHELL = ['/app/', '/css/app.css', '/js/common.js', '/js/app.js', '/manifest.webmanifest', '/img/logo-color.png', '/img/logo-white.png', '/img/icon.png', '/img/icon-white.png', '/img/pwa-192.png', '/login/', '/css/login.css', '/js/login.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', (e) => { if (e.data === 'refresh') caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => fetch(u, { cache: 'reload' }).then((r) => r.ok && c.put(u, r)).catch(() => {})))); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; // API always goes to the network
  // network first (so updates show up), fall back to the saved copy when offline
  e.respondWith(fetch(r).then((res) => { if (res.ok && (SHELL.includes(u.pathname) || u.pathname.startsWith('/img/') || u.pathname.startsWith('/audio/'))) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then((m) => m || (r.mode === 'navigate' ? caches.match('/app/') : Response.error()))));
});
