import { useState } from "react";
import Input from "../../components/common/Input";
import { TextArea } from "../../components/common/Input";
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
    if (form.name.trim().length < 2) return setError("Add the name for the order.");
    const phoneTrimmed = form.phone.trim();
    const phoneDigits = phoneTrimmed.replace(/\D/g, "");
    if (
      phoneTrimmed.length > 32 ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15 ||
      /[^\d+\s()-]/.test(phoneTrimmed)
    ) {
      return setError("Enter a valid phone number with at least 7 digits.");
    }
    if (form.address.trim().length < 6) return setError("Add a delivery address.");
    setPending(true);
    try {
      await onSubmit(form);
      setForm(empty);
    } catch (err) {
      setError(err.message || "The order could not be prepared.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Input label="Name" name="name" value={form.name} onChange={set("name")} autoComplete="name" />
      <Input label="Phone" name="phone" value={form.phone} onChange={set("phone")} autoComplete="tel" />
      <Input label="City" name="city" value={form.city} onChange={set("city")} />
      <TextArea label="Address" name="address" value={form.address} onChange={set("address")} />
      <TextArea label="Note" name="notes" value={form.notes} onChange={set("notes")} />
      {error ? <p className="text-sm text-clay">{error}</p> : null}
      <Button type="submit" className="w-full" disabled={disabled || pending}>
        {pending ? "Preparing WhatsApp..." : "Send order on WhatsApp"}
      </Button>
    </form>
  );
}
