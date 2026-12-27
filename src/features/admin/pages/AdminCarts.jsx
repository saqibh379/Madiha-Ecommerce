import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  Eye,
  MessageCircle,
  Phone,
  RefreshCw,
  ShoppingCart,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import Badge from "../../../components/common/Badge";
import Button from "../../../components/common/Button";
import Drawer from "../../../components/common/Drawer";
import Modal from "../../../components/common/Modal";
import ProductImage from "../../../components/common/ProductImage";
import SearchField from "../../../components/common/SearchField";
import { TextArea } from "../../../components/common/Input";
import { useSettings } from "../../../context/SettingsContext";
import { useToast } from "../../../context/ToastContext";
import { useDebounce } from "../../../hooks/useDebounce";
import { formatPrice } from "../../../utils/currency";
import {
  ORDER_STATUSES,
  ORDER_STATUS_META,
  formatPhoneForWhatsApp,
} from "../../../utils/orderStatus";
import {
  bulkDeleteOrders,
  bulkUpdateOrderStatus,
  deleteOrder,
  getCarts,
  updateOrder,
} from "../../../services/orderService";

const EMPTY_COUNTS = {
  all: 0,
  new: 0,
  confirmed: 0,
  processing: 0,
  dispatched: 0,
  delivered: 0,
  no_response: 0,
  cancelled: 0,
};

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-PK", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

function summarizeItems(items = []) {
  if (!items.length) return "No items";
  const totalQty = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
  const preview = items
    .slice(0, 2)
    .map((item) => `${item.title} × ${item.quantity}`)
    .join(", ");
  const extra = items.length > 2 ? ` +${items.length - 2} more` : "";
  return { totalQty, preview: `${preview}${extra}` };
}

function StatusSelect({ value, onChange, disabled, ariaLabel }) {
  const meta = ORDER_STATUS_META[value] || ORDER_STATUS_META.new;
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={`h-9 cursor-pointer rounded-full border px-3 pr-7 text-xs font-medium outline-none transition disabled:opacity-50 ${meta.selectClass}`}
    >
      {ORDER_STATUSES.map((statusKey) => (
        <option key={statusKey} value={statusKey} className="bg-foam text-ink">
          {ORDER_STATUS_META[statusKey].label}
        </option>
      ))}
    </select>
  );
}

function buildFollowUpWhatsAppUrl(order, storeName) {
  const waPhone = formatPhoneForWhatsApp(order.customer.phone);
  if (!waPhone) return "";
  const msg = `Assalam-o-Alaikum ${order.customer.name}, thank you for your ${storeName} order (${order.orderNumber}). How can we help confirm delivery?`;
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
}

export default function AdminCarts() {
  const { settings } = useSettings();
  const toast = useToast();
  const storeName = settings.storeName || "MDHexpress";

  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 250);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkStatus, setBulkStatus] = useState("confirmed");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const [activeOrder, setActiveOrder] = useState(null);
  const [detailStatus, setDetailStatus] = useState("new");
  const [detailNote, setDetailNote] = useState("");
  const [detailSaving, setDetailSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState(null);

  const loadCarts = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const result = await getCarts({ status: statusFilter, search: debouncedSearch });
        setOrders(result.orders);
        setCounts({ ...EMPTY_COUNTS, ...result.counts });
        setSelectedIds((current) => {
          const valid = new Set(result.orders.map((item) => item._id));
          const next = new Set();
          for (const id of current) {
            if (valid.has(id)) next.add(id);
          }
          return next;
        });
      } catch (err) {
        setError(err.message || "Could not load submitted carts.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, debouncedSearch],
  );

  useEffect(() => {
    loadCarts();
  }, [loadCarts]);

  useEffect(() => {
    if (!activeOrder) return;
    setDetailStatus(activeOrder.status);
    setDetailNote(activeOrder.adminNote || "");
  }, [activeOrder]);

  const allVisibleSelected = useMemo(
    () => orders.length > 0 && orders.every((order) => selectedIds.has(order._id)),
    [orders, selectedIds],
  );

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(orders.map((order) => order._id)));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleStatusChange = async (order, nextStatus) => {
    if (order.status === nextStatus) return;
    setBusyId(order._id);
    try {
      await updateOrder(order._id, { status: nextStatus });
      toast.success(
        `${order.orderNumber} marked ${ORDER_STATUS_META[nextStatus].label}.`,
      );
      if (activeOrder?._id === order._id) {
        setActiveOrder((current) => (current ? { ...current, status: nextStatus } : current));
      }
      await loadCarts({ silent: true });
    } catch (err) {
      toast.error(err.message || "Could not update cart status.");
    } finally {
      setBusyId("");
    }
  };

  const handleSaveDetails = async () => {
    if (!activeOrder) return;
    setDetailSaving(true);
    try {
      const updated = await updateOrder(activeOrder._id, {
        status: detailStatus,
        adminNote: detailNote,
      });
      setActiveOrder(updated);
      toast.success(`Saved updates for ${updated.orderNumber}.`);
      await loadCarts({ silent: true });
    } catch (err) {
      toast.error(err.message || "Could not save cart details.");
    } finally {
      setDetailSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setBusyId(pendingDelete._id);
    try {
      await deleteOrder(pendingDelete._id);
      toast.success(`Deleted ${pendingDelete.orderNumber}.`);
      if (activeOrder?._id === pendingDelete._id) {
        setActiveOrder(null);
      }
      setPendingDelete(null);
      await loadCarts({ silent: true });
    } catch (err) {
      toast.error(err.message || "Could not delete cart.");
    } finally {
      setBusyId("");
    }
  };

  const handleBulkStatus = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      await bulkUpdateOrderStatus(ids, bulkStatus);
      toast.success(
        `Updated ${ids.length} cart${ids.length === 1 ? "" : "s"} to ${ORDER_STATUS_META[bulkStatus].label}`,
      );
      setSelectedIds(new Set());
      await loadCarts({ silent: true });
    } catch (err) {
      toast.error(err.message || "Could not update selected carts.");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    setConfirmBulkDelete(false);
    setBulkBusy(true);
    try {
      await bulkDeleteOrders(ids);
      toast.success(`Deleted ${ids.length} selected cart${ids.length === 1 ? "" : "s"}.`);
      if (activeOrder && ids.includes(activeOrder._id)) {
        setActiveOrder(null);
      }
      setSelectedIds(new Set());
      await loadCarts({ silent: true });
    } catch (err) {
      toast.error(err.message || "Could not delete selected carts.");
    } finally {
      setBulkBusy(false);
    }
  };

  const filterTabs = [
    { key: "all", label: "All", count: counts.all },
    ...ORDER_STATUSES.map((key) => ({
      key,
      label: ORDER_STATUS_META[key].label,
      count: counts[key] || 0,
    })),
  ];

  return (
    <div className="space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Orders & Submissions</p>
          <h1 className="font-display text-4xl">Carts</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Every customer cart submitted via WhatsApp checkout. Order statuses and notes stay strictly private to the Desk.
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={refreshing}
          onClick={() => loadCarts({ silent: true })}
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {filterTabs.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition ${
                active
                  ? "bg-ink text-foam"
                  : "border border-line bg-foam text-ink hover:bg-sand"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none ${
                  active ? "bg-foam/20 text-foam" : "bg-sand text-muted"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-md">
          <SearchField
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order #, name, phone, city, or product"
            ariaLabel="Search submitted carts"
            name="carts-search"
          />
        </div>
        {orders.length > 0 ? (
          <button
            type="button"
            onClick={toggleSelectAll}
            className="inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-full border border-line bg-foam px-4 text-sm font-medium text-ink transition hover:bg-sand sm:self-auto"
          >
            <CheckSquare size={15} />
            {allVisibleSelected ? "Unselect all" : `Select all (${orders.length})`}
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-2xl border border-clay/30 bg-clay/10 px-4 py-3 text-sm text-clay">
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="rounded-3xl border border-line bg-foam px-5 py-12 text-center text-sm text-muted">
          Loading submitted carts...
        </p>
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-foam px-5 py-14 text-center">
          <ShoppingCart size={28} className="mx-auto text-muted" />
          <p className="mt-3 font-medium text-ink">No carts match this view</p>
          <p className="mt-1 text-sm text-muted">
            When customers submit their bag on WhatsApp, their details appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-3xl border border-line bg-foam lg:block">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-[0.14em] text-muted">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      className="size-4 accent-ink"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible carts"
                    />
                  </th>
                  <th className="px-3 py-3 font-medium">Order</th>
                  <th className="px-3 py-3 font-medium">Customer</th>
                  <th className="px-3 py-3 font-medium">Products & Total</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const summary = summarizeItems(order.items);
                  const checked = selectedIds.has(order._id);
                  const waUrl = buildFollowUpWhatsAppUrl(order, storeName);
                  return (
                    <tr
                      key={order._id}
                      className={`border-b border-line last:border-0 transition ${
                        checked ? "bg-sand/40" : ""
                      }`}
                    >
                      <td className="px-4 py-4 align-top">
                        <input
                          type="checkbox"
                          className="mt-1 size-4 accent-ink"
                          checked={checked}
                          onChange={() => toggleSelectOne(order._id)}
                          aria-label={`Select ${order.orderNumber}`}
                        />
                      </td>
                      <td className="px-3 py-4 align-top whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold text-ink">
                          {order.orderNumber}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          {formatDateTime(order.createdAt)}
                        </p>
                      </td>
                      <td className="max-w-[230px] px-3 py-4 align-top">
                        <p className="truncate font-medium text-ink">{order.customer.name}</p>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                          <span className="truncate">{order.customer.phone}</span>
                          <a
                            href={`tel:${order.customer.phone}`}
                            aria-label={`Call ${order.customer.name}`}
                            className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-paper text-ink hover:bg-sand"
                          >
                            <Phone size={11} />
                          </a>
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`WhatsApp ${order.customer.name}`}
                              className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-moss/30 bg-moss/10 text-moss-deep hover:bg-moss/20"
                            >
                              <MessageCircle size={11} />
                            </a>
                          ) : null}
                        </div>
                        <p className="mt-1 truncate text-xs text-muted">
                          {order.customer.city ? `${order.customer.city} · ` : ""}
                          {order.customer.address}
                        </p>
                      </td>
                      <td className="max-w-[240px] px-3 py-4 align-top">
                        <p className="text-xs font-medium text-ink">
                          {summary.totalQty} item{summary.totalQty === 1 ? "" : "s"} ·{" "}
                          {formatPrice(order.total, order.currency || settings.currency)}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted">{summary.preview}</p>
                        {order.discountCode && order.discountAmount > 0 ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-moss/10 px-2 py-0.5 text-[11px] font-medium text-moss-deep">
                            <Tag size={10} />
                            {order.discountCode} (-{formatPrice(order.discountAmount, order.currency || settings.currency)})
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-4 align-top">
                        <StatusSelect
                          value={order.status}
                          disabled={busyId === order._id}
                          onChange={(next) => handleStatusChange(order, next)}
                          ariaLabel={`Status for ${order.orderNumber}`}
                        />
                      </td>
                      <td className="px-4 py-4 align-top">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveOrder(order)}
                          >
                            <Eye size={13} />
                            View Details
                          </Button>
                          <button
                            type="button"
                            disabled={busyId === order._id}
                            onClick={() => setPendingDelete(order)}
                            aria-label={`Delete ${order.orderNumber}`}
                            className="grid h-9 w-9 place-items-center rounded-full text-clay hover:bg-sand disabled:opacity-40"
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

          {/* Mobile Stacked Cards */}
          <div className="space-y-3 lg:hidden">
            {orders.map((order) => {
              const summary = summarizeItems(order.items);
              const checked = selectedIds.has(order._id);
              const waUrl = buildFollowUpWhatsAppUrl(order, storeName);
              return (
                <article
                  key={order._id}
                  className={`space-y-3 rounded-3xl border p-4 transition ${
                    checked ? "border-ink bg-sand/30" : "border-line bg-foam"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 accent-ink"
                        checked={checked}
                        onChange={() => toggleSelectOne(order._id)}
                        aria-label={`Select ${order.orderNumber}`}
                      />
                      <div>
                        <p className="font-mono text-xs font-semibold text-ink">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-muted">{formatDateTime(order.createdAt)}</p>
                      </div>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-ink">
                      {formatPrice(order.total, order.currency || settings.currency)}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="font-medium text-ink">{order.customer.name}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span>{order.customer.phone}</span>
                      <a
                        href={`tel:${order.customer.phone}`}
                        aria-label={`Call ${order.customer.name}`}
                        className="inline-flex h-7 items-center gap-1 rounded-full border border-line bg-paper px-2.5 text-[11px] font-medium text-ink"
                      >
                        <Phone size={11} /> Call
                      </a>
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp ${order.customer.name}`}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-moss/30 bg-moss/10 px-2.5 text-[11px] font-medium text-moss-deep"
                        >
                          <MessageCircle size={11} /> WhatsApp
                        </a>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted">
                      {order.customer.city ? `${order.customer.city} · ` : ""}
                      {order.customer.address}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-paper/70 px-3 py-2 text-xs">
                    <p className="font-medium text-ink">
                      {summary.totalQty} item{summary.totalQty === 1 ? "" : "s"}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-muted">{summary.preview}</p>
                    {order.discountCode && order.discountAmount > 0 ? (
                      <p className="mt-1 inline-flex items-center gap-1 font-medium text-moss-deep">
                        <Tag size={11} /> {order.discountCode} (-
                        {formatPrice(order.discountAmount, order.currency || settings.currency)})
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <StatusSelect
                      value={order.status}
                      disabled={busyId === order._id}
                      onChange={(next) => handleStatusChange(order, next)}
                      ariaLabel={`Status for ${order.orderNumber}`}
                    />
                    <div className="flex items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setActiveOrder(order)}
                      >
                        <Eye size={13} />
                        Details
                      </Button>
                      <button
                        type="button"
                        disabled={busyId === order._id}
                        onClick={() => setPendingDelete(order)}
                        aria-label={`Delete ${order.orderNumber}`}
                        className="grid h-9 w-9 place-items-center rounded-full text-clay hover:bg-sand disabled:opacity-40"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Multi-Select Bulk Actions Bar */}
      {selectedIds.size > 0 ? (
        <div
          role="region"
          aria-label="Bulk actions"
          className="fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-ink/15 bg-ink px-4 py-3 text-foam shadow-2xl"
        >
          <div className="flex items-center gap-2.5 text-sm">
            <span className="font-semibold">{selectedIds.size} selected</span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="inline-flex items-center gap-1 text-xs text-foam/80 hover:text-foam"
            >
              <X size={13} /> Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Bulk status"
              value={bulkStatus}
              disabled={bulkBusy}
              onChange={(event) => setBulkStatus(event.target.value)}
              className="h-9 rounded-full border border-foam/25 bg-foam/10 px-3 text-xs font-medium text-foam outline-none"
            >
              {ORDER_STATUSES.map((key) => (
                <option key={key} value={key} className="bg-foam text-ink">
                  {ORDER_STATUS_META[key].label}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="secondary"
              disabled={bulkBusy}
              onClick={handleBulkStatus}
            >
              {bulkBusy ? "Updating..." : "Apply Status"}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={bulkBusy}
              onClick={() => setConfirmBulkDelete(true)}
            >
              <Trash2 size={13} />
              Delete Selected
            </Button>
          </div>
        </div>
      ) : null}

      {/* Detail Slide-Over Drawer */}
      <Drawer
        open={Boolean(activeOrder)}
        onClose={() => setActiveOrder(null)}
        title={activeOrder ? activeOrder.orderNumber : "Cart details"}
      >
        {activeOrder ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div>
                <p className="text-xs text-muted">{formatDateTime(activeOrder.createdAt)}</p>
                <Badge tone={ORDER_STATUS_META[activeOrder.status]?.tone || "neutral"} className="mt-1">
                  {ORDER_STATUS_META[activeOrder.status]?.label || activeOrder.status}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`tel:${activeOrder.customer.phone}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-paper px-3 text-xs font-medium text-ink hover:bg-sand"
                >
                  <Phone size={13} /> Call
                </a>
                {buildFollowUpWhatsAppUrl(activeOrder, storeName) ? (
                  <a
                    href={buildFollowUpWhatsAppUrl(activeOrder, storeName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-moss px-3 text-xs font-medium text-foam hover:bg-moss-deep"
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                ) : null}
              </div>
            </div>

            <section className="space-y-1.5 border-t border-line py-4 text-sm">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Customer</p>
              <p className="font-medium text-ink">{activeOrder.customer.name}</p>
              <p className="text-muted">{activeOrder.customer.phone}</p>
              <p className="text-muted">{activeOrder.customer.city}</p>
              <p className="text-ink">{activeOrder.customer.address}</p>
              {activeOrder.customer.notes ? (
                <p className="mt-2 rounded-2xl bg-paper px-3 py-2 text-xs text-muted">
                  Customer note: {activeOrder.customer.notes}
                </p>
              ) : null}
            </section>

            <section className="space-y-3 border-t border-line py-4">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Items</p>
              <ul className="space-y-2.5">
                {activeOrder.items.map((item, index) => (
                  <li key={`${item.productId}-${index}`} className="flex items-center gap-3 text-sm">
                    <ProductImage
                      src={item.image}
                      alt={item.title}
                      className="h-12 w-10 shrink-0 rounded-lg border border-line"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.title}</p>
                      <p className="text-xs text-muted">
                        {item.quantity} × {formatPrice(item.price, activeOrder.currency)}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium">
                      {formatPrice(item.price * item.quantity, activeOrder.currency)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-1.5 border-t border-line py-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span>{formatPrice(activeOrder.subtotal, activeOrder.currency)}</span>
              </div>
              {activeOrder.discountCode && activeOrder.discountAmount > 0 ? (
                <div className="flex justify-between font-medium text-moss">
                  <span>Discount ({activeOrder.discountLabel || activeOrder.discountCode})</span>
                  <span>- {formatPrice(activeOrder.discountAmount, activeOrder.currency)}</span>
                </div>
              ) : null}
              <div className="flex justify-between">
                <span className="text-muted">Delivery</span>
                <span>
                  {activeOrder.deliveryFee === 0
                    ? "Free"
                    : formatPrice(activeOrder.deliveryFee, activeOrder.currency)}
                </span>
              </div>
              <div className="flex justify-between border-t border-line/70 pt-2 text-base font-semibold">
                <span>Final Total</span>
                <span>{formatPrice(activeOrder.total, activeOrder.currency)}</span>
              </div>
            </section>

            <section className="space-y-3 border-t border-line py-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.14em] text-muted">
                  Order status (Admin only)
                </label>
                <select
                  aria-label="Detail status"
                  value={detailStatus}
                  onChange={(event) => setDetailStatus(event.target.value)}
                  className="field"
                >
                  {ORDER_STATUSES.map((key) => (
                    <option key={key} value={key}>
                      {ORDER_STATUS_META[key].label}
                    </option>
                  ))}
                </select>
              </div>
              <TextArea
                label="Internal admin note"
                name="adminNote"
                maxLength={500}
                value={detailNote}
                onChange={(event) => setDetailNote(event.target.value)}
                placeholder="Courier tracking #, call attempt notes, or follow-up reminder..."
              />
              <div className="flex flex-wrap justify-between gap-2 pt-1">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setPendingDelete(activeOrder)}
                >
                  <Trash2 size={14} /> Delete cart
                </Button>
                <Button disabled={detailSaving} onClick={handleSaveDetails}>
                  {detailSaving ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </section>
          </div>
        ) : null}
      </Drawer>

      {/* Single Delete Confirm */}
      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Delete this cart?"
      >
        <p className="text-sm text-muted">
          Order <span className="font-mono font-medium text-ink">{pendingDelete?.orderNumber}</span> ({pendingDelete?.customer?.name}) will be permanently deleted.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setPendingDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleConfirmDelete}>
            Delete
          </Button>
        </div>
      </Modal>

      {/* Bulk Delete Confirm */}
      <Modal
        open={confirmBulkDelete}
        onClose={() => setConfirmBulkDelete(false)}
        title={`Permanently delete ${selectedIds.size} selected carts?`}
      >
        <p className="text-sm text-muted">
          This action cannot be undone. All {selectedIds.size} selected customer submissions will be removed from the database.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmBulkDelete(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleBulkDelete}>
            Delete {selectedIds.size}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
