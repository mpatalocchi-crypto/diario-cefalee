// Copia locale dell'app per l'uso offline. Cambiare VERSIONE a ogni aggiornamento pubblicato.
const VERSIONE = "diario-cefalee-0.1.0";
const FILE = ["./", "index.html", "config.js", "core.js", "export.js", "dropbox.js", "app.js", "manifest.webmanifest",
  "logo-asl3.png", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "jspdf.umd.min.js", "xlsx.full.min.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSIONE).then(c => c.addAll(FILE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== VERSIONE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
// Solo i file dell'app passano dalla cache; le chiamate a Dropbox vanno sempre in rete
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
