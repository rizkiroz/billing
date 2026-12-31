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
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Lewati lintas origin (Apps Script / CDN), worker/scope OneSignal, dan API OneSignal
  const isOneSignalPath =
    url.pathname.includes("OneSignalSDK") ||
    url.pathname.startsWith(ONESIGNAL_SCOPE_PREFIX);
  const isOneSignalHost =
    url.hostname.endsWith("onesignal.com") ||
    url.hostname.endsWith("onesignalapi.com");

  if (url.origin !== self.location.origin || isOneSignalPath || isOneSignalHost) {
    return;
  }

  // Navigasi / HTML: Network-First agar index.html & ?view=admin selalu segar
  const isHtmlNavigation =
    request.mode === "navigate" ||
    url.pathname === "/billing/" ||
    url.pathname.endsWith("/index.html");

  if (isHtmlNavigation) {
    event.respondWith(
      fetch(new Request(request, { cache: "no-store" }))
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/billing/index.html", copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match("/billing/index.html"))
        )
    );
    return;
  }

  // Aset statis lain: Cache-First + update latar belakang
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
