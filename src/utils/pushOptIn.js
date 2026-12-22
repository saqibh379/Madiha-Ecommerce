export const ENABLED_SUCCESS_MESSAGE =
  "Notifications enabled! You'll get alerts for new arrivals & offers.";

export function urlBase64ToUint8Array(base64String) {
  const clean = String(base64String || "").trim();
  const padding = "=".repeat((4 - (clean.length % 4)) % 4);
  const base64 = (clean + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw =
    typeof atob === "function"
      ? atob(base64)
      : Buffer.from(base64, "base64").toString("binary");
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export function subscriptionKeyMatches(subscription, expectedKeyBytes) {
  if (!subscription) return false;
  const rawKey = subscription.options?.applicationServerKey;
  if (!rawKey) return true;
  if (!(expectedKeyBytes instanceof Uint8Array)) return true;

  const actualBytes =
    rawKey instanceof Uint8Array ? rawKey : new Uint8Array(rawKey);
  if (actualBytes.length !== expectedKeyBytes.length) return false;
  for (let i = 0; i < actualBytes.length; i += 1) {
    if (actualBytes[i] !== expectedKeyBytes[i]) return false;
  }
  return true;
}

export function detectIosNonStandalone(
  win = typeof window !== "undefined" ? window : null,
) {
  if (!win) return false;
  const ua = String(win.navigator?.userAgent || "").slice(0, 300);
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (win.navigator?.platform === "MacIntel" &&
      Number(win.navigator?.maxTouchPoints) > 1);
  const isStandalone = Boolean(
    win.matchMedia?.("(display-mode: standalone)")?.matches ||
      win.navigator?.standalone === true,
  );
  return isIos && !isStandalone;
}

function serializeSubscription(sub) {
  return typeof sub?.toJSON === "function" ? sub.toJSON() : sub;
}

export async function subscribeWithRecovery({
  registration,
  vapidPublicKey,
  subscribePush,
}) {
  const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);

  const createAndSync = async () => {
    let existing = await registration.pushManager.getSubscription();
    if (existing && !subscriptionKeyMatches(existing, applicationServerKey)) {
      await existing.unsubscribe();
      existing = null;
    }
    const sub =
      existing ||
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      }));
    await subscribePush(serializeSubscription(sub));
    return sub;
  };

  try {
    const subscription = await createAndSync();
    return { subscription, recovered: false };
  } catch {
    const stale = await registration.pushManager
      .getSubscription()
      .catch(() => null);
    if (stale) {
      await stale.unsubscribe().catch(() => {});
    }
    const fresh = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
    await subscribePush(serializeSubscription(fresh));
    return { subscription: fresh, recovered: true };
  }
}

export function resolvePushViewState({
  supported,
  isIosNonStandalone,
  permission,
  subscribed,
  errorKind,
}) {
  if (isIosNonStandalone) return "ios_install";
  if (!supported) return "unsupported";
  if (subscribed) return "subscribed";
  if (permission === "denied") return "denied";
  if (errorKind === "technical") return "error_retry";
  return "ready";
}
