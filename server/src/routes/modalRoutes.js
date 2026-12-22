import crypto from "node:crypto";
import { Router } from "express";
import { CustomModal } from "../models/CustomModal.js";
import { safeProductImageUrl } from "../utils/validators.js";

const MODAL_TARGETS = ["home", "catalog", "featured", "category", "product", "promo_code"];

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function validateModalInput(input = {}) {
  const internalName = String(input.internalName || "").trim().slice(0, 80);
  const headline = String(input.headline || "").trim().slice(0, 140);
  const eyebrow = String(input.eyebrow || "").trim().slice(0, 48);
  const body = String(input.body || input.description || "").trim().slice(0, 500);
  const ctaLabel = String(input.ctaLabel || "").trim().slice(0, 40);
  const ctaTarget = MODAL_TARGETS.includes(input.ctaTarget) ? input.ctaTarget : "catalog";
  const ctaCategory = String(input.ctaCategory || "").trim().slice(0, 40);
  const ctaProductId = String(input.ctaProductId || "").trim().slice(0, 80);
  const promoCode = String(input.promoCode || "").trim().toUpperCase().slice(0, 24);
  const delayMs = Math.min(15000, Math.max(0, Number(input.delayMs) || 0));
  const isActive = Boolean(input.isActive);

  if (internalName.length < 2) {
    throw httpError(400, "Give this modal a short internal name.");
  }
  if (headline.length < 2) {
    throw httpError(400, "Add a headline for the modal.");
  }
  if (ctaTarget === "promo_code" && promoCode.length < 2) {
    throw httpError(400, "Enter a promo code for this button action.");
  }

  let image = "";
  try {
    image = safeProductImageUrl(input.image || "");
  } catch (error) {
    throw httpError(400, error.message || "Invalid modal banner image.");
  }

  return {
    internalName,
    eyebrow,
    headline,
    body,
    image,
    ctaLabel,
    ctaTarget,
    ctaCategory,
    ctaProductId,
    promoCode,
    delayMs,
    isActive,
  };
}

async function deactivateOthers(excludeId = null) {
  const filter = excludeId ? { isActive: true, _id: { $ne: excludeId } } : { isActive: true };
  const others = await CustomModal.find(filter, { _id: 1, internalName: 1 }).lean();
  if (others.length > 0) {
    await CustomModal.updateMany(filter, { $set: { isActive: false } });
  }
  return others.map((entry) => entry.internalName);
}

export function createModalRouter({ requireAdmin }) {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      const modals = await CustomModal.find().sort({ isActive: -1, updatedAt: -1 }).lean();
      let seenActive = false;
      const normalized = modals.map((modal) => {
        if (modal.isActive) {
          if (seenActive) return { ...modal, isActive: false };
          seenActive = true;
        }
        return modal;
      });
      res.json(normalized);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", requireAdmin, async (req, res, next) => {
    try {
      const nextData = validateModalInput(req.body);
      let deactivatedNames = [];
      if (nextData.isActive) {
        deactivatedNames = await deactivateOthers();
      }
      const created = await CustomModal.create({
        _id: `mdl_${crypto.randomUUID()}`,
        ...nextData,
      });
      res.status(201).json({ modal: created.toJSON(), deactivatedNames });
    } catch (error) {
      next(error);
    }
  });

  router.put("/:id", requireAdmin, async (req, res, next) => {
    try {
      const existing = await CustomModal.findById(req.params.id);
      if (!existing) return res.status(404).json({ message: "Modal not found." });

      const nextData = validateModalInput(req.body);
      let deactivatedNames = [];
      if (nextData.isActive) {
        deactivatedNames = await deactivateOthers(req.params.id);
      }
      Object.assign(existing, nextData);
      await existing.save();
      return res.json({ modal: existing.toJSON(), deactivatedNames });
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:id/activate", requireAdmin, async (req, res, next) => {
    try {
      const existing = await CustomModal.findById(req.params.id);
      if (!existing) return res.status(404).json({ message: "Modal not found." });

      const shouldActivate = req.body?.isActive !== false;
      let deactivatedNames = [];
      if (shouldActivate) {
        deactivatedNames = await deactivateOthers(req.params.id);
      }
      existing.isActive = shouldActivate;
      await existing.save();
      return res.json({ modal: existing.toJSON(), deactivatedNames });
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAdmin, async (req, res, next) => {
    try {
      const deleted = await CustomModal.findByIdAndDelete(req.params.id).lean();
      if (!deleted) return res.status(404).json({ message: "Modal not found." });
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
