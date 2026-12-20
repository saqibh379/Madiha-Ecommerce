import mongoose from "mongoose";

const promotionSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "promo_store" },
    announcementBar: {
      isActive: { type: Boolean, default: false },
      message: { type: String, default: "" },
      ctaLabel: { type: String, default: "" },
      ctaTarget: {
        type: String,
        enum: ["catalog", "category", "product", "featured"],
        default: "catalog",
      },
      ctaCategory: { type: String, default: "" },
      tone: { type: String, enum: ["dark", "brand", "sale", "info"], default: "sale" },
    },
    promoModal: {
      isActive: { type: Boolean, default: false },
      image: { type: String, default: "" },
      eyebrow: { type: String, default: "" },
      headline: { type: String, default: "" },
      description: { type: String, default: "" },
      highlight: { type: String, default: "" },
      ctaLabel: { type: String, default: "" },
      ctaTarget: {
        type: String,
        enum: ["catalog", "category", "product", "featured"],
        default: "featured",
      },
      ctaCategory: { type: String, default: "" },
      ctaProductId: { type: String, default: "" },
      delayMs: { type: Number, default: 1500, min: 0 },
      frequency: {
        type: String,
        enum: ["once_per_session", "always"],
        default: "once_per_session",
      },
    },
    featuredSectionEnabled: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

export const Promotion =
  mongoose.models.Promotion || mongoose.model("Promotion", promotionSchema, "promotions");
