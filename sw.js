const CACHE_NAME = "mm-site-v20261224-1";
const CORE_ASSETS = [
  "/",
  "/manifest.json",
  "/images/logo.png",
  "/js/main.js"
];

function isBypassPath(pathname) {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/callback") ||
    pathname === "/sw.js"
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : Promise.resolve()))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // एडमिन पैनल, सभी API और sw.js को हमेशा सीधे नेटवर्क से लोड करें (कभी कैश न करें)
  if (isBypassPath(url.pathname)) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  // HTML पेज, JSON डेटा और RSS/Sitemap के लिए Network-First (ऑफ़लाइन होने पर ही कैश)
  const isDocOrData =
    req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html") ||
    url.pathname.startsWith("/data/") ||
    url.pathname.endsWith(".xml") ||
    url.pathname.endsWith(".json");

  if (isDocOrData) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("/")))
    );
    return;
  }

  // पब्लिक CSS, JS और इमेज के लिए Stale-While-Revalidate (तेज़ लोडिंग + बैकग्राउंड अपडेट)
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
