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
    <div className="flex flex-wrap items-center gap-2">
      <label className="text-xs text-muted">
        Stock
        <input
          type="number"
          min="0"
          value={stock}
          onChange={(event) => setStock(event.target.value)}
          className="field ml-1 h-9 w-20"
          aria-label={`Stock for ${product.name}`}
        />
      </label>
      <label className="text-xs text-muted">
        Price
        <input
          type="number"
          min="0"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className="field ml-1 h-9 w-24"
          aria-label={`Price for ${product.name}`}
        />
      </label>
      <Button size="sm" variant="secondary" disabled={!dirty || saving} onClick={save}>
        {saving ? "Saving" : "Save"}
      </Button>
      {error ? <span className="text-xs text-clay">{error}</span> : null}
    </div>
  );
}
