import { useEffect, useState } from "react";
import { ExternalLink, MapPin, Plus, RotateCcw, ShieldCheck, Share2, Trash2, Truck } from "lucide-react";
import Input, { Select, TextArea } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import Modal from "../../../components/common/Modal";
import Toggle from "../../../components/common/Toggle";
import SocialIcon from "../../../components/common/SocialIcon";
import { appConfig } from "../../../config/appConfig";
import { useToast } from "../../../context/ToastContext";
import {
  DEFAULT_PRIVACY_POLICY_CONTENT,
  MAX_SOCIAL_LINKS,
  SOCIAL_PLATFORM_LABELS,
  buildDefaultSocialLinks,
  isValidHttpsSocialUrl,
} from "../../../utils/settingsShared";

const currencies = ["PKR", "USD", "AED", "GBP", "EUR"];

function formatUpdatedDate(value) {
  if (!value) return "Not saved yet";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Recently";
  return parsed.toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function buildCustomLinkId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `soc_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  return `soc_custom_${Date.now().toString(36)}`;
}

function normalizeForm(settings) {
  const socialLinks =
    Array.isArray(settings?.socialLinks) && settings.socialLinks.length > 0
      ? settings.socialLinks.map((item) => ({ ...item }))
      : buildDefaultSocialLinks(settings?.whatsappNumber);

  return {
    ...settings,
    deliveryTime: typeof settings?.deliveryTime === "string" ? settings.deliveryTime : "",
    storeAddress: typeof settings?.storeAddress === "string" ? settings.storeAddress : "",
    supportEmail: typeof settings?.supportEmail === "string" ? settings.supportEmail : "",
    socialLinks,
    privacyPolicy: {
      content:
        settings?.privacyPolicy?.content || DEFAULT_PRIVACY_POLICY_CONTENT,
      updatedAt: settings?.privacyPolicy?.updatedAt || "",
    },
  };
}

export default function StoreSettingsForm({
  settings,
  onSave,
  onPatch,
  onResetSettings,
  onRestore,
}) {
  const toast = useToast();
  const [form, setForm] = useState(() => normalizeForm(settings));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmResetSettings, setConfirmResetSettings] = useState(false);
  const [confirmRestoreCatalog, setConfirmRestoreCatalog] = useState(false);
  const [confirmResetPolicy, setConfirmResetPolicy] = useState(false);

  useEffect(() => {
    setForm(normalizeForm(settings));
  }, [settings]);

  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const updateSocialLink = (id, patch) => {
    setForm((current) => ({
      ...current,
      socialLinks: current.socialLinks.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const addCustomLink = () => {
    setForm((current) => {
      if (current.socialLinks.length >= MAX_SOCIAL_LINKS) return current;
      return {
        ...current,
        socialLinks: [
          ...current.socialLinks,
          {
            id: buildCustomLinkId(),
            platform: "custom",
            label: "",
            url: "",
            enabled: true,
          },
        ],
      };
    });
  };

  const removeCustomLink = (id) => {
    setForm((current) => ({
      ...current,
      socialLinks: current.socialLinks.filter((item) => item.id !== id),
    }));
  };

  const policyContent = form.privacyPolicy?.content || "";
  const hasInvalidSocial = (form.socialLinks || []).some((link) => {
    const trimmed = String(link.url || "").trim();
    if (link.enabled && !isValidHttpsSocialUrl(trimmed)) return true;
    if (trimmed && !isValidHttpsSocialUrl(trimmed)) return true;
    return false;
  });

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    try {
      await onSave({
        ...form,
        deliveryFee: Number(form.deliveryFee),
        freeDeliveryThreshold: Number(form.freeDeliveryThreshold),
        socialLinks: (form.socialLinks || []).map((item) => ({
          ...item,
          label: String(item.label || SOCIAL_PLATFORM_LABELS[item.platform] || "Website").trim(),
          url: String(item.url || "").trim(),
        })),
        privacyPolicy: {
          content: policyContent,
        },
      });
      const okMsg = appConfig.useRemoteApi
        ? "Shop settings saved to the live database."
        : "Shop settings saved on this device.";
      setMessage(okMsg);
      toast.success("Shop settings saved.");
    } catch (err) {
      const msg =
        err.message ||
        "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  };

  const handleResetPolicy = async () => {
    setConfirmResetPolicy(false);
    setPending(true);
    setError("");
    setMessage("");
    try {
      if (onPatch) {
        const saved = await onPatch({
          privacyPolicy: { content: DEFAULT_PRIVACY_POLICY_CONTENT },
        });
        setForm(normalizeForm(saved));
      } else {
        setForm((current) => ({
          ...current,
          privacyPolicy: {
            ...current.privacyPolicy,
            content: DEFAULT_PRIVACY_POLICY_CONTENT,
          },
        }));
      }
      setMessage("Privacy policy reset to default.");
      toast.success("Privacy policy reset to default.");
    } catch (err) {
      const msg =
        err.message ||
        "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  };

  const handleResetSettings = async () => {
    setConfirmResetSettings(false);
    setPending(true);
    setError("");
    setMessage("");
    try {
      await onResetSettings?.();
      setMessage("Settings reset to .env defaults.");
      toast.success("Settings reset to .env defaults.");
    } catch (err) {
      const msg =
        err.message ||
        "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  };

  const handleRestoreCatalog = async () => {
    setConfirmRestoreCatalog(false);
    setPending(true);
    setError("");
    setMessage("");
    try {
      await onRestore?.();
      setMessage("Sample catalog restored.");
      toast.success("Sample catalog restored.");
    } catch (err) {
      const msg =
        err.message ||
        "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <form onSubmit={submit} className="space-y-5">
        {/* Card 1: Core Store Profile & Checkout Rules */}
        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5 sm:p-6">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-muted">Storefront</p>
            <h2 className="font-display text-2xl">Store profile & checkout rules</h2>
          </div>
          <Input label="Store name" name="storeName" value={form.storeName || ""} onChange={set("storeName")} />
          <Input label="Tagline" name="tagline" value={form.tagline || ""} onChange={set("tagline")} />
          <Input label="Announcement" name="announcement" value={form.announcement || ""} onChange={set("announcement")} />
          <Input
            label="WhatsApp number"
            name="whatsappNumber"
            value={form.whatsappNumber || ""}
            onChange={set("whatsappNumber")}
            hint="Country code, digits only. Example: 923102708660"
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Currency" name="currency" value={form.currency || "PKR"} onChange={set("currency")}>
              {currencies.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </Select>
            <Input
              label="Delivery fee"
              name="deliveryFee"
              type="number"
              min="0"
              value={form.deliveryFee ?? ""}
              onChange={set("deliveryFee")}
            />
            <Input
              label="Free delivery from"
              name="freeDeliveryThreshold"
              type="number"
              min="0"
              value={form.freeDeliveryThreshold ?? ""}
              onChange={set("freeDeliveryThreshold")}
            />
          </div>
        </section>

        {/* Card 2: Delivery Time & Store Address */}
        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-line bg-paper text-ink">
              <Truck size={18} />
            </span>
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-muted">Fulfillment & contact</p>
              <h2 className="font-display text-2xl">Delivery time & store address</h2>
              <p className="mt-1 text-sm text-muted">
                Shown in the footer, product pages, cart drawer, and privacy policy contact section.
              </p>
            </div>
          </div>

          <Input
            label="Delivery time"
            name="deliveryTime"
            maxLength={160}
            value={form.deliveryTime}
            onChange={set("deliveryTime")}
            placeholder="2–4 working days across Pakistan"
            hint="Example: Same-day in Karachi, 2–4 working days nationwide."
          />

          <TextArea
            label="Store / business address"
            name="storeAddress"
            rows={2}
            maxLength={300}
            value={form.storeAddress}
            onChange={set("storeAddress")}
            placeholder="Karachi, Pakistan"
            hint="Leave blank if you prefer to hide your address on the storefront."
          />

          <Input
            label="Support email (optional)"
            name="supportEmail"
            type="email"
            maxLength={160}
            value={form.supportEmail}
            onChange={set("supportEmail")}
            placeholder="hdexpress965@gmail.com"
          />
          {form.storeAddress ? (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted">
              <MapPin size={13} className="shrink-0" />
              <span>Preview: {form.storeAddress}</span>
            </p>
          ) : null}
        </section>

        {/* Card 3: Social Media & Further Links */}
        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-line bg-paper text-ink">
                <Share2 size={18} />
              </span>
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-muted">Channels</p>
                <h2 className="font-display text-2xl">Social media & further links</h2>
                <p className="mt-1 text-sm text-muted">
                  Only enabled links with valid <span className="font-mono text-xs">https://</span> URLs appear in the footer.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={(form.socialLinks || []).length >= MAX_SOCIAL_LINKS}
              onClick={addCustomLink}
            >
              <Plus size={15} />
              Add Custom Link
            </Button>
          </div>

          <div className="space-y-3">
            {(form.socialLinks || []).map((link) => {
              const trimmedUrl = String(link.url || "").trim();
              const urlInvalid =
                (link.enabled && !isValidHttpsSocialUrl(trimmedUrl)) ||
                (trimmedUrl !== "" && !isValidHttpsSocialUrl(trimmedUrl));
              const isCustom = link.platform === "custom";
              const displayLabel =
                link.label || SOCIAL_PLATFORM_LABELS[link.platform] || "Website";

              return (
                <div
                  key={link.id}
                  className={`rounded-2xl border p-3.5 transition ${
                    urlInvalid ? "border-clay/60 bg-clay/5" : "border-line bg-paper/50"
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-center gap-3 sm:w-44 sm:shrink-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-foam text-ink">
                        <SocialIcon platform={link.platform} size={18} />
                      </span>
                      {isCustom ? (
                        <input
                          type="text"
                          value={link.label || ""}
                          maxLength={60}
                          placeholder="Label (e.g. Daraz)"
                          aria-label="Custom link label"
                          onChange={(event) =>
                            updateSocialLink(link.id, { label: event.target.value })
                          }
                          className="field min-w-0 flex-1 py-2 text-sm"
                        />
                      ) : (
                        <span className="truncate text-sm font-medium">{displayLabel}</span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <input
                        type="url"
                        value={link.url || ""}
                        maxLength={500}
                        placeholder={`https://${isCustom ? "example.com" : link.platform === "whatsapp" ? "wa.me/923102708660" : `${link.platform}.com/yourpage`}`}
                        aria-label={`${displayLabel} URL`}
                        onChange={(event) =>
                          updateSocialLink(link.id, { url: event.target.value })
                        }
                        className="field w-full py-2 text-sm"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted sm:sr-only">
                          {link.enabled ? "Active" : "Hidden"}
                        </span>
                        <Toggle
                          checked={Boolean(link.enabled)}
                          onChange={(checked) => updateSocialLink(link.id, { enabled: checked })}
                          label={`Show ${displayLabel} link`}
                        />
                      </div>
                      {isCustom ? (
                        <button
                          type="button"
                          onClick={() => removeCustomLink(link.id)}
                          aria-label={`Remove ${displayLabel} link`}
                          className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-clay hover:text-clay"
                        >
                          <Trash2 size={15} />
                        </button>
                      ) : (
                        <span className="hidden h-9 w-9 sm:block" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                  {urlInvalid ? (
                    <p className="mt-2 text-xs text-clay">
                      {trimmedUrl
                        ? "Only valid https:// URLs are allowed (for example, https://instagram.com/yourstore)."
                        : "Enter a valid https:// URL or turn this link off before saving."}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted">
            {(form.socialLinks || []).length} / {MAX_SOCIAL_LINKS} links configured.
          </p>
        </section>

        {/* Card 4: Privacy Policy Editor */}
        <section className="space-y-4 rounded-3xl border border-line bg-foam p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-line bg-paper text-ink">
                <ShieldCheck size={18} />
              </span>
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-muted">Legal</p>
                <h2 className="font-display text-2xl">Privacy policy</h2>
                <p className="mt-1 text-xs text-muted">
                  Last updated: {formatUpdatedDate(form.privacyPolicy?.updatedAt)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/privacy-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 text-xs font-medium text-ink transition hover:border-ink"
              >
                Preview Policy
                <ExternalLink size={13} />
              </a>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pending}
                onClick={() => setConfirmResetPolicy(true)}
              >
                <RotateCcw size={13} />
                Reset to Default
              </Button>
            </div>
          </div>

          <TextArea
            label="Policy content"
            name="privacyPolicyContent"
            rows={14}
            maxLength={15000}
            value={policyContent}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                privacyPolicy: {
                  ...current.privacyPolicy,
                  content: event.target.value,
                },
              }))
            }
            hint="Use ## for section headings and - at the start of a line for bullet points. HTML is rendered as plain text."
            className="font-sans"
          />
          <div className="flex justify-between text-xs text-muted">
            <span>Saving automatically updates the Last Updated date when the text changes.</span>
            <span>{policyContent.length.toLocaleString()} / 15,000</span>
          </div>
        </section>

        {/* Save Bar */}
        <div className="space-y-3 rounded-3xl border border-line bg-foam p-5">
          {error ? <p role="alert" className="text-sm text-clay">{error}</p> : null}
          {!error && hasInvalidSocial ? (
            <p className="text-sm text-clay">
              Fix the highlighted social link URL(s) before saving.
            </p>
          ) : null}
          {message ? <p role="status" className="text-sm text-moss">{message}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={pending || hasInvalidSocial}>
              {pending ? "Saving" : "Save settings"}
            </Button>
            {onResetSettings ? (
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => setConfirmResetSettings(true)}
              >
                Reset to .env defaults
              </Button>
            ) : null}
            {onRestore ? (
              <Button
                type="button"
                variant="secondary"
                disabled={pending}
                onClick={() => setConfirmRestoreCatalog(true)}
              >
                Restore sample catalog
              </Button>
            ) : null}
          </div>
        </div>
      </form>

      <Modal
        open={confirmResetPolicy}
        onClose={() => setConfirmResetPolicy(false)}
        title="Reset privacy policy to default?"
      >
        <p className="text-sm text-muted">
          This replaces your current privacy policy text with the default MDHexpress policy template and updates the Last Updated date.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmResetPolicy(false)}>
            Cancel
          </Button>
          <Button onClick={handleResetPolicy}>Reset policy</Button>
        </div>
      </Modal>

      <Modal
        open={confirmResetSettings}
        onClose={() => setConfirmResetSettings(false)}
        title="Reset settings to .env defaults?"
      >
        <p className="text-sm text-muted">
          Store name, tagline, WhatsApp number, currency, delivery rules, store address, social links, and privacy policy will return to the default values.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmResetSettings(false)}>
            Cancel
          </Button>
          <Button onClick={handleResetSettings}>Reset</Button>
        </div>
      </Modal>

      <Modal
        open={confirmRestoreCatalog}
        onClose={() => setConfirmRestoreCatalog(false)}
        title="Restore sample catalog?"
      >
        <p className="text-sm text-muted">
          This replaces the current local catalog with the default sample pieces. Store settings stay unchanged.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmRestoreCatalog(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleRestoreCatalog}>
            Restore
          </Button>
        </div>
      </Modal>
    </>
  );
}
