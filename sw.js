// Offline-Speicher für die Demo: lädt aus dem Netz, ohne Empfang aus dem Gerätespeicher
const SPEICHER = 'protokolle-v1';
const DATEIEN = ['index.html', 'inbetriebnahme.html', 'entstoerung.html', 'GUH_Logo.png',
  'css/style.css', 'css/inbetriebnahme.css', 'css/entstoerung.css',
  'js/formular.js', 'js/inbetriebnahme.js', 'js/inbetriebnahme-daten.js', 'js/entstoerung.js', 'js/entstoerung-daten.js',
  'fonts/montserrat-latin-400-normal.woff2', 'fonts/montserrat-latin-600-normal.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SPEICHER).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== SPEICHER).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(antwort => {
    const kopie = antwort.clone();
    caches.open(SPEICHER).then(c => c.put(e.request, kopie));
    return antwort;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
