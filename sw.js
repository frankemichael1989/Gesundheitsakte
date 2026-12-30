'use strict';
// Bei jeder Änderung an den App-Dateien die Versionsnummer erhöhen.
const CACHE = 'gesundheitsakte-v7';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'fonts/plusjakartasans-latin.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-48.png',
  'js/config.js', 'js/store.js', 'js/drive.js', 'js/core/model.js', 'js/core/templates.js', 'js/core/hints.js', 'js/core/layout.js', 'js/core/sync.js',
  'js/ui/app.js', 'js/ui/dom.js', 'js/ui/fields.js', 'js/ui/today.js', 'js/ui/entry.js', 'js/ui/conditions.js', 'js/ui/settings.js',
  'vendor/pdf-lib.min.js', 'js/files.js', 'js/core/meds.js', 'js/core/pdf.js', 'js/core/filesync.js', 'js/core/lists.js',
  'js/ui/akte.js', 'js/ui/meds.js', 'js/ui/letters.js', 'js/ui/emergency.js', 'js/ui/deliver.js', 'js/core/stats.js', 'js/core/xlsx.js', 'js/core/ics.js',
  'js/ui/history.js', 'js/ui/report.js', 'js/ui/appointments.js', 'js/ui/charts.js',
  'js/core/scan.js', 'js/ui/scan.js', 'js/ui/photos.js', 'js/ui/bodymap.js',
  'js/core/crypto.js', 'js/vault.js', 'js/sos.js', 'js/pin.js', 'js/ui/lock.js', 'js/ui/security.js'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('gesundheitsakte-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
// Erst das Netz (Updates kommen sofort an), ohne Netz der Zwischenspeicher. Google-Anfragen nie anfassen.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(c => c || caches.match('index.html'))));
});
