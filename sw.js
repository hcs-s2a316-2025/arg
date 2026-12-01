// ネット優先: つながっていれば毎回新しいファイルを取りに行く。
// オフラインのときだけ、保存しておいたファイルを使う。
// (VERSION はふだん変えなくてよい。保存するファイルの一覧 FILES を変えたときだけ上げる)
const VERSION = 'v4';
const CACHE = `app-${VERSION}`;
const FILES = [
  './', './index.html', './offline.html',
  './css/style.css', './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request).then((hit) =>
          hit || (e.request.mode === 'navigate' ? caches.match('./offline.html') : undefined)
        )
      )
  );
});
