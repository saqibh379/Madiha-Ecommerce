import mongoose from "mongoose";
import { SOCIAL_PLATFORMS } from "../../../src/utils/settingsShared.js";

const socialLinkSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 64 },
    platform: { type: String, required: true, enum: SOCIAL_PLATFORMS },
    label: { type: String, required: true, trim: true, maxlength: 60 },
    url: { type: String, default: "", trim: true, maxlength: 500 },
    enabled: { type: Boolean, default: false },
  },
  { _id: false },
);

const privacyPolicySchema = new mongoose.Schema(
  {
    content: { type: String, default: "", maxlength: 15000 },
    updatedAt: { type: Date, default: null },
  },
  { _id: false },
);

const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "store" },
    storeName: { type: String, required: true, trim: true, maxlength: 120 },
    tagline: { type: String, default: "", trim: true, maxlength: 200 },
    announcement: { type: String, default: "", trim: true, maxlength: 240 },
    whatsappNumber: { type: String, required: true },
    currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
    deliveryFee: { type: Number, required: true, min: 0 },
    freeDeliveryThreshold: { type: Number, required: true, min: 0 },
    deliveryTime: { type: String, default: "", trim: true, maxlength: 160 },
    storeAddress: { type: String, default: "", trim: true, maxlength: 300 },
    supportEmail: { type: String, default: "", trim: true, maxlength: 160 },
    socialLinks: { type: [socialLinkSchema], default: [] },
    privacyPolicy: { type: privacyPolicySchema, default: () => ({}) },
  },
  { timestamps: true, versionKey: false },
);

export const Settings = mongoose.models.Settings || mongoose.model("Settings", settingsSchema, "settings");
