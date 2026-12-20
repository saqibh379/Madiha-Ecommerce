import { X } from "lucide-react";
import brandMark from "../../assets/brand/logo-mark.png";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { usePWAInstall } from "../../hooks/usePWAInstall";
import Button from "../common/Button";

export default function PWAInstallBanner({ hidden = false }) {
  const { settings } = useSettings();
  const { canInstall, iosPrompt, install } = usePWAInstall();
  const [dismissed, setDismissed] = useLocalStorage(appConfig.storageKeys.pwaDismissed, false);

  if (hidden || dismissed || (!canInstall && !iosPrompt)) return null;

  const brandName = settings.storeName || appConfig.appName;

  return (
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-3xl border border-line bg-foam p-3.5 shadow-xl md:bottom-6">
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-foam p-1.5">
          <img src={brandMark} alt={brandName} className="h-full w-full object-contain" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-5">Install the {brandName} App</p>
          <p className="mt-1 text-sm leading-5 text-muted">
            Faster browsing, instant access, and one-tap WhatsApp checkout right from your device.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {canInstall ? (
              <Button size="sm" onClick={install}>
                Install App
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>
              Not now
            </Button>
          </div>
        </div>
        <button
          type="button"
          aria-label="Dismiss install hint"
          onClick={() => setDismissed(true)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-sand"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
