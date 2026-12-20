import mongoose from "mongoose";

const heroSlideSchema = new mongoose.Schema(
  {
    id: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    mediaType: { type: String, enum: ["image", "video"], default: "image" },
    mediaUrl: { type: String, default: "" },
    posterUrl: { type: String, default: "" },
    eyebrow: { type: String, default: "" },
    title: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    primaryCtaLabel: { type: String, default: "" },
    primaryCtaTarget: { type: String, enum: ["catalog", "category", "product"], default: "catalog" },
    primaryCtaCategory: { type: String, default: "" },
    secondaryCtaLabel: { type: String, default: "" },
    secondaryCtaCategory: { type: String, default: "" },
    linkedProductId: { type: String, default: "" },
  },
  { _id: false },
);

const heroSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "hero_store" },
    mode: { type: String, enum: ["slides", "video"], default: "slides" },
    autoSlide: { type: Boolean, default: true },
    slideIntervalMs: { type: Number, enum: [3000, 5000, 7000, 10000], default: 5000 },
    video: { type: heroSlideSchema, default: () => ({}) },
    slides: { type: [heroSlideSchema], default: [] },
    productSlider: {
      autoSlide: { type: Boolean, default: true },
      intervalMs: { type: Number, enum: [2500, 3500, 4000, 6000], default: 3500 },
      source: { type: String, enum: ["featured", "all"], default: "featured" },
    },
  },
  { timestamps: true, versionKey: false },
);

export const Hero = mongoose.models.Hero || mongoose.model("Hero", heroSchema, "hero");
