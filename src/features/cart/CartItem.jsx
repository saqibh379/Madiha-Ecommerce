import { Minus, Plus, Trash2 } from "lucide-react";
import ProductImage from "../../components/common/ProductImage";
import { useSettings } from "../../context/SettingsContext";
import { formatPrice } from "../../utils/currency";

export default function CartItem({ item, onQty, onRemove }) {
  const { settings } = useSettings();
  const atMax = item.qty >= item.stock;

  return (
    <div className="flex gap-3 border-b border-line py-4">
      <ProductImage src={item.image} alt="" fit={item.imageFit} className="h-20 w-16 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium leading-5">{item.name}</p>
          <button type="button" onClick={() => onRemove(item.productId)} aria-label={`Remove ${item.name}`} className="text-muted hover:text-clay">
            <Trash2 size={16} />
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">{formatPrice(item.price, settings.currency)}</p>
        <div className="mt-2 flex items-center">
          <div className="inline-flex items-center rounded-full border border-line">
            <button type="button" className="grid h-8 w-8 place-items-center" aria-label="Decrease quantity" onClick={() => onQty(item.productId, item.qty - 1)}>
              <Minus size={13} />
            </button>
            <span className="w-5 text-center text-sm">{item.qty}</span>
            <button
              type="button"
              disabled={atMax}
              className="grid h-8 w-8 place-items-center disabled:opacity-35"
              aria-label="Increase quantity"
              onClick={() => onQty(item.productId, item.qty + 1)}
            >
              <Plus size={13} />
            </button>
          </div>
          {atMax ? <span className="ml-2 text-xs text-muted">Max stock</span> : null}
        </div>
      </div>
    </div>
  );
}
