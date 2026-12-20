import { useCallback, useEffect, useState } from "react";
import { Bell, Send, Smartphone } from "lucide-react";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import Badge from "../../../components/common/Badge";
import { appConfig } from "../../../config/appConfig";
import { safeMediaUrl } from "../../../utils/mediaUrl";
import {
  getAdminPushSecret,
  getLocalPushHistory,
  getPushStats,
  sendLocalTestNotification,
  sendPushNotification,
  setAdminPushSecret,
} from "../../../services/pushService";

export default function PushBroadcastCard({ products = [], draftOffer }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [targetType, setTargetType] = useState("home");
  const [targetCategory, setTargetCategory] = useState(appConfig.categories[0]);
  const [targetProductId, setTargetProductId] = useState("");
  const [pushSecret, setPushSecret] = useState(() => getAdminPushSecret());

  const [stats, setStats] = useState({ configured: false, subscribers: 0, missing: [] });
  const [history, setHistory] = useState(() => getLocalPushHistory());
  const [loadingStats, setLoadingStats] = useState(true);
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!draftOffer) return;
    if (draftOffer.title) setTitle(String(draftOffer.title).slice(0, 80));
    if (draftOffer.body) setBody(String(draftOffer.body).slice(0, 200));
    if (draftOffer.image !== undefined) setImage(String(draftOffer.image || ""));
    if (draftOffer.targetType) setTargetType(draftOffer.targetType);
    if (draftOffer.targetCategory) setTargetCategory(draftOffer.targetCategory);
    if (draftOffer.targetProductId) setTargetProductId(draftOffer.targetProductId);
    setMessage("Offer loaded into push composer. Review and click Send.");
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
    return "/";
  };

  const handleSaveSecret = (value) => {
    setPushSecret(value);
    setAdminPushSecret(value);
  };

  const handleSend = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle) return setError("Add a notification title.");
    if (!cleanBody) return setError("Add a message body.");

    let cleanImage = "";
    try {
      cleanImage = safeMediaUrl(image);
    } catch (err) {
      return setError(err.message);
    }

    setSending(true);
    try {
      const result = await sendPushNotification({
        title: cleanTitle,
        body: cleanBody,
        image: cleanImage,
        url: resolveTargetUrl(),
      });
      setMessage(
        `Notification sent: ${result.sent} delivered, ${result.failed} failed, ${result.pruned} pruned.`,
      );
      setTitle("");
      setBody("");
      setImage("");
      loadStats();
    } catch (err) {
      setError(err.message || "Could not send notification.");
    } finally {
      setSending(false);
    }
  };

  const handleLocalTest = async () => {
    setError("");
    setMessage("");
    setTesting(true);
    try {
      await sendLocalTestNotification({
        title: title.trim() || `${appConfig.appName} Test Alert`,
        body: body.trim() || "Push alerts are working smoothly on this device.",
        url: resolveTargetUrl(),
      });
      setMessage("Test notification shown on this device.");
      setHistory(getLocalPushHistory());
    } catch (err) {
      setError(err.message || "Could not show test notification.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <section id="push-broadcast" className="space-y-4 rounded-3xl border border-line bg-foam p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Bell size={20} className="text-ink" />
          <h2 className="font-display text-2xl">Push notifications</h2>
        </div>
        {loadingStats ? (
          <Badge tone="line">Checking push API...</Badge>
        ) : stats.configured ? (
          <Badge tone="moss">
            Push API live · {stats.subscribers} subscriber{stats.subscribers === 1 ? "" : "s"}
          </Badge>
        ) : (
          <Badge tone="warning">
            Push API waiting for VAPID &amp; MongoDB Atlas keys in Vercel
          </Badge>
        )}
      </div>

      <p className="max-w-2xl text-sm text-muted">
        Broadcast new arrivals, sales, or urgent store updates directly to customers who installed the app and enabled alerts.
      </p>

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

      <form onSubmit={handleSend} className="space-y-4">
        <Input
          label="Title"
          name="pushBroadcastTitle"
          maxLength={80}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Weekend Sale — Up to 25% Off"
        />
        <TextArea
          label="Message body"
          name="pushBroadcastBody"
          maxLength={200}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Fresh styles are live now. Order directly on WhatsApp."
        />
        <Input
          label="Image URL (optional)"
          name="pushBroadcastImage"
          value={image}
          onChange={(event) => setImage(event.target.value)}
          placeholder="https://..."
          hint="Only https:// links or / paths are allowed."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Target link"
            name="pushTargetType"
            value={targetType}
            onChange={(event) => setTargetType(event.target.value)}
          >
            <option value="home">Home page</option>
            <option value="catalog">Full catalog</option>
            <option value="category">A category</option>
            <option value="product">Specific product</option>
          </Select>

          {targetType === "category" ? (
            <Select
              label="Category"
              name="pushTargetCategory"
              value={targetCategory}
              onChange={(event) => setTargetCategory(event.target.value)}
            >
              {appConfig.categories.map((cat) => (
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
        </div>

        {error ? <p className="text-sm text-clay">{error}</p> : null}
        {message ? <p className="text-sm text-moss">{message}</p> : null}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={sending}>
            <Send size={15} />
            {sending ? "Sending..." : "Send push to subscribers"}
          </Button>
          <Button type="button" variant="secondary" disabled={testing} onClick={handleLocalTest}>
            <Smartphone size={15} />
            {testing ? "Testing..." : "Send test notification (this device)"}
          </Button>
        </div>
      </form>

      <div className="border-t border-line pt-4">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
          Recent push history
        </p>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No notifications sent yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line text-sm">
            {history.slice(0, 10).map((entry) => (
              <li key={entry._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{entry.title}</p>
                  <p className="truncate text-xs text-muted">
                    {entry.body} · {entry.url || "/"}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted">
                  {entry.mode === "local-test" ? <Badge tone="line">Local test</Badge> : null}
                  <span>{entry.sent} sent</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
