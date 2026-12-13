self.addEventListener("install", (e) =>
  e.waitUntil(caches.open("ev1").then((c) => c.add("/offline.html"))),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.mode === "navigate" &&
    !new URL(e.request.url).pathname.startsWith("/api/")
  )
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
});
