// Offline-capable service worker: the website opens and works without internet.
const V = "lab-v39";
const CORE = ["./", "404.html", "index.html", "default-tests.js", "legacy-defaults.js", "features.js", "extras.js", "modal-guard.js", "advice.js", "logo.js", "codes.js", "firebase-config.js", "manifest.webmanifest", "dpa.html", "favicon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
const LIBS = [
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"
];
const HOSTS = ["www.gstatic.com", "cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.all(CORE.map(u => c.add(u).catch(() => {})));
    await Promise.all(LIBS.map(u => fetch(u, { mode: "no-cors" }).then(r => c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  const same = u.origin === location.origin;
  if (!same && !HOSTS.includes(u.hostname)) return;          // Firestore / Auth calls are handled by Firebase itself
  e.respondWith((async () => {
    const c = await caches.open(V);
    try {
      const res = await fetch(r, same ? { cache: "no-cache" } : undefined);   // always check for the newest copy of our own files
      if (res && (res.ok || res.type === "opaque")) c.put(r, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      const hit = await c.match(r, { ignoreSearch: true });
      if (hit) return hit;
      if (r.mode === "navigate") { const i = await c.match("index.html", { ignoreSearch: true }) || await c.match("./"); if (i) return i; }
      return new Response("Offline", { status: 503 });
    }
  })());
});
