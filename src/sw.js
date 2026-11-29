// Service worker: tiene in cache i file dell'app per usarla offline.
// Cambia VERSION quando modifichi i file, così la cache si aggiorna.
const VERSION = "fc-v0.1.0";
const FILES = [
  "./", "./index.html", "./styles.css", "./app.js", "./samples.js", "./manifest.webmanifest",
  "./core/parser.js", "./core/checker.js", "./core/session.js", "./core/leitner.js", "./core/store.js",
  "./icons/icon-192.png", "./icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Prima la cache, poi la rete.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
