import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import Badge from "../../../components/common/Badge";
import ProductImage from "../../../components/common/ProductImage";
import { useCart } from "../../../context/CartContext";
import { useSettings } from "../../../context/SettingsContext";
import { appConfig } from "../../../config/appConfig";
import { useAddedFlash } from "../../../hooks/useAddedFlash";
import { formatPrice } from "../../../utils/currency";

export default function ProductCard({ product, onQuickView }) {
  const { addItem } = useCart();
  const { settings } = useSettings();
  const { added, flash } = useAddedFlash();
  const [limitMessage, setLimitMessage] = useState("");
  const soldOut = product.stock <= 0;
  const low = product.stock > 0 && product.stock <= appConfig.lowStockThreshold;
  const discountPct =
    Number(product.compareAtPrice) > Number(product.price) && Number(product.price) > 0
      ? Math.round(
          ((Number(product.compareAtPrice) - Number(product.price)) / Number(product.compareAtPrice)) *
            100,
        )
      : 0;

  useEffect(() => {
    if (!limitMessage) return undefined;
    const timer = window.setTimeout(() => setLimitMessage(""), 2200);
    return () => window.clearTimeout(timer);
  }, [limitMessage]);

  const add = () => {
    const result = addItem(product, 1);
    if (result?.ok) {
      setLimitMessage("");
      flash();
    } else if (result?.message) {
      setLimitMessage(result.message);
    }
  };

  return (
    <article className="group">
      <div className="relative rounded-[1.4rem] shadow-[0_1px_2px_rgba(28,25,21,0.04)] transition duration-300 ease-out group-hover:-translate-y-0.5 group-hover:shadow-[0_16px_40px_-24px_rgba(28,25,21,0.55)]">
        <Link to={`/product/${product._id}`} className="block overflow-hidden rounded-[1.4rem] bg-sand">
          <ProductImage
            src={product.images?.[0]}
            alt={product.name}
            fit={product.imageFit}
            className="aspect-[4/5] w-full"
            imgClassName="transition-transform duration-300 ease-out group-hover:scale-105"
          />
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
          {product.offerBadge ? <Badge tone="clay">{product.offerBadge}</Badge> : null}
          {soldOut ? <Badge tone="clay">Sold out</Badge> : null}
          {!soldOut && low ? <Badge tone="warning">{product.stock} left</Badge> : null}
          {!product.offerBadge && discountPct > 0 ? <Badge tone="moss">{discountPct}% Off</Badge> : null}
        </div>
      </div>
      <div className="mt-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase leading-4 tracking-[0.16em] text-muted">{product.category}</p>
          <Link to={`/product/${product._id}`} className="mt-1.5 block font-display text-xl leading-snug tracking-tight">
            {product.name}
          </Link>
          <p className="mt-1.5 text-sm leading-5">
            {formatPrice(product.price, settings.currency)}
            {product.compareAtPrice > product.price ? (
              <span className="ml-2 text-muted line-through">
                {formatPrice(product.compareAtPrice, settings.currency)}
              </span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={() => onQuickView(product)}
            className="mt-2 block text-xs leading-4 tracking-wide text-muted underline-offset-4 hover:underline"
          >
            Quick look
          </button>
          {limitMessage ? <p role="status" className="mt-1.5 text-xs text-clay">{limitMessage}</p> : null}
        </div>
        <button
          type="button"
          disabled={soldOut}
          onClick={add}
          aria-label={added ? `${product.name} added to bag` : `Add ${product.name} to bag`}
          className="relative grid h-11 w-11 shrink-0 grid-cols-1 grid-rows-1 place-items-center rounded-full bg-ink text-foam transition-transform duration-150 ease-out active:scale-95 disabled:bg-sand disabled:text-muted disabled:active:scale-100"
        >
          <Plus
            size={16}
            className={`col-start-1 row-start-1 transition duration-200 ease-out ${added ? "scale-50 opacity-0" : "scale-100 opacity-100"}`}
          />
          <Check
            size={16}
            className={`col-start-1 row-start-1 transition duration-200 ease-out ${added ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}
          />
        </button>
      </div>
    </article>
  );
}
