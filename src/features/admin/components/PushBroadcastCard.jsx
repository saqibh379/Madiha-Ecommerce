import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Link2, RotateCcw, Send, Smartphone, Upload, X } from "lucide-react";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import Badge from "../../../components/common/Badge";
import Modal from "../../../components/common/Modal";
import { appConfig } from "../../../config/appConfig";
import { useProducts } from "../../../context/ProductContext";
import { useToast } from "../../../context/ToastContext";
import { optimizeProductImageFile } from "../../../utils/imageUpload";
import { safeMediaUrl } from "../../../utils/mediaUrl";
import {
  getAdminPushSecret,
  getLocalPushHistory,
  getPushStats,
  sendLocalTestNotification,
  sendPushNotification,
  setAdminPushSecret,
  uploadPushMedia,
} from "../../../services/pushService";
import brandIcon from "../../../assets/brand/logo-mark.png";

function isDataImage(value) {
  return String(value || "").toLowerCase().startsWith("data:image/");
}

function formatDateTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-PK", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function PushBroadcastCard({ products: propProducts, draftOffer }) {
  const { products: contextProducts, categories } = useProducts();
  const products = propProducts?.length ? propProducts : contextProducts;
  const toast = useToast();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageMode, setImageMode] = useState("link");
  const [image, setImage] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [targetType, setTargetType] = useState("home");
  const [targetCategory, setTargetCategory] = useState(categories[0] || "Apparel");
  const [targetProductId, setTargetProductId] = useState("");
  const [customPath, setCustomPath] = useState("/#catalog");
  const [pushSecret, setPushSecret] = useState(() => getAdminPushSecret());

  const [stats, setStats] = useState({ configured: false, subscribers: 0, missing: [] });
  const [history, setHistory] = useState(() => getLocalPushHistory());
  const [loadingStats, setLoadingStats] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef(null);

  useEffect(() => {
    if (!draftOffer) return;
    if (draftOffer.title) setTitle(String(draftOffer.title).slice(0, 80));
    if (draftOffer.body) setBody(String(draftOffer.body).slice(0, 200));
    if (draftOffer.image !== undefined) {
      const nextImg = String(draftOffer.image || "");
      setImage(nextImg);
      setImageMode(isDataImage(nextImg) ? "upload" : "link");
    }
    if (draftOffer.targetType) setTargetType(draftOffer.targetType);
    if (draftOffer.targetCategory) setTargetCategory(draftOffer.targetCategory);
    if (draftOffer.targetProductId) setTargetProductId(draftOffer.targetProductId);
    if (draftOffer.customPath) setCustomPath(draftOffer.customPath);
    setMessage("Draft loaded into push composer. Review the preview and send when ready.");
    setError("");
  }, [draftOffer]);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const data = await getPushStats();
      setStats({
        configured: Boolean(data.configured),
        subscribers: Number(data.subscribers) || 0,
        missing: Array.isArray(data.missing) ? data.missing : [],
      });
      if (Array.isArray(data.history) && data.history.length > 0) {
        setHistory(data.history);
      } else {
        setHistory(getLocalPushHistory());
      }
    } catch {
      setStats((current) => ({ ...current, configured: false }));
      setHistory(getLocalPushHistory());
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const resolveTargetUrl = () => {
    if (targetType === "catalog") return "/#catalog";
    if (targetType === "category") return `/?category=${encodeURIComponent(targetCategory)}`;
    if (targetType === "product" && targetProductId) return `/product/${targetProductId}`;
    if (targetType === "custom") {
      const raw = String(customPath || "/").trim();
      if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
        throw new Error("Custom path must start with / (example: /#catalog).");
      }
      return raw;
    }
    return "/";
  };

  let previewTargetUrl = "/";
  try {
    previewTargetUrl = resolveTargetUrl();
  } catch {
    previewTargetUrl = "/";
  }

  const handleSaveSecret = (value) => {
    setPushSecret(value);
    setAdminPushSecret(value);
  };

  const handleImageUpload = async (file) => {
    if (!file) return;
    setUploadingImage(true);
    setError("");
    try {
      const result = await optimizeProductImageFile(file);
      setImage(result.dataUrl);
      toast.success("Image ready for preview.");
    } catch (err) {
      setError(err.message || "Could not process image.");
    } finally {
      setUploadingImage(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const prepareSend = (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!title.trim()) return setError("Add a notification title.");
    if (!body.trim()) return setError("Add a message body.");
    try {
      if (image && !isDataImage(image)) safeMediaUrl(image);
      resolveTargetUrl();
    } catch (err) {
      return setError(err.message);
    }
    setConfirmOpen(true);
  };

  const executeBroadcast = async () => {
    setConfirmOpen(false);
    setSending(true);
    setError("");
    setMessage("");
    try {
      const url = resolveTargetUrl();
      let cleanImage = "";
      if (image) {
        if (isDataImage(image)) {
          const uploaded = await uploadPushMedia(image);
          cleanImage = uploaded.url || "";
        } else {
          cleanImage = safeMediaUrl(image);
        }
      }
      const result = await sendPushNotification({
        title: title.trim(),
        body: body.trim(),
        image: cleanImage,
        url,
        meta: { targetType, targetCategory, targetProductId },
      });
      const text = `Broadcast sent: ${result.sent} delivered, ${result.failed} failed, ${result.pruned} pruned.`;
      setMessage(text);
      toast.success(text);
      setTitle("");
      setBody("");
      setImage("");
      loadStats();
    } catch (err) {
      const msg = err.message || "Could not send notification.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const handleLocalTest = async () => {
    setError("");
    setMessage("");
    setTesting(true);
    try {
      const url = resolveTargetUrl();
      await sendLocalTestNotification({
        title: title.trim() || `${appConfig.appName} Test Alert`,
        body: body.trim() || "Push alerts are working smoothly on this device.",
        image,
        url,
        meta: { targetType, targetCategory, targetProductId },
      });
      const text = "Test alert shown on this device.";
      setMessage(text);
      toast.success(text);
      setHistory(getLocalPushHistory());
    } catch (err) {
      const msg = err.message || "Could not show test alert.";
      setError(msg);
      toast.warning(msg);
    } finally {
      setTesting(false);
    }
  };

  const handleReuse = (entry) => {
    setTitle(String(entry.title || "").slice(0, 80));
    setBody(String(entry.body || "").slice(0, 200));
    const entryImg = String(entry.image || "");
    setImage(entryImg);
    setImageMode(isDataImage(entryImg) ? "upload" : "link");
    if (entry.targetType) {
      setTargetType(entry.targetType);
      if (entry.targetCategory) setTargetCategory(entry.targetCategory);
      if (entry.targetProductId) setTargetProductId(entry.targetProductId);
    } else if (entry.url && entry.url !== "/") {
      setTargetType("custom");
      setCustomPath(entry.url);
    } else {
      setTargetType("home");
    }
    toast.info("Alert loaded into composer.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const previewTitle = title.trim() || "Weekend Sale — Up to 25% Off";
  const previewBody =
    body.trim() || "Fresh arrivals are live now. Tap to explore and order on WhatsApp.";
  let safePreviewImage = "";
  if (image) {
    if (isDataImage(image)) safePreviewImage = image;
    else {
      try {
        safePreviewImage = safeMediaUrl(image);
      } catch {
        safePreviewImage = "";
      }
    }
  }

  return (
    <div id="push-broadcast" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-foam px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Bell size={18} className="text-ink" />
          <span className="text-sm font-medium">Delivery backend status</span>
        </div>
        {loadingStats ? (
          <Badge tone="line">Checking push API...</Badge>
        ) : stats.configured ? (
          <Badge tone="moss">
            Live · {stats.subscribers} subscriber{stats.subscribers === 1 ? "" : "s"}
          </Badge>
        ) : (
          <Badge tone="warning">
            Waiting for VAPID &amp; MongoDB Atlas keys
          </Badge>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5">
          <h2 className="font-display text-2xl">Compose alert</h2>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <Input
              label="Admin push secret (optional for Vercel)"
              name="adminPushSecret"
              type="password"
              value={pushSecret}
              onChange={(event) => handleSaveSecret(event.target.value)}
              placeholder="Stored in this tab session only"
            />
            <Button type="button" variant="secondary" onClick={loadStats}>
              Refresh status
            </Button>
          </div>

          <form onSubmit={prepareSend} className="space-y-4">
            <div>
              <Input
                label="Title"
                name="pushBroadcastTitle"
                maxLength={80}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Weekend Sale — Up to 25% Off"
              />
              <p className="mt-1 text-right text-xs text-muted">{title.length}/80</p>
            </div>

            <div>
              <TextArea
                label="Message body"
                name="pushBroadcastBody"
                maxLength={200}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="Fresh styles are live now. Order directly on WhatsApp."
              />
              <p className="mt-1 text-right text-xs text-muted">{body.length}/200</p>
            </div>

            <div className="space-y-3 rounded-2xl border border-line bg-paper/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">Optional image</span>
                <div className="inline-flex rounded-full border border-line bg-foam p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setImageMode("link")}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                      imageMode === "link" ? "bg-ink text-foam" : "text-muted hover:text-ink"
                    }`}
                  >
                    <Link2 size={12} />
                    Link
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
                  name="pushBroadcastImage"
                  value={isDataImage(image) ? "" : image}
                  onChange={(event) => setImage(event.target.value)}
                  placeholder="https://..."
                  hint="Only https:// links or / paths are allowed."
                />
              ) : (
                <div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(event) => handleImageUpload(event.target.files?.[0])}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={uploadingImage}
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={14} />
                    {uploadingImage ? "Optimizing..." : "Choose image from device"}
                  </Button>
                </div>
              )}

              {image ? (
                <button
                  type="button"
                  onClick={() => setImage("")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-clay hover:underline"
                >
                  <X size={13} />
                  Remove image
                </button>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="Target action / link"
                name="pushTargetType"
                value={targetType}
                onChange={(event) => setTargetType(event.target.value)}
              >
                <option value="home">Home page (/)</option>
                <option value="catalog">Full catalog (/#catalog)</option>
                <option value="category">A category</option>
                <option value="product">Specific product</option>
                <option value="custom">Custom relative path</option>
              </Select>

              {targetType === "category" ? (
                <Select
                  label="Category"
                  name="pushTargetCategory"
                  value={targetCategory}
                  onChange={(event) => setTargetCategory(event.target.value)}
                >
                  {categories.map((cat) => (
                    <option key={cat}>{cat}</option>
                  ))}
                </Select>
              ) : null}

              {targetType === "product" ? (
                <Select
                  label="Product"
                  name="pushTargetProduct"
                  value={targetProductId}
                  onChange={(event) => setTargetProductId(event.target.value)}
                >
                  <option value="">Choose a piece</option>
                  {products.map((product) => (
                    <option key={product._id} value={product._id}>
                      {product.name}
                    </option>
                  ))}
                </Select>
              ) : null}

              {targetType === "custom" ? (
                <Input
                  label="Custom path"
                  name="pushCustomPath"
                  value={customPath}
                  onChange={(event) => setCustomPath(event.target.value)}
                  placeholder="/#catalog"
                />
              ) : null}
            </div>

            {error ? <p className="text-sm text-clay">{error}</p> : null}
            {message ? <p className="text-sm text-moss">{message}</p> : null}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="submit" disabled={sending || uploadingImage}>
                <Send size={15} />
                {sending ? "Sending..." : "Send to All Subscribers"}
              </Button>
              <Button type="button" variant="secondary" disabled={testing} onClick={handleLocalTest}>
                <Smartphone size={15} />
                {testing ? "Testing..." : "Send Test Alert (This Device)"}
              </Button>
            </div>
          </form>
        </section>

        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5 lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl">Mobile preview</h2>
            <Badge tone="neutral">Live</Badge>
          </div>
          <div className="mx-auto w-full max-w-[300px] rounded-[2rem] border border-line bg-ink p-3 shadow-xl">
            <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-foam/20" />
            <div className="overflow-hidden rounded-2xl bg-foam p-3.5 text-ink shadow-md">
              <div className="flex items-start gap-2.5">
                <img
                  src={brandIcon}
                  alt={appConfig.appName}
                  className="h-7 w-7 shrink-0 rounded-lg border border-line bg-foam object-contain p-0.5"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
                      {appConfig.appName}
                    </span>
                    <span className="text-[10px] text-muted">now</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm font-semibold leading-snug">
                    {previewTitle}
                  </p>
                  <p className="mt-0.5 line-clamp-3 text-xs leading-relaxed text-muted">
                    {previewBody}
                  </p>
                </div>
              </div>
              {safePreviewImage ? (
                <img
                  src={safePreviewImage}
                  alt="Notification banner preview"
                  className="mt-3 aspect-[16/9] w-full rounded-xl object-cover"
                />
              ) : null}
              <p className="mt-2.5 truncate rounded-full bg-sand px-2.5 py-1 text-[10px] font-medium text-muted">
                Opens: {previewTargetUrl}
              </p>
            </div>
            <div className="mt-4 h-12 rounded-2xl bg-foam/10" />
            <div className="mt-2 h-10 rounded-2xl bg-foam/5" />
          </div>
          <p className="text-center text-xs text-muted">
            Actual lock-screen styling varies slightly by Android and iOS.
          </p>
        </section>
      </div>

      <section className="rounded-3xl border border-line bg-foam p-5">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
          Recent sent alerts history
        </p>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No alerts sent yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {history.slice(0, 10).map((entry) => (
              <li key={entry._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium">{entry.title}</p>
                    {entry.mode === "local-test" ? <Badge tone="line">Local test</Badge> : null}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted">{entry.body}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {formatDateTime(entry.createdAt)} · Target: {entry.url || "/"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-xs text-muted">
                    <p>{entry.sent || 0} sent</p>
                    {entry.failed > 0 ? <p className="text-clay">{entry.failed} failed</p> : null}
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={() => handleReuse(entry)}>
                    <RotateCcw size={13} />
                    Reuse
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Send push broadcast?">
        <div className="space-y-3 text-sm">
          <p className="text-muted">
            This will send an alert to{" "}
            <span className="font-medium text-ink">
              {stats.configured ? `${stats.subscribers} subscriber${stats.subscribers === 1 ? "" : "s"}` : "configured subscribers"}
            </span>{" "}
            opening <span className="font-medium text-ink">{previewTargetUrl}</span>.
          </p>
          <div className="rounded-2xl border border-line bg-paper/70 p-3">
            <p className="font-medium">{title.trim()}</p>
            <p className="mt-0.5 text-muted">{body.trim()}</p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={executeBroadcast}>
              <Send size={14} />
              Send now
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
