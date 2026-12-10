// Service worker da versão publicada (Android e navegador): abre sem internet com a última cópia baixada.
// Sempre tenta a rede primeiro, então uma versão nova chega na próxima abertura com internet.
// O app do Windows, do macOS e do Linux (servido em 127.0.0.1) não registra este arquivo.
const CACHE = "aurora-rig-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return; // GitHub e outros: sem cache
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy))); }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("./") : Response.error()))),
  );
});
