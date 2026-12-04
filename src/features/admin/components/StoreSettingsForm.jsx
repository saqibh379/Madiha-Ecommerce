import { useEffect, useState } from "react";
import Input, { Select } from "../../../components/common/Input";
import Button from "../../../components/common/Button";

const currencies = ["PKR", "USD", "AED", "GBP", "EUR"];

export default function StoreSettingsForm({ settings, onSave, onRestore }) {
  const [form, setForm] = useState(settings);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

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
      setMessage("Shop settings saved on this device.");
    } catch (err) {
      setError(err.message || "Could not save settings.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl border border-line bg-foam p-5">
      <Input label="Store name" name="storeName" value={form.storeName || ""} onChange={set("storeName")} />
      <Input label="Tagline" name="tagline" value={form.tagline || ""} onChange={set("tagline")} />
      <Input label="Announcement" name="announcement" value={form.announcement || ""} onChange={set("announcement")} />
      <Input
        label="WhatsApp number"
        name="whatsappNumber"
        value={form.whatsappNumber || ""}
        onChange={set("whatsappNumber")}
        hint="Country code, digits only. Example: 923001234567"
      />
      <div className="grid gap-3 sm:grid-cols-3">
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
        <Button type="button" variant="secondary" onClick={onRestore}>Restore sample catalog</Button>
      </div>
    </form>
  );
}
