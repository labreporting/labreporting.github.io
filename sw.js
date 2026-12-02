// Minimal service worker so the website can be installed as an app.
// It does not store anything, so lab data and new updates always come straight from the internet.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
