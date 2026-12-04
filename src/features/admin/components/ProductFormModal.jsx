import { useEffect, useState } from "react";
import Modal from "../../../components/common/Modal";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import { appConfig } from "../../../config/appConfig";

const blank = {
  name: "",
  category: "Apparel",
  price: "",
  compareAtPrice: "",
  stock: "",
  sku: "",
  description: "",
  image: "",
  offerBadge: "",
  featured: false,
  active: true,
};

export default function ProductFormModal({ open, product, onClose, onSubmit }) {
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      product
        ? {
            name: product.name,
            category: product.category,
            price: product.price,
            compareAtPrice: product.compareAtPrice ?? "",
            stock: product.stock,
            sku: product.sku,
            description: product.description,
            image: product.images?.[0] || "",
            offerBadge: product.offerBadge || "",
            featured: Boolean(product.isFeatured ?? product.featured),
            active: product.active !== false,
          }
        : blank,
    );
  }, [open, product]);

  const set = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await onSubmit({
        name: form.name,
        category: form.category,
        price: form.price,
        compareAtPrice: form.compareAtPrice,
        stock: Number(form.stock),
        sku: form.sku,
        description: form.description,
        images: [form.image],
        featured: form.featured,
        isFeatured: form.featured,
        offerBadge: form.offerBadge,
        active: form.active,
      });
      onClose();
    } catch (err) {
      setError(err.message || "Could not save the piece.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={product ? "Edit piece" : "New piece"} size="lg">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Input label="Name" name="name" value={form.name} onChange={set("name")} className="sm:col-span-2" />
        <Select label="Category" name="category" value={form.category} onChange={set("category")}>
          {appConfig.categories.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </Select>
        <Input label="SKU" name="sku" value={form.sku} onChange={set("sku")} />
        <Input label="Price" name="price" type="number" min="0" value={form.price} onChange={set("price")} />
        <Input label="Compare-at price" name="compareAtPrice" type="number" min="0" value={form.compareAtPrice} onChange={set("compareAtPrice")} />
        <Input label="Stock" name="stock" type="number" min="0" step="1" value={form.stock} onChange={set("stock")} />
        <Input label="Image URL" name="image" value={form.image} onChange={set("image")} className="sm:col-span-2" />
        <TextArea label="Description" name="description" value={form.description} onChange={set("description")} className="sm:col-span-2" />
        <Input label="Offer badge" name="offerBadge" value={form.offerBadge} onChange={set("offerBadge")} hint="Optional. Example: 20% Off, New, Bestseller" className="sm:col-span-2" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.featured} onChange={set("featured")} />
          Featured on the shop
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.active} onChange={set("active")} />
          Visible in the shop
        </label>
        {error ? <p className="text-sm text-clay sm:col-span-2">{error}</p> : null}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save piece"}</Button>
        </div>
      </form>
    </Modal>
  );
}
