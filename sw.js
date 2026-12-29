'use strict';
// Bei jeder Veröffentlichung VERSION hier und APP_VERSION in app.js erhöhen.
const VERSION = '1.0.0';
const PREFIX = 'rechne-wie-ein-fuchs-';
const CACHE = PREFIX + VERSION;
const SHELL = new URL('./', self.registration.scope).href;
const ASSETS = ['style.css', 'game.js', 'app.js', 'manifest.webmanifest', 'fox.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png'];
const urls = [SHELL, ...ASSETS.map(asset => new URL(asset, SHELL).href)];

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try {
    await cache.addAll(urls.map(url => new Request(url, {cache: 'reload'})));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
  // Kein skipWaiting: Die neue Version startet erst nach Tipp auf „Installieren“.
})()));

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const {request} = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const page = url.origin + url.pathname;
  const target = request.mode === 'navigate' && (page === SHELL || page === SHELL + 'index.html') ? SHELL : page;
  if (!urls.includes(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(target) || fetch(request);
  })());
});
