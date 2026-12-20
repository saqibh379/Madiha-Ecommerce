import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "store" },
    storeName: { type: String, required: true, trim: true },
    tagline: { type: String, default: "", trim: true },
    announcement: { type: String, default: "", trim: true },
    whatsappNumber: { type: String, required: true },
    currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
    deliveryFee: { type: Number, required: true, min: 0 },
    freeDeliveryThreshold: { type: Number, required: true, min: 0 },
  },
  { timestamps: true, versionKey: false },
);

export const Settings = mongoose.models.Settings || mongoose.model("Settings", settingsSchema, "settings");
