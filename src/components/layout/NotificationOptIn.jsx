import { useState } from "react";
import { Bell, BellOff, BellRing, Share, X } from "lucide-react";
import Modal from "../common/Modal";
import Button from "../common/Button";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";
import { usePushNotifications } from "../../hooks/usePushNotifications";
import { useLocalStorage } from "../../hooks/useLocalStorage";

export function NotificationBellButton() {
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const push = usePushNotifications();
  const brandName = settings.storeName || appConfig.appName;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          push.syncSubscription();
          setOpen(true);
        }}
        aria-label={push.subscribed ? "Push alerts enabled" : "Enable push alerts"}
        className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink hover:bg-sand"
      >
        {push.subscribed ? (
          <BellRing size={18} className="text-moss" />
        ) : push.permission === "denied" ? (
          <BellOff size={18} className="text-muted" />
        ) : (
          <Bell size={18} />
        )}
        {push.subscribed ? (
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-moss ring-2 ring-foam" />
        ) : null}
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Shop alerts">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sand text-ink">
              {push.isIosNonStandalone ? <Share size={18} /> : <Bell size={18} />}
            </div>
            <div>
              <p className="font-medium leading-5">Get alerts for new arrivals & discounts</p>
              <p className="mt-1 text-sm leading-5 text-muted">
                Be the first to know when {brandName} drops fresh pieces or limited-time offers.
              </p>
            </div>
          </div>

          {push.isIosNonStandalone ? (
            <p className="rounded-2xl bg-sand px-4 py-3 text-sm leading-5 text-ink">
              Install the {brandName} app to your Home Screen to enable push alerts.
            </p>
          ) : null}

          {!push.isIosNonStandalone && push.permission === "denied" ? (
            <p className="rounded-2xl bg-sand px-4 py-3 text-sm leading-5 text-ink">
              Notifications are blocked for this site. Open your browser site settings, set Notifications to Allow, and reload the page.
            </p>
          ) : null}

          {push.error ? <p className="text-sm text-clay">{push.error}</p> : null}
          {push.statusNote ? <p className="text-sm text-moss">{push.statusNote}</p> : null}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            {push.subscribed ? (
              <Button variant="secondary" disabled={push.busy} onClick={push.unsubscribe}>
                {push.busy ? "Updating..." : "Unsubscribe"}
              </Button>
            ) : !push.isIosNonStandalone && push.permission !== "denied" && push.supported ? (
              <Button disabled={push.busy} onClick={push.subscribe}>
                {push.busy ? "Enabling..." : "Enable alerts"}
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function NotificationOptInCard() {
  const { settings } = useSettings();
  const push = usePushNotifications();
  const [dismissed, setDismissed] = useLocalStorage(appConfig.storageKeys.pushPromptDismissed, false);
  const brandName = settings.storeName || appConfig.appName;

  if (dismissed || push.subscribed || push.permission === "denied" || (!push.supported && !push.isIosNonStandalone)) {
    return null;
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-foam p-3.5">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sand text-ink">
        <Bell size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium leading-5">Get alerts for new arrivals & discounts</p>
        <p className="text-xs leading-4 text-muted">
          {push.isIosNonStandalone
            ? `Install the ${brandName} app to your Home Screen to enable push alerts.`
            : `Instant updates from ${brandName}. Turn off anytime.`}
        </p>
        {push.statusNote ? <p className="mt-1 text-xs text-moss">{push.statusNote}</p> : null}
        {push.error ? <p className="mt-1 text-xs text-clay">{push.error}</p> : null}
      </div>
      {!push.isIosNonStandalone ? (
        <Button size="sm" disabled={push.busy} onClick={push.subscribe}>
          {push.busy ? "Enabling..." : "Notify me"}
        </Button>
      ) : null}
      <button
        type="button"
        aria-label="Dismiss alert prompt"
        onClick={() => setDismissed(true)}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-sand"
      >
        <X size={14} />
      </button>
    </div>
  );
}
