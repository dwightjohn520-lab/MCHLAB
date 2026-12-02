"use strict";

const CACHE_NAME = "mch-bdtms-shell-v5";
const IMAGE_CACHE = "mch-bdtms-photos-v1";
const MAX_PHOTOS = 12;
const APP_SHELL = [
  "./",
  "./index.html",
  "./config.js",
  "./manifest.webmanifest",
  "./assets/css/styles.css",
  "./assets/js/app.js",
  "./assets/images/app-icon.svg",
  "./assets/images/favicon-32.png",
  "./assets/images/pwa-icon-180.png",
  "./assets/images/pwa-icon-192.png",
  "./assets/images/pwa-icon-512.png",
  "./assets/images/pwa-icon-maskable-512.png",
  "./assets/images/avatar-placeholder.svg",
  "./assets/images/hospital-logo.png",
  "./assets/images/lab-01.svg",
  "./assets/images/lab-02.svg",
  "./assets/images/lab-03.svg",
  "./assets/images/lab-04.svg",
  "./assets/images/lab-05.svg"
];
const INDEX_URL = new URL("./index.html", self.registration.scope).href;

function cacheThenReturn(key, response) {
  if (!response || !response.ok) return Promise.resolve(response);
  const copy = response.clone();
  return caches.open(CACHE_NAME)
    .then((cache) => cache.put(key, copy))
    .then(() => response, () => response);
}

function trimPhotoCache(cache) {
  return cache.keys().then((keys) => {
    const extra = keys.length - MAX_PHOTOS;
    return Promise.all(keys.slice(0, Math.max(0, extra)).map((key) => cache.delete(key)));
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(APP_SHELL.map((path) =>
        cache.add(new URL(path, self.registration.scope).href).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("mch-bdtms-shell-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET") return;

  /* Lab photos from the internet: show the cached copy when offline. */
  if (url.hostname === "images.unsplash.com") {
    event.respondWith(
      caches.open(IMAGE_CACHE).then((cache) => cache.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && (response.ok || response.type === "opaque")) {
            cache.put(request, response.clone()).then(() => trimPhotoCache(cache)).catch(() => null);
          }
          return response;
        });
      }))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => cacheThenReturn(INDEX_URL, response))
        .catch(() => caches.match(INDEX_URL))
    );
    return;
  }

  if (/\b(config\.js|app\.js|styles\.css|manifest\.webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => cacheThenReturn(request, response))
        .catch(() => caches.match(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request)
      .then((cached) => cached || fetch(request).then((response) => cacheThenReturn(request, response)))
  );
});
