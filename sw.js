// ネット優先（つながるときは常に最新を取る）。つながらないときだけ、前に取った分を使う。
// ふだんは VERSION を変えなくてよい。キャッシュを作り直したいときだけ上げる。
const VERSION = 'v2';
const CACHE = `oc-arg-${VERSION}`;
const FILES = [
  './', './index.html', './offline.html',
  './css/style.css', './js/chat.js',
  './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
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
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;   // 外部(フォント等)は触らない

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        // ?staff や ?mode=... がついていても、同じページとして探す
        caches.match(req, { ignoreSearch: true }).then((hit) =>
          hit || (req.mode === 'navigate' ? caches.match('./offline.html') : Response.error())
        )
      )
  );
});
