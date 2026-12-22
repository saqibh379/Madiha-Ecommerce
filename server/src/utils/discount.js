import crypto from "node:crypto";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeDiscountCode(raw) {
  return String(raw ?? "").trim().toUpperCase();
}

export function isValidCodeFormat(code) {
  const normalized = normalizeDiscountCode(code);
  if (normalized.length < 2 || normalized.length > 24) return false;
  return /^[A-Z0-9-]+$/.test(normalized);
}

export function generatePromoCode(prefix = "MDH") {
  const cleanPrefix = normalizeDiscountCode(prefix).replace(/[^A-Z0-9]/g, "").slice(0, 6) || "MDH";
  const bytes = new Uint8Array(5);
  crypto.randomFillSync(bytes);
  let suffix = "";
  for (let i = 0; i < bytes.length; i += 1) {
    suffix += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return `${cleanPrefix}-${suffix}`;
}

export function normalizeExpiryDate(value) {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const endOfDay = new Date(`${raw}T23:59:59.999Z`);
    if (Number.isNaN(endOfDay.getTime())) {
      throw new Error("Choose a valid expiry date.");
    }
    return endOfDay.toISOString();
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Choose a valid expiry date.");
  }
  return parsed.toISOString();
}

export function validateDiscountInput(input = {}) {
  const code = normalizeDiscountCode(input.code);
  if (!isValidCodeFormat(code)) {
    throw new Error("Code must be 2–24 letters, numbers, or hyphens (e.g. MDH10).");
  }

  const type = input.type === "fixed" ? "fixed" : "percentage";
  const rawValue = Number(input.value);
  if (!Number.isFinite(rawValue)) {
    throw new Error("Enter a valid discount value.");
  }

  const value = Math.round(rawValue);
  if (type === "percentage") {
    if (value < 1 || value > 90) {
      throw new Error("Percentage must be between 1% and 90%.");
    }
  } else if (value < 1 || value > 1000000) {
    throw new Error("Discount amount must be at least Rs 1.");
  }

  const minRaw = input.minOrderAmount;
  const minOrderAmount =
    minRaw === null || minRaw === undefined || String(minRaw).trim() === ""
      ? 0
      : Math.round(Number(minRaw));
  if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
    throw new Error("Minimum order amount must be zero or more.");
  }

  let maxDiscountCap = null;
  if (type === "percentage") {
    const capRaw = input.maxDiscountCap;
    if (capRaw !== null && capRaw !== undefined && String(capRaw).trim() !== "") {
      const cap = Math.round(Number(capRaw));
      if (!Number.isFinite(cap) || cap < 1) {
        throw new Error("Max discount cap must be at least Rs 1.");
      }
      maxDiscountCap = cap;
    }
  }

  const expiresAt = normalizeExpiryDate(input.expiresAt);
  const note = String(input.note ?? "").trim().slice(0, 140);
  const isActive = input.isActive !== false;

  return {
    code,
    type,
    value,
    minOrderAmount,
    maxDiscountCap,
    expiresAt,
    note,
    isActive,
  };
}

export function isDiscountExpired(discount, nowMs = Date.now()) {
  if (!discount?.expiresAt) return false;
  const ts = new Date(discount.expiresAt).getTime();
  return Number.isFinite(ts) && ts < nowMs;
}

export function evaluateDiscount(discount, subtotal, formatMoneyFn = (amount) => `Rs ${amount}`) {
  const safeSubtotal = Math.max(0, Number(subtotal) || 0);
  if (!discount) {
    return { ok: false, reason: "not_found", message: "Invalid discount code.", discountAmount: 0 };
  }
  if (discount.isActive !== true) {
    return {
      ok: false,
      reason: "inactive",
      message: "This discount code is not active right now.",
      discountAmount: 0,
    };
  }
  if (isDiscountExpired(discount)) {
    return {
      ok: false,
      reason: "expired",
      message: "This discount code has expired.",
      discountAmount: 0,
    };
  }

  const minOrder = Math.max(0, Number(discount.minOrderAmount) || 0);
  if (safeSubtotal < minOrder) {
    return {
      ok: false,
      reason: "min_order",
      message: `Minimum order of ${formatMoneyFn(minOrder)} required for this code.`,
      discountAmount: 0,
    };
  }

  let rawDiscount = 0;
  if (discount.type === "percentage") {
    const pct = Math.min(90, Math.max(1, Number(discount.value) || 0));
    rawDiscount = Math.round((safeSubtotal * pct) / 100);
    const cap = Number(discount.maxDiscountCap);
    if (Number.isFinite(cap) && cap > 0) {
      rawDiscount = Math.min(rawDiscount, Math.round(cap));
    }
  } else {
    rawDiscount = Math.round(Math.max(0, Number(discount.value) || 0));
  }

  const discountAmount = Math.min(safeSubtotal, Math.max(0, Number.isFinite(rawDiscount) ? rawDiscount : 0));
  const label =
    discount.type === "percentage" ? `${discount.code} - ${discount.value}%` : `${discount.code}`;

  return {
    ok: true,
    code: discount.code,
    label,
    discountAmount,
    discount,
  };
}
