// Offline režim: obrazovka Nákup sa otvorí aj bez signálu. Dáta sú v IndexedDB, tu je len kód a štýly.
const SHELL = "obal-v1";
const STATIC = "subory-v1";
const PAGES = ["/nakup", "/offline"];
// V obchode je signál často slabý, nie žiadny. Dlhšie čakať nemá zmysel, keď máme uloženú kópiu.
const PATIENCE_MS = 2500;

/** Uloží stránku aj všetky súbory, ktoré potrebuje. Až keď je všetko stiahnuté, nahradí starú verziu. */
async function storePage(path) {
  const response = await fetch(path, { credentials: "same-origin", cache: "no-store" });
  // Presmerovanie na prihlásenie sa nesmie uložiť ako nákup.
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
      // Písma sú uvedené iba v štýloch.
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
  // Súbory starých verzií už nikto nepotrebuje.
  const keep = new Set(files.map((f) => new URL(f, location.origin).href));
  const cache = await caches.open(STATIC);
  for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request);
}

self.addEventListener("install", (event) => {
  event.waitUntil(refresh().catch((e) => console.warn("Offline kópia sa neuložila:", e)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== SHELL && name !== STATIC) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener("message", (event) => {
  if (event.data === "uloz-nakup") event.waitUntil(refresh().catch((e) => console.warn("Offline kópia sa neobnovila:", e)));
});

async function navigate(request) {
  const { pathname } = new URL(request.url);
  const cached = await caches.match(pathname === "/nakup" ? "/nakup" : "/offline", { cacheName: SHELL });
  const network = fetch(request);
  if (!cached) return network;
  if (pathname !== "/nakup") return network.catch(() => cached);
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
    // Názov obsahuje odtlačok obsahu, uložený súbor je vždy správny.
    event.respondWith(caches.match(request, { cacheName: STATIC }).then((hit) => hit ?? fetch(request)));
  }
});
