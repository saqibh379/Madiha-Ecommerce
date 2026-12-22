import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Bell, Copy, Pencil, Plus, Sparkles, Tag, Trash2 } from "lucide-react";
import Button from "../../../components/common/Button";
import Badge from "../../../components/common/Badge";
import Input, { Select } from "../../../components/common/Input";
import Modal from "../../../components/common/Modal";
import Toggle from "../../../components/common/Toggle";
import { useSettings } from "../../../context/SettingsContext";
import { useToast } from "../../../context/ToastContext";
import { formatPrice } from "../../../utils/currency";
import { generatePromoCode, isDiscountExpired } from "../../../utils/discount";
import {
  createDiscount,
  deleteDiscount,
  getDiscounts,
  toggleDiscount,
  updateDiscount,
} from "../../../services/discountService";

const blank = {
  code: "",
  type: "percentage",
  value: "10",
  minOrderAmount: "0",
  maxDiscountCap: "",
  expiresAt: "",
  note: "",
  isActive: true,
};

function formatDateInput(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function formatDateShort(iso) {
  if (!iso) return "No expiry";
  try {
    return new Date(iso).toLocaleDateString("en-PK", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "Invalid date";
  }
}

export default function AdminDiscounts() {
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getDiscounts();
      setCodes(list);
    } catch (err) {
      toast.error(err.message || "Could not load discount codes.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (params.get("action") === "new") {
      setEditing(null);
      setEditorOpen(true);
      const next = new URLSearchParams(params);
      next.delete("action");
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  useEffect(() => {
    if (!editorOpen) return;
    setFormError("");
    if (editing) {
      setForm({
        code: editing.code || "",
        type: editing.type === "fixed" ? "fixed" : "percentage",
        value: String(editing.value ?? ""),
        minOrderAmount: String(editing.minOrderAmount ?? 0),
        maxDiscountCap: editing.maxDiscountCap ? String(editing.maxDiscountCap) : "",
        expiresAt: formatDateInput(editing.expiresAt),
        note: editing.note || "",
        isActive: editing.isActive !== false,
      });
    } else {
      setForm(blank);
    }
  }, [editorOpen, editing]);

  const stats = useMemo(() => {
    let active = 0;
    let inactive = 0;
    let uses = 0;
    for (const item of codes) {
      const expired = isDiscountExpired(item);
      if (item.isActive && !expired) active += 1;
      else inactive += 1;
      uses += Number(item.usageCount) || 0;
    }
    return { total: codes.length, active, inactive, uses };
  }, [codes]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const saved = editing
        ? await updateDiscount(editing._id, form)
        : await createDiscount(form);
      toast.success(
        editing ? `Discount code ${saved.code} updated.` : `Discount code ${saved.code} created.`,
      );
      setEditorOpen(false);
      await load();
    } catch (err) {
      setFormError(err.message || "Could not save discount code.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item, nextActive) => {
    try {
      const saved = await toggleDiscount(item._id, nextActive);
      setCodes((current) => current.map((entry) => (entry._id === item._id ? saved : entry)));
      toast.success(
        nextActive
          ? `${saved.code} is now active for checkout.`
          : `${saved.code} paused — customers cannot apply it.`,
      );
    } catch (err) {
      toast.error(err.message || "Could not update status.");
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteDiscount(pendingDelete._id);
      setCodes((current) => current.filter((entry) => entry._id !== pendingDelete._id));
      toast.success(`Discount code ${pendingDelete.code} deleted.`);
    } catch (err) {
      toast.error(err.message || "Could not delete code.");
    } finally {
      setPendingDelete(null);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied ${code}.`);
    } catch {
      toast.info(`Code: ${code}`);
    }
  };

  const notifyAboutCode = (item) => {
    const discountText =
      item.type === "percentage"
        ? `${item.value}% OFF`
        : `${formatPrice(item.value, settings.currency)} OFF`;
    const minNote =
      Number(item.minOrderAmount) > 0
        ? ` on orders above ${formatPrice(item.minOrderAmount, settings.currency)}`
        : "";
    navigate("/admin/push", {
      state: {
        draftOffer: {
          title: `Use Code ${item.code} — ${discountText}`,
          body: `Save ${discountText}${minNote}. Apply ${item.code} in your bag at checkout.`,
          targetType: "catalog",
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Discounts</p>
          <h1 className="font-display text-4xl">Promo codes</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Only Active, non-expired codes are accepted in the cart drawer and WhatsApp checkout.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setEditorOpen(true);
          }}
        >
          <Plus size={16} />
          Create discount
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-3xl border border-line bg-foam p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-muted">Total codes</p>
          <p className="mt-2 font-display text-3xl leading-none">{stats.total}</p>
        </div>
        <div className="rounded-3xl border border-line bg-foam p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-muted">Active</p>
          <p className="mt-2 font-display text-3xl leading-none text-moss">{stats.active}</p>
        </div>
        <div className="rounded-3xl border border-line bg-foam p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-muted">Inactive / Expired</p>
          <p className="mt-2 font-display text-3xl leading-none">{stats.inactive}</p>
        </div>
        <div className="rounded-3xl border border-line bg-foam p-4">
          <p className="text-xs uppercase tracking-[0.14em] text-muted">Orders used</p>
          <p className="mt-2 font-display text-3xl leading-none">{stats.uses}</p>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted">Loading discount codes...</p>
      ) : codes.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line bg-foam px-4 py-12 text-center text-sm text-muted">
          No discount codes created yet. Add one like MDH10 or SAVE500.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-line bg-foam">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-[0.14em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Code</th>
                <th className="px-4 py-3 font-medium">Discount rule</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Used</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((item) => {
                const expired = isDiscountExpired(item);
                const ruleText =
                  item.type === "percentage"
                    ? `${item.value}% OFF${item.maxDiscountCap ? ` · Cap ${formatPrice(item.maxDiscountCap, settings.currency)}` : ""}`
                    : `${formatPrice(item.value, settings.currency)} OFF`;
                return (
                  <tr key={item._id} className="border-b border-line last:border-0">
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => copyCode(item.code)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 font-mono text-xs font-semibold tracking-wider hover:bg-sand"
                        title="Click to copy"
                      >
                        <Tag size={12} />
                        {item.code}
                        <Copy size={11} className="text-muted" />
                      </button>
                      {item.note ? <p className="mt-1.5 text-xs text-muted">{item.note}</p> : null}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium">{ruleText}</p>
                      <p className="text-xs text-muted">
                        Min: {item.minOrderAmount > 0 ? formatPrice(item.minOrderAmount, settings.currency) : "None"} · Expires: {formatDateShort(item.expiresAt)}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2.5">
                        <Toggle
                          label={`Toggle ${item.code}`}
                          checked={Boolean(item.isActive)}
                          onChange={(next) => handleToggle(item, next)}
                        />
                        {expired ? (
                          <Badge tone="clay">Expired</Badge>
                        ) : item.isActive ? (
                          <Badge tone="moss">Active</Badge>
                        ) : (
                          <Badge tone="line">Inactive</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm font-medium">{Number(item.usageCount) || 0}</td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => notifyAboutCode(item)}
                          className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                          aria-label={`Notify subscribers about ${item.code}`}
                          title="Notify subscribers"
                        >
                          <Bell size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setEditorOpen(true);
                          }}
                          className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                          aria-label={`Edit ${item.code}`}
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(item)}
                          className="grid h-9 w-9 place-items-center rounded-full text-clay hover:bg-sand"
                          aria-label={`Delete ${item.code}`}
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit discount code" : "Create discount code"}
      >
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-end gap-2 sm:col-span-2">
            <div className="min-w-0 flex-1">
              <Input
                label="Code"
                name="discountCode"
                maxLength={24}
                value={form.code}
                onChange={(event) => set("code", event.target.value.toUpperCase())}
                placeholder="MDH10"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => set("code", generatePromoCode("MDH"))}
            >
              <Sparkles size={14} />
              Generate
            </Button>
          </div>

          <Select
            label="Discount type"
            name="discountType"
            value={form.type}
            onChange={(event) => set("type", event.target.value)}
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount (Rs)</option>
          </Select>

          <Input
            label={form.type === "percentage" ? "Percentage (1–90%)" : "Amount (Rs)"}
            name="discountValue"
            type="number"
            min="1"
            max={form.type === "percentage" ? "90" : "1000000"}
            value={form.value}
            onChange={(event) => set("value", event.target.value)}
          />

          <Input
            label="Minimum order (Rs, optional)"
            name="minOrderAmount"
            type="number"
            min="0"
            value={form.minOrderAmount}
            onChange={(event) => set("minOrderAmount", event.target.value)}
          />

          {form.type === "percentage" ? (
            <Input
              label="Max discount cap (Rs, optional)"
              name="maxDiscountCap"
              type="number"
              min="1"
              value={form.maxDiscountCap}
              onChange={(event) => set("maxDiscountCap", event.target.value)}
              placeholder="e.g. 1500"
            />
          ) : (
            <div className="hidden sm:block" />
          )}

          <Input
            label="Expiry date (optional)"
            name="expiresAt"
            type="date"
            value={form.expiresAt}
            onChange={(event) => set("expiresAt", event.target.value)}
          />

          <Input
            label="Internal note (optional)"
            name="discountNote"
            maxLength={140}
            value={form.note}
            onChange={(event) => set("note", event.target.value)}
            placeholder="Eid weekend offer"
          />

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper/60 px-4 py-3 sm:col-span-2">
            <div>
              <p className="text-sm font-medium">Active for checkout</p>
              <p className="text-xs text-muted">
                Inactive codes are strictly rejected in the customer bag.
              </p>
            </div>
            <Toggle
              label="Code active"
              checked={Boolean(form.isActive)}
              onChange={(val) => set("isActive", val)}
            />
          </div>

          {formError ? <p className="text-sm text-clay sm:col-span-2">{formError}</p> : null}

          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="ghost" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save changes" : "Create code"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Delete discount code?">
        <p className="text-sm text-muted">
          Code <span className="font-mono font-medium text-ink">{pendingDelete?.code}</span> will stop working immediately.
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
    </div>
  );
}
