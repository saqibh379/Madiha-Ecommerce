import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Minus, Plus } from "lucide-react";
import Modal from "../../../components/common/Modal";
import ProductImage from "../../../components/common/ProductImage";
import Button from "../../../components/common/Button";
import { useCart } from "../../../context/CartContext";
import { useSettings } from "../../../context/SettingsContext";
import { useAddedFlash } from "../../../hooks/useAddedFlash";
import { formatPrice } from "../../../utils/currency";

export default function ProductDetailModal({ product, onClose }) {
  const { addItem } = useCart();
  const { settings } = useSettings();
  const [qty, setQty] = useState(1);
  const [shown, setShown] = useState(product);
  const [limitMessage, setLimitMessage] = useState("");
  const { added, flash, reset } = useAddedFlash();

  useEffect(() => {
    if (product) setShown(product);
  }, [product]);

  useEffect(() => {
    setQty(1);
    setLimitMessage("");
    reset();
  }, [product?._id, reset]);

  useEffect(() => {
    if (!limitMessage) return undefined;
    const timer = window.setTimeout(() => setLimitMessage(""), 2200);
    return () => window.clearTimeout(timer);
  }, [limitMessage]);

  const item = product || shown;
  const soldOut = !item || item.stock <= 0;
  const max = Math.max(item?.stock || 1, 1);

  const add = () => {
    if (!item) return;
    const result = addItem(item, qty);
    if (result?.ok) {
      setLimitMessage("");
      flash();
    } else if (result?.message) {
      setLimitMessage(result.message);
    }
  };

  return (
    <Modal open={Boolean(product)} onClose={onClose} title={item?.name || "Quick look"} size="lg">
      {item ? (
        <div className="grid gap-5 sm:grid-cols-[0.9fr_1.1fr]">
          <ProductImage
            src={item.images?.[0]}
            alt={item.name}
            fit={item.imageFit}
            loading="eager"
            className="aspect-[4/5] w-full rounded-2xl"
          />
          <div>
            <p className="text-xs uppercase leading-4 tracking-[0.16em] text-muted">{item.category}</p>
            <p className="mt-2 font-display text-3xl leading-none tracking-tight">{formatPrice(item.price, settings.currency)}</p>
            <p className="mt-3 text-sm leading-6 text-muted">{item.description}</p>
            <p className="mt-3 text-sm leading-5">{soldOut ? "Sold out" : `${item.stock} in the studio`}</p>
            <div className="mt-4 flex items-center gap-3">
              <div className="inline-flex h-11 items-center rounded-full border border-line">
                <button type="button" className="grid h-11 w-10 place-items-center" onClick={() => setQty((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">
                  <Minus size={14} />
                </button>
                <span className="w-6 text-center text-sm leading-5">{qty}</span>
                <button type="button" className="grid h-11 w-10 place-items-center" onClick={() => setQty((value) => Math.min(max, value + 1))} aria-label="Increase quantity">
                  <Plus size={14} />
                </button>
              </div>
              <Button disabled={soldOut} className="active:scale-95" onClick={add}>
                {added ? (
                  <>
                    <Check size={16} />
                    Added
                  </>
                ) : (
                  "Add to bag"
                )}
              </Button>
            </div>
            {limitMessage ? <p role="status" className="mt-2 text-xs text-clay">{limitMessage}</p> : null}
            <Link to={`/product/${item._id}`} onClick={onClose} className="mt-4 inline-block text-sm leading-5 underline underline-offset-4">
              Open the full page
            </Link>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
