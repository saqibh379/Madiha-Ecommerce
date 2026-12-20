import { useEffect, useState } from "react";
import Button from "../../../components/common/Button";

export default function QuickStockEditor({ product, onSave }) {
  const [stock, setStock] = useState(product.stock);
  const [price, setPrice] = useState(product.price);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setStock(product.stock);
    setPrice(product.price);
  }, [product._id, product.stock, product.price]);

  const dirty = Number(stock) !== product.stock || Number(price) !== product.price;

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(product._id, { stock: Number(stock), price: Number(price) });
    } catch (err) {
      setError(err.message || "Could not save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="block" htmlFor={`stock-${product._id}`}>
        <span className="mb-1.5 block text-sm font-medium leading-5">Stock</span>
        <div className="w-24">
          <input
            id={`stock-${product._id}`}
            type="number"
            min="0"
            value={stock}
            onChange={(event) => setStock(event.target.value)}
            className="field"
            aria-label={`Stock for ${product.name}`}
          />
        </div>
      </label>
      <label className="block" htmlFor={`price-${product._id}`}>
        <span className="mb-1.5 block text-sm font-medium leading-5">Price</span>
        <div className="w-28">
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
      <Button size="md" variant="secondary" disabled={!dirty || saving} onClick={save}>
        {saving ? "Saving" : "Save"}
      </Button>
      {error ? <span className="pb-3 text-xs leading-4 text-clay">{error}</span> : null}
    </div>
  );
}
