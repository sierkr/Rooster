// Service worker van de verhuispagina. Vervangt die van de oude app en houdt alleen deze
// uitleg vast, ook zonder internet.
const VERSION = 'verhuisd-1';
const CACHE = `rooster-${VERSION}`;
const BESTANDEN = ['./', './index.html', './verhuisd.js', './manifest.json', './icons/icon-180.png', './icons/icon-192.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(BESTANDEN.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// De voorraad van de oude app weg. Alleen die van Rooster: andere apps staan op hetzelfde adres.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(namen => Promise.all(namen.filter(n => n.startsWith('rooster-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(cache => cache.match(event.request, { ignoreSearch: true }))
      .then(bewaard => bewaard || fetch(event.request))
  );
});
