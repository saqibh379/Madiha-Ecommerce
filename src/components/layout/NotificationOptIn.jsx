import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  RefreshCw,
  Share,
  X,
} from "lucide-react";
import Button from "../common/Button";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import { usePWAInstall } from "../../hooks/usePWAInstall";
import { usePushNotifications } from "../../hooks/usePushNotifications";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import {
  ENABLED_SUCCESS_MESSAGE,
  resolvePushViewState,
} from "../../utils/pushOptIn";

export function NotificationBellButton() {
  const { settings } = useSettings();
  const toast = useToast();
  const { openGuide } = usePWAInstall();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const push = usePushNotifications();
  const brandName = settings.storeName || appConfig.appName;
  const viewState = resolvePushViewState(push);

  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const handleEnable = async () => {
    const result = await push.subscribe();
    if (result?.ok) {
      if (result.pendingKeys) {
        toast.info(result.message);
      } else {
        toast.success(result.message || ENABLED_SUCCESS_MESSAGE);
      }
      setOpen(false);
    }
  };

  const handleUnsubscribe = async () => {
    const result = await push.unsubscribe();
    if (result?.ok) {
      toast.info("Alerts turned off on this device.");
    }
  };

  return (
    <div ref={containerRef} className="sm:relative">
      <button
        type="button"
        onClick={() => {
          setOpen((current) => {
            const next = !current;
            if (next) push.syncSubscription();
            return next;
          });
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          push.subscribed ? "Alerts active" : "Enable notifications"
        }
        className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink transition hover:bg-sand sm:h-10 sm:w-10"
      >
        {push.subscribed ? (
          <BellRing size={18} className="text-moss" />
        ) : push.permission === "denied" ? (
          <BellOff size={18} className="text-muted" />
        ) : (
          <Bell size={18} />
        )}
        {push.subscribed ? (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-moss ring-2 ring-foam sm:right-2 sm:top-2" />
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute inset-x-3 top-full z-50 mt-2 rounded-3xl border border-line bg-foam p-4 shadow-xl sm:inset-x-auto sm:right-0 sm:w-80"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-3">
              <div
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
                  viewState === "subscribed"
                    ? "bg-moss/15 text-moss"
                    : "bg-sand text-ink"
                }`}
              >
                {viewState === "ios_install" ? (
                  <Share size={18} />
                ) : viewState === "subscribed" ? (
                  <CheckCircle2 size={18} />
                ) : viewState === "denied" ? (
                  <BellOff size={18} />
                ) : (
                  <Bell size={18} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium leading-5 text-ink">
                  {viewState === "subscribed"
                    ? "Alerts active"
                    : viewState === "denied"
                      ? "Notifications are blocked"
                      : "Get instant alerts for new products & discounts"}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {viewState === "subscribed"
                    ? `You'll receive alerts for new arrivals and offers from ${brandName}.`
                    : viewState === "ios_install"
                      ? `Install ${brandName} to Home Screen to enable alerts.`
                      : viewState === "denied"
                        ? "Open your browser site settings, allow Notifications for this site, then tap Check Again / Enable."
                        : viewState === "unsupported"
                          ? "Notifications are not supported in this browser."
                          : `New arrivals & exclusive offers from ${brandName}.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close notifications panel"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted hover:bg-sand hover:text-ink"
            >
              <X size={14} />
            </button>
          </div>

          {viewState === "error_retry" && push.error ? (
            <p className="mt-3 rounded-2xl border border-clay/25 bg-clay/5 px-3 py-2 text-xs leading-5 text-clay">
              {push.error}
            </p>
          ) : null}

          {viewState === "ready" && push.errorKind === "dismissed" && push.error ? (
            <p className="mt-3 rounded-2xl bg-sand px-3 py-2 text-xs leading-5 text-ink">
              {push.error}
            </p>
          ) : null}

          {viewState === "denied" && push.statusNote ? (
            <p className="mt-3 rounded-2xl bg-sand px-3 py-2 text-xs leading-5 text-ink">
              {push.statusNote}
            </p>
          ) : null}

          {viewState === "subscribed" && push.error ? (
            <p className="mt-3 text-xs leading-5 text-clay">{push.error}</p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            {viewState === "subscribed" ? (
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={push.busy}
                onClick={handleUnsubscribe}
              >
                {push.busy ? "Updating..." : "Turn off alerts"}
              </Button>
            ) : null}

            {viewState === "ready" ? (
              <Button
                size="sm"
                className="w-full"
                disabled={push.busy}
                onClick={handleEnable}
              >
                <Bell size={15} />
                {push.busy ? "Enabling..." : "Enable Notifications"}
              </Button>
            ) : null}

            {viewState === "error_retry" ? (
              <Button
                size="sm"
                className="w-full"
                disabled={push.busy}
                onClick={handleEnable}
              >
                <RefreshCw
                  size={15}
                  className={push.busy ? "animate-spin" : ""}
                />
                {push.busy ? "Retrying..." : "Try Enabling Again"}
              </Button>
            ) : null}

            {viewState === "denied" ? (
              <Button
                size="sm"
                className="w-full"
                disabled={push.busy}
                onClick={handleEnable}
              >
                <RefreshCw
                  size={15}
                  className={push.busy ? "animate-spin" : ""}
                />
                {push.busy ? "Checking..." : "Check Again / Enable"}
              </Button>
            ) : null}

            {viewState === "ios_install" ? (
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setOpen(false);
                  openGuide();
                }}
              >
                <Share size={15} />
                How to install
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function NotificationOptInCard() {
  const { settings } = useSettings();
  const toast = useToast();
  const { openGuide } = usePWAInstall();
  const push = usePushNotifications();
  const [dismissed, setDismissed] = useLocalStorage(
    appConfig.storageKeys.pushPromptDismissed,
    false,
  );
  const brandName = settings.storeName || appConfig.appName;

  const shouldShow =
    !dismissed &&
    !push.subscribed &&
    push.permission !== "denied" &&
    (push.supported || push.isIosNonStandalone) &&
    (push.permission === "default" ||
      push.isIosNonStandalone ||
      (push.permission === "granted" && push.errorKind === "technical"));

  if (!shouldShow) return null;

  const handleEnable = async () => {
    const result = await push.subscribe();
    if (result?.ok) {
      if (result.pendingKeys) {
        toast.info(result.message);
      } else {
        toast.success(result.message || ENABLED_SUCCESS_MESSAGE);
      }
    }
  };

  const isErrorRetry = !push.isIosNonStandalone && push.errorKind === "technical";

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-foam p-3.5">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand text-ink">
          {push.isIosNonStandalone ? <Share size={16} /> : <Bell size={16} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-5 text-ink">
            {push.isIosNonStandalone
              ? `Install ${brandName} to Home Screen to enable alerts`
              : "Get instant alerts for new products & discounts"}
          </p>
          <p className="text-xs leading-4 text-muted">
            {push.isIosNonStandalone
              ? "Add the app from Safari's Share menu, then enable alerts inside."
              : `Be the first to know about new arrivals from ${brandName}.`}
          </p>
          {isErrorRetry && push.error ? (
            <p className="mt-1 text-xs leading-4 text-clay">{push.error}</p>
          ) : null}
          {!isErrorRetry && push.errorKind === "dismissed" && push.error ? (
            <p className="mt-1 text-xs leading-4 text-muted">{push.error}</p>
          ) : null}
        </div>
        {push.isIosNonStandalone ? (
          <Button size="sm" variant="secondary" onClick={openGuide}>
            How to install
          </Button>
        ) : (
          <Button size="sm" disabled={push.busy} onClick={handleEnable}>
            {push.busy
              ? "Enabling..."
              : isErrorRetry
                ? "Try Enabling Again"
                : "Enable Notifications"}
          </Button>
        )}
        <button
          type="button"
          aria-label="Dismiss notification prompt"
          onClick={() => setDismissed(true)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-sand hover:text-ink"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
