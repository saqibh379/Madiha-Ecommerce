import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { sanitizeStored } from "../utils/security";
import { safeProductImageUrl, safeProductImageUrlLenient } from "../utils/mediaUrl";

const wait = (ms = 100) => new Promise((resolve) => setTimeout(resolve, ms));

export const MODAL_TARGETS = ["home", "catalog", "featured", "category", "product", "promo_code"];

function makeId() {
  return `mdl_${crypto.randomUUID()}`;
}

function buildSeedModals() {
  const legacy = appConfig.promotionSeed?.promoModal;
  if (!legacy) return [];
  const now = appConfig.promotionSeed?.updatedAt || new Date().toISOString();
  return [
    {
      _id: "mdl_welcome_seed",
      internalName: "Welcome Offer",
      eyebrow: legacy.eyebrow || "Special Offer",
      headline: legacy.headline || `Welcome to ${appConfig.appName}`,
      body: legacy.description || "Explore our latest arrivals and order directly on WhatsApp.",
      image: safeProductImageUrlLenient(legacy.image || ""),
      ctaLabel: legacy.ctaLabel || "Explore Featured",
      ctaTarget: MODAL_TARGETS.includes(legacy.ctaTarget) ? legacy.ctaTarget : "featured",
      ctaCategory: legacy.ctaCategory || "Apparel",
      ctaProductId: legacy.ctaProductId || "",
      promoCode: "",
      delayMs: Math.min(15000, Math.max(0, Number(legacy.delayMs) || 600)),
      isActive: Boolean(legacy.isActive),
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function sanitizeModalRecord(item, { lenient = false } = {}) {
  const source = sanitizeStored(item);
  const record = source && typeof source === "object" && !Array.isArray(source) ? source : {};
  const internalName = String(record.internalName || "").trim().slice(0, 80);
  const headline = String(record.headline || "").trim().slice(0, 140);
  const eyebrow = String(record.eyebrow || "").trim().slice(0, 48);
  const body = String(record.body || record.description || "").trim().slice(0, 500);
  const ctaLabel = String(record.ctaLabel || "").trim().slice(0, 40);
  const ctaTarget = MODAL_TARGETS.includes(record.ctaTarget) ? record.ctaTarget : "catalog";
  const ctaCategory = String(record.ctaCategory || "").trim().slice(0, 40);
  const ctaProductId = String(record.ctaProductId || "").trim().slice(0, 80);
  const promoCode = String(record.promoCode || "").trim().toUpperCase().slice(0, 24);
  const delayMs = Math.min(15000, Math.max(0, Number(record.delayMs) || 0));
  const isActive = Boolean(record.isActive);

  if (!lenient && internalName.length < 2) {
    throw new Error("Give this modal a short internal name.");
  }
  if (!lenient && headline.length < 2) {
    throw new Error("Add a headline for the modal.");
  }
  if (!lenient && ctaTarget === "promo_code" && promoCode.length < 2) {
    throw new Error("Enter a promo code for this button action.");
  }

  let image = "";
  if (lenient) {
    image = safeProductImageUrlLenient(record.image || "");
  } else {
    image = safeProductImageUrl(record.image || "");
  }

  return {
    _id: String(record._id || makeId()),
    internalName: internalName || "Untitled Modal",
    eyebrow,
    headline: headline || "Special Offer",
    body,
    image,
    ctaLabel,
    ctaTarget,
    ctaCategory,
    ctaProductId,
    promoCode,
    delayMs,
    isActive,
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
}

function normalizeSingleActive(list) {
  let seenActive = false;
  return list.map((modal) => {
    const clean = sanitizeModalRecord(modal, { lenient: true });
    if (clean.isActive) {
      if (seenActive) return { ...clean, isActive: false };
      seenActive = true;
    }
    return clean;
  });
}

function readLocal() {
  const raw = localStorage.getItem(appConfig.storageKeys.customModals);
  if (!raw) {
    const seed = buildSeedModals();
    localStorage.setItem(appConfig.storageKeys.customModals, JSON.stringify(seed));
    return seed;
  }
  try {
    const parsed = sanitizeStored(JSON.parse(raw));
    if (!Array.isArray(parsed)) return buildSeedModals();
    return normalizeSingleActive(parsed);
  } catch {
    return buildSeedModals();
  }
}

function writeLocal(list) {
  try {
    localStorage.setItem(appConfig.storageKeys.customModals, JSON.stringify(list));
  } catch {
    throw new Error("Browser storage is full. Use an image link or remove older uploaded photos.");
  }
}

function sortModals(list) {
  return [...list].sort((a, b) => {
    if (Boolean(b.isActive) !== Boolean(a.isActive)) return b.isActive ? 1 : -1;
    return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
  });
}

export async function getModals() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.get("/api/modals");
    const list = Array.isArray(data) ? data : data.modals || [];
    return sortModals(normalizeSingleActive(list));
  }
  await wait(60);
  return sortModals(readLocal());
}

export async function createModal(input) {
  const clean = sanitizeModalRecord(input, { lenient: false });
  if (appConfig.useRemoteApi) {
    const { _id, createdAt, updatedAt, ...payload } = clean;
    const res = await apiClient.post("/api/modals", payload);
    return {
      modal: sanitizeModalRecord(res.modal || res, { lenient: true }),
      deactivatedNames: Array.isArray(res.deactivatedNames) ? res.deactivatedNames : [],
    };
  }
  await wait(80);
  const now = new Date().toISOString();
  let list = readLocal();
  const deactivatedNames = [];
  if (clean.isActive) {
    list = list.map((item) => {
      if (item.isActive) {
        deactivatedNames.push(item.internalName);
        return { ...item, isActive: false, updatedAt: now };
      }
      return item;
    });
  }
  const created = { ...clean, _id: makeId(), createdAt: now, updatedAt: now };
  list.unshift(created);
  writeLocal(list);
  return { modal: created, deactivatedNames };
}

export async function updateModal(id, input) {
  const clean = sanitizeModalRecord({ ...input, _id: id }, { lenient: false });
  if (appConfig.useRemoteApi) {
    const { _id, createdAt, updatedAt, ...payload } = clean;
    const res = await apiClient.put(`/api/modals/${id}`, payload);
    return {
      modal: sanitizeModalRecord(res.modal || res, { lenient: true }),
      deactivatedNames: Array.isArray(res.deactivatedNames) ? res.deactivatedNames : [],
    };
  }
  await wait(80);
  const now = new Date().toISOString();
  let list = readLocal();
  const index = list.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("Modal not found.");

  const deactivatedNames = [];
  if (clean.isActive) {
    list = list.map((item) => {
      if (item._id !== id && item.isActive) {
        deactivatedNames.push(item.internalName);
        return { ...item, isActive: false, updatedAt: now };
      }
      return item;
    });
  }
  const updated = {
    ...list[index],
    ...clean,
    _id: id,
    updatedAt: now,
  };
  list[index] = updated;
  writeLocal(list);
  return { modal: updated, deactivatedNames };
}

export async function setModalActive(id, isActive) {
  const shouldActivate = Boolean(isActive);
  if (appConfig.useRemoteApi) {
    const res = await apiClient.patch(`/api/modals/${id}/activate`, { isActive: shouldActivate });
    return {
      modal: sanitizeModalRecord(res.modal || res, { lenient: true }),
      deactivatedNames: Array.isArray(res.deactivatedNames) ? res.deactivatedNames : [],
    };
  }
  await wait(60);
  const now = new Date().toISOString();
  let list = readLocal();
  const index = list.findIndex((item) => item._id === id);
  if (index === -1) throw new Error("Modal not found.");

  const deactivatedNames = [];
  if (shouldActivate) {
    list = list.map((item) => {
      if (item._id !== id && item.isActive) {
        deactivatedNames.push(item.internalName);
        return { ...item, isActive: false, updatedAt: now };
      }
      return item;
    });
  }
  const updated = {
    ...list[index],
    isActive: shouldActivate,
    updatedAt: now,
  };
  list[index] = updated;
  writeLocal(list);
  return { modal: updated, deactivatedNames };
}

export async function deleteModal(id) {
  if (appConfig.useRemoteApi) {
    return apiClient.delete(`/api/modals/${id}`);
  }
  await wait(60);
  const list = readLocal();
  const next = list.filter((item) => item._id !== id);
  writeLocal(next);
  return { ok: true };
}
