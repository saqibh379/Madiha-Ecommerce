import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus } from "lucide-react";
import Modal from "../../../components/common/Modal";
import ProductImage from "../../../components/common/ProductImage";
import Button from "../../../components/common/Button";
import { useCart } from "../../../context/CartContext";
import { useSettings } from "../../../context/SettingsContext";
import { formatPrice } from "../../../utils/currency";

export default function ProductDetailModal({ product, onClose }) {
  const { addItem } = useCart();
  const { settings } = useSettings();
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [product?._id]);

  if (!product) return null;
  const soldOut = product.stock <= 0;
  const max = Math.max(product.stock, 1);

  return (
    <Modal open={Boolean(product)} onClose={onClose} title={product.name} size="lg">
      <div className="grid gap-5 sm:grid-cols-[0.9fr_1.1fr]">
        <ProductImage src={product.images?.[0]} alt={product.name} className="aspect-[4/5] w-full rounded-2xl object-cover" />
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">{product.category}</p>
          <p className="mt-2 font-display text-3xl">{formatPrice(product.price, settings.currency)}</p>
          <p className="mt-3 text-sm leading-6 text-muted">{product.description}</p>
          <p className="mt-3 text-sm">{soldOut ? "Sold out" : `${product.stock} in the studio`}</p>
          <div className="mt-4 flex items-center gap-3">
            <div className="inline-flex items-center rounded-full border border-line">
              <button type="button" className="grid h-10 w-10 place-items-center" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">
                <Minus size={14} />
              </button>
              <span className="w-6 text-center text-sm">{qty}</span>
              <button type="button" className="grid h-10 w-10 place-items-center" onClick={() => setQty((value) => Math.min(max, value + 1))} aria-label="Increase quantity">
                <Plus size={14} />
              </button>
            </div>
            <Button disabled={soldOut} onClick={() => addItem(product, qty)}>
              Add to bag
            </Button>
          </div>
          <Link to={`/product/${product._id}`} onClick={onClose} className="mt-4 inline-block text-sm underline underline-offset-4">
            Open the full page
          </Link>
        </div>
      </div>
    </Modal>
  );
}
