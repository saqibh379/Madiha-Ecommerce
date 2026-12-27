import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CloudUpload, Plus } from "lucide-react";
import Button from "../../../components/common/Button";
import Input, { Select } from "../../../components/common/Input";
import Modal from "../../../components/common/Modal";
import ProductTable from "../components/ProductTable";
import ProductFormModal from "../components/ProductFormModal";
import { useProducts } from "../../../context/ProductContext";
import { useSettings } from "../../../context/SettingsContext";
import { useToast } from "../../../context/ToastContext";
import { useDebounce } from "../../../hooks/useDebounce";
import {
  dismissLocalProductSync,
  getUnsyncedLocalProducts,
  syncLocalProductsToCloud,
} from "../../../services/productService";

export default function AdminProducts() {
  const {
    products,
    categories,
    refresh,
    createProduct,
    updateProduct,
    deleteProduct,
    updateStockAndPrice,
    toggleFeatured,
    patchProductStatus,
    duplicateProduct,
  } = useProducts();
  const { settings } = useSettings();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [unsyncedLocal, setUnsyncedLocal] = useState(() => getUnsyncedLocalProducts());
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [syncProgress, setSyncProgress] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pushNotice, setPushNotice] = useState(null);
  const debounced = useDebounce(search, 200);

  useEffect(() => {
    if (params.get("action") === "new") {
      setEditing(null);
      setFormOpen(true);
      const next = new URLSearchParams(params);
      next.delete("action");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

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

  const handleQuickSave = async (id, patch) => {
    await updateStockAndPrice(id, patch);
    toast.success("Stock and price updated.");
  };

  const handleToggleFeatured = async (product) => {
    try {
      const next = !(product.isFeatured ?? product.featured);
      await toggleFeatured(product._id, next);
      toast.success(next ? `"${product.name}" marked featured.` : `"${product.name}" unfeatured.`);
    } catch (err) {
      toast.error(err.message || "Could not update featured state.");
    }
  };

  const handleToggleActive = async (product) => {
    try {
      const next = product.active === false;
      await patchProductStatus(product._id, { active: next });
      toast.success(next ? `"${product.name}" is now live.` : `"${product.name}" hidden from shop.`);
    } catch (err) {
      toast.error(err.message || "Could not update visibility.");
    }
  };

  const handleToggleSoldOut = async (product) => {
    try {
      const nextStock = product.stock > 0 ? 0 : 5;
      await patchProductStatus(product._id, { stock: nextStock });
      toast.success(
        nextStock === 0
          ? `"${product.name}" marked Sold Out.`
          : `"${product.name}" restocked to 5 units.`,
      );
    } catch (err) {
      toast.error(err.message || "Could not update stock.");
    }
  };

  const handleDuplicate = async (product) => {
    try {
      const copy = await duplicateProduct(product);
      toast.success(`Duplicated as "${copy.name}" (hidden draft).`);
    } catch (err) {
      toast.error(err.message || "Could not duplicate product.");
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      const name = pendingDelete.name;
      await deleteProduct(pendingDelete._id);
      toast.success(`"${name}" removed from catalog.`);
    } catch (err) {
      toast.error(err.message || "Could not delete product.");
    } finally {
      setPendingDelete(null);
    }
  };

  const handleSyncLocal = async () => {
    setSyncingLocal(true);
    setSyncProgress(`0/${unsyncedLocal.length}`);
    try {
      const { synced } = await syncLocalProductsToCloud((done, total) => {
        setSyncProgress(`${done}/${total}`);
      });
      setUnsyncedLocal([]);
      await refresh();
      toast.success(`Synced ${synced} product${synced === 1 ? "" : "s"} to the live store.`);
    } catch (err) {
      setUnsyncedLocal(getUnsyncedLocalProducts());
      toast.error(
        err.message || "Could not save to live database — please check connection or sign in again.",
      );
    } finally {
      setSyncingLocal(false);
      setSyncProgress("");
    }
  };

  const handleDismissSync = () => {
    dismissLocalProductSync();
    setUnsyncedLocal([]);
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
          Add product
        </Button>
      </div>
      {unsyncedLocal.length > 0 ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#d8b885] bg-[#f8efd9] px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <CloudUpload size={20} className="mt-0.5 shrink-0 text-[#7a4b12]" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Local edits found on this device</p>
              <p className="mt-0.5 text-xs leading-5 text-[#5e4621]">
                {unsyncedLocal.length} item{unsyncedLocal.length === 1 ? "" : "s"} ({unsyncedLocal.slice(0, 3).map((item) => item.name).join(", ")}
                {unsyncedLocal.length > 3 ? ` +${unsyncedLocal.length - 3} more` : ""}) can be uploaded to the live store database.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={syncingLocal} onClick={handleSyncLocal}>
              <CloudUpload size={14} />
              {syncingLocal ? `Syncing ${syncProgress}...` : "Sync to Live Store"}
            </Button>
            <Button size="sm" variant="ghost" disabled={syncingLocal} onClick={handleDismissSync}>
              Dismiss
            </Button>
          </div>
        </section>
      ) : null}
      {pushNotice ? (
        <p className={`rounded-2xl border border-line bg-foam px-4 py-2.5 text-sm ${pushNotice.tone === "clay" ? "text-clay" : "text-moss"}`}>
          {pushNotice.text}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFeaturedOnly(false)}
          className={`rounded-full px-4 py-2 text-sm leading-5 transition-colors duration-200 ${featuredOnly ? "bg-foam ring-1 ring-line" : "bg-ink text-foam"}`}
        >
          All pieces
        </button>
        <button
          type="button"
          onClick={() => setFeaturedOnly(true)}
          className={`rounded-full px-4 py-2 text-sm leading-5 transition-colors duration-200 ${featuredOnly ? "bg-ink text-foam" : "bg-foam ring-1 ring-line"}`}
        >
          Featured
        </button>
      </div>
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_12rem]">
        <Input label="Search" name="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or SKU" />
        <Select label="Category" name="category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option>All</option>
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </Select>
      </div>
      <ProductTable
        products={visible}
        currency={settings.currency}
        onEdit={openEdit}
        onDuplicate={handleDuplicate}
        onDelete={setPendingDelete}
        onQuickSave={handleQuickSave}
        onToggleFeatured={handleToggleFeatured}
        onToggleActive={handleToggleActive}
        onToggleSoldOut={handleToggleSoldOut}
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
          {pendingDelete?.name} will leave the catalog. Any open bags drop it on the next sync.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>
            Keep it
          </Button>
          <Button variant="danger" onClick={confirmDelete}>
            Remove
          </Button>
        </div>
      </Modal>
    </div>
  );
}
