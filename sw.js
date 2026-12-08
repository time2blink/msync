// Оболочка приложения: сначала сеть (чтобы обновления приходили сразу), без сети — из кэша.
const CACHE = 'msync-shell-v134';
const SHELL = ['./', 'index.html', 'styles.css', 'neon.css', 'material.css', 'apple.css', 'ocean.css', 'icon.svg', 'manifest.webmanifest', 'js/boot.js', 'js/core/crypto.js', 'js/core/days.js', 'js/core/features.js', 'js/core/history.js', 'js/core/images.js', 'js/core/share.js', 'js/core/spring.js', 'js/core/state.js', 'js/core/store.js', 'js/core/sync.js', 'js/core/time.js', 'js/core/schema.js', 'js/core/money.js', 'js/core/secrets.js', 'js/core/links.js', 'js/core/rels.js', 'js/core/plan.js',
  'js/core/report.js', 'js/core/s3.js', 'js/core/files.js', 'js/core/inbox.js', 'js/core/shared.js', 'js/ui/app.js', 'js/ui/ripple.js', 'js/ui/md-edit.js', 'js/ui/fields.js'];

self.addEventListener('install', (e) => {
  // cache: 'reload' — в оболочку кладём свежие файлы с сервера, а не копии из HTTP-кэша браузера.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});

// Нажали на напоминание (на телефоне оно показано через сервис-воркер): открываем приложение.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((cs) => (cs.length ? cs[0].focus() : self.clients.openWindow('./'))));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // запросы к GitHub не трогаем
  // cache: 'no-cache' — каждый файл сверяется с сервером. Без этого браузер мог взять один модуль
  // из своего HTTP-кэша, а соседний свежим: после обновления новая панель кнопок вставляла ==маркер==,
  // а старый показ разметки его не понимал.
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
});
