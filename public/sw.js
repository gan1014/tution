/*
 * THE GIRLS service worker
 * - App shell: cache-first for static assets, network-first for navigations
 *   with an offline fallback page.
 * - PRIVATE DATA IS NEVER CACHED: API calls, Supabase requests and all
 *   authenticated responses bypass the cache entirely.
 */
const VERSION = "tg-v1.0.0";
const SHELL_CACHE = `${VERSION}-shell`;
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(["/login", OFFLINE_URL, "/manifest.webmanifest", "/icons/icon-192.png"]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Never touch dynamic/private data
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/") || url.origin.includes("supabase")) {
    return;
  }

  // Navigations: network first, offline → fallback shell.
  // Never cache authenticated /teacher or /parent HTML responses.
  if (req.mode === "navigate") {
    const isPublicShell = url.pathname === "/login" || url.pathname === OFFLINE_URL;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (isPublicShell && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          isPublicShell
            ? caches.match(req).then((r) => r || caches.match(OFFLINE_URL))
            : caches.match(OFFLINE_URL)
        )
    );
    return;
  }

  // Static assets: cache first (fonts, icons, immutable chunks)
  const isStatic =
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/_next/static/");
  if (isStatic) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(req, copy)).catch(() => {});
            return res;
          })
      )
    );
  }
});
