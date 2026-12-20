import crypto from "node:crypto";
import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => `prd_${crypto.randomUUID()}` },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    sku: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: ["Apparel", "Accessories", "Footwear", "Beauty", "Home"],
      index: true,
    },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: null, min: 0 },
    stock: { type: Number, required: true, min: 0 },
    images: { type: [String], default: [] },
    imageFit: { type: String, enum: ["cover", "contain"], default: "cover" },
    featured: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false, index: true },
    offerBadge: { type: String, default: "" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

productSchema.index({ name: "text", description: "text", sku: "text" });

export const Product = mongoose.models.Product || mongoose.model("Product", productSchema, "products");
