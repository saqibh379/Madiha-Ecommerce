import { useEffect, useRef, useState } from "react";
import { Bell, Link2, Upload, X } from "lucide-react";
import Modal from "../../../components/common/Modal";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import ProductImage from "../../../components/common/ProductImage";
import { appConfig } from "../../../config/appConfig";
import { useSettings } from "../../../context/SettingsContext";
import { formatPrice } from "../../../utils/currency";
import { optimizeProductImageFile } from "../../../utils/imageUpload";
import { sendPushNotification } from "../../../services/pushService";

const blank = {
  name: "",
  category: "Apparel",
  price: "",
  compareAtPrice: "",
  stock: "",
  sku: "",
  description: "",
  image: "",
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
  const [form, setForm] = useState(blank);
  const [imageMode, setImageMode] = useState("link");
  const [uploading, setUploading] = useState(false);
  const [uploadInfo, setUploadInfo] = useState("");
  const [imageError, setImageError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [sendPush, setSendPush] = useState(false);
  const [pushTitle, setPushTitle] = useState("");
  const [pushBody, setPushBody] = useState("");
  const [pushEdited, setPushEdited] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setImageError("");
    setUploadInfo("");
    setUploading(false);
    setDragging(false);
    setSendPush(false);
    setPushTitle("");
    setPushBody("");
    setPushEdited(false);

    const existingImage = product?.images?.[0] || "";
    setImageMode(isDataImage(existingImage) ? "upload" : "link");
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
            image: existingImage,
            imageFit: product.imageFit === "contain" ? "contain" : "cover",
            offerBadge: product.offerBadge || "",
            featured: Boolean(product.isFeatured ?? product.featured),
            active: product.active !== false,
          }
        : blank,
    );
  }, [open, product]);

  const numericPrice = Number(form.price);
  const numericCompare = form.compareAtPrice === "" ? 0 : Number(form.compareAtPrice);
  const isDiscountEdit =
    Boolean(product) &&
    Number.isFinite(numericPrice) &&
    ((Number.isFinite(numericCompare) && numericCompare > numericPrice) ||
      (Number(product?.price) > 0 && numericPrice > 0 && numericPrice < Number(product.price)));
  const showPushOption = !product || isDiscountEdit;

  useEffect(() => {
    if (!open || pushEdited) return;
    const label = form.name.trim() || "New Piece";
    const priceLabel = Number.isFinite(numericPrice) && numericPrice > 0
      ? formatPrice(numericPrice, settings.currency)
      : "";
    if (!product) {
      setPushTitle(`New Arrival: ${label}${priceLabel ? ` — ${priceLabel}` : ""}`.slice(0, 80));
      setPushBody(
        (form.description.trim() || `Explore ${label} now available on ${settings.storeName}.`).slice(0, 200),
      );
    } else if (isDiscountEdit) {
      const badge = form.offerBadge.trim() || "Price Drop";
      setPushTitle(`${badge}: ${label}${priceLabel ? ` — ${priceLabel}` : ""}`.slice(0, 80));
      setPushBody(
        `Special offer on ${label}${numericCompare > numericPrice ? ` (was ${formatPrice(numericCompare, settings.currency)})` : ""}. Order now on WhatsApp.`.slice(0, 200),
      );
    }
  }, [open, product, isDiscountEdit, form.name, form.description, form.offerBadge, numericPrice, numericCompare, settings.currency, settings.storeName, pushEdited]);

  const set = (key) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleLinkChange = (event) => {
    setImageError("");
    setUploadInfo("");
    setForm((current) => ({ ...current, image: event.target.value }));
  };

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    setImageError("");
    try {
      const result = await optimizeProductImageFile(file);
      const kb = Math.max(1, Math.round(result.bytes / 1024));
      setForm((current) => ({ ...current, image: result.dataUrl }));
      setUploadInfo(`Uploaded · ${result.width}×${result.height} · ~${kb} KB`);
    } catch (err) {
      setImageError(err.message || "Could not process that image.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const clearImage = () => {
    setImageError("");
    setUploadInfo("");
    setForm((current) => ({ ...current, image: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const submit = async (event) => {
    event.preventDefault();
    if (uploading) return;
    setPending(true);
    setError("");
    try {
      const saved = await onSubmit({
        name: form.name,
        category: form.category,
        price: form.price,
        compareAtPrice: form.compareAtPrice,
        stock: Number(form.stock),
        sku: form.sku,
        description: form.description,
        images: form.image ? [form.image] : [],
        imageFit: form.imageFit,
        featured: form.featured,
        isFeatured: form.featured,
        offerBadge: form.offerBadge,
        active: form.active,
      });

      if (showPushOption && sendPush && saved?._id) {
        try {
          const safePushImage = !isDataImage(form.image) ? form.image : "";
          const pushResult = await sendPushNotification({
            title: pushTitle.trim() || form.name.trim(),
            body: pushBody.trim() || form.description.trim().slice(0, 180),
            image: safePushImage,
            url: `/product/${saved._id}`,
            tag: `product-${saved._id}`,
          });
          onPushResult?.({
            tone: "moss",
            text: `Push sent to ${pushResult.sent} subscriber${pushResult.sent === 1 ? "" : "s"}.`,
          });
        } catch (pushErr) {
          onPushResult?.({
            tone: "clay",
            text: `Product saved, but push skipped: ${pushErr.message}`,
          });
        }
      }

      onClose();
    } catch (err) {
      setError(err.message || "Could not save the piece.");
    } finally {
      setPending(false);
    }
  };

  const hasUploadedData = isDataImage(form.image);

  return (
    <Modal open={open} onClose={onClose} title={product ? "Edit piece" : "New piece"} size="lg">
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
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

        <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4 sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">Product image</span>
            <div className="inline-flex rounded-full border border-line bg-foam p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setImageMode("link")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                  imageMode === "link" ? "bg-ink text-foam" : "text-muted hover:text-ink"
                }`}
              >
                <Link2 size={13} />
                Image link
              </button>
              <button
                type="button"
                onClick={() => setImageMode("upload")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition ${
                  imageMode === "upload" ? "bg-ink text-foam" : "text-muted hover:text-ink"
                }`}
              >
                <Upload size={13} />
                Upload image
              </button>
            </div>
          </div>

          {imageMode === "link" ? (
            <Input
              label="Image URL"
              name="image"
              value={hasUploadedData ? "" : form.image}
              onChange={handleLinkChange}
              placeholder="https://... or /images/piece.jpg"
              hint={
                hasUploadedData
                  ? "An uploaded photo is active. Paste a link here to replace it."
                  : "Paste any image link. It will automatically fit the product card."
              }
            />
          ) : (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => handleFile(event.target.files?.[0])}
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
                  handleFile(event.dataTransfer.files?.[0]);
                }}
                disabled={uploading}
                className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-4 py-5 text-center transition ${
                  dragging
                    ? "border-ink bg-sand/70"
                    : "border-line bg-foam hover:border-muted"
                }`}
              >
                <Upload size={18} className="text-muted" />
                <span className="text-sm font-medium">
                  {uploading ? "Optimizing image..." : "Click or drop a product photo"}
                </span>
                <span className="text-xs text-muted">
                  JPG, PNG, or WebP up to 10 MB · Auto-resized for fast loading
                </span>
              </button>
              {uploadInfo ? <p className="mt-1.5 text-xs text-moss">{uploadInfo}</p> : null}
            </div>
          )}

          {imageError ? <p className="text-xs text-clay">{imageError}</p> : null}

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <ProductImage
              src={form.image}
              alt={form.name || "Product preview"}
              fit={form.imageFit}
              loading="eager"
              className="aspect-[4/5] w-24 shrink-0 rounded-2xl border border-line"
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Card fit</p>
                <div className="mt-1.5 inline-flex rounded-full border border-line bg-foam p-0.5 text-xs">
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
                <p className="mt-1.5 text-xs text-muted">
                  Any image size automatically fits the 4:5 product card.
                </p>
              </div>
              {form.image ? (
                <button
                  type="button"
                  onClick={clearImage}
                  className="inline-flex items-center gap-1 text-xs font-medium text-clay hover:underline"
                >
                  <X size={13} />
                  Remove image
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <TextArea label="Description" name="description" value={form.description} onChange={set("description")} className="sm:col-span-2" />
        <Input label="Offer badge" name="offerBadge" value={form.offerBadge} onChange={set("offerBadge")} hint="Optional. Example: 20% Off, New, Bestseller" className="sm:col-span-2" />
        <label className="flex h-11 items-center gap-2.5 self-end text-sm leading-5">
          <input type="checkbox" className="size-4 accent-ink" checked={form.featured} onChange={set("featured")} />
          Featured on the shop
        </label>
        <label className="flex h-11 items-center gap-2.5 self-end text-sm leading-5">
          <input type="checkbox" className="size-4 accent-ink" checked={form.active} onChange={set("active")} />
          Visible in the shop
        </label>

        {showPushOption ? (
          <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4 sm:col-span-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium leading-5">
              <input
                type="checkbox"
                className="size-4 accent-ink"
                checked={sendPush}
                onChange={(event) => setSendPush(event.target.checked)}
              />
              <Bell size={15} className="text-muted" />
              {product
                ? "Notify subscribers about this offer / price drop"
                : "Send push notification to app subscribers"}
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
        ) : null}

        {error ? <p className="text-sm text-clay sm:col-span-2">{error}</p> : null}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={pending || uploading}>{pending ? "Saving" : "Save piece"}</Button>
        </div>
      </form>
    </Modal>
  );
}
