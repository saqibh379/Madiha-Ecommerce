import crypto from "node:crypto";
import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    name: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => `ord_${crypto.randomUUID()}` },
    customerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, default: "", trim: true },
    address: { type: String, required: true, trim: true },
    notes: { type: String, default: "", trim: true },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountCode: { type: String, default: "", trim: true, uppercase: true },
    discountLabel: { type: String, default: "", trim: true },
    discountAmount: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    channel: { type: String, default: "whatsapp" },
    status: {
      type: String,
      enum: ["whatsapp_pending", "confirmed", "cancelled"],
      default: "whatsapp_pending",
    },
  },
  { timestamps: true, versionKey: false },
);

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema, "orders");
