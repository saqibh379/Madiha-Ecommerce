import { useCallback, useEffect, useState } from "react";
import { appConfig } from "../config/appConfig";
import { subscribePush, unsubscribePush } from "../services/pushService";
import {
  ENABLED_SUCCESS_MESSAGE,
  detectIosNonStandalone,
  subscribeWithRecovery,
  subscriptionKeyMatches,
  urlBase64ToUint8Array,
} from "../utils/pushOptIn";

function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

function readPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

let initialized = false;
let syncedEndpoint = "";
let autoSyncPromise = null;

let state = {
  supported: false,
  isIosNonStandalone: false,
  hasVapidKey: false,
  permission: "unsupported",
  subscribed: false,
  busy: false,
  error: "",
  errorKind: "",
  statusNote: "",
};

const listeners = new Set();

function emit() {
  for (const listener of listeners) {
    listener(state);
  }
}

function updateState(patch) {
  state = { ...state, ...patch };
  emit();
}

async function getReadyServiceWorker(timeoutMs = 8000) {
  const existingReg = await navigator.serviceWorker
    .getRegistration()
    .catch(() => null);
  if (existingReg?.active) return existingReg;

  let timer;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) => {
        timer = window.setTimeout(() => {
          reject(
            new Error(
              "Notification service is still initializing. Please try again.",
            ),
          );
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

async function syncSubscription({ autoSubscribeIfGranted = true } = {}) {
  const supported = isPushSupported();
  const isIosNonStandalone = detectIosNonStandalone();
  const hasVapidKey = Boolean(appConfig.vapidPublicKey);

  if (!supported) {
    updateState({
      supported,
      isIosNonStandalone,
      hasVapidKey,
      permission: readPermission(),
      subscribed: false,
    });
    return;
  }

  const perm = Notification.permission;

  if (perm !== "granted") {
    updateState({
      supported,
      isIosNonStandalone,
      hasVapidKey,
      permission: perm,
      subscribed: false,
      ...(perm !== "denied" && state.errorKind === "denied"
        ? { error: "", errorKind: "", statusNote: "" }
        : {}),
    });
    return;
  }

  updateState({
    supported,
    isIosNonStandalone,
    hasVapidKey,
    permission: "granted",
    ...(state.errorKind === "denied"
      ? { error: "", errorKind: "", statusNote: "" }
      : {}),
  });

  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return;
    const activeReg = reg.active ? reg : await navigator.serviceWorker.ready;
    if (!activeReg?.pushManager) return;

    const existing = await activeReg.pushManager.getSubscription();
    if (!hasVapidKey) {
      updateState({ subscribed: Boolean(existing) });
      return;
    }

    const expectedBytes = urlBase64ToUint8Array(appConfig.vapidPublicKey);
    if (existing && subscriptionKeyMatches(existing, expectedBytes)) {
      updateState({ subscribed: true, error: "", errorKind: "" });
      if (syncedEndpoint !== existing.endpoint) {
        syncedEndpoint = existing.endpoint;
        subscribePush(existing.toJSON()).catch(() => {
          syncedEndpoint = "";
        });
      }
      return;
    }

    if (autoSubscribeIfGranted && !autoSyncPromise) {
      autoSyncPromise = subscribeWithRecovery({
        registration: activeReg,
        vapidPublicKey: appConfig.vapidPublicKey,
        subscribePush,
      })
        .then(({ subscription }) => {
          syncedEndpoint = subscription?.endpoint || "";
          updateState({
            subscribed: true,
            permission: "granted",
            error: "",
            errorKind: "",
            statusNote: "Alerts active on this device.",
          });
        })
        .catch(() => {
          updateState({ subscribed: false });
        })
        .finally(() => {
          autoSyncPromise = null;
        });
    }
  } catch {
    // Ignore quietly during passive sync
  }
}

function initListeners() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  state = {
    supported: isPushSupported(),
    isIosNonStandalone: detectIosNonStandalone(),
    hasVapidKey: Boolean(appConfig.vapidPublicKey),
    permission: readPermission(),
    subscribed: false,
    busy: false,
    error: "",
    errorKind: "",
    statusNote: "",
  };

  syncSubscription({ autoSubscribeIfGranted: true });

  const onVisible = () => {
    if (document.visibilityState === "visible") {
      syncSubscription({ autoSubscribeIfGranted: true });
    }
  };
  const onFocus = () => {
    syncSubscription({ autoSubscribeIfGranted: true });
  };
  window.addEventListener("focus", onFocus);
  document.addEventListener("visibilitychange", onVisible);

  if (navigator.permissions?.query) {
    navigator.permissions
      .query({ name: "notifications" })
      .then((status) => {
        status.onchange = () => {
          syncSubscription({ autoSubscribeIfGranted: true });
        };
      })
      .catch(() => {
        // Ignore on browsers without notifications permission query
      });
  }
}

initListeners();

export function usePushNotifications() {
  const [snapshot, setSnapshot] = useState(() => {
    initListeners();
    return state;
  });

  useEffect(() => {
    initListeners();
    setSnapshot(state);
    listeners.add(setSnapshot);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  const refresh = useCallback(
    () => syncSubscription({ autoSubscribeIfGranted: true }),
    [],
  );

  const subscribe = useCallback(async () => {
    const isIosNonStandalone = detectIosNonStandalone();
    if (isIosNonStandalone) {
      updateState({
        isIosNonStandalone: true,
        statusNote: `Install ${appConfig.appName} to Home Screen to enable alerts.`,
        error: "",
        errorKind: "",
      });
      return { ok: false, reason: "ios_install" };
    }

    if (!isPushSupported()) {
      updateState({
        supported: false,
        error: "Notifications are not supported in this browser.",
        errorKind: "unsupported",
        statusNote: "",
      });
      return { ok: false, reason: "unsupported" };
    }

    let currentPermission = Notification.permission;
    if (currentPermission === "denied") {
      updateState({
        permission: "denied",
        subscribed: false,
        error: "",
        errorKind: "denied",
        statusNote:
          "Still blocked in browser settings — allow notifications for this site, then tap Check Again / Enable.",
      });
      return { ok: false, reason: "denied" };
    }

    updateState({
      permission: currentPermission,
      busy: true,
      error: "",
      errorKind: "",
      statusNote: "",
    });

    try {
      if (currentPermission === "default") {
        // Call directly inside the click handler before any other await to preserve user gesture.
        currentPermission = await Notification.requestPermission();
        updateState({ permission: currentPermission });

        if (currentPermission === "denied") {
          updateState({
            subscribed: false,
            error: "",
            errorKind: "denied",
            statusNote: "",
          });
          return { ok: false, reason: "denied" };
        }
        if (currentPermission !== "granted") {
          updateState({
            subscribed: false,
            error:
              "Permission prompt was closed. Click Enable Notifications whenever you're ready.",
            errorKind: "dismissed",
            statusNote: "",
          });
          return { ok: false, reason: "dismissed" };
        }
      }

      if (!appConfig.vapidPublicKey) {
        updateState({
          hasVapidKey: false,
          statusNote:
            "Notifications permission granted. Push alerts activate once keys are configured.",
          error: "",
          errorKind: "",
        });
        return {
          ok: true,
          pendingKeys: true,
          message:
            "Notifications permission granted. Push alerts activate once keys are configured.",
        };
      }

      const registration = await getReadyServiceWorker();
      const { subscription } = await subscribeWithRecovery({
        registration,
        vapidPublicKey: appConfig.vapidPublicKey,
        subscribePush,
      });

      syncedEndpoint = subscription?.endpoint || "";
      updateState({
        subscribed: true,
        permission: "granted",
        hasVapidKey: true,
        error: "",
        errorKind: "",
        statusNote: "Alerts active on this device.",
      });
      return { ok: true, message: ENABLED_SUCCESS_MESSAGE };
    } catch (err) {
      const livePerm = Notification.permission;
      if (livePerm === "denied") {
        updateState({
          permission: "denied",
          subscribed: false,
          error: "",
          errorKind: "denied",
          statusNote: "",
        });
        return { ok: false, reason: "denied" };
      }

      const message =
        err?.message ||
        "Could not enable notifications right now. Please try again.";
      updateState({
        permission: livePerm,
        subscribed: false,
        error: message,
        errorKind: "technical",
        statusNote: "",
      });
      return { ok: false, reason: "technical", message };
    } finally {
      updateState({ busy: false });
    }
  }, []);

  const unsubscribe = useCallback(async () => {
    if (!isPushSupported()) return { ok: false };

    updateState({ busy: true, error: "", errorKind: "", statusNote: "" });
    try {
      const registration = await getReadyServiceWorker();
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        const endpoint = existing.endpoint;
        await existing.unsubscribe();
        await unsubscribePush(endpoint).catch(() => {});
      }
      syncedEndpoint = "";
      updateState({
        subscribed: false,
        error: "",
        errorKind: "",
        statusNote: "Alerts turned off on this device.",
      });
      return { ok: true };
    } catch (err) {
      const message =
        err?.message || "Could not turn off alerts right now. Please try again.";
      updateState({
        error: message,
        errorKind: "technical",
        statusNote: "",
      });
      return { ok: false, message };
    } finally {
      updateState({ busy: false });
    }
  }, []);

  return {
    ...snapshot,
    subscribe,
    unsubscribe,
    syncSubscription: refresh,
  };
}
