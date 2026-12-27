import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { sanitizeStored } from "../utils/security";
import { recordLocalDiscountUsage, validateDiscountCode } from "./discountService";
import {
  ORDER_STATUSES,
  computeStatusCounts,
  normalizeOrderRecord,
} from "../utils/orderStatus";

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

function resolveOrdersUrl() {
  const rawBase = String(appConfig.apiBaseUrl || "").replace(/\/$/, "");
  const base =
    !rawBase && typeof window !== "undefined" && window.location?.origin
      ? `${window.location.origin}/api`
      : rawBase;
  if (base.endsWith("/api")) return `${base}/orders`;
  return `${base}/api/orders`;
}

function notifyOrdersUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("mdh:orders-updated"));
  }
}

function readLocalOrders() {
  try {
    const parsed = sanitizeStored(JSON.parse(localStorage.getItem(appConfig.storageKeys.orders) || "[]"));
    return Array.isArray(parsed) ? parsed.map(normalizeOrderRecord) : [];
  } catch {
    return [];
  }
}

function writeLocalOrders(orders) {
  localStorage.setItem(appConfig.storageKeys.orders, JSON.stringify(orders.slice(0, 200)));
}

function filterOrders(orders, { status = "all", search = "" } = {}) {
  const normalizedStatus = String(status || "all").trim().toLowerCase();
  const query = String(search || "").trim().slice(0, 100).toLowerCase();
  let list = orders;
  if (normalizedStatus && normalizedStatus !== "all" && ORDER_STATUSES.includes(normalizedStatus)) {
    list = list.filter((order) => order.status === normalizedStatus);
  }
  if (query) {
    list = list.filter((order) => {
      const itemTitles = order.items.map((item) => item.title).join(" ");
      const haystack = `${order.orderNumber} ${order.customer.name} ${order.customer.phone} ${order.customer.city} ${order.customer.address} ${itemTitles}`.toLowerCase();
      return haystack.includes(query);
    });
  }
  return list;
}

export async function getCarts({ status = "all", search = "" } = {}) {
  if (appConfig.useRemoteApi) {
    const params = new URLSearchParams();
    if (status && status !== "all") params.set("status", status);
    if (search && String(search).trim()) params.set("search", String(search).trim());
    const query = params.toString();
    const data = await apiClient.get(`/api/orders${query ? `?${query}` : ""}`);
    const list = Array.isArray(data)
      ? data.map(normalizeOrderRecord)
      : Array.isArray(data?.orders)
        ? data.orders.map(normalizeOrderRecord)
        : [];
    const counts = data?.counts && typeof data.counts === "object" ? data.counts : computeStatusCounts(list);
    return {
      orders: list,
      counts,
      total: Number(data?.total) || counts.all || list.length,
    };
  }

  await wait(40);
  const all = readLocalOrders().sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
  );
  const counts = computeStatusCounts(all);
  return {
    orders: filterOrders(all, { status, search }),
    counts,
    total: all.length,
  };
}

export async function getOrders() {
  const result = await getCarts();
  return result.orders;
}

export async function createOrder(input, { keepalive = true, timeoutMs = 2500 } = {}) {
  const items = Array.isArray(input.items) ? input.items : [];
  if (!items.length) throw new Error("Add a piece before placing the order.");

  const name = String(input.customer?.name ?? input.customerName ?? "").trim();
  const phone = String(input.customer?.phone ?? input.phone ?? "").trim();
  const city = String(input.customer?.city ?? input.city ?? "").trim();
  const address = String(input.customer?.address ?? input.address ?? "").trim();
  const notes = String(input.customer?.notes ?? input.notes ?? "").trim();
  const phoneDigits = phone.replace(/\D/g, "");

  if (name.length < 2) throw new Error("Customer name is required.");
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    throw new Error("Enter a valid phone number with at least 7 digits.");
  }
  if (city.length < 2) throw new Error("Add your delivery city.");
  if (address.length < 6) throw new Error("Add a delivery address.");

  // Keep payload compact so keepalive requests stay safely below browser's 64 KB cap.
  // The server attaches authoritative product title, price, and cover thumbnail from MongoDB.
  const payload = {
    customer: { name, phone, city, address, notes },
    customerName: name,
    phone,
    city,
    address,
    notes,
    items: items.map((item) => ({
      productId: String(item.productId || ""),
      title: String(item.name || item.title || "").slice(0, 140),
      name: String(item.name || item.title || "").slice(0, 140),
      quantity: Math.max(1, Math.floor(Number(item.qty ?? item.quantity ?? 1) || 1)),
      qty: Math.max(1, Math.floor(Number(item.qty ?? item.quantity ?? 1) || 1)),
      price: Math.max(0, Number(item.price) || 0),
    })),
    subtotal: Number(input.subtotal) || 0,
    discountCode: String(input.discountCode || "").trim().toUpperCase(),
    discountLabel: String(input.discountLabel || "").trim(),
    discountAmount: Math.max(0, Number(input.discountAmount) || 0),
    deliveryFee: Number(input.deliveryFee) || 0,
    total: Math.max(0, Number(input.total) || 0),
    currency: input.currency || "PKR",
    source: "whatsapp",
    channel: "whatsapp",
  };

  if (appConfig.useRemoteApi) {
    const serialized = JSON.stringify(payload);
    const canKeepalive = Boolean(keepalive && serialized.length < 60000);
    const requestPromise = fetch(resolveOrdersUrl(), {
      method: "POST",
      cache: "no-store",
      keepalive: canKeepalive,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: serialized,
    })
      .then(async (response) => {
        const raw = await response.json().catch(() => ({}));
        const data = sanitizeStored(raw) ?? {};
        if (!response.ok) {
          const err = new Error(data.message || `Order save failed (${response.status})`);
          err.status = response.status;
          throw err;
        }
        notifyOrdersUpdated();
        return { ok: true, order: normalizeOrderRecord(data) };
      })
      .catch((error) => {
        // Validation / stock conflicts (400 / 409) should surface to the customer.
        if (error?.status === 400 || error?.status === 409) {
          throw error;
        }
        return { ok: false, error: error?.message || "network_error" };
      });

    let timerId;
    const timeoutPromise = new Promise((resolve) => {
      timerId = setTimeout(() => resolve({ ok: false, timedOut: true }), timeoutMs);
    });

    try {
      return await Promise.race([requestPromise, timeoutPromise]);
    } finally {
      if (timerId) clearTimeout(timerId);
    }
  }

  if (payload.discountCode) {
    const check = await validateDiscountCode(payload.discountCode, payload.subtotal, payload.currency);
    if (!check.ok) {
      throw new Error(check.message || "Discount code is no longer valid.");
    }
    payload.discountAmount = check.discountAmount;
    payload.discountLabel = check.label;
    payload.total = Math.max(0, payload.subtotal - check.discountAmount + payload.deliveryFee);
  }

  await wait();
  const existing = readLocalOrders();
  const orderNumber = `MDH-${1001 + existing.length}`;
  const now = new Date().toISOString();
  const record = normalizeOrderRecord({
    _id: `ord_${crypto.randomUUID()}`,
    orderNumber,
    status: "new",
    adminNote: "",
    createdAt: now,
    updatedAt: now,
    ...payload,
    items: items.map((item) => ({
      productId: item.productId,
      title: item.name || item.title,
      name: item.name || item.title,
      quantity: item.qty ?? item.quantity ?? 1,
      qty: item.qty ?? item.quantity ?? 1,
      price: item.price,
      image: item.image || "",
    })),
  });
  existing.unshift(record);
  writeLocalOrders(existing);
  if (payload.discountCode) recordLocalDiscountUsage(payload.discountCode);
  notifyOrdersUpdated();
  return { ok: true, order: record };
}

export async function updateOrder(id, patch = {}) {
  const clean = {};
  if (patch.status !== undefined) {
    if (!ORDER_STATUSES.includes(patch.status)) {
      throw new Error("Choose a valid cart status.");
    }
    clean.status = patch.status;
  }
  if (patch.adminNote !== undefined) {
    clean.adminNote = String(patch.adminNote || "").trim().slice(0, 500);
  }

  if (appConfig.useRemoteApi) {
    const updated = await apiClient.patch(`/api/orders/${id}`, clean);
    notifyOrdersUpdated();
    return normalizeOrderRecord(updated);
  }

  await wait(60);
  const existing = readLocalOrders();
  const index = existing.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("Cart submission not found.");
  const updated = normalizeOrderRecord({
    ...existing[index],
    ...clean,
    updatedAt: new Date().toISOString(),
  });
  existing[index] = updated;
  writeLocalOrders(existing);
  notifyOrdersUpdated();
  return updated;
}

export async function bulkUpdateOrderStatus(ids, status) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error("Select at least one cart.");
  }
  if (!ORDER_STATUSES.includes(status)) {
    throw new Error("Choose a valid cart status.");
  }

  if (appConfig.useRemoteApi) {
    const res = await apiClient.patch("/api/orders/bulk-status", { ids, status });
    notifyOrdersUpdated();
    return res;
  }

  await wait(80);
  const idSet = new Set(ids);
  const now = new Date().toISOString();
  let updatedCount = 0;
  const next = readLocalOrders().map((order) => {
    if (!idSet.has(order._id)) return order;
    updatedCount += 1;
    return normalizeOrderRecord({ ...order, status, updatedAt: now });
  });
  writeLocalOrders(next);
  notifyOrdersUpdated();
  return { ok: true, status, updatedCount, ids };
}

export async function deleteOrder(id) {
  if (appConfig.useRemoteApi) {
    await apiClient.delete(`/api/orders/${id}`);
    notifyOrdersUpdated();
    return { ok: true };
  }

  await wait(60);
  const next = readLocalOrders().filter((order) => order._id !== id);
  writeLocalOrders(next);
  notifyOrdersUpdated();
  return { ok: true };
}

export async function bulkDeleteOrders(ids) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error("Select at least one cart.");
  }

  if (appConfig.useRemoteApi) {
    const res = await apiClient.post("/api/orders/bulk-delete", { ids });
    notifyOrdersUpdated();
    return res;
  }

  await wait(80);
  const idSet = new Set(ids);
  const existing = readLocalOrders();
  const next = existing.filter((order) => !idSet.has(order._id));
  const deletedCount = existing.length - next.length;
  writeLocalOrders(next);
  notifyOrdersUpdated();
  return { ok: true, deletedCount, ids };
}
