import crypto from "node:crypto";
import { Router } from "express";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { Settings } from "../models/Settings.js";
import { DiscountCode } from "../models/DiscountCode.js";
import { evaluateDiscount, normalizeDiscountCode } from "../utils/discount.js";

async function rollbackStock(decremented) {
  for (const entry of decremented) {
    await Product.updateOne({ _id: entry.productId }, { $inc: { stock: entry.qty } }).catch(() => {});
  }
}

export function createOrderRouter({ config, requireAdmin }) {
  const router = Router();

  router.get("/", requireAdmin, async (_req, res, next) => {
    try {
      const orders = await Order.find().sort({ createdAt: -1 }).limit(200).lean();
      res.json(orders);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (req, res, next) => {
    const decremented = [];
    try {
      const customerName = String(req.body?.customerName || "").trim();
      const phone = String(req.body?.phone || "").trim();
      const phoneDigits = phone.replace(/\D/g, "");
      const city = String(req.body?.city || "").trim();
      const address = String(req.body?.address || "").trim();
      const notes = String(req.body?.notes || "").trim();
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

      if (customerName.length < 2) return res.status(400).json({ message: "Customer name is required." });
      if (phoneDigits.length < 7 || phoneDigits.length > 15) {
        return res.status(400).json({ message: "Enter a valid phone number with at least 7 digits." });
      }
      if (address.length < 6) return res.status(400).json({ message: "Add a delivery address." });
      if (!rawItems.length) return res.status(400).json({ message: "Add a piece before placing the order." });

      const normalizedItems = rawItems.map((item) => ({
        productId: String(item?.productId || "").trim(),
        qty: Math.floor(Number(item?.qty)),
      }));
      if (normalizedItems.some((item) => !item.productId || !Number.isInteger(item.qty) || item.qty < 1)) {
        return res.status(400).json({ message: "Invalid order items." });
      }

      const verifiedItems = [];
      for (const line of normalizedItems) {
        const updated = await Product.findOneAndUpdate(
          { _id: line.productId, active: { $ne: false }, stock: { $gte: line.qty } },
          { $inc: { stock: -line.qty } },
          { new: true },
        ).lean();

        if (!updated) {
          await rollbackStock(decremented);
          const existing = await Product.findById(line.productId).lean();
          if (!existing || existing.active === false) {
            return res.status(409).json({ message: "One of the selected pieces is no longer available." });
          }
          return res.status(409).json({
            message: `Only ${existing.stock} left for ${existing.name}. Update your bag and try again.`,
          });
        }

        decremented.push({ productId: line.productId, qty: line.qty });
        verifiedItems.push({
          productId: updated._id,
          name: updated.name,
          qty: line.qty,
          price: updated.price,
        });
      }

      const store = (await Settings.findById("store").lean()) || config.defaults;
      const subtotal = verifiedItems.reduce((sum, item) => sum + item.price * item.qty, 0);

      let discountCode = "";
      let discountLabel = "";
      let discountAmount = 0;
      const rawDiscountCode = normalizeDiscountCode(req.body?.discountCode);
      if (rawDiscountCode) {
        const discountDoc = await DiscountCode.findOne({ code: rawDiscountCode }).lean();
        const evaluation = evaluateDiscount(
          discountDoc,
          subtotal,
          (amount) => `Rs ${amount.toLocaleString("en-PK")}`,
        );
        if (!evaluation.ok) {
          await rollbackStock(decremented);
          return res.status(400).json({ message: evaluation.message });
        }
        discountCode = evaluation.code;
        discountLabel = evaluation.label;
        discountAmount = evaluation.discountAmount;
      }

      const threshold = Number(store.freeDeliveryThreshold) || 0;
      const baseFee = Number(store.deliveryFee) || 0;
      const deliveryFee = threshold > 0 && subtotal >= threshold ? 0 : baseFee;
      const total = Math.max(0, subtotal - discountAmount + deliveryFee);

      const created = await Order.create({
        _id: `ord_${crypto.randomUUID()}`,
        customerName,
        phone,
        city,
        address,
        notes,
        items: verifiedItems,
        subtotal,
        discountCode,
        discountLabel,
        discountAmount,
        deliveryFee,
        total,
        currency: store.currency || config.defaults.currency,
        channel: "whatsapp",
        status: "whatsapp_pending",
      });

      if (discountCode) {
        await DiscountCode.updateOne({ code: discountCode }, { $inc: { usageCount: 1 } }).catch(() => {});
      }

      return res.status(201).json(created.toJSON());
    } catch (error) {
      await rollbackStock(decremented);
      return next(error);
    }
  });

  return router;
}
