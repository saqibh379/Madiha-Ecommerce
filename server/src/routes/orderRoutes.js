import crypto from "node:crypto";
import mongoose from "mongoose";
import { Router } from "express";
import { ORDER_STATUSES, Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { Settings } from "../models/Settings.js";
import { DiscountCode } from "../models/DiscountCode.js";
import { evaluateDiscount, normalizeDiscountCode } from "../utils/discount.js";

const ORDER_ID_PATTERN = /^(ord_[0-9a-f-]+|[0-9a-f]{24})$/i;
const MAX_BULK_IDS = 200;

export function isValidOrderId(id) {
  return typeof id === "string" && id.length >= 6 && id.length <= 64 && ORDER_ID_PATTERN.test(id);
}

export function normalizeServerOrderStatus(status) {
  const raw = String(status || "").trim().toLowerCase();
  if (raw === "whatsapp_pending" || !raw) return "new";
  return ORDER_STATUSES.includes(raw) ? raw : "new";
}

export function normalizeServerOrder(doc) {
  const record = doc && typeof doc === "object" ? doc : {};
  const customerObj = record.customer && typeof record.customer === "object" ? record.customer : {};
  const customer = {
    name: String(customerObj.name ?? record.customerName ?? "").trim(),
    phone: String(customerObj.phone ?? record.phone ?? "").trim(),
    city: String(customerObj.city ?? record.city ?? "").trim(),
    address: String(customerObj.address ?? record.address ?? "").trim(),
    notes: String(customerObj.notes ?? record.notes ?? "").trim(),
  };

  const items = Array.isArray(record.items)
    ? record.items.map((item) => {
        const title = String(item?.title ?? item?.name ?? "Item").trim();
        const quantity = Math.max(1, Math.floor(Number(item?.quantity ?? item?.qty ?? 1) || 1));
        const price = Math.max(0, Number(item?.price) || 0);
        return {
          productId: String(item?.productId || ""),
          title,
          name: title,
          quantity,
          qty: quantity,
          price,
          image: String(item?.image || ""),
        };
      })
    : [];

  const id = String(record._id || "");
  const fallbackNumber = id ? `MDH-${id.replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase()}` : "MDH-NEW";

  return {
    _id: id,
    orderNumber: String(record.orderNumber || fallbackNumber).trim(),
    customer,
    customerName: customer.name,
    phone: customer.phone,
    city: customer.city,
    address: customer.address,
    notes: customer.notes,
    items,
    subtotal: Math.max(0, Number(record.subtotal) || 0),
    discountCode: String(record.discountCode || "").trim().toUpperCase(),
    discountLabel: String(record.discountLabel || "").trim(),
    discountAmount: Math.max(0, Number(record.discountAmount) || 0),
    deliveryFee: Math.max(0, Number(record.deliveryFee) || 0),
    total: Math.max(0, Number(record.total) || 0),
    currency: String(record.currency || "PKR").toUpperCase(),
    status: normalizeServerOrderStatus(record.status),
    adminNote: String(record.adminNote || "").trim(),
    source: String(record.source || record.channel || "whatsapp"),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function buildStatusCounts(orders) {
  const counts = {
    all: 0,
    new: 0,
    confirmed: 0,
    processing: 0,
    dispatched: 0,
    delivered: 0,
    no_response: 0,
    cancelled: 0,
  };
  for (const order of orders) {
    counts.all += 1;
    counts[order.status] = (counts[order.status] || 0) + 1;
  }
  return counts;
}

async function nextOrderNumber() {
  try {
    const db = mongoose.connection?.db;
    if (!db) throw new Error("No DB handle");
    const result = await db.collection("system_meta").findOneAndUpdate(
      { _id: "order_counter" },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" },
    );
    const seq = Number(result?.seq ?? result?.value?.seq) || 1;
    return `MDH-${1000 + seq}`;
  } catch {
    return `MDH-${crypto.randomInt(100000, 999999)}`;
  }
}

async function rollbackStock(decremented) {
  for (const entry of decremented) {
    await Product.updateOne({ _id: entry.productId }, { $inc: { stock: entry.qty } }).catch(() => {});
  }
}

function validateBulkIds(rawIds) {
  if (!Array.isArray(rawIds) || rawIds.length === 0 || rawIds.length > MAX_BULK_IDS) {
    return null;
  }
  const unique = [];
  const seen = new Set();
  for (const entry of rawIds) {
    const id = String(entry || "").trim();
    if (!isValidOrderId(id)) return null;
    if (!seen.has(id)) {
      seen.add(id);
      unique.push(id);
    }
  }
  return unique.length > 0 ? unique : null;
}

export function createOrderRouter({ config, requireAdmin }) {
  const router = Router();

  router.get("/", requireAdmin, async (req, res, next) => {
    try {
      const rawOrders = await Order.find().sort({ createdAt: -1 }).limit(500).lean();
      const allNormalized = rawOrders.map(normalizeServerOrder);
      const counts = buildStatusCounts(allNormalized);

      const statusParam = String(req.query?.status || "").trim().toLowerCase();
      const searchParam = String(req.query?.search || "").trim().slice(0, 100).toLowerCase();

      let filtered = allNormalized;
      if (statusParam && statusParam !== "all" && ORDER_STATUSES.includes(statusParam)) {
        filtered = filtered.filter((order) => order.status === statusParam);
      }
      if (searchParam) {
        filtered = filtered.filter((order) => {
          const itemTitles = order.items.map((item) => item.title).join(" ");
          const haystack = `${order.orderNumber} ${order.customer.name} ${order.customer.phone} ${order.customer.city} ${order.customer.address} ${itemTitles}`.toLowerCase();
          return haystack.includes(searchParam);
        });
      }

      return res.json({
        orders: filtered,
        counts,
        total: allNormalized.length,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/", async (req, res, next) => {
    const decremented = [];
    try {
      const customerInput =
        req.body?.customer && typeof req.body.customer === "object" ? req.body.customer : {};
      const customerName = String(customerInput.name ?? req.body?.customerName ?? "")
        .trim()
        .slice(0, 100);
      const phone = String(customerInput.phone ?? req.body?.phone ?? "")
        .trim()
        .slice(0, 32);
      const phoneDigits = phone.replace(/\D/g, "");
      const city = String(customerInput.city ?? req.body?.city ?? "")
        .trim()
        .slice(0, 80);
      const address = String(customerInput.address ?? req.body?.address ?? "")
        .trim()
        .slice(0, 300);
      const notes = String(customerInput.notes ?? req.body?.notes ?? "")
        .trim()
        .slice(0, 400);
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

      if (customerName.length < 2) {
        return res.status(400).json({ message: "Customer name is required." });
      }
      if (phoneDigits.length < 7 || phoneDigits.length > 15 || /[^\d+\s()-]/.test(phone)) {
        return res.status(400).json({ message: "Enter a valid phone number with at least 7 digits." });
      }
      if (city.length < 2) {
        return res.status(400).json({ message: "Add your delivery city." });
      }
      if (address.length < 6) {
        return res.status(400).json({ message: "Add a delivery address." });
      }
      if (rawItems.length === 0 || rawItems.length > 50) {
        return res.status(400).json({ message: "Add a piece before placing the order." });
      }

      const normalizedItems = rawItems.map((item) => ({
        productId: String(item?.productId || "").trim(),
        qty: Math.floor(Number(item?.quantity ?? item?.qty)),
      }));
      if (
        normalizedItems.some(
          (item) => !item.productId || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 999,
        )
      ) {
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
        const cover = Array.isArray(updated.images) && updated.images[0] ? String(updated.images[0]) : "";
        verifiedItems.push({
          productId: updated._id,
          title: updated.name,
          name: updated.name,
          quantity: line.qty,
          qty: line.qty,
          price: updated.price,
          image: cover.length <= 450000 ? cover : "",
        });
      }

      const store = (await Settings.findById("store").lean()) || config.defaults;
      const subtotal = verifiedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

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
      const orderNumber = await nextOrderNumber();

      const created = await Order.create({
        _id: `ord_${crypto.randomUUID()}`,
        orderNumber,
        customer: {
          name: customerName,
          phone,
          city,
          address,
          notes,
        },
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
        source: "whatsapp",
        channel: "whatsapp",
        status: "new",
        adminNote: "",
      });

      if (discountCode) {
        await DiscountCode.updateOne({ code: discountCode }, { $inc: { usageCount: 1 } }).catch(() => {});
      }

      return res.status(201).json(normalizeServerOrder(created.toJSON()));
    } catch (error) {
      await rollbackStock(decremented);
      return next(error);
    }
  });

  // Register bulk endpoints BEFORE /:id routes so Express matches them cleanly.
  router.patch("/bulk-status", requireAdmin, async (req, res, next) => {
    try {
      const ids = validateBulkIds(req.body?.ids);
      const status = String(req.body?.status || "").trim().toLowerCase();
      if (!ids) {
        return res.status(400).json({ message: "Select at least one valid cart to update." });
      }
      if (!ORDER_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Choose a valid cart status." });
      }
      const result = await Order.updateMany(
        { _id: { $in: ids } },
        { $set: { status } },
      );
      return res.json({
        ok: true,
        status,
        matchedCount: result?.matchedCount ?? 0,
        updatedCount: result?.modifiedCount ?? result?.matchedCount ?? 0,
        ids,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/bulk-delete", requireAdmin, async (req, res, next) => {
    try {
      const ids = validateBulkIds(req.body?.ids);
      if (!ids) {
        return res.status(400).json({ message: "Select at least one valid cart to delete." });
      }
      const result = await Order.deleteMany({ _id: { $in: ids } });
      return res.json({
        ok: true,
        deletedCount: result?.deletedCount ?? 0,
        ids,
      });
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:id", requireAdmin, async (req, res, next) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!isValidOrderId(id)) {
        return res.status(400).json({ message: "Invalid cart id." });
      }
      const update = {};
      if (req.body?.status !== undefined) {
        const status = String(req.body.status || "").trim().toLowerCase();
        if (!ORDER_STATUSES.includes(status)) {
          return res.status(400).json({ message: "Choose a valid cart status." });
        }
        update.status = status;
      }
      if (req.body?.adminNote !== undefined) {
        update.adminNote = String(req.body.adminNote || "").trim().slice(0, 500);
      }
      if (Object.keys(update).length === 0) {
        return res.status(400).json({ message: "Provide a status or admin note to update." });
      }
      const updated = await Order.findByIdAndUpdate(
        id,
        { $set: update },
        { new: true, runValidators: true },
      ).lean();
      if (!updated) {
        return res.status(404).json({ message: "Cart submission not found." });
      }
      return res.json(normalizeServerOrder(updated));
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAdmin, async (req, res, next) => {
    try {
      const id = String(req.params.id || "").trim();
      if (!isValidOrderId(id)) {
        return res.status(400).json({ message: "Invalid cart id." });
      }
      const deleted = await Order.findByIdAndDelete(id).lean();
      if (!deleted) {
        return res.status(404).json({ message: "Cart submission not found." });
      }
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
