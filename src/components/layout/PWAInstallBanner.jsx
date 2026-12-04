import { Download, Share, X } from "lucide-react";
import { appConfig } from "../../config/appConfig";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { usePWAInstall } from "../../hooks/usePWAInstall";
import Button from "../common/Button";

export default function PWAInstallBanner() {
  const { canInstall, iosPrompt, install } = usePWAInstall();
  const [dismissed, setDismissed] = useLocalStorage(appConfig.storageKeys.pwaDismissed, false);

  if (dismissed || (!canInstall && !iosPrompt)) return null;

  return (
    <div className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-lg rounded-3xl border border-line bg-foam p-4 shadow-xl md:bottom-6">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-ink text-foam">
          {iosPrompt ? <Share size={18} /> : <Download size={18} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">Keep Madiha on your home screen</p>
          <p className="mt-1 text-sm leading-5 text-muted">
            {iosPrompt
              ? "In Safari, tap Share, then Add to Home Screen. The shop stays available offline."
              : "Install the shop so the catalog and your bag stay available without a browser tab."}
          </p>
          <div className="mt-3 flex gap-2">
            {canInstall ? (
              <Button size="sm" onClick={install}>
                Install
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>
              Not now
            </Button>
          </div>
        </div>
        <button type="button" aria-label="Dismiss install hint" onClick={() => setDismissed(true)} className="text-muted">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
