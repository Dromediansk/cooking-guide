// Offline mode: the Shopping screen opens even without a signal. Data is in IndexedDB; only code and styles are here.
const SHELL = "shell-v1";
const STATIC = "static-v1";
const PAGES = ["/shopping", "/offline"];
// In a shop the signal is often weak rather than absent. Waiting longer is pointless when we have a stored copy.
const PATIENCE_MS = 2500;

/** Stores the page and every file it needs. Replaces the old version only once everything is downloaded. */
async function storePage(path) {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store" });
  // A redirect to sign-in must not be stored as the shopping list.
  if (!response.ok || response.redirected) return [];
  const html = await response.clone().text();
  const files = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) ?? []);
  const cache = await caches.open(STATIC);
  for (const file of files) {
    if (await cache.match(file)) continue;
    const loaded = await fetch(file);
    if (!loaded.ok) throw new Error(`${file}: ${loaded.status}`);
    await cache.put(file, loaded.clone());
    if (file.split("?")[0].endsWith(".css")) {
      // Fonts are referenced only in the styles.
      for (const [, url] of (await loaded.text()).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        if (!url.startsWith("data:")) files.add(new URL(url, new URL(file, location.origin)).pathname);
      }
    }
  }
  await (await caches.open(SHELL)).put(path, response);
  return [...files];
}

async function refresh() {
  const files = (await Promise.all(PAGES.map(storePage))).flat();
  if (files.length === 0) return;
  // Nobody needs files of old versions any more.
  const keep = new Set(files.map((f) => new URL(f, location.origin).href));
  const cache = await caches.open(STATIC);
  for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request);
}

self.addEventListener("install", (event) => {
  event.waitUntil(refresh().catch((e) => console.warn("The offline copy was not stored:", e)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== SHELL && name !== STATIC) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener("message", (event) => {
  if (event.data === "store-shopping") event.waitUntil(refresh().catch((e) => console.warn("The offline copy was not refreshed:", e)));
});

async function navigate(request) {
  const { pathname } = new URL(request.url);
  const cached = await caches.match(pathname === "/shopping" ? "/shopping" : "/offline", { cacheName: SHELL });
  const network = fetch(request);
  if (!cached) return network;
  if (pathname !== "/shopping") return network.catch(() => cached);
  const slow = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS, cached));
  return Promise.race([network.catch(() => cached), slow]);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(navigate(request));
  } else if (url.pathname.startsWith("/_next/static/")) {
    // The name contains a content hash, so a stored file is always correct.
    event.respondWith(caches.match(request, { cacheName: STATIC }).then((hit) => hit ?? fetch(request)));
  }
});
