import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { sanitizeStored } from "../utils/security";

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

function readSettings() {
  const raw = localStorage.getItem(appConfig.storageKeys.settings);
  if (!raw) {
    localStorage.setItem(appConfig.storageKeys.settings, JSON.stringify(appConfig.defaultSettings));
    return { ...appConfig.defaultSettings };
  }
  try {
    const parsed = sanitizeStored(JSON.parse(raw));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...appConfig.defaultSettings };
    }
    return { ...appConfig.defaultSettings, ...parsed };
  } catch {
    return { ...appConfig.defaultSettings };
  }
}

function sanitize(input) {
  const storeName = String(input.storeName || "").trim();
  const whatsappNumber = String(input.whatsappNumber || "").replace(/[^\d]/g, "");
  const currency = String(input.currency || "PKR").trim().toUpperCase();
  const deliveryFee = Number(input.deliveryFee);
  const freeDeliveryThreshold = Number(input.freeDeliveryThreshold);

  if (storeName.length < 2) throw new Error("Store name is too short.");
  if (whatsappNumber.length < 8) throw new Error("Enter a WhatsApp number with country code.");
  if (currency.length !== 3 || !/^[A-Z]{3}$/.test(currency)) {
    throw new Error("Currency must be a 3-letter code.");
  }
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) throw new Error("Delivery fee must be zero or more.");
  if (!Number.isFinite(freeDeliveryThreshold) || freeDeliveryThreshold < 0) {
    throw new Error("Free-delivery threshold must be zero or more.");
  }

  return {
    storeName,
    tagline: String(input.tagline || "").trim(),
    announcement: String(input.announcement || "").trim(),
    whatsappNumber,
    currency,
    deliveryFee,
    freeDeliveryThreshold,
  };
}

export async function getSettings() {
  if (appConfig.useRemoteApi) return apiClient.get("/api/settings");
  await wait();
  return readSettings();
}

export async function updateSettings(input) {
  const next = sanitize(input);
  if (appConfig.useRemoteApi) return apiClient.put("/api/settings", next);
  await wait();
  const saved = { ...readSettings(), ...next, updatedAt: new Date().toISOString() };
  localStorage.setItem(appConfig.storageKeys.settings, JSON.stringify(saved));
  return saved;
}

export async function resetSettings() {
  const defaults = { ...appConfig.defaultSettings, updatedAt: new Date().toISOString() };
  if (appConfig.useRemoteApi) return apiClient.put("/api/settings", defaults);
  await wait();
  localStorage.setItem(appConfig.storageKeys.settings, JSON.stringify(defaults));
  return defaults;
}
