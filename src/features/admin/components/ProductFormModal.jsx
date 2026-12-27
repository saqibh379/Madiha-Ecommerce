import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Bell, Link2, Plus, Star, Upload, X } from "lucide-react";
import Modal from "../../../components/common/Modal";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import Badge from "../../../components/common/Badge";
import ProductImage from "../../../components/common/ProductImage";
import { useProducts } from "../../../context/ProductContext";
import { useSettings } from "../../../context/SettingsContext";
import { useToast } from "../../../context/ToastContext";
import { formatPrice } from "../../../utils/currency";
import { optimizeProductImageFile } from "../../../utils/imageUpload";
import { safeProductImageUrl } from "../../../utils/mediaUrl";
import { sendPushNotification } from "../../../services/pushService";

const MAX_IMAGES = 6;

const blank = {
  name: "",
  category: "Apparel",
  price: "",
  compareAtPrice: "",
  stock: "",
  sku: "",
  description: "",
  images: [],
  imageFit: "cover",
  offerBadge: "",
  featured: false,
  active: true,
};

function isDataImage(value) {
  return String(value || "").toLowerCase().startsWith("data:image/");
}

export default function ProductFormModal({ open, product, onClose, onSubmit, onPushResult }) {
  const { settings } = useSettings();
  const { categories, addCategory } = useProducts();
  const toast = useToast();
  const [form, setForm] = useState(blank);
  const [linkInput, setLinkInput] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sendPush, setSendPush] = useState(false);
  const [pushTitle, setPushTitle] = useState("");
  const [pushBody, setPushBody] = useState("");
  const [pushEdited, setPushEdited] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const fileInputRef = useRef(null);

  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;

  useEffect(() => {
    if (!open) return;
    setError("");
    setImageError("");
    setLinkInput("");
    setAddingCategory(false);
    setNewCategoryName("");
    setUploading(false);
    setDragging(false);
    setSendPush(false);
    setPushTitle("");
    setPushBody("");
    setPushEdited(false);

    const existingImages = Array.isArray(product?.images)
      ? product.images.filter(Boolean).slice(0, MAX_IMAGES)
      : [];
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
            images: existingImages,
            imageFit: product.imageFit === "contain" ? "contain" : "cover",
            offerBadge: product.offerBadge || "",
            featured: Boolean(product.isFeatured ?? product.featured),
            active: product.active !== false,
          }
        : { ...blank, category: categoriesRef.current[0] || "Apparel" },
    );
  }, [open, product]);

  const numericPrice = Number(form.price);
  const numericCompare = form.compareAtPrice === "" ? 0 : Number(form.compareAtPrice);
  const discountPercent =
    Number.isFinite(numericPrice) &&
    Number.isFinite(numericCompare) &&
    numericPrice > 0 &&
    numericCompare > numericPrice
      ? Math.round(((numericCompare - numericPrice) / numericCompare) * 100)
      : 0;
  const isPriceDrop =
    Boolean(product) &&
    Number.isFinite(numericPrice) &&
    numericPrice > 0 &&
    (discountPercent > 0 || (Number(product?.price) > 0 && numericPrice < Number(product.price)));

  useEffect(() => {
    if (!open || pushEdited) return;
    const label = form.name.trim() || "New Piece";
    const priceLabel =
      Number.isFinite(numericPrice) && numericPrice > 0
        ? formatPrice(numericPrice, settings.currency)
        : "";
    if (!product) {
      setPushTitle(`New Arrival: ${label}${priceLabel ? ` — ${priceLabel}` : ""}`.slice(0, 80));
      setPushBody(
        (form.description.trim() || `Explore ${label} now available on ${settings.storeName}.`).slice(
          0,
          200,
        ),
      );
    } else if (isPriceDrop) {
      setPushTitle(`Price Drop: ${label}${priceLabel ? ` now ${priceLabel}` : ""}`.slice(0, 80));
      setPushBody(
        `Special offer on ${label}${
          numericCompare > numericPrice
            ? ` (was ${formatPrice(numericCompare, settings.currency)})`
            : ""
        }. Order now on WhatsApp.`.slice(0, 200),
      );
    } else {
      setPushTitle(`Back in focus: ${label}${priceLabel ? ` — ${priceLabel}` : ""}`.slice(0, 80));
      setPushBody(
        (form.description.trim() || `Check out ${label} now live on ${settings.storeName}.`).slice(
          0,
          200,
        ),
      );
    }
  }, [
    open,
    product,
    isPriceDrop,
    form.name,
    form.description,
    numericPrice,
    numericCompare,
    settings.currency,
    settings.storeName,
    pushEdited,
  ]);

  const set = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleAddCategory = () => {
    try {
      const created = addCategory(newCategoryName);
      setForm((current) => ({ ...current, category: created }));
      setNewCategoryName("");
      setAddingCategory(false);
      toast.success(`Category "${created}" ready.`);
    } catch (err) {
      toast.error(err.message || "Could not add category.");
    }
  };

  const handleAddLink = () => {
    setImageError("");
    const raw = linkInput.trim();
    if (!raw) return;
    if (form.images.length >= MAX_IMAGES) {
      setImageError(`Up to ${MAX_IMAGES} images per product.`);
      return;
    }
    try {
      const clean = safeProductImageUrl(raw);
      if (!clean) return;
      setForm((current) => ({ ...current, images: [...current.images, clean].slice(0, MAX_IMAGES) }));
      setLinkInput("");
    } catch (err) {
      setImageError(err.message || "Enter a valid https:// image URL.");
    }
  };

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const remaining = MAX_IMAGES - form.images.length;
    if (remaining <= 0) {
      setImageError(`Up to ${MAX_IMAGES} images per product.`);
      return;
    }
    setUploading(true);
    setImageError("");
    const added = [];
    const errors = [];
    for (const file of files.slice(0, remaining)) {
      try {
        const result = await optimizeProductImageFile(file);
        added.push(result.dataUrl);
      } catch (err) {
        errors.push(err.message || "Could not process an image.");
      }
    }
    if (added.length) {
      setForm((current) => ({
        ...current,
        images: [...current.images, ...added].slice(0, MAX_IMAGES),
      }));
      toast.success(`Added ${added.length} optimized photo${added.length === 1 ? "" : "s"}.`);
    }
    if (errors.length) {
      setImageError(errors[0]);
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const moveImage = (fromIndex, toIndex) => {
    setForm((current) => {
      if (toIndex < 0 || toIndex >= current.images.length) return current;
      const next = [...current.images];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { ...current, images: next };
    });
  };

  const setAsCover = (index) => {
    if (index <= 0) return;
    moveImage(index, 0);
  };

  const removeImage = (index) => {
    setForm((current) => ({
      ...current,
      images: current.images.filter((_, idx) => idx !== index),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (uploading) return;
    setPending(true);
    setError("");
    try {
      let images = [...form.images];
      if (linkInput.trim() && images.length < MAX_IMAGES) {
        const cleanLink = safeProductImageUrl(linkInput.trim());
        if (cleanLink) images = [...images, cleanLink].slice(0, MAX_IMAGES);
      }

      const saved = await onSubmit({
        name: form.name,
        category: form.category,
        price: form.price,
        compareAtPrice: form.compareAtPrice,
        stock: Number(form.stock),
        sku: form.sku,
        description: form.description,
        images,
        imageFit: form.imageFit,
        featured: form.featured,
        isFeatured: form.featured,
        offerBadge: form.offerBadge,
        active: form.active,
      });

      toast.success(product ? `"${saved.name}" updated.` : `"${saved.name}" added to catalog.`);

      if (sendPush && saved?._id) {
        try {
          const cover = images[0] || "";
          const safePushImage = !isDataImage(cover) ? cover : "";
          const pushResult = await sendPushNotification({
            title: pushTitle.trim() || form.name.trim(),
            body: pushBody.trim() || form.description.trim().slice(0, 180),
            image: safePushImage,
            url: `/product/${saved._id}`,
            tag: `product-${saved._id}`,
            meta: { targetType: "product", targetProductId: saved._id },
          });
          const msg = `Push sent to ${pushResult.sent} subscriber${pushResult.sent === 1 ? "" : "s"}.`;
          toast.success(msg);
          onPushResult?.({ tone: "moss", text: msg });
        } catch (pushErr) {
          const msg = `Product saved, push skipped: ${pushErr.message}`;
          toast.warning(msg);
          onPushResult?.({ tone: "clay", text: msg });
        }
      }

      onClose();
    } catch (err) {
      const msg =
        err.message || "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={product ? "Edit piece" : "Add product"} size="lg">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Title"
          name="name"
          value={form.name}
          onChange={set("name")}
          placeholder="e.g. Stonewashed Linen Shirt"
          className="sm:col-span-2"
        />

        <div className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <Select label="Category" name="category" value={form.category} onChange={set("category")}>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setAddingCategory((openState) => !openState)}
              aria-label="Add new category"
            >
              <Plus size={15} />
              New
            </Button>
          </div>
          {addingCategory ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(event) => setNewCategoryName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleAddCategory();
                  }
                }}
                placeholder="New category name"
                className="field"
                aria-label="New category name"
              />
              <Button type="button" size="sm" onClick={handleAddCategory}>
                Add
              </Button>
            </div>
          ) : null}
        </div>

        <Input label="SKU (optional)" name="sku" value={form.sku} onChange={set("sku")} placeholder="Auto-generated if blank" />
        <Input label="Price (Rs)" name="price" type="number" min="0" value={form.price} onChange={set("price")} />
        <div className="space-y-1.5">
          <Input
            label="Compare-at / Old price (Rs)"
            name="compareAtPrice"
            type="number"
            min="0"
            value={form.compareAtPrice}
            onChange={set("compareAtPrice")}
          />
          {discountPercent > 0 ? (
            <div className="flex items-center gap-2">
              <Badge tone="moss">{discountPercent}% OFF</Badge>
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, offerBadge: `${discountPercent}% Off` }))}
                className="text-xs text-muted underline underline-offset-4 hover:text-ink"
              >
                Use as badge
              </button>
            </div>
          ) : null}
        </div>
        <Input label="Stock count" name="stock" type="number" min="0" step="1" value={form.stock} onChange={set("stock")} />
        <Input
          label="Offer badge (optional)"
          name="offerBadge"
          value={form.offerBadge}
          onChange={set("offerBadge")}
          placeholder="20% Off, New, Bestseller"
        />

        <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4 sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">Product images ({form.images.length}/{MAX_IMAGES})</p>
              <p className="text-xs text-muted">
                First image is the cover photo shown on product cards.
              </p>
            </div>
            <div className="inline-flex rounded-full border border-line bg-foam p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, imageFit: "cover" }))}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  form.imageFit === "cover" ? "bg-ink text-foam" : "text-muted hover:text-ink"
                }`}
              >
                Fill card
              </button>
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, imageFit: "contain" }))}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  form.imageFit === "contain" ? "bg-ink text-foam" : "text-muted hover:text-ink"
                }`}
              >
                Fit full image
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(event) => handleFiles(event.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFiles(event.dataTransfer.files);
            }}
            disabled={uploading || form.images.length >= MAX_IMAGES}
            className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-5 text-center transition disabled:opacity-50 ${
              dragging ? "border-ink bg-sand/70" : "border-line bg-foam hover:border-muted"
            }`}
          >
            <Upload size={18} className="text-muted" />
            <span className="text-sm font-medium">
              {uploading ? "Optimizing photos..." : "Tap or drop photos from device / gallery"}
            </span>
            <span className="text-xs text-muted">
              JPG, PNG, or WebP · Multi-image supported · Auto-compressed for fast loading
            </span>
          </button>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Input
                label="Or add image URL"
                name="imageUrlAdd"
                value={linkInput}
                onChange={(event) => {
                  setImageError("");
                  setLinkInput(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleAddLink();
                  }
                }}
                placeholder="https://... or /images/piece.jpg"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={handleAddLink}
              disabled={!linkInput.trim() || form.images.length >= MAX_IMAGES}
            >
              <Link2 size={15} />
              Add link
            </Button>
          </div>

          {imageError ? <p className="text-xs text-clay">{imageError}</p> : null}

          {form.images.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
              {form.images.map((src, index) => (
                <div
                  key={`${src.slice(0, 32)}-${index}`}
                  className="overflow-hidden rounded-2xl border border-line bg-foam"
                >
                  <div className="relative">
                    <ProductImage
                      src={src}
                      alt={`${form.name || "Product"} image ${index + 1}`}
                      fit={form.imageFit}
                      loading="eager"
                      className="aspect-[4/5] w-full"
                    />
                    {index === 0 ? (
                      <Badge tone="moss" className="absolute left-2 top-2">
                        Cover
                      </Badge>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      aria-label={`Remove image ${index + 1}`}
                      className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-foam/90 text-clay shadow-sm hover:bg-foam"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-1 border-t border-line px-2 py-1.5">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => moveImage(index, index - 1)}
                        className="grid h-7 w-7 place-items-center rounded-full hover:bg-sand disabled:opacity-30"
                        aria-label={`Move image ${index + 1} left`}
                      >
                        <ArrowLeft size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={index === form.images.length - 1}
                        onClick={() => moveImage(index, index + 1)}
                        className="grid h-7 w-7 place-items-center rounded-full hover:bg-sand disabled:opacity-30"
                        aria-label={`Move image ${index + 1} right`}
                      >
                        <ArrowRight size={13} />
                      </button>
                    </div>
                    {index > 0 ? (
                      <button
                        type="button"
                        onClick={() => setAsCover(index)}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-ink hover:bg-sand"
                      >
                        <Star size={11} />
                        Set cover
                      </button>
                    ) : (
                      <span className="px-2 text-[11px] text-muted">Primary</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <TextArea
          label="Short description"
          name="description"
          value={form.description}
          onChange={set("description")}
          className="sm:col-span-2"
        />

        <label className="flex h-11 cursor-pointer items-center gap-2.5 text-sm leading-5">
          <input type="checkbox" className="size-4 accent-ink" checked={form.featured} onChange={set("featured")} />
          Featured on the shop
        </label>
        <label className="flex h-11 cursor-pointer items-center gap-2.5 text-sm leading-5">
          <input type="checkbox" className="size-4 accent-ink" checked={form.active} onChange={set("active")} />
          Active / Visible in shop
        </label>

        <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4 sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium leading-5">
            <input
              type="checkbox"
              className="size-4 accent-ink"
              checked={sendPush}
              onChange={(event) => setSendPush(event.target.checked)}
            />
            <Bell size={15} className="text-muted" />
            Send Push Notification to App Users
          </label>
          {sendPush ? (
            <div className="grid gap-3 pt-1">
              <Input
                label="Notification title"
                name="pushTitle"
                maxLength={80}
                value={pushTitle}
                onChange={(event) => {
                  setPushEdited(true);
                  setPushTitle(event.target.value);
                }}
              />
              <TextArea
                label="Notification message"
                name="pushBody"
                maxLength={200}
                value={pushBody}
                onChange={(event) => {
                  setPushEdited(true);
                  setPushBody(event.target.value);
                }}
              />
            </div>
          ) : null}
        </div>

        {error ? <p className="text-sm text-clay sm:col-span-2">{error}</p> : null}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending || uploading}>
            {pending ? "Saving..." : product ? "Save changes" : "Add product"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
