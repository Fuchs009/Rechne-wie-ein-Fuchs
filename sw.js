'use strict';
// Bei jeder Veröffentlichung VERSION hier und APP_VERSION in app.js erhöhen.
const VERSION = '1.5.1';
const PREFIX = 'rechne-wie-ein-fuchs-';
const CACHE = PREFIX + VERSION;
const SHELL = new URL('./', self.registration.scope).href;
const ASSETS = ['style.css', 'fuchsfenster.css', 'fuchsfenster.js', 'neuigkeiten.js', 'fuchs.webp', 'game.js', 'app.js', 'sudoku.js', 'sudoku-app.js', 'kopfrechnen.js', 'kopfrechnen-app.js', 'mehr-logik.js', 'mehr.js', 'mehr-spiele.js', 'spiele.js', 'manifest.webmanifest', 'fox.png', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png'];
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
  const old = (await caches.keys()).filter(key => key.startsWith(PREFIX) && key !== CACHE);
  // Bisherige Version merken, damit die App danach „von … auf …“ zeigen kann. Die kleinste war aktiv, größere wurden nur geladen.
  const from = old.map(key => key.slice(PREFIX.length)).sort((a, b) => a.localeCompare(b, 'en', {numeric: true}))[0];
  if (from) await (await caches.open(CACHE)).put(SHELL + 'vorher', new Response(from));
  for (const key of old) await caches.delete(key);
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
