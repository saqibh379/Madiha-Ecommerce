import { useCallback, useEffect, useState } from "react";
import { appConfig } from "../config/appConfig";
import { subscribePush, unsubscribePush } from "../services/pushService";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function detectIosNonStandalone() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/i.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true;
  return isIos && !isStandalone;
}

export function usePushNotifications() {
  const supported =
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  const [permission, setPermission] = useState(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported",
  );
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const isIosNonStandalone = detectIosNonStandalone();
  const hasVapidKey = Boolean(appConfig.vapidPublicKey);

  const syncSubscription = useCallback(async () => {
    if (!supported) return;
    setPermission(Notification.permission);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg?.pushManager) return;
      const existing = await reg.pushManager.getSubscription();
      setSubscribed(Boolean(existing));
    } catch {
      // Ignore quietly in unsupported dev states
    }
  }, [supported]);

  useEffect(() => {
    syncSubscription();
  }, [syncSubscription]);

  const subscribe = useCallback(async () => {
    setError("");
    setStatusNote("");
    if (isIosNonStandalone) {
      setStatusNote(`Install the ${appConfig.appName} app to your Home Screen to enable push alerts.`);
      return { ok: false };
    }
    if (!supported) {
      setError("Push notifications are not supported in this browser.");
      return { ok: false };
    }

    setBusy(true);
    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission !== "granted") {
        setError("Notifications are blocked. You can enable them in browser settings.");
        return { ok: false };
      }

      if (!hasVapidKey) {
        setStatusNote("Alerts permission granted. Push sync activates once VAPID keys are configured.");
        return { ok: true, pendingKeys: true };
      }

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(appConfig.vapidPublicKey),
      });
      await subscribePush(subscription.toJSON());
      setSubscribed(true);
      setStatusNote("You are subscribed to new arrivals and exclusive offers.");
      return { ok: true };
    } catch (err) {
      setError(err.message || "Could not enable push alerts right now.");
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }, [supported, isIosNonStandalone, hasVapidKey]);

  const unsubscribe = useCallback(async () => {
    setError("");
    setStatusNote("");
    if (!supported) return { ok: false };

    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        const endpoint = existing.endpoint;
        await existing.unsubscribe();
        await unsubscribePush(endpoint).catch(() => {});
      }
      setSubscribed(false);
      setStatusNote("Push alerts turned off on this device.");
      return { ok: true };
    } catch (err) {
      setError(err.message || "Could not turn off push alerts.");
      return { ok: false };
    } finally {
      setBusy(false);
    }
  }, [supported]);

  return {
    supported,
    isIosNonStandalone,
    hasVapidKey,
    permission,
    subscribed,
    busy,
    error,
    statusNote,
    subscribe,
    unsubscribe,
    syncSubscription,
  };
}
