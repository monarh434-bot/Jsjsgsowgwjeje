self.addEventListener("install", event => {
  event.waitUntil(
    caches.open("roomcrypt-ultra-v1").then(cache =>
      cache.addAll(["./", "./index.html", "./app.js", "./manifest.json"])
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});