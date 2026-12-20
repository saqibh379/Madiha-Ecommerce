import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { sanitizeStored } from "../utils/security";
import { safeMediaUrl } from "../utils/mediaUrl";

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

export const TONES = ["dark", "brand", "sale", "info"];
export const CTA_TARGETS = ["catalog", "category", "product", "featured"];
export const FREQUENCIES = ["once_per_session", "always"];

export const seedPromotions = appConfig.promotionSeed;

function sanitize(input, { touch = false, lenient = false } = {}) {
  const cleanInput = sanitizeStored(input);
  const source = {
    ...seedPromotions,
    ...(cleanInput && typeof cleanInput === "object" && !Array.isArray(cleanInput) ? cleanInput : {}),
  };
  const bar = { ...seedPromotions.announcementBar, ...(source.announcementBar || {}) };
  const modal = { ...seedPromotions.promoModal, ...(source.promoModal || {}) };
  const tone = TONES.includes(bar.tone) ? bar.tone : "sale";
  const ctaTarget = CTA_TARGETS.includes(bar.ctaTarget) ? bar.ctaTarget : "catalog";
  const modalTarget = CTA_TARGETS.includes(modal.ctaTarget) ? modal.ctaTarget : "featured";
  const frequency = FREQUENCIES.includes(modal.frequency) ? modal.frequency : "once_per_session";
  const delayMs = Math.min(20000, Math.max(0, Number(modal.delayMs) || 0));
  const message = String(bar.message || "").trim();

  if (bar.isActive && message.length < 3) {
    throw new Error("The announcement needs a short message.");
  }
  if (modal.isActive && String(modal.headline || "").trim().length < 3) {
    throw new Error("The popup needs a headline.");
  }

  let modalImage = "";
  try {
    modalImage = safeMediaUrl(modal.image);
  } catch (error) {
    if (!lenient) throw error;
    modalImage = "";
  }

  return {
    _id: "promo_store",
    announcementBar: {
      isActive: Boolean(bar.isActive),
      message,
      ctaLabel: String(bar.ctaLabel || "").trim(),
      ctaTarget,
      ctaCategory: String(bar.ctaCategory || "").trim(),
      tone,
    },
    promoModal: {
      isActive: Boolean(modal.isActive),
      image: modalImage,
      eyebrow: String(modal.eyebrow || "").trim(),
      headline: String(modal.headline || "").trim(),
      description: String(modal.description || "").trim(),
      highlight: String(modal.highlight || "").trim(),
      ctaLabel: String(modal.ctaLabel || "").trim(),
      ctaTarget: modalTarget,
      ctaCategory: String(modal.ctaCategory || "").trim(),
      ctaProductId: String(modal.ctaProductId || "").trim(),
      delayMs,
      frequency,
    },
    featuredSectionEnabled: source.featuredSectionEnabled !== false,
    updatedAt: touch ? new Date().toISOString() : source.updatedAt || seedPromotions.updatedAt,
  };
}

function readLocal() {
  const raw = localStorage.getItem(appConfig.storageKeys.promotions);
  if (!raw) {
    localStorage.setItem(appConfig.storageKeys.promotions, JSON.stringify(seedPromotions));
    return { ...seedPromotions };
  }
  try {
    return sanitize(JSON.parse(raw), { lenient: true });
  } catch {
    return { ...seedPromotions };
  }
}

export async function getPromotions() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.get("/api/promotions");
    return sanitize(data, { lenient: true });
  }
  await wait();
  return readLocal();
}

export async function updatePromotions(input) {
  const next = sanitize(input, { touch: true, lenient: false });
  if (appConfig.useRemoteApi) return sanitize(await apiClient.put("/api/promotions", next));
  await wait();
  localStorage.setItem(appConfig.storageKeys.promotions, JSON.stringify(next));
  return next;
}
