import { clientsClaim } from "workbox-core";
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst, NetworkFirst, NetworkOnly } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);
clientsClaim();

// Activate updated service workers immediately so devices never stay stuck on stale bundles
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Never serve dynamic API responses from Service Worker cache
registerRoute(
  ({ url }) => url.pathname.startsWith("/api/"),
  new NetworkOnly(),
  "GET",
);

// Always try the network first for HTML navigations so new deployments appear immediately
const navigationStrategy = new NetworkFirst({
  cacheName: "html-navigations",
  networkTimeoutSeconds: 3,
  plugins: [new CacheableResponsePlugin({ statuses: [200] })],
});

registerRoute(
  new NavigationRoute(
    async ({ event, request, url }) => {
      try {
        return await navigationStrategy.handle({ event, request, url });
      } catch {
        const fallback = await matchPrecache("/index.html");
        if (fallback) return fallback;
        throw new Error("Offline and no cached app shell available.");
      }
    },
    {
      denylist: [/^\/api\//],
    },
  ),
);

// Runtime caching for product images (Unsplash)
registerRoute(
  ({ url }) => /^https:\/\/images\.unsplash\.com\/.*/i.test(url.href),
  new CacheFirst({
    cacheName: "product-images",
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  }),
);

// Runtime caching for Google Fonts
registerRoute(
  ({ url }) => /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i.test(url.href),
  new CacheFirst({
    cacheName: "google-fonts",
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  }),
);

function safeRelativeUrl(value) {
  const raw = String(value || "/").trim();
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) {
    return raw;
  }
  return "/";
}

function safeImageUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return undefined;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return parsed.href;
  } catch {
    return undefined;
  }
  return undefined;
}

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = String(payload?.title || "MDHexpress").trim().slice(0, 80) || "MDHexpress";
  const body =
    String(payload?.body || "Check out the latest arrivals and offers on MDHexpress.")
      .trim()
      .slice(0, 200);
  const targetUrl = safeRelativeUrl(payload?.url);
  const image = safeImageUrl(payload?.image);
  const icon = safeImageUrl(payload?.icon) || "/pwa-192x192.png";
  const badge = safeImageUrl(payload?.badge) || "/favicon.png";
  const tag = String(payload?.tag || "mdhexpress-alert").trim().slice(0, 64);

  const options = {
    body,
    icon,
    badge,
    tag,
    renotify: true,
    data: { url: targetUrl },
    ...(image ? { image } : {}),
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = safeRelativeUrl(event.notification?.data?.url);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          if ("navigate" in client && client.url !== targetUrl) {
            return client.navigate(targetUrl).then((focused) => focused?.focus?.());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  const applicationServerKey = event.oldSubscription?.options?.applicationServerKey;
  if (!applicationServerKey) return;

  event.waitUntil(
    (async () => {
      try {
        const refreshed = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(refreshed.toJSON()),
        });
      } catch {
        // Ignore silently; app foreground sync will retry on next visit
      }
    })(),
  );
});
