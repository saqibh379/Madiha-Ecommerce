import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Copy, Eye, Layers, Link2, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import Button from "../../../components/common/Button";
import Badge from "../../../components/common/Badge";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Modal from "../../../components/common/Modal";
import Toggle from "../../../components/common/Toggle";
import { PromoOfferDialog } from "../../storefront/components/PromoOfferModal";
import { useModals } from "../../../context/ModalContext";
import { useProducts } from "../../../context/ProductContext";
import { useToast } from "../../../context/ToastContext";
import { optimizeProductImageFile } from "../../../utils/imageUpload";
import { safeProductImageUrlLenient } from "../../../utils/mediaUrl";

const TARGET_LABELS = {
  home: "Home page",
  catalog: "Full catalog",
  featured: "Featured collection",
  category: "Category",
  product: "Specific product",
  promo_code: "Copy promo code",
};

const blankModal = {
  internalName: "",
  eyebrow: "",
  headline: "",
  body: "",
  image: "",
  ctaLabel: "Shop Now",
  ctaTarget: "catalog",
  ctaCategory: "Apparel",
  ctaProductId: "",
  promoCode: "",
  delayMs: 600,
  isActive: false,
};

function isDataImage(value) {
  return String(value || "").toLowerCase().startsWith("data:image/");
}

export default function AdminModals() {
  const {
    modals,
    activeModal,
    loading,
    createModal,
    updateModal,
    toggleModalActive,
    duplicateModal,
    deleteModal,
  } = useModals();
  const { products, categories } = useProducts();
  const toast = useToast();
  const navigate = useNavigate();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankModal);
  const [imageMode, setImageMode] = useState("link");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [previewModal, setPreviewModal] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const fileRef = useRef(null);

  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  useEffect(() => {
    if (!editorOpen) return;
    setFormError("");
    setUploading(false);
    if (editing) {
      setForm({
        internalName: editing.internalName || "",
        eyebrow: editing.eyebrow || "",
        headline: editing.headline || "",
        body: editing.body || "",
        image: editing.image || "",
        ctaLabel: editing.ctaLabel || "",
        ctaTarget: editing.ctaTarget || "catalog",
        ctaCategory: editing.ctaCategory || categoriesRef.current[0] || "Apparel",
        ctaProductId: editing.ctaProductId || "",
        promoCode: editing.promoCode || "",
        delayMs: Number(editing.delayMs) || 600,
        isActive: Boolean(editing.isActive),
      });
      setImageMode(isDataImage(editing.image) ? "upload" : "link");
    } else {
      setForm({ ...blankModal, ctaCategory: categoriesRef.current[0] || "Apparel" });
      setImageMode("link");
    }
  }, [editorOpen, editing]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setFormError("");
    try {
      const result = await optimizeProductImageFile(file);
      set("image", result.dataUrl);
      toast.success("Banner image optimized.");
    } catch (err) {
      setFormError(err.message || "Could not process image.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const announceActivation = (name, deactivatedNames = []) => {
    if (deactivatedNames.length > 0) {
      toast.success(`${name} is now live. Previous active modal was turned off.`);
    } else {
      toast.success(`${name} is now live on the storefront.`);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const result = editing
        ? await updateModal(editing._id, form)
        : await createModal(form);
      if (result.modal?.isActive) {
        announceActivation(result.modal.internalName, result.deactivatedNames);
      } else {
        toast.success(editing ? `"${result.modal.internalName}" updated.` : `"${result.modal.internalName}" saved as draft.`);
      }
      setEditorOpen(false);
    } catch (err) {
      setFormError(err.message || "Could not save modal.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (modal, nextActive) => {
    try {
      const result = await toggleModalActive(modal._id, nextActive);
      if (nextActive) {
        announceActivation(modal.internalName, result.deactivatedNames);
      } else {
        toast.info(`"${modal.internalName}" turned off. No modal is active now.`);
      }
    } catch (err) {
      toast.error(err.message || "Could not update modal status.");
    }
  };

  const handleDuplicate = async (modal) => {
    try {
      await duplicateModal(modal);
      toast.success(`Duplicated "${modal.internalName}" as inactive draft.`);
    } catch (err) {
      toast.error(err.message || "Could not duplicate modal.");
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteModal(pendingDelete._id);
      toast.success(`"${pendingDelete.internalName}" deleted.`);
    } catch (err) {
      toast.error(err.message || "Could not delete modal.");
    } finally {
      setPendingDelete(null);
    }
  };

  const pushFromModal = (modal) => {
    navigate("/admin/push", {
      state: {
        draftOffer: {
          title: modal.headline,
          body: modal.body || (modal.promoCode ? `Use code ${modal.promoCode} at checkout.` : "Tap to explore this offer."),
          image: isDataImage(modal.image) ? "" : modal.image || "",
          targetType:
            modal.ctaTarget === "product"
              ? "product"
              : modal.ctaTarget === "category"
                ? "category"
                : "catalog",
          targetCategory: modal.ctaCategory || categories[0] || "Apparel",
          targetProductId: modal.ctaProductId || "",
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Storefront Popups</p>
          <h1 className="font-display text-4xl">Custom modals</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Create a library of Eid sales, notices, or launch popups. Only one modal can be active at a time — turning another one on automatically turns the previous one off.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setEditorOpen(true);
          }}
        >
          <Plus size={16} />
          New modal
        </Button>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-foam px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <Layers size={18} className="shrink-0 text-ink" />
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.14em] text-muted">Currently live on storefront</p>
            <p className="truncate text-sm font-medium">
              {activeModal ? `${activeModal.internalName} — ${activeModal.headline}` : "No active popup — storefront opens quietly"}
            </p>
          </div>
        </div>
        {activeModal ? (
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPreviewModal(activeModal)}>
              <Eye size={14} />
              Preview
            </Button>
            <Button variant="ghost" size="sm" onClick={() => handleToggle(activeModal, false)}>
              Turn off
            </Button>
          </div>
        ) : (
          <Badge tone="line">0 active</Badge>
        )}
      </section>

      {loading ? (
        <p className="text-sm text-muted">Loading modals...</p>
      ) : modals.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-foam px-4 py-12 text-center text-sm text-muted">
          No custom modals yet. Create your first popup above.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {modals.map((modal) => {
            const safeImg = safeProductImageUrlLenient(modal.image || "");
            return (
              <article
                key={modal._id}
                className={`flex flex-col overflow-hidden rounded-3xl border bg-foam transition ${
                  modal.isActive ? "border-moss/50 shadow-sm" : "border-line"
                }`}
              >
                {safeImg ? (
                  <img src={safeImg} alt="" className="aspect-[16/7] w-full object-cover" />
                ) : null}
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
                          {modal.internalName}
                        </p>
                        {modal.isActive ? <Badge tone="moss">Active</Badge> : <Badge tone="line">Inactive</Badge>}
                      </div>
                      <h2 className="mt-1 font-display text-2xl leading-tight">{modal.headline}</h2>
                    </div>
                    <Toggle
                      label={`Activate ${modal.internalName}`}
                      checked={Boolean(modal.isActive)}
                      onChange={(next) => handleToggle(modal, next)}
                    />
                  </div>
                  {modal.body ? <p className="line-clamp-2 text-sm text-muted">{modal.body}</p> : null}
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {modal.eyebrow ? <Badge tone="clay">{modal.eyebrow}</Badge> : null}
                    <Badge tone="neutral">{TARGET_LABELS[modal.ctaTarget] || modal.ctaTarget}</Badge>
                    {modal.promoCode ? <Badge tone="line">Code: {modal.promoCode}</Badge> : null}
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                    <Button variant="secondary" size="sm" onClick={() => setPreviewModal(modal)}>
                      <Eye size={13} />
                      Preview
                    </Button>
                    <button
                      type="button"
                      onClick={() => pushFromModal(modal)}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                      aria-label={`Send push alert for ${modal.internalName}`}
                      title="Send push alert"
                    >
                      <Bell size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(modal)}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                      aria-label={`Duplicate ${modal.internalName}`}
                      title="Duplicate"
                    >
                      <Copy size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(modal);
                        setEditorOpen(true);
                      }}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                      aria-label={`Edit ${modal.internalName}`}
                      title="Edit"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(modal)}
                      className="ml-auto grid h-9 w-9 place-items-center rounded-full text-clay hover:bg-sand"
                      aria-label={`Delete ${modal.internalName}`}
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit custom modal" : "Create custom modal"}
        size="lg"
      >
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Internal name"
            name="internalName"
            value={form.internalName}
            onChange={(event) => set("internalName", event.target.value)}
            placeholder="e.g. Eid Sale 2026"
            hint="Only visible in the admin library."
          />
          <Input
            label="Badge / Eyebrow (optional)"
            name="eyebrow"
            value={form.eyebrow}
            onChange={(event) => set("eyebrow", event.target.value)}
            placeholder="LIMITED OFFER"
          />
          <Input
            label="Headline / Title"
            name="headline"
            value={form.headline}
            onChange={(event) => set("headline", event.target.value)}
            placeholder="Flat 20% Off Everything"
            className="sm:col-span-2"
          />
          <TextArea
            label="Message / Body"
            name="modalBody"
            value={form.body}
            onChange={(event) => set("body", event.target.value)}
            placeholder="Celebrate with free delivery on orders above Rs 8,000."
            className="sm:col-span-2"
          />

          <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">Banner image (optional)</span>
              <div className="inline-flex rounded-full border border-line bg-foam p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setImageMode("link")}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                    imageMode === "link" ? "bg-ink text-foam" : "text-muted hover:text-ink"
                  }`}
                >
                  <Link2 size={12} />
                  URL
                </button>
                <button
                  type="button"
                  onClick={() => setImageMode("upload")}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                    imageMode === "upload" ? "bg-ink text-foam" : "text-muted hover:text-ink"
                  }`}
                >
                  <Upload size={12} />
                  Upload
                </button>
              </div>
            </div>
            {imageMode === "link" ? (
              <Input
                label="Image URL"
                name="modalImageUrl"
                value={isDataImage(form.image) ? "" : form.image}
                onChange={(event) => set("image", event.target.value)}
                placeholder="https://... or /images/banner.jpg"
              />
            ) : (
              <div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => handleUpload(event.target.files?.[0])}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload size={14} />
                  {uploading ? "Optimizing..." : "Upload banner from device"}
                </Button>
              </div>
            )}
            {form.image ? (
              <div className="flex items-center gap-3">
                <img
                  src={safeProductImageUrlLenient(form.image)}
                  alt="Modal banner preview"
                  className="h-16 w-28 rounded-xl border border-line object-cover"
                />
                <button
                  type="button"
                  onClick={() => set("image", "")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-clay hover:underline"
                >
                  <X size={13} />
                  Remove image
                </button>
              </div>
            ) : null}
          </div>

          <Input
            label="CTA button text (optional)"
            name="ctaLabel"
            value={form.ctaLabel}
            onChange={(event) => set("ctaLabel", event.target.value)}
            placeholder="Shop Now"
          />
          <Select
            label="CTA target"
            name="ctaTarget"
            value={form.ctaTarget}
            onChange={(event) => set("ctaTarget", event.target.value)}
          >
            {Object.entries(TARGET_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>

          {form.ctaTarget === "category" ? (
            <Select
              label="Category"
              name="ctaCategory"
              value={form.ctaCategory}
              onChange={(event) => set("ctaCategory", event.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat}>{cat}</option>
              ))}
            </Select>
          ) : null}

          {form.ctaTarget === "product" ? (
            <Select
              label="Specific product"
              name="ctaProductId"
              value={form.ctaProductId}
              onChange={(event) => set("ctaProductId", event.target.value)}
            >
              <option value="">Choose a piece</option>
              {products.map((product) => (
                <option key={product._id} value={product._id}>
                  {product.name}
                </option>
              ))}
            </Select>
          ) : null}

          <Input
            label={form.ctaTarget === "promo_code" ? "Promo code to copy" : "Promo code note (optional)"}
            name="promoCode"
            value={form.promoCode}
            onChange={(event) => set("promoCode", event.target.value.toUpperCase())}
            placeholder="MDH10"
          />
          <Input
            label="Delay before showing (ms)"
            name="delayMs"
            type="number"
            min="0"
            max="15000"
            value={form.delayMs}
            onChange={(event) => set("delayMs", Number(event.target.value))}
          />

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper/60 px-4 py-3 sm:col-span-2">
            <div>
              <p className="text-sm font-medium">Set as Active modal</p>
              <p className="text-xs text-muted">
                If another modal is currently active, it will automatically turn off.
              </p>
            </div>
            <Toggle
              label="Set modal active"
              checked={Boolean(form.isActive)}
              onChange={(val) => set("isActive", val)}
            />
          </div>

          {formError ? <p className="text-sm text-clay sm:col-span-2">{formError}</p> : null}

          <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" onClick={() => setPreviewModal(form)}>
              <Eye size={14} />
              Preview
            </Button>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setEditorOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || uploading}>
                {saving ? "Saving..." : editing ? "Save changes" : "Create modal"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Delete this modal?">
        <p className="text-sm text-muted">
          "{pendingDelete?.internalName}" will be permanently removed from your library.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete}>
            Delete
          </Button>
        </div>
      </Modal>

      <PromoOfferDialog
        config={previewModal}
        open={Boolean(previewModal)}
        onClose={() => setPreviewModal(null)}
      />
    </div>
  );
}
