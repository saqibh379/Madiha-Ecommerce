import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { X, ImageOff } from "lucide-react";
import Button from "../../../components/common/Button";
import Badge from "../../../components/common/Badge";
import { appConfig } from "../../../config/appConfig";
import { usePromotions } from "../../../context/PromotionContext";
import { useProducts } from "../../../context/ProductContext";

function Banner({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="grid aspect-[16/8] w-full place-items-center bg-sand text-muted">
        <ImageOff size={28} strokeWidth={1.5} />
      </div>
    );
  }
  return <img src={src} alt={alt} className="aspect-[16/8] w-full object-cover" onError={() => setFailed(true)} />;
}

export function PromoOfferDialog({ config, open, onClose }) {
  const navigate = useNavigate();
  const { products } = useProducts();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !config) return null;

  const go = () => {
    const target = config.ctaTarget;
    if (target === "product" && config.ctaProductId) {
      const exists = products.some((item) => item._id === config.ctaProductId);
      if (exists) navigate(`/product/${config.ctaProductId}`);
    } else if (target === "category" && config.ctaCategory) {
      navigate({ pathname: "/", search: `?category=${encodeURIComponent(config.ctaCategory)}` });
      window.setTimeout(() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }), 50);
    } else if (target === "catalog") {
      navigate("/");
      window.setTimeout(() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }), 50);
    } else {
      navigate("/");
      window.setTimeout(() => document.getElementById("featured")?.scrollIntoView({ behavior: "smooth" }), 50);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] grid place-items-end p-0 sm:place-items-center sm:p-4">
      <button type="button" className="absolute inset-0 bg-ink/50" aria-label="Close offer" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={config.headline || "Offer"} className="relative w-full max-w-md overflow-hidden rounded-t-3xl bg-foam shadow-2xl sm:rounded-3xl">
        <button type="button" onClick={onClose} aria-label="Close offer" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-foam/90">
          <X size={16} />
        </button>
        <Banner src={config.image} alt="" />
        <div className="space-y-3 px-5 py-5">
          {config.eyebrow ? <Badge tone="clay">{config.eyebrow}</Badge> : null}
          <h2 className="font-display text-3xl leading-none">{config.headline}</h2>
          {config.description ? <p className="text-sm leading-6 text-muted">{config.description}</p> : null}
          {config.highlight ? (
            <p className="rounded-2xl bg-sand px-3 py-2 text-sm font-medium tracking-wide">{config.highlight}</p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            {config.ctaLabel ? <Button onClick={go}>{config.ctaLabel}</Button> : null}
            <Button variant="ghost" onClick={onClose}>Not now</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StorePromoModal() {
  const { promotions } = usePromotions();
  const modal = promotions.promoModal;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!modal?.isActive) {
      setOpen(false);
      return undefined;
    }
    const seenKey = `${appConfig.storageKeys.promoSeen}:${promotions.updatedAt}`;
    if (modal.frequency !== "always" && sessionStorage.getItem(seenKey) === "1") return undefined;
    const timer = window.setTimeout(() => {
      setOpen(true);
      if (modal.frequency !== "always") sessionStorage.setItem(seenKey, "1");
    }, Number(modal.delayMs) || 0);
    return () => window.clearTimeout(timer);
  }, [modal, promotions.updatedAt]);

  return <PromoOfferDialog config={modal} open={open} onClose={() => setOpen(false)} />;
}
