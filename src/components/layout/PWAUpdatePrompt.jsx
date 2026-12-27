import { useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";
import Button from "../common/Button";

const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;

export default function PWAUpdatePrompt({ hasCartBar = false, onVisibilityChange }) {
  const { settings } = useSettings();
  const [dismissed, setDismissed] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);
  const [updating, setUpdating] = useState(false);
  const reloadingRef = useRef(false);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;

      const checkForUpdate = () => {
        if (navigator.onLine) {
          registration.update().catch(() => {});
        }
      };

      // 1. Check immediately on load
      checkForUpdate();

      // 2. Check when returning to the app or focusing the window
      const onVisibility = () => {
        if (document.visibilityState === "visible") checkForUpdate();
      };
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("focus", checkForUpdate);

      // 3. Check periodically every 5 minutes while open
      const interval = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);

      return () => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("focus", checkForUpdate);
        window.clearInterval(interval);
      };
    },
  });

  // Automatically reload once when a newer Service Worker takes over,
  // unless the user currently has a form/modal dialog open.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return undefined;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (!hadController || reloadingRef.current) return;
      const hasOpenDialog = Boolean(document.querySelector('[role="dialog"]'));
      if (hasOpenDialog) return;
      reloadingRef.current = true;
      sessionStorage.setItem(appConfig.storageKeys.appJustUpdated, "1");
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  useEffect(() => {
    if (sessionStorage.getItem(appConfig.storageKeys.appJustUpdated) === "1") {
      sessionStorage.removeItem(appConfig.storageKeys.appJustUpdated);
      setJustUpdated(true);
      const timer = window.setTimeout(() => setJustUpdated(false), 4500);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (needRefresh) setDismissed(false);
  }, [needRefresh]);

  const showPrompt = Boolean(needRefresh && !dismissed);

  useEffect(() => {
    onVisibilityChange?.(showPrompt);
  }, [showPrompt, onVisibilityChange]);

  const applyUpdate = async () => {
    setUpdating(true);
    sessionStorage.setItem(appConfig.storageKeys.appJustUpdated, "1");
    try {
      await updateServiceWorker(true);
    } catch {
      window.location.reload();
    }
  };

  const brandName = settings.storeName || appConfig.appName;
  const positionClass = hasCartBar
    ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))] md:bottom-24"
    : "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-6";

  if (showPrompt) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`fixed inset-x-3 z-[46] mx-auto max-w-lg rounded-3xl border border-line bg-foam p-3.5 shadow-xl transition-all duration-300 ${positionClass}`}
      >
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-moss text-foam">
            <RefreshCw size={18} className={updating ? "animate-spin" : ""} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium leading-5 text-ink">New update available</p>
            <p className="mt-0.5 text-xs leading-5 text-muted">
              A newer version of {brandName} is ready.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button size="sm" disabled={updating} onClick={applyUpdate}>
                {updating ? "Updating..." : "Update Now"}
              </Button>
              <Button size="sm" variant="ghost" disabled={updating} onClick={() => setDismissed(true)}>
                Later
              </Button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss update notice"
            onClick={() => setDismissed(true)}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-sand"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    );
  }

  if (justUpdated) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`fixed inset-x-3 z-[46] mx-auto flex max-w-sm items-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-xs font-medium text-foam shadow-lg ${positionClass}`}
      >
        <CheckCircle2 size={16} className="shrink-0 text-[#a7d4a1]" />
        <span className="flex-1">App updated to latest version</span>
        <button
          type="button"
          aria-label="Dismiss updated toast"
          onClick={() => setJustUpdated(false)}
          className="text-foam/70 hover:text-foam"
        >
          <X size={14} />
        </button>
      </div>
    );
  }

  return null;
}
