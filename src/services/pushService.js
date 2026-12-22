import { appConfig } from "../config/appConfig";
import { sanitizeStored } from "../utils/security";

function resolvePushUrl(subPath) {
  const cleanSub = subPath.startsWith("/") ? subPath : `/${subPath}`;
  if (appConfig.useRemoteApi && appConfig.apiBaseUrl) {
    const base = String(appConfig.apiBaseUrl).replace(/\/$/, "");
    return base.endsWith("/api") ? `${base}/push${cleanSub}` : `${base}/api/push${cleanSub}`;
  }
  return `/api/push${cleanSub}`;
}

export function getAdminPushSecret() {
  return sessionStorage.getItem(appConfig.storageKeys.adminPushSecret) || "";
}

export function setAdminPushSecret(secret) {
  const value = String(secret || "").trim();
  if (value) sessionStorage.setItem(appConfig.storageKeys.adminPushSecret, value);
  else sessionStorage.removeItem(appConfig.storageKeys.adminPushSecret);
}

function buildAdminHeaders(hasBody = false) {
  const token = sessionStorage.getItem(appConfig.storageKeys.adminToken);
  const pushSecret = getAdminPushSecret();
  return {
    Accept: "application/json",
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(pushSecret ? { "x-admin-push-secret": pushSecret } : {}),
  };
}

export function getLocalPushHistory() {
  try {
    const parsed = sanitizeStored(JSON.parse(localStorage.getItem(appConfig.storageKeys.pushHistory) || "[]"));
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export function appendLocalPushHistory(entry) {
  const next = [
    {
      _id: `log_${crypto.randomUUID()}`,
      title: String(entry.title || "").slice(0, 80),
      body: String(entry.body || "").slice(0, 200),
      image: String(entry.image || ""),
      url: String(entry.url || "/"),
      targetType: entry.targetType || "",
      targetCategory: entry.targetCategory || "",
      targetProductId: entry.targetProductId || "",
      sent: Number(entry.sent) || 0,
      failed: Number(entry.failed) || 0,
      pruned: Number(entry.pruned) || 0,
      mode: entry.mode || "live",
      createdAt: new Date().toISOString(),
    },
    ...getLocalPushHistory(),
  ].slice(0, 10);
  try {
    localStorage.setItem(appConfig.storageKeys.pushHistory, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export async function subscribePush(subscription) {
  const res = await fetch(resolvePushUrl("/subscribe"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(subscription),
  });
  const payload = sanitizeStored(await res.json().catch(() => ({}))) || {};
  if (!res.ok) {
    const err = new Error(payload.message || `Subscription failed (${res.status})`);
    err.status = res.status;
    err.configured = payload.configured;
    throw err;
  }
  return payload;
}

export async function unsubscribePush(endpoint) {
  const res = await fetch(resolvePushUrl("/unsubscribe"), {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint }),
  });
  const payload = sanitizeStored(await res.json().catch(() => ({}))) || {};
  if (!res.ok) {
    const err = new Error(payload.message || `Unsubscribe failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return payload;
}

export async function getPushStats() {
  const res = await fetch(resolvePushUrl("/stats"), {
    headers: buildAdminHeaders(false),
  });
  const payload = sanitizeStored(await res.json().catch(() => ({}))) || {};
  if (!res.ok) {
    const err = new Error(payload.message || `Stats request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return payload;
}

export async function uploadPushMedia(dataUrl) {
  const res = await fetch(resolvePushUrl("/media"), {
    method: "POST",
    headers: buildAdminHeaders(true),
    body: JSON.stringify({ dataUrl }),
  });
  const payload = sanitizeStored(await res.json().catch(() => ({}))) || {};
  if (!res.ok) {
    const err = new Error(payload.message || `Image upload failed (${res.status})`);
    err.status = res.status;
    err.configured = payload.configured;
    throw err;
  }
  return payload;
}

export async function sendPushNotification({ title, body, image = "", url = "/", tag, meta = {} }) {
  const res = await fetch(resolvePushUrl("/send"), {
    method: "POST",
    headers: buildAdminHeaders(true),
    body: JSON.stringify({ title, body, image, url, tag }),
  });
  const payload = sanitizeStored(await res.json().catch(() => ({}))) || {};
  if (!res.ok) {
    const err = new Error(payload.message || `Push send failed (${res.status})`);
    err.status = res.status;
    err.configured = payload.configured;
    throw err;
  }
  appendLocalPushHistory({
    title,
    body,
    image,
    url,
    ...meta,
    sent: payload.sent,
    failed: payload.failed,
    pruned: payload.pruned,
    mode: "live",
  });
  return payload;
}

export async function sendLocalTestNotification({ title, body, image = "", url = "/", meta = {} }) {
  if (typeof window === "undefined" || !("Notification" in window)) {
    throw new Error("Notifications are not supported in this browser.");
  }

  let permission = Notification.permission;
  if (permission === "default") {
    permission = await Notification.requestPermission();
  }
  if (permission !== "granted") {
    throw new Error("Allow notifications in your browser to receive test alerts.");
  }

  const options = {
    body: String(body || "Test push notification from MDHexpress.").slice(0, 200),
    icon: "/pwa-192x192.png",
    badge: "/favicon.png",
    ...(image ? { image } : {}),
    tag: "mdhexpress-test",
    data: { url: String(url || "/") },
  };

  if ("serviceWorker" in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === "function") {
        await registration.showNotification(String(title || "MDHexpress Test").slice(0, 80), options);
        appendLocalPushHistory({ title, body, image, url, ...meta, sent: 1, failed: 0, pruned: 0, mode: "local-test" });
        return { ok: true, mode: "sw" };
      }
    } catch {
      // Fallback to Notification constructor below
    }
  }

  new Notification(String(title || "MDHexpress Test").slice(0, 80), options);
  appendLocalPushHistory({ title, body, image, url, ...meta, sent: 1, failed: 0, pruned: 0, mode: "local-test" });
  return { ok: true, mode: "notification" };
}
