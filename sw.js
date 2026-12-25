// Service worker Dashboard Beli Putus
// Hanya menyimpan "cangkang" aplikasi (HTML, ikon, pustaka). Data laporan dan permintaan ke server TIDAK pernah disimpan.
const VERSION = 'v1';
const SHELL_CACHE = 'dbp-shell-' + VERSION;
const LIB_CACHE = 'dbp-lib-' + VERSION;
const SHELL = ['./', './index.html', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
const LIB_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('dbp-') === 0 && k !== SHELL_CACHE && k !== LIB_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;                      // POST ke server data tidak disentuh
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // Halaman: jaringan dulu supaya pembaruan cepat terlihat, cache saat offline
    if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
      event.respondWith(
        fetch(req).then(res => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then(c => c.put('./index.html', copy));
          return res;
        }).catch(() => caches.match('./index.html'))
      );
      return;
    }
    event.respondWith(caches.match(req).then(hit => hit || fetch(req)));
    return;
  }

  if (LIB_HOSTS.indexOf(url.hostname) >= 0) {
    event.respondWith(
      caches.open(LIB_CACHE).then(cache =>
        cache.match(req).then(hit => {
          const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || net;
        })
      )
    );
  }
  // host lain (mis. script.google.com): langsung ke jaringan
});
