const CACHE_NAME = "student-os-shell-v10";
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/branding/app-icon.png",
  "/branding/student-os-logo.png",
];

// Core theme stickers precached for instant offline display on phones.
const STICKER_ASSETS = [
  "/images/naruto/naruto-emblem.png",
  "/images/naruto/naruto-fox.png",
  "/images/one-piece/op-hat.png",
  "/images/one-piece/op-ship.png",
  "/images/bleach/bleach-blade.png",
  "/images/bleach/bleach-flames.png",
  "/images/bleach/bleach-mask.png",
  "/images/aot/bgclear_transparent_736x736(9).png",
  "/images/aot/bgclear_transparent_736x714.png",
  "/images/demon-slayer/bgclear_transparent_600x600.png",
  "/images/bts/bts-army-orbit.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL);
      // Use allSettled so an individual optional asset never blocks SW install.
      await Promise.allSettled(
        STICKER_ASSETS.map((url) =>
          fetch(url).then((res) => (res.ok ? cache.put(url, res) : undefined)),
        ),
      );
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)),
        ),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/")
  ) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            caches.open(CACHE_NAME).then((cache) => cache.put("/", response.clone()));
          }
          return response;
        })
        .catch(
          async () =>
            (await caches.match(request)) || (await caches.match("/")) || Response.error(),
        ),
    );
  } else if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname.startsWith("/branding/")
  ) {
    // Cache-first for static bundles, theme stickers, and branding assets (offline-ready).
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
            }
            return response;
          }),
      ),
    );
  }
});
