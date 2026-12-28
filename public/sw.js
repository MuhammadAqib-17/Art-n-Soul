/*
 * Service worker for the dashboard only (scope /admin).
 * It stores one plain "you are offline" page and the icon. It never stores
 * dashboard pages, customer details, private images or API answers.
 */
const CACHE = "admin-shell-v1";
const OFFLINE = "/admin-offline.html";

self.addEventListener("install", (event) => { event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE))); });
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("admin-shell-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (event) => { if (event.data === "activate") self.skipWaiting(); });

self.addEventListener("fetch", (event) => {
  // Only full page loads are touched, and only when the network fails.
  if (event.request.mode === "navigate") event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data.json(); } catch { /* an empty push still shows something */ }
  event.waitUntil(self.registration.showNotification(data.title || "News from the store", {
    body: data.body || "", tag: data.tag || "store", icon: "/admin/icon/192", badge: "/admin/icon/192", data: { href: data.href || "/admin" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.href, self.location.origin);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/admin")) return;
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(async (windows) => {
    const open = windows.find((w) => new URL(w.url).pathname.startsWith("/admin"));
    if (!open) return self.clients.openWindow(url.href);
    await open.focus();
    return open.navigate(url.href).catch(() => self.clients.openWindow(url.href));
  }));
});
