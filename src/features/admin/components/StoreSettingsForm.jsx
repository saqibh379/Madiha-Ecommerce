import { useEffect, useState } from "react";
import Input, { Select } from "../../../components/common/Input";
import Button from "../../../components/common/Button";
import Modal from "../../../components/common/Modal";
import { appConfig } from "../../../config/appConfig";
import { useToast } from "../../../context/ToastContext";

const currencies = ["PKR", "USD", "AED", "GBP", "EUR"];

export default function StoreSettingsForm({ settings, onSave, onResetSettings, onRestore }) {
  const toast = useToast();
  const [form, setForm] = useState(settings);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirmResetSettings, setConfirmResetSettings] = useState(false);
  const [confirmRestoreCatalog, setConfirmRestoreCatalog] = useState(false);

  useEffect(() => setForm(settings), [settings]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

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
      });
      setMessage(
        appConfig.useRemoteApi
          ? "Shop settings saved to the live database."
          : "Shop settings saved on this device.",
      );
      toast.success("Shop settings saved.");
    } catch (err) {
      const msg =
        err.message || "Could not save to live database — please check connection or sign in again.";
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
        err.message || "Could not save to live database — please check connection or sign in again.";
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
        err.message || "Could not save to live database — please check connection or sign in again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <form onSubmit={submit} className="space-y-4 rounded-3xl border border-line bg-foam p-5">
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
          <Input label="Delivery fee" name="deliveryFee" type="number" min="0" value={form.deliveryFee ?? ""} onChange={set("deliveryFee")} />
          <Input label="Free delivery from" name="freeDeliveryThreshold" type="number" min="0" value={form.freeDeliveryThreshold ?? ""} onChange={set("freeDeliveryThreshold")} />
        </div>
        {error ? <p className="text-sm text-clay">{error}</p> : null}
        {message ? <p className="text-sm text-moss">{message}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save settings"}</Button>
          {onResetSettings ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmResetSettings(true)}>
              Reset to .env defaults
            </Button>
          ) : null}
          {onRestore ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => setConfirmRestoreCatalog(true)}>
              Restore sample catalog
            </Button>
          ) : null}
        </div>
      </form>

      <Modal open={confirmResetSettings} onClose={() => setConfirmResetSettings(false)} title="Reset settings to .env defaults?">
        <p className="text-sm text-muted">
          Store name, tagline, WhatsApp number, currency, and delivery rules will return to the defaults from the environment file.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmResetSettings(false)}>Cancel</Button>
          <Button onClick={handleResetSettings}>Reset</Button>
        </div>
      </Modal>

      <Modal open={confirmRestoreCatalog} onClose={() => setConfirmRestoreCatalog(false)} title="Restore sample catalog?">
        <p className="text-sm text-muted">
          This replaces the current local catalog with the default sample pieces. Store settings stay unchanged.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmRestoreCatalog(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleRestoreCatalog}>Restore</Button>
        </div>
      </Modal>
    </>
  );
}
