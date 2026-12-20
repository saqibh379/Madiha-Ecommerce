import { Router } from "express";
import { Promotion } from "../models/Promotion.js";
import { buildDefaultPromotions } from "../seed/seedData.js";
import { safeMediaUrl } from "../utils/validators.js";

const TONES = ["dark", "brand", "sale", "info"];
const CTA_TARGETS = ["catalog", "category", "product", "featured"];
const FREQUENCIES = ["once_per_session", "always"];

function sanitizePromotion(input, seed) {
  const bar = { ...seed.announcementBar, ...(input?.announcementBar || {}) };
  const modal = { ...seed.promoModal, ...(input?.promoModal || {}) };
  const message = String(bar.message || "").trim();

  if (bar.isActive && message.length < 3) {
    const err = new Error("The announcement needs a short message.");
    err.status = 400;
    throw err;
  }
  if (modal.isActive && String(modal.headline || "").trim().length < 3) {
    const err = new Error("The popup needs a headline.");
    err.status = 400;
    throw err;
  }

  let modalImage = "";
  try {
    modalImage = safeMediaUrl(modal.image);
  } catch (error) {
    error.status = 400;
    throw error;
  }

  return {
    announcementBar: {
      isActive: Boolean(bar.isActive),
      message,
      ctaLabel: String(bar.ctaLabel || "").trim(),
      ctaTarget: CTA_TARGETS.includes(bar.ctaTarget) ? bar.ctaTarget : "catalog",
      ctaCategory: String(bar.ctaCategory || "").trim(),
      tone: TONES.includes(bar.tone) ? bar.tone : "sale",
    },
    promoModal: {
      isActive: Boolean(modal.isActive),
      image: modalImage,
      eyebrow: String(modal.eyebrow || "").trim(),
      headline: String(modal.headline || "").trim(),
      description: String(modal.description || "").trim(),
      highlight: String(modal.highlight || "").trim(),
      ctaLabel: String(modal.ctaLabel || "").trim(),
      ctaTarget: CTA_TARGETS.includes(modal.ctaTarget) ? modal.ctaTarget : "featured",
      ctaCategory: String(modal.ctaCategory || "").trim(),
      ctaProductId: String(modal.ctaProductId || "").trim(),
      delayMs: Math.min(20000, Math.max(0, Number(modal.delayMs) || 0)),
      frequency: FREQUENCIES.includes(modal.frequency) ? modal.frequency : "once_per_session",
    },
    featuredSectionEnabled: input?.featuredSectionEnabled !== false,
  };
}

export function createPromotionRouter({ config, requireAdmin }) {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      let doc = await Promotion.findById("promo_store").lean();
      if (!doc) {
        const created = await Promotion.create(buildDefaultPromotions(config));
        doc = created.toJSON();
      }
      res.json(doc);
    } catch (error) {
      next(error);
    }
  });

  router.put("/", requireAdmin, async (req, res, next) => {
    try {
      const nextData = sanitizePromotion(req.body, config.promotionSeed);
      const updated = await Promotion.findByIdAndUpdate(
        "promo_store",
        { $set: nextData },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      ).lean();
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
