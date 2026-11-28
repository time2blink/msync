// Оболочка приложения: сначала сеть (чтобы обновления приходили сразу), без сети — из кэша.
const CACHE = 'msync-shell-v12';
const SHELL = ['./', 'index.html', 'styles.css', 'neon.css', 'material.css', 'apple.css', 'icon.svg', 'manifest.webmanifest', 'js/boot.js', 'js/core/crypto.js', 'js/core/days.js', 'js/core/features.js', 'js/core/history.js', 'js/core/images.js', 'js/core/share.js', 'js/core/spring.js', 'js/core/state.js', 'js/core/store.js', 'js/core/sync.js', 'js/core/time.js', 'js/ui/app.js', 'js/ui/ripple.js', 'js/ui/md-edit.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // запросы к GitHub не трогаем
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
});
