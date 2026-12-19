// Bump when changing the offline assets. Let existing tabs finish on their worker.
const cacheName = "openbee-offline-v1";
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(["/offline.html", "/bee-192.png"])),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter(
            (name) => name.startsWith("openbee-offline-") && name !== cacheName,
          )
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Never cache application responses or retry writes. Preserve HTTP errors.
  const icon = url.pathname === "/bee-192.png";
  if (
    !icon &&
    (request.mode !== "navigate" || url.pathname.startsWith("/api/"))
  )
    return;
  event.respondWith(
    fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return (
        (await cache.match(icon ? "/bee-192.png" : "/offline.html")) ||
        Response.error()
      );
    }),
  );
});
