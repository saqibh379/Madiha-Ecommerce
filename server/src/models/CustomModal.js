import crypto from "node:crypto";
import mongoose from "mongoose";

const customModalSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => `mdl_${crypto.randomUUID()}` },
    internalName: { type: String, required: true, trim: true, maxlength: 80 },
    eyebrow: { type: String, default: "", trim: true, maxlength: 48 },
    headline: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, default: "", trim: true, maxlength: 500 },
    image: { type: String, default: "" },
    ctaLabel: { type: String, default: "", trim: true, maxlength: 40 },
    ctaTarget: {
      type: String,
      enum: ["home", "catalog", "featured", "category", "product", "promo_code"],
      default: "catalog",
    },
    ctaCategory: { type: String, default: "", trim: true, maxlength: 40 },
    ctaProductId: { type: String, default: "", trim: true, maxlength: 80 },
    promoCode: { type: String, default: "", trim: true, uppercase: true, maxlength: 24 },
    delayMs: { type: Number, default: 600, min: 0, max: 15000 },
    isActive: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, versionKey: false },
);

export const CustomModal =
  mongoose.models.CustomModal || mongoose.model("CustomModal", customModalSchema, "custom_modals");
