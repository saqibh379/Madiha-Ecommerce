import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Tag, X } from "lucide-react";
import Button from "../../../components/common/Button";
import Badge from "../../../components/common/Badge";
import { usePresence } from "../../../hooks/usePresence";
import { appConfig } from "../../../config/appConfig";
import { useModals } from "../../../context/ModalContext";
import { useProducts } from "../../../context/ProductContext";
import { useCart } from "../../../context/CartContext";
import { useToast } from "../../../context/ToastContext";
import { safeProductImageUrlLenient } from "../../../utils/mediaUrl";

function Banner({ src, alt }) {
  const safeSrc = safeProductImageUrlLenient(src || "");
  const [failedSrc, setFailedSrc] = useState("");
  const failed = Boolean(safeSrc) && failedSrc === safeSrc;

  if (!safeSrc || failed) return null;

  return (
    <img
      src={safeSrc}
      alt={alt}
      className="aspect-[16/9] w-full object-cover"
      onError={() => setFailedSrc(safeSrc)}
    />
  );
}

export function PromoOfferDialog({ config, open, onClose }) {
  const navigate = useNavigate();
  const { products } = useProducts();
  const { applyDiscountCode } = useCart();
  const toast = useToast();
  const active = Boolean(open && config);
  const { mounted, visible } = usePresence(active, 280);

  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [active, onClose]);

  if (!mounted || !config) return null;

  const copyPromo = async (code) => {
    const clean = String(code || "").trim().toUpperCase();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
    const res = await applyDiscountCode(clean);
    if (res.ok) {
      toast.success(`Code ${clean} copied and applied to your bag!`);
    } else {
      toast.info(`Code ${clean} copied! Apply it in your bag at checkout.`);
    }
  };

  const go = async () => {
    const target = config.ctaTarget;
    if (target === "promo_code" && config.promoCode) {
      await copyPromo(config.promoCode);
      navigate("/");
      window.setTimeout(() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }), 50);
    } else if (target === "product" && config.ctaProductId) {
      const exists = products.some((item) => item._id === config.ctaProductId);
      if (exists) navigate(`/product/${config.ctaProductId}`);
    } else if (target === "category" && config.ctaCategory) {
      navigate({ pathname: "/", search: `?category=${encodeURIComponent(config.ctaCategory)}` });
      window.setTimeout(() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }), 50);
    } else if (target === "home") {
      navigate("/");
    } else if (target === "featured") {
      navigate("/");
      window.setTimeout(() => document.getElementById("featured")?.scrollIntoView({ behavior: "smooth" }), 50);
    } else {
      navigate("/");
      window.setTimeout(() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }), 50);
    }
    onClose();
  };

  const messageText = config.body || config.description || "";
  const promoText = config.promoCode || config.highlight || "";

  return (
    <div className="fixed inset-0 z-[70] grid place-items-end p-0 sm:place-items-center sm:p-4">
      <button
        type="button"
        className={`absolute inset-0 bg-ink/50 transition-opacity duration-200 ease-out ${visible ? "opacity-100" : "opacity-0"}`}
        aria-label="Close offer"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={config.headline || "Offer"}
        className={`relative w-full max-w-md overflow-hidden rounded-t-3xl bg-foam shadow-2xl transition duration-300 ease-out sm:rounded-3xl ${
          visible ? "translate-y-0 scale-100 opacity-100" : "translate-y-4 scale-95 opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close offer"
          className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-foam/90 shadow-sm hover:bg-foam"
        >
          <X size={16} />
        </button>
        <Banner src={config.image} alt="" />
        <div className="space-y-3 px-5 py-5">
          {config.eyebrow ? <Badge tone="clay">{config.eyebrow}</Badge> : null}
          <h2 className="font-display text-3xl leading-tight">{config.headline}</h2>
          {messageText ? <p className="text-sm leading-6 text-muted">{messageText}</p> : null}
          {promoText ? (
            <button
              type="button"
              onClick={() => copyPromo(promoText)}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border border-dashed border-line bg-sand/70 px-3.5 py-2.5 text-sm font-medium tracking-wide transition hover:bg-sand"
            >
              <span className="inline-flex items-center gap-2 font-mono">
                <Tag size={14} className="text-clay" />
                {promoText}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-sans text-muted">
                <Copy size={12} /> Copy
              </span>
            </button>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            {config.ctaLabel ? <Button onClick={go}>{config.ctaLabel}</Button> : null}
            <Button variant="ghost" onClick={onClose}>
              Not now
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StorePromoModal() {
  const { activeModal } = useModals();
  const [open, setOpen] = useState(false);

  const seenKey = activeModal
    ? `${appConfig.storageKeys.promoSeen}:${activeModal._id}:${activeModal.updatedAt}`
    : "";

  useEffect(() => {
    if (!activeModal || activeModal.isActive !== true) {
      setOpen(false);
      return undefined;
    }
    if (seenKey && sessionStorage.getItem(seenKey) === "1") {
      setOpen(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setOpen(true);
    }, Number(activeModal.delayMs) || 600);
    return () => window.clearTimeout(timer);
  }, [activeModal, seenKey]);

  const dismiss = () => {
    if (seenKey) {
      try {
        sessionStorage.setItem(seenKey, "1");
      } catch {
        // Ignore storage errors
      }
    }
    setOpen(false);
  };

  return <PromoOfferDialog config={activeModal} open={open} onClose={dismiss} />;
}
