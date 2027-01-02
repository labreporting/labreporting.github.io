// Offline-capable service worker: the website opens and works without internet.
const V = "lab-v192";
// NOTIFY = true  -> labs see the "New update available" popup for THIS version (use only for important updates).
// NOTIFY = false -> the app quietly reloads by itself when nothing is being typed (small fixes).
const NOTIFY = false;
const CORE = ["./", "404.html", "index.html", "app.css", "app.js", "default-tests.js", "legacy-defaults.js", "features.js", "extras.js", "modal-guard.js", "advice.js", "logo.js", "codes.js", "firebase-config.js", "manifest.webmanifest", "dpa.html", "favicon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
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
    const lim = (u, o, ms) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms); return fetch(u, Object.assign({}, o, { signal: ac.signal })).finally(() => clearTimeout(t)); };   // a slow network must not stall the install
    await Promise.all(CORE.map(u => lim(new Request(u, { cache: "reload" }), {}, 20000).then(r => { if (r.ok) return c.put(u, r); }).catch(() => {})));
    await Promise.all(LIBS.map(u => lim(u, { mode: "no-cors" }, 25000).then(r => c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));

// Speed first: a file we already have on this device is shown at once and refreshed in the background.
// (Waiting for the network made the app very slow when mobile data is on but the internet does not answer.)
// Every new version of the app has a new cache name (V above), so updated files are fetched fresh on install.
const timed = (r, ms, opt) => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms); return fetch(r, Object.assign({}, opt || {}, { signal: ac.signal })).finally(() => clearTimeout(t)); };
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || r.cache === "no-store" || u.pathname.endsWith("/sw.js")) return;   // the clock check (no-store) and the worker file itself always go to the network
  const same = u.origin === location.origin;
  if (!same && !HOSTS.includes(u.hostname)) return;          // Firestore / Auth calls are handled by Firebase itself
  e.respondWith((async () => {
    const c = await caches.open(V);
    // The admin console, the app manifests and the app icons always try the network first, so they are never an old copy.
    if (same && /\/(admin\.(html|css|js|webmanifest)|home\.html|manifest\.webmanifest|icon-(192|512)\.png)$/.test(u.pathname)) {
      try { const res = await timed(r, 8000, { cache: "no-cache" }); if (res && res.ok) c.put(r, res.clone()).catch(() => {}); return res; }
      catch (err) { const h = await c.match(r, { ignoreSearch: true }); return h || new Response("Offline", { status: 503 }); }
    }
    let hit = await c.match(r, { ignoreSearch: true });
    // Only the lab app itself may fall back to index.html. Other pages (admin.html, home.html, policy pages) must never turn into the lab website.
    const isApp = u.pathname === "/" || u.pathname.endsWith("/index.html") || u.pathname === new URL("./", location.href).pathname;
    if (!hit && r.mode === "navigate" && isApp) hit = await c.match("index.html", { ignoreSearch: true }) || await c.match("./");
    const refresh = timed(r, 8000, same ? { cache: "no-cache" } : undefined).then(res => { if (res && (res.ok || res.type === "opaque")) c.put(r, res.clone()).catch(() => {}); return res; });
    if (hit) { e.waitUntil(refresh.catch(() => {})); return hit; }
    try { return await refresh; } catch (err) { return new Response("Offline", { status: 503 }); }
  })());
});
