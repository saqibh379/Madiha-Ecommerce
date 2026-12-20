import crypto from "node:crypto";
import { Router } from "express";
import { Product } from "../models/Product.js";
import { seedProducts } from "../seed/seedData.js";
import { safeProductImageUrl, slugify } from "../utils/validators.js";

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function uniqueSlug(name, currentId) {
  const base = slugify(name) || "piece";
  let slug = base;
  let n = 2;
  while (await Product.exists({ slug, ...(currentId ? { _id: { $ne: currentId } } : {}) })) {
    slug = `${base}-${n}`;
    n += 1;
  }
  return slug;
}

function validateProductInput(input, categories) {
  const name = String(input?.name || "").trim();
  const category = String(input?.category || "").trim();
  const price = Number(input?.price);
  const stock = Number(input?.stock);
  const description = String(input?.description || "").trim();
  const rawImage = Array.isArray(input?.images) ? input.images[0] : input?.image;
  const validatedImage = safeProductImageUrl(rawImage);
  const imageFit = input?.imageFit === "contain" ? "contain" : "cover";

  if (name.length < 2) throw httpError(400, "Give the piece a name.");
  if (!categories.includes(category)) throw httpError(400, "Choose a valid category.");
  if (!Number.isFinite(price) || price < 0) throw httpError(400, "Price must be zero or more.");
  if (!Number.isInteger(stock) || stock < 0) throw httpError(400, "Stock must be a whole number.");
  if (description.length < 8) throw httpError(400, "Add a short description.");

  const compareRaw = input?.compareAtPrice;
  const compareAtPrice =
    compareRaw === null || compareRaw === undefined || compareRaw === ""
      ? null
      : Number(compareRaw);
  if (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice < 0)) {
    throw httpError(400, "Compare-at price must be a number.");
  }

  const isFeatured = Boolean(input?.isFeatured ?? input?.featured);
  return {
    name,
    category,
    price,
    stock,
    description,
    compareAtPrice,
    sku: String(input?.sku || "").trim(),
    images: validatedImage ? [validatedImage] : [],
    imageFit,
    isFeatured,
    featured: isFeatured,
    offerBadge: String(input?.offerBadge || "").trim().slice(0, 32),
    active: input?.active !== false,
  };
}

export function createProductRouter({ config, requireAdmin }) {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      const products = await Product.find().sort({ createdAt: -1 }).lean();
      res.json(products);
    } catch (error) {
      next(error);
    }
  });

  router.get("/:id", async (req, res, next) => {
    try {
      const product = await Product.findById(req.params.id).lean();
      if (!product) return res.status(404).json({ message: "This piece is no longer in the catalog." });
      return res.json(product);
    } catch (error) {
      return next(error);
    }
  });

  router.post("/reset", requireAdmin, async (_req, res, next) => {
    try {
      await Product.deleteMany({});
      await Product.insertMany(seedProducts);
      const products = await Product.find().sort({ createdAt: -1 }).lean();
      res.json(products);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", requireAdmin, async (req, res, next) => {
    try {
      const nextData = validateProductInput(req.body, config.categories);
      const slug = await uniqueSlug(nextData.name);
      const sku = nextData.sku || `MAD-${Date.now().toString().slice(-6)}`;
      const created = await Product.create({
        _id: `prd_${crypto.randomUUID()}`,
        ...nextData,
        slug,
        sku,
      });
      res.status(201).json(created.toJSON());
    } catch (error) {
      next(error);
    }
  });

  router.put("/:id", requireAdmin, async (req, res, next) => {
    try {
      const existing = await Product.findById(req.params.id);
      if (!existing) return res.status(404).json({ message: "This piece is no longer in the catalog." });

      const nextData = validateProductInput(req.body, config.categories);
      const slug = await uniqueSlug(nextData.name, req.params.id);
      Object.assign(existing, nextData, {
        slug,
        sku: nextData.sku || existing.sku,
      });
      await existing.save();
      return res.json(existing.toJSON());
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:id/stock", requireAdmin, async (req, res, next) => {
    try {
      const stock = Number(req.body?.stock);
      const price = Number(req.body?.price);
      if (!Number.isInteger(stock) || stock < 0) {
        return res.status(400).json({ message: "Stock must be a whole number." });
      }
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ message: "Price must be zero or more." });
      }
      const updated = await Product.findByIdAndUpdate(
        req.params.id,
        { $set: { stock, price } },
        { new: true, runValidators: true },
      ).lean();
      if (!updated) return res.status(404).json({ message: "This piece is no longer in the catalog." });
      return res.json(updated);
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/:id/featured", requireAdmin, async (req, res, next) => {
    try {
      const isFeatured = Boolean(req.body?.isFeatured);
      const updated = await Product.findByIdAndUpdate(
        req.params.id,
        { $set: { isFeatured, featured: isFeatured } },
        { new: true },
      ).lean();
      if (!updated) return res.status(404).json({ message: "This piece is no longer in the catalog." });
      return res.json(updated);
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/:id", requireAdmin, async (req, res, next) => {
    try {
      const deleted = await Product.findByIdAndDelete(req.params.id).lean();
      if (!deleted) return res.status(404).json({ message: "This piece is no longer in the catalog." });
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
