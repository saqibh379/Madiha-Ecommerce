import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { sanitizeStored } from "../utils/security";
import {
  evaluateDiscount,
  normalizeDiscountCode,
  validateDiscountInput,
} from "../utils/discount";
import { formatPrice } from "../utils/currency";

const wait = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms));

function readLocal() {
  try {
    const raw = localStorage.getItem(appConfig.storageKeys.discountCodes);
    if (!raw) return [];
    const parsed = sanitizeStored(JSON.parse(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(list) {
  localStorage.setItem(appConfig.storageKeys.discountCodes, JSON.stringify(list));
}

export async function getDiscounts() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.get("/api/discounts");
    return Array.isArray(data) ? data : data.discounts || [];
  }
  await wait(60);
  return [...readLocal()].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
  );
}

export async function createDiscount(input) {
  const clean = validateDiscountInput(input);
  if (appConfig.useRemoteApi) {
    return apiClient.post("/api/discounts", clean);
  }
  await wait(80);
  const list = readLocal();
  if (list.some((item) => normalizeDiscountCode(item.code) === clean.code)) {
    throw new Error("A discount code with that name already exists.");
  }
  const now = new Date().toISOString();
  const created = {
    _id: `dsc_${crypto.randomUUID()}`,
    ...clean,
    usageCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeLocal(list);
  return created;
}

export async function updateDiscount(id, input) {
  const clean = validateDiscountInput(input);
  if (appConfig.useRemoteApi) {
    return apiClient.put(`/api/discounts/${id}`, clean);
  }
  await wait(80);
  const list = readLocal();
  const index = list.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("Discount code not found.");
  if (
    clean.code !== list[index].code &&
    list.some((item) => item._id !== id && normalizeDiscountCode(item.code) === clean.code)
  ) {
    throw new Error("A discount code with that name already exists.");
  }
  const updated = {
    ...list[index],
    ...clean,
    updatedAt: new Date().toISOString(),
  };
  list[index] = updated;
  writeLocal(list);
  return updated;
}

export async function toggleDiscount(id, isActive) {
  const nextValue = Boolean(isActive);
  if (appConfig.useRemoteApi) {
    return apiClient.patch(`/api/discounts/${id}/toggle`, { isActive: nextValue });
  }
  await wait(60);
  const list = readLocal();
  const index = list.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("Discount code not found.");
  const updated = {
    ...list[index],
    isActive: nextValue,
    updatedAt: new Date().toISOString(),
  };
  list[index] = updated;
  writeLocal(list);
  return updated;
}

export async function deleteDiscount(id) {
  if (appConfig.useRemoteApi) {
    return apiClient.delete(`/api/discounts/${id}`);
  }
  await wait(60);
  const list = readLocal();
  writeLocal(list.filter((item) => item._id !== id));
  return { ok: true };
}

export async function validateDiscountCode(rawCode, subtotal, currency = appConfig.currencyCode) {
  const code = normalizeDiscountCode(rawCode);
  if (!code) {
    return { ok: false, reason: "empty", message: "Enter a discount code.", discountAmount: 0 };
  }
  if (appConfig.useRemoteApi) {
    try {
      return await apiClient.post("/api/discounts/validate", {
        code,
        subtotal: Math.max(0, Number(subtotal) || 0),
      });
    } catch (err) {
      return {
        ok: false,
        reason: "rejected",
        message: err.message || "Invalid discount code.",
        discountAmount: 0,
      };
    }
  }
  await wait(50);
  const list = readLocal();
  const found = list.find((item) => normalizeDiscountCode(item.code) === code);
  return evaluateDiscount(found, subtotal, (amount) => formatPrice(amount, currency));
}

export function recordLocalDiscountUsage(rawCode) {
  if (appConfig.useRemoteApi) return;
  const code = normalizeDiscountCode(rawCode);
  if (!code) return;
  const list = readLocal();
  let changed = false;
  const next = list.map((item) => {
    if (normalizeDiscountCode(item.code) === code) {
      changed = true;
      return { ...item, usageCount: (Number(item.usageCount) || 0) + 1 };
    }
    return item;
  });
  if (changed) writeLocal(next);
}
