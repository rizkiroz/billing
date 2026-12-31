const CACHE_NAME = "kyarro-billing-v3";
const ASSETS = [
  "/billing/",
  "/billing/index.html",
  "/billing/manifest.json",
  "/billing/icon-192.png",
  "/billing/icon-512.png"
];

const ONESIGNAL_SCOPE_PREFIX = "/billing/push/onesignal/";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Lewati request non-GET, lintas origin, worker/scope OneSignal, dan API OneSignal
  const isOneSignalPath =
    url.pathname.includes("OneSignalSDK") ||
    url.pathname.startsWith(ONESIGNAL_SCOPE_PREFIX);
  const isOneSignalHost =
    url.hostname.endsWith("onesignal.com") ||
    url.hostname.endsWith("onesignalapi.com");

  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    isOneSignalPath ||
    isOneSignalHost
  ) {
    return;
  }

  // Untuk navigasi HTML, utamakan jaringan agar tidak nyangkut di versi lama
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/billing/index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
