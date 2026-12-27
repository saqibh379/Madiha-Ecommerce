import { useState } from "react";
import Input, { TextArea } from "../../components/common/Input";
import Button from "../../components/common/Button";

const empty = { name: "", phone: "", city: "", address: "", notes: "" };

export default function WhatsAppCheckoutForm({ disabled, onSubmit }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (form.name.trim().length < 2) return setError("Add your full name for the order.");
    const phoneTrimmed = form.phone.trim();
    const phoneDigits = phoneTrimmed.replace(/\D/g, "");
    if (
      phoneTrimmed.length > 32 ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15 ||
      /[^\d+\s()-]/.test(phoneTrimmed)
    ) {
      return setError("Enter a valid phone or WhatsApp number (at least 7 digits).");
    }
    if (form.city.trim().length < 2) return setError("Add your delivery city.");
    if (form.address.trim().length < 6) return setError("Add a complete delivery address.");
    setPending(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        phone: phoneTrimmed,
        city: form.city.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
      });
      setForm(empty);
    } catch (err) {
      setError(err.message || "The order could not be prepared.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <Input
        label="Full Name"
        name="name"
        value={form.name}
        onChange={set("name")}
        autoComplete="name"
        required
      />
      <Input
        label="Phone / WhatsApp Number"
        name="phone"
        value={form.phone}
        onChange={set("phone")}
        autoComplete="tel"
        required
      />
      <Input
        label="City"
        name="city"
        value={form.city}
        onChange={set("city")}
        autoComplete="address-level2"
        required
      />
      <TextArea
        label="Delivery Address"
        name="address"
        value={form.address}
        onChange={set("address")}
        required
      />
      <TextArea
        label="Order Note (optional)"
        name="notes"
        value={form.notes}
        onChange={set("notes")}
      />
      {error ? <p className="text-sm text-clay">{error}</p> : null}
      <Button type="submit" className="w-full" disabled={disabled || pending}>
        {pending ? "Preparing WhatsApp..." : "Send order on WhatsApp"}
      </Button>
    </form>
  );
}
