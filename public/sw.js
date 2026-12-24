// Lets the register open without a connection. Pages come from the network first and from the copy only
// when that fails; build files never change under the same name, so the copy is used straight away.
// API calls are never cached here: lib/offline.ts keeps what the register needs.
const CACHE = "pos-shell-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((n) => n.startsWith("pos-shell-") && n !== CACHE).map((n) => caches.delete(n))),
      )
      .then(() => self.clients.claim()),
  );
});

// The page lists the files it loaded before this worker was in charge.
self.addEventListener("message", (event) => {
  if (!Array.isArray(event.data?.keep)) return;
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      for (const url of event.data.keep) {
        if (!(await cache.match(url))) await cache.add(url).catch(() => {});
      }
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - 500)).map((key) => cache.delete(key)));
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !url.pathname.startsWith("/shop")) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put(url.pathname, copy)));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (await cache.match(url.pathname)) ?? (await cache.match("/register")) ?? Response.error();
        }),
    );
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const saved = await cache.match(request);
        if (saved) return saved;
        const response = await fetch(request);
        if (response.ok) event.waitUntil(cache.put(request, response.clone()));
        return response;
      }),
    );
  }
});
