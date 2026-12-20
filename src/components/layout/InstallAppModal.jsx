import { MoreVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import Modal from "../common/Modal";
import Button from "../common/Button";
import brandMark from "../../assets/brand/logo-mark.png";
import { appConfig } from "../../config/appConfig";
import { useSettings } from "../../context/SettingsContext";
import { usePWAInstall } from "../../hooks/usePWAInstall";

export default function InstallAppModal() {
  const { settings } = useSettings();
  const { isInstalled, isIOS, guideOpen, closeGuide } = usePWAInstall();
  const brandName = settings.storeName || appConfig.appName;

  return (
    <Modal
      open={Boolean(guideOpen && !isInstalled)}
      onClose={closeGuide}
      title={`Install ${brandName} App`}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-foam p-1.5">
            <img src={brandMark} alt={brandName} className="h-full w-full object-contain" />
          </div>
          <p className="text-sm leading-6 text-muted">
            Add {brandName} to your home screen for one-tap access and faster WhatsApp checkout.
          </p>
        </div>

        <ol className="space-y-2.5">
          {isIOS ? (
            <>
              <li className="flex items-start gap-3 rounded-2xl border border-line bg-paper/70 px-3.5 py-3 text-sm leading-5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-foam text-ink">
                  <Share size={16} />
                </span>
                <span className="pt-1">
                  <span className="font-medium">1. Tap the Share button</span> at the bottom of Safari
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-2xl border border-line bg-paper/70 px-3.5 py-3 text-sm leading-5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-foam text-ink">
                  <PlusSquare size={16} />
                </span>
                <span className="pt-1">
                  <span className="font-medium">2. Tap &ldquo;Add to Home Screen&rdquo;</span>
                </span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-start gap-3 rounded-2xl border border-line bg-paper/70 px-3.5 py-3 text-sm leading-5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-foam text-ink">
                  <MoreVertical size={16} />
                </span>
                <span className="pt-1">
                  <span className="font-medium">1. Open your browser menu</span>
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-2xl border border-line bg-paper/70 px-3.5 py-3 text-sm leading-5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-foam text-ink">
                  <Smartphone size={16} />
                </span>
                <span className="pt-1">
                  <span className="font-medium">2. Select &ldquo;Install {brandName}&rdquo;</span> or &ldquo;Add to Home Screen&rdquo;
                </span>
              </li>
            </>
          )}
        </ol>

        <div className="flex justify-end pt-1">
          <Button onClick={closeGuide}>Got it</Button>
        </div>
      </div>
    </Modal>
  );
}
