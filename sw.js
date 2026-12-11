importScripts('./startup-assets.js');

const CACHE_NAME = 'be-cham-ngoan-v14';

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './utilities.css',
  './app.js',
  './db.js',
  './audio.js',
  './startup-assets.js',
  './manifest.json',
  './assets/vendor/confetti.js',
  './assets/vendor/fonts.css',
  ...STARTUP_IMAGES,
  ...STARTUP_FONTS,
  './assets/icon-512.png',
  './assets/favicon.png',
  './assets/favicon.ico',
  './assets/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isCodeOrDoc =
    request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.json');

  if (isCodeOrDoc) {
    // Network-first for app shell so GitHub Pages updates appear immediately, fallback to cache offline
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (request.mode === 'navigate') return (await caches.match('./index.html')) || Response.error();
          return Response.error();
        })
    );
    return;
  }

  // Cache-first for static image assets
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
