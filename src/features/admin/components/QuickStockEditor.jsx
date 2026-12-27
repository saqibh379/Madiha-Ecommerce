import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import Button from "../../../components/common/Button";
import { useToast } from "../../../context/ToastContext";

export default function QuickStockEditor({ product, onSave }) {
  const toast = useToast();
  const [stock, setStock] = useState(product.stock);
  const [price, setPrice] = useState(product.price);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setStock(product.stock);
    setPrice(product.price);
  }, [product._id, product.stock, product.price]);

  const numericStock = Number(stock);
  const numericPrice = Number(price);
  const dirty = numericStock !== product.stock || numericPrice !== product.price;

  const commit = async (nextStock, nextPrice) => {
    setSaving(true);
    setError("");
    try {
      await onSave(product._id, { stock: Math.max(0, Math.floor(Number(nextStock) || 0)), price: Math.max(0, Number(nextPrice) || 0) });
    } catch (err) {
      const msg =
        err.message || "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const stepStock = (delta) => {
    const next = Math.max(0, (Number(stock) || 0) + delta);
    setStock(next);
    commit(next, numericPrice);
  };

  return (
    <div className="flex flex-wrap items-end gap-2.5">
      <div>
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-muted">
          Stock
        </span>
        <div className="inline-flex h-11 items-center rounded-2xl border border-line bg-foam">
          <button
            type="button"
            disabled={saving || Number(stock) <= 0}
            onClick={() => stepStock(-1)}
            className="grid h-11 w-9 place-items-center text-ink hover:bg-sand disabled:opacity-40 rounded-l-2xl"
            aria-label={`Decrease stock for ${product.name}`}
          >
            <Minus size={14} />
          </button>
          <input
            id={`stock-${product._id}`}
            type="number"
            min="0"
            value={stock}
            onChange={(event) => setStock(event.target.value)}
            className="w-12 bg-transparent text-center text-sm font-medium outline-none"
            aria-label={`Stock for ${product.name}`}
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => stepStock(1)}
            className="grid h-11 w-9 place-items-center text-ink hover:bg-sand disabled:opacity-40 rounded-r-2xl"
            aria-label={`Increase stock for ${product.name}`}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <label className="block" htmlFor={`price-${product._id}`}>
        <span className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-muted">
          Price
        </span>
        <div className="w-24">
          <input
            id={`price-${product._id}`}
            type="number"
            min="0"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className="field"
            aria-label={`Price for ${product.name}`}
          />
        </div>
      </label>

      <Button size="md" variant="secondary" disabled={!dirty || saving} onClick={() => commit(numericStock, numericPrice)}>
        {saving ? "Saving" : "Save"}
      </Button>
      {error ? <span className="pb-2 text-xs leading-4 text-clay">{error}</span> : null}
    </div>
  );
}
