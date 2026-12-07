/* Offline support for เช็คน้ำ เช็คลม.
   The app page is network-first so updates arrive at once, with the cached copy
   used when there is no signal. Map tiles the user has already looked at are kept
   (no bulk download: OpenStreetMap does not allow it). */
const V = "sfc-v2.0";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== "sfc-tiles" && k !== "sfc-lib").map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function trim(name, max) {
  const c = await caches.open(name), ks = await c.keys();
  for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]);
}
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (r.mode === "navigate" || (u.origin === location.origin && /(\/|\.html)$/.test(u.pathname))) {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(u.origin + u.pathname, cp)); } return res; })
      .catch(() => caches.match(u.origin + u.pathname).then(m => m || caches.match("./index.html")).then(m => m || caches.match("./"))));
    return;
  }
  if (u.hostname === "tile.openstreetmap.org") {
    e.respondWith(caches.open("sfc-tiles").then(c => c.match(r).then(hit => hit || fetch(r).then(res => {
      if (res.ok) { c.put(r, res.clone()); trim("sfc-tiles", 4000); }
      return res;
    }))));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$|www\.gstatic\.com$/.test(u.hostname)) {
    e.respondWith(caches.open("sfc-lib").then(c => c.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok || res.type === "opaque") c.put(r, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (u.origin === location.origin) e.respondWith(caches.match(r).then(hit => hit || fetch(r)));
});
