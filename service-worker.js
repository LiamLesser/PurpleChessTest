const CACHE_NAME = "purplechess-pwa-v30";
const APP_SHELL = [
  "./index.html",
  "./Improved.html",
  "./PurpleChess%20-%20Apply.html",
  "./PurpleChess%20-%20Changelog.html",
  "./PurpleChess%20-%20FAQ.html",
  "./PurpleChess%20-%20Resources.html",
  "./PurpleChess%20-%20Rules.html",
  "./PurpleChess%20-%20Staff.html",
  "./PurpleChess%20-%20Store.html",
  "./PurpleChess%20-%20Wiki.html",
  "./PurpleChess%20Practice%20Stats.html",
  "./forums.html",
  "./login.html",
  "./register.html",
  "./store.html",
  "./manifest.webmanifest",
  "./pwa-register.js",
  "./changelog.js",
  "./styles/rank-badges.css",
  "./pwa-icons/apple-touch-icon-v8.png",
  "./PurpleChessLogo.png",
  "./PurpleChessWordmark.png",
  "./pwa-icons/icon-32.png",
  "./pwa-icons/icon-128.png",
  "./pwa-icons/icon-192.png",
  "./pwa-icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((cacheName) => cacheName.startsWith("purplechess-pwa-") && cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  const isStaticAsset = /\.(?:css|js|mjs|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|otf|webmanifest)$/i.test(
    url.pathname
  );
  const isNavigation = request.mode === "navigate";
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    (!isNavigation && (url.search || !isStaticAsset))
  ) return;

  event.respondWith(
    (async () => {
      let response;
      try {
        response = await fetch(request);
      } catch {
        const cachedResponse = await caches.match(request, { ignoreSearch: isNavigation });
        if (cachedResponse) return cachedResponse;
        if (isNavigation) {
          return caches.match("./index.html").then((response) => response || Response.error());
        }
        return Response.error();
      }

      if (response.ok) {
        try {
          const cache = await caches.open(CACHE_NAME);
          const cacheKey = isNavigation ? new Request(`${url.origin}${url.pathname}`) : request;
          await cache.put(cacheKey, response.clone());
        } catch (error) {
          console.error("Could not cache a PurpleChess resource:", error);
        }
      }
      return response;
    })()
  );
});
