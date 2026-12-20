// Haritam - çevrimdışı açılış için service worker (v4)
// harita.html ile AYNI klasörde durmalı.
const CACHE = 'haritam-v4';
const LOCAL = ['harita.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const CDN = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers.png',
  'https://unpkg.com/leaflet@1.9.4/dist/images/layers-2x.png',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  'https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.1.3/leaflet-maplibre-gl.js'
];
const VEC_CACHE = 'haritam-vec-v1';
const VEC_MAX = 1500;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(LOCAL.concat(CDN).map(function (u) {
        return c.add(u).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== VEC_CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Uygulama dosyaları: önce internet, olmazsa önbellek
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) {
          const copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || caches.match('harita.html'); });
      })
    );
    return;
  }

  // Leaflet dosyaları: önce önbellek
  if (url.hostname === 'unpkg.com') {
    e.respondWith(
      caches.match(req).then(function (m) {
        return m || fetch(req).then(function (r) {
          if (r && r.ok) {
            const copy = r.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return r;
        });
      })
    );
  }
  // Vektör harita (stil, parça, yazı tipi): önce internet, olmazsa önbellek
  if (url.hostname === 'tiles.openfreemap.org') {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) {
          const copy = r.clone();
          caches.open(VEC_CACHE).then(function (c) {
            c.put(req, copy).then(function () { return c.keys(); }).then(function (ks) {
              if (ks.length > VEC_MAX) return Promise.all(ks.slice(0, ks.length - VEC_MAX + 200).map(function (k) { return c.delete(k); }));
            });
          }).catch(function () {});
        }
        return r;
      }).catch(function () {
        return caches.match(req).then(function (m) { return m || Response.error(); });
      })
    );
    return;
  }
  // Harita parçaları, arama, rota, Firebase: service worker karışmaz
});
