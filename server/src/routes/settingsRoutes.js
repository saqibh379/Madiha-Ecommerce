import { Router } from "express";
import { Settings } from "../models/Settings.js";
import { buildDefaultSettings } from "../seed/seedData.js";

function sanitizeSettings(input) {
  const storeName = String(input?.storeName || "").trim();
  const whatsappNumber = String(input?.whatsappNumber || "").replace(/[^\d]/g, "");
  const currency = String(input?.currency || "PKR").trim().toUpperCase();
  const deliveryFee = Number(input?.deliveryFee);
  const freeDeliveryThreshold = Number(input?.freeDeliveryThreshold);

  if (storeName.length < 2) {
    const err = new Error("Store name is too short.");
    err.status = 400;
    throw err;
  }
  if (whatsappNumber.length < 8) {
    const err = new Error("Enter a WhatsApp number with country code.");
    err.status = 400;
    throw err;
  }
  if (currency.length !== 3 || !/^[A-Z]{3}$/.test(currency)) {
    const err = new Error("Currency must be a 3-letter code.");
    err.status = 400;
    throw err;
  }
  if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
    const err = new Error("Delivery fee must be zero or more.");
    err.status = 400;
    throw err;
  }
  if (!Number.isFinite(freeDeliveryThreshold) || freeDeliveryThreshold < 0) {
    const err = new Error("Free-delivery threshold must be zero or more.");
    err.status = 400;
    throw err;
  }

  return {
    storeName,
    tagline: String(input?.tagline || "").trim(),
    announcement: String(input?.announcement || "").trim(),
    whatsappNumber,
    currency,
    deliveryFee,
    freeDeliveryThreshold,
  };
}

export function createSettingsRouter({ config, requireAdmin }) {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      let doc = await Settings.findById("store").lean();
      if (!doc) {
        const created = await Settings.create(buildDefaultSettings(config));
        doc = created.toJSON();
      }
      res.json(doc);
    } catch (error) {
      next(error);
    }
  });

  router.put("/", requireAdmin, async (req, res, next) => {
    try {
      const nextData = sanitizeSettings(req.body);
      const updated = await Settings.findByIdAndUpdate(
        "store",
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
