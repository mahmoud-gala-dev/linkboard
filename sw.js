/* Linkboard service worker — network-first with offline fallback.
   Fetches bypass the HTTP cache (cache: 'reload') so a deploy reaches open
   tabs on the next load instead of waiting out GitHub Pages' max-age. */
const CACHE = 'lb-v6';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './assets/icon.svg',
  './css/app.css', './css/refresh.css', './css/devtools.css', './css/iconlib.css', './css/bgallery.css', './css/controls.css',
  './vendor/open-props.min.css',
  './js/config.js', './js/icons.js', './js/db.js', './js/ui.js', './js/widgets.js', './js/features.js',
  './js/demo.js', './js/v2.js', './js/bgallery.js', './js/main.js', './js/v3core.js',
  './js/iconlib.js', './js/devtools.js', './js/devtools2.js', './js/accounts.js', './js/polish.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'reload' }).then((resp) => {
      if (resp && resp.ok) {
        const copy = resp.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return resp;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
  );
});
