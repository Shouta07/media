
const CACHE = "mukashi-v4";
const korean = "/tenten/";
const chinese = "/tenten/zh-tw/";
const shell = [korean, chinese, "/tenten/mukashi.css", "/tenten/mukashi.js", "/tenten/icon-192.png"];
const images = new Set(["https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Dogo_onsen_honkan_long_exposure.jpg/1280px-Dogo_onsen_honkan_long_exposure.jpg","https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/First_Dogo_Onsen_station_1895.jpg/960px-First_Dogo_Onsen_station_1895.jpg"]);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("mukashi-") && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === self.location.origin &&
      ["/tenten", korean, chinese, "/tenten/zh-tw", "/tenten/index.html", "/tenten/zh-tw/index.html"].includes(url.pathname)) {
    const page = url.pathname.startsWith("/tenten/zh-tw") || url.searchParams.get("lang") === "zh-TW" ? chinese : korean;
    event.respondWith(fetch(request).catch(() => caches.match(page)));
  } else if ((url.origin === self.location.origin && shell.includes(url.pathname)) || images.has(url.href)) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const stored = await cache.match(request);
      if (stored) return stored;
      const response = await fetch(request);
      if (response.ok || (response.type === "opaque" && images.has(url.href))) {
        await cache.put(request, response.clone());
      }
      return response;
    }));
  }
});
