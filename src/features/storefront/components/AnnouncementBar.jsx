import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { appConfig } from "../../../config/appConfig";
import { usePromotions } from "../../../context/PromotionContext";

export const toneClass = {
  dark: "bg-ink text-foam",
  brand: "bg-moss text-foam",
  sale: "bg-clay text-white",
  info: "bg-sand text-ink",
};

export function AnnouncementStrip({ bar, onClose, onCta }) {
  if (!bar) return null;
  const tone = toneClass[bar.tone] || toneClass.sale;
  return (
    <div className={`flex items-center gap-3 px-4 py-2.5 text-sm ${tone}`}>
      <p className="min-w-0 flex-1 text-center leading-5">{bar.message}</p>
      {bar.ctaLabel ? (
        <button type="button" onClick={onCta} className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ring-1 ${bar.tone === "info" ? "bg-ink/10 ring-ink/15" : "bg-white/15 ring-white/30"}`}>
          {bar.ctaLabel}
        </button>
      ) : null}
      {onClose ? (
        <button type="button" onClick={onClose} aria-label="Dismiss announcement" className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-white/15">
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}

export default function AnnouncementBar() {
  const { promotions } = usePromotions();
  const navigate = useNavigate();
  const bar = promotions.announcementBar;
  const dismissKey = `${bar.message}|${promotions.updatedAt}`;
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(appConfig.storageKeys.announcementDismiss) === dismissKey);

  useEffect(() => {
    setHidden(sessionStorage.getItem(appConfig.storageKeys.announcementDismiss) === dismissKey);
  }, [dismissKey]);

  if (!bar?.isActive || hidden || !bar.message) return null;

  const follow = () => {
    const category = bar.ctaTarget === "category" ? bar.ctaCategory : "";
    const search = category ? `?category=${encodeURIComponent(category)}` : "";
    navigate({ pathname: "/", search });
    window.setTimeout(() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const dismiss = () => {
    sessionStorage.setItem(appConfig.storageKeys.announcementDismiss, dismissKey);
    setHidden(true);
  };

  return <AnnouncementStrip bar={bar} onClose={dismiss} onCta={follow} />;
}
