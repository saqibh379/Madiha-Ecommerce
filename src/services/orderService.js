import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { sanitizeStored } from "../utils/security";
import { recordLocalDiscountUsage, validateDiscountCode } from "./discountService";

const wait = (ms = 140) => new Promise((resolve) => setTimeout(resolve, ms));

function readOrders() {
  try {
    const parsed = sanitizeStored(JSON.parse(localStorage.getItem(appConfig.storageKeys.orders) || "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function getOrders() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.get("/api/orders");
    return Array.isArray(data) ? data : data.orders || [];
  }
  await wait(40);
  return readOrders();
}

export async function createOrder(input) {
  const items = Array.isArray(input.items) ? input.items : [];
  if (!items.length) throw new Error("Add a piece before placing the order.");
  if (!String(input.customerName || "").trim()) throw new Error("Customer name is required.");
  const phoneDigits = String(input.phone || "").replace(/\D/g, "");
  if (phoneDigits.length < 7) throw new Error("Enter a valid phone number with at least 7 digits.");

  const order = {
    customerName: String(input.customerName).trim(),
    phone: String(input.phone || "").trim(),
    city: String(input.city || "").trim(),
    address: String(input.address || "").trim(),
    notes: String(input.notes || "").trim(),
    items: items.map((item) => ({
      productId: item.productId,
      name: item.name,
      qty: item.qty,
      price: item.price,
    })),
    subtotal: Number(input.subtotal) || 0,
    discountCode: String(input.discountCode || "").trim().toUpperCase(),
    discountLabel: String(input.discountLabel || "").trim(),
    discountAmount: Math.max(0, Number(input.discountAmount) || 0),
    deliveryFee: Number(input.deliveryFee) || 0,
    total: Math.max(0, Number(input.total) || 0),
    currency: input.currency || "PKR",
    channel: "whatsapp",
  };

  if (appConfig.useRemoteApi) return apiClient.post("/api/orders", order);

  if (order.discountCode) {
    const check = await validateDiscountCode(order.discountCode, order.subtotal, order.currency);
    if (!check.ok) {
      throw new Error(check.message || "Discount code is no longer valid.");
    }
    order.discountAmount = check.discountAmount;
    order.discountLabel = check.label;
    order.total = Math.max(0, order.subtotal - check.discountAmount + order.deliveryFee);
  }

  await wait();
  const record = {
    _id: `ord_${crypto.randomUUID()}`,
    status: "whatsapp_pending",
    createdAt: new Date().toISOString(),
    ...order,
  };
  const existing = readOrders();
  existing.unshift(record);
  localStorage.setItem(appConfig.storageKeys.orders, JSON.stringify(existing.slice(0, 100)));
  if (order.discountCode) recordLocalDiscountUsage(order.discountCode);
  return record;
}
