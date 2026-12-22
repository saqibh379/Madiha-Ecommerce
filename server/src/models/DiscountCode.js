import crypto from "node:crypto";
import mongoose from "mongoose";

const discountCodeSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => `dsc_${crypto.randomUUID()}` },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 24,
      index: true,
    },
    type: { type: String, enum: ["percentage", "fixed"], required: true },
    value: { type: Number, required: true, min: 1 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    maxDiscountCap: { type: Number, default: null, min: 0 },
    expiresAt: { type: Date, default: null },
    note: { type: String, default: "", trim: true, maxlength: 140 },
    isActive: { type: Boolean, default: true, index: true },
    usageCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

export const DiscountCode =
  mongoose.models.DiscountCode ||
  mongoose.model("DiscountCode", discountCodeSchema, "discount_codes");
