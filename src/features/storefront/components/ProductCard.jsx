import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import Badge from "../../../components/common/Badge";
import ProductImage from "../../../components/common/ProductImage";
import { useCart } from "../../../context/CartContext";
import { useSettings } from "../../../context/SettingsContext";
import { appConfig } from "../../../config/appConfig";
import { formatPrice } from "../../../utils/currency";

export default function ProductCard({ product, onQuickView }) {
  const { addItem } = useCart();
  const { settings } = useSettings();
  const soldOut = product.stock <= 0;
  const low = product.stock > 0 && product.stock <= appConfig.lowStockThreshold;

  return (
    <article className="group">
      <div className="relative">
        <Link to={`/product/${product._id}`} className="block overflow-hidden rounded-[1.4rem] bg-sand">
          <ProductImage
            src={product.images?.[0]}
            alt={product.name}
            className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        </Link>
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          {product.offerBadge ? <Badge tone="clay">{product.offerBadge}</Badge> : null}
          {soldOut ? <Badge tone="clay">Sold out</Badge> : null}
          {!soldOut && low ? <Badge tone="warning">{product.stock} left</Badge> : null}
          {product.compareAtPrice > product.price ? <Badge tone="moss">Reduced</Badge> : null}
        </div>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted">{product.category}</p>
          <Link to={`/product/${product._id}`} className="mt-1 block font-display text-xl leading-tight">
            {product.name}
          </Link>
          <p className="mt-1 text-sm">
            {formatPrice(product.price, settings.currency)}
            {product.compareAtPrice > product.price ? (
              <span className="ml-2 text-muted line-through">
                {formatPrice(product.compareAtPrice, settings.currency)}
              </span>
            ) : null}
          </p>
          <button type="button" onClick={() => onQuickView(product)} className="mt-1 text-xs text-muted underline-offset-2 hover:underline">
            Quick look
          </button>
        </div>
        <button
          type="button"
          disabled={soldOut}
          onClick={() => addItem(product, 1)}
          aria-label={`Add ${product.name} to bag`}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-foam disabled:bg-sand disabled:text-muted"
        >
          <Plus size={16} />
        </button>
      </div>
    </article>
  );
}
