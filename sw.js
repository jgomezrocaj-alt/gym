// Service worker: guarda toda la app para usarla sin internet
// y se actualiza sola cuando cambia VERSION.
const VERSION = '1.4.1';
const CACHE = `gym-${VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './js/app.js',
  './js/db.js',
  './js/routine.js',
  './js/viewer3d.js',
  './js/push.js',
  './js/config.js',
  './vendor/three.module.min.js',
  './vendor/three.core.js',
  './fonts/barlow-condensed-latin-500-normal.woff2',
  './fonts/barlow-condensed-latin-700-normal.woff2',
  './fonts/barlow-condensed-latin-800-normal.woff2',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './splash/splash-1320x2868.png',
  './splash/splash-1260x2736.png',
  './splash/splash-1206x2622.png',
  './splash/splash-1290x2796.png',
  './splash/splash-1179x2556.png',
  './splash/splash-1284x2778.png',
  './splash/splash-1170x2532.png',
  './splash/splash-1125x2436.png',
  './splash/splash-1080x2340.png',
  './splash/splash-1242x2688.png',
  './splash/splash-828x1792.png',
  './splash/splash-750x1334.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // cache: 'reload' evita coger archivos viejos de la caché HTTP
      cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gym-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Aviso de fin de descanso: el servidor manda un push vacío a la hora exacta;
// el texto (siguiente ejercicio) lo guarda la app en el propio móvil.
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let label = '';
    try {
      const r = await (await caches.open('state-rest')).match('rest-next');
      if (r) label = (await r.json()).label || '';
    } catch (_) { /* */ }
    await self.registration.showNotification('Descanso terminado', {
      body: label ? `Siguiente: ${label}` : 'A por la siguiente serie',
      tag: 'rest',
      renotify: true,
      silent: false,
      vibrate: [300, 120, 300, 120, 400],
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
    });
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (all.length) return all[0].focus();
    return self.clients.openWindow('./');
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navegación: siempre la página de la app (funciona sin internet)
  if (req.mode === 'navigate' && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'))) {
    event.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((r) => r || fetch(req))
    );
    return;
  }

  // Resto: primero caché, si no, red (y se guarda)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
