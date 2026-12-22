import crypto from "node:crypto";
import { Router } from "express";
import { DiscountCode } from "../models/DiscountCode.js";
import {
  evaluateDiscount,
  normalizeDiscountCode,
  validateDiscountInput,
} from "../utils/discount.js";

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export function createDiscountRouter({ requireAdmin }) {
  const router = Router();

  router.get("/", requireAdmin, async (_req, res, next) => {
    try {
      const codes = await DiscountCode.find().sort({ createdAt: -1 }).lean();
      res.json(codes);
    } catch (error) {
      next(error);
    }
  });

  router.post("/validate", async (req, res, next) => {
    try {
      const code = normalizeDiscountCode(req.body?.code);
      const subtotal = Number(req.body?.subtotal);
      if (!code) {
        return res.status(400).json({ ok: false, reason: "empty", message: "Enter a discount code." });
      }
      const doc = await DiscountCode.findOne({ code }).lean();
      const result = evaluateDiscount(doc, subtotal, (amount) => `Rs ${amount.toLocaleString("en-PK")}`);
      if (!result.ok) {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", requireAdmin, async (req, res, next) => {
    try {
      let data;
      try {
        data = validateDiscountInput(req.body);
      } catch (err) {
        throw httpError(400, err.message);
      }
      const duplicate = await DiscountCode.exists({ code: data.code });
      if (duplicate) {
        return res.status(409).json({ message: "A discount code with that name already exists." });
      }
      const created = await DiscountCode.create({
        _id: `dsc_${crypto.randomUUID()}`,
        ...data,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      });
      return res.status(201).json(created.toJSON());
    } catch (error) {
      return next(error);
    }
  });

  router.put("/:id", requireAdmin, async (req, res, next) => {
    try {
      const existing = await DiscountCode.findById(req.params.id);
      if (!existing) return res.status(404).json({ message: "Discount code not found." });

      let data;
      try {
        data = validateDiscountInput(req.body);
      } catch (err) {
        throw httpError(400, err.message);
      }
      if (data.code !== existing.code) {
        const duplicate = await DiscountCode.exists({ code: data.code, _id: { $ne: req.params.id } });
        if (duplicate) {
          return res.status(409).json({ message: "A discount code with that name already exists." });
        }
      }
      Object.assign(existing, data, {
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      });
      await existing.save();
      return res.json(existing.toJSON());
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:id/toggle", requireAdmin, async (req, res, next) => {
    try {
      const isActive = Boolean(req.body?.isActive);
      const updated = await DiscountCode.findByIdAndUpdate(
        req.params.id,
        { $set: { isActive } },
        { new: true },
      ).lean();
      if (!updated) return res.status(404).json({ message: "Discount code not found." });
      return res.json(updated);
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAdmin, async (req, res, next) => {
    try {
      const deleted = await DiscountCode.findByIdAndDelete(req.params.id).lean();
      if (!deleted) return res.status(404).json({ message: "Discount code not found." });
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
