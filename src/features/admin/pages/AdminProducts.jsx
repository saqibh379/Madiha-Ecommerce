import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import Button from "../../../components/common/Button";
import Input, { Select } from "../../../components/common/Input";
import Modal from "../../../components/common/Modal";
import ProductTable from "../components/ProductTable";
import ProductFormModal from "../components/ProductFormModal";
import { useProducts } from "../../../context/ProductContext";
import { useSettings } from "../../../context/SettingsContext";
import { useDebounce } from "../../../hooks/useDebounce";
import { appConfig } from "../../../config/appConfig";

export default function AdminProducts() {
  const { products, createProduct, updateProduct, deleteProduct, updateStockAndPrice, toggleFeatured } = useProducts();
  const { settings } = useSettings();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pushNotice, setPushNotice] = useState(null);
  const debounced = useDebounce(search, 200);

  const visible = useMemo(() => {
    const query = debounced.trim().toLowerCase();
    return products.filter((product) => {
      const categoryOk = category === "All" || product.category === category;
      const featuredOk = !featuredOnly || Boolean(product.isFeatured ?? product.featured);
      const text = `${product.name} ${product.sku} ${product.category}`.toLowerCase();
      return categoryOk && featuredOk && (!query || text.includes(query));
    });
  }, [products, debounced, category, featuredOnly]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (product) => {
    setEditing(product);
    setFormOpen(true);
  };

  const save = (input) => (editing ? updateProduct(editing._id, input) : createProduct(input));

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await deleteProduct(pendingDelete._id);
    setPendingDelete(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Catalog</p>
          <h1 className="font-display text-4xl">Pieces</h1>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} />
          New piece
        </Button>
      </div>
      {pushNotice ? (
        <p className={`rounded-2xl border border-line bg-foam px-4 py-2.5 text-sm ${pushNotice.tone === "clay" ? "text-clay" : "text-moss"}`}>
          {pushNotice.text}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button type="button" onClick={() => setFeaturedOnly(false)} className={`rounded-full px-4 py-2 text-sm leading-5 transition-colors duration-200 ${featuredOnly ? "bg-foam ring-1 ring-line" : "bg-ink text-foam"}`}>
          All pieces
        </button>
        <button type="button" onClick={() => setFeaturedOnly(true)} className={`rounded-full px-4 py-2 text-sm leading-5 transition-colors duration-200 ${featuredOnly ? "bg-ink text-foam" : "bg-foam ring-1 ring-line"}`}>
          Featured
        </button>
      </div>
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_12rem]">
        <Input label="Search" name="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or SKU" />
        <Select label="Category" name="category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option>All</option>
          {appConfig.categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </Select>
      </div>
      <ProductTable
        products={visible}
        currency={settings.currency}
        onEdit={openEdit}
        onDelete={setPendingDelete}
        onQuickSave={updateStockAndPrice}
        onToggleFeatured={toggleFeatured}
      />
      <ProductFormModal
        open={formOpen}
        product={editing}
        onClose={() => setFormOpen(false)}
        onSubmit={save}
        onPushResult={setPushNotice}
      />
      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Remove this piece?">
        <p className="text-sm text-muted">
          {pendingDelete?.name} will leave the catalog on this device. The bag drops it on the next sync.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>Keep it</Button>
          <Button variant="danger" onClick={confirmDelete}>Remove</Button>
        </div>
      </Modal>
    </div>
  );
}
