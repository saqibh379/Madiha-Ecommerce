import crypto from "node:crypto";
import mongoose from "mongoose";

export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "processing",
  "dispatched",
  "delivered",
  "no_response",
  "cancelled",
];

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, trim: true },
    title: { type: String, default: "", trim: true, maxlength: 140 },
    name: { type: String, default: "", trim: true, maxlength: 140 },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, default: 1, min: 1 },
    qty: { type: Number, default: 1, min: 1 },
    image: { type: String, default: "" },
  },
  { _id: false },
);

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, default: "", trim: true, maxlength: 100 },
    phone: { type: String, default: "", trim: true, maxlength: 32 },
    city: { type: String, default: "", trim: true, maxlength: 80 },
    address: { type: String, default: "", trim: true, maxlength: 300 },
    notes: { type: String, default: "", trim: true, maxlength: 400 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    _id: { type: String, default: () => `ord_${crypto.randomUUID()}` },
    orderNumber: { type: String, default: "", trim: true, index: true },
    customer: { type: customerSchema, default: () => ({}) },
    // Legacy flat fields mirrored for backwards compatibility with earlier records
    customerName: { type: String, default: "", trim: true, maxlength: 100 },
    phone: { type: String, default: "", trim: true, maxlength: 32 },
    city: { type: String, default: "", trim: true, maxlength: 80 },
    address: { type: String, default: "", trim: true, maxlength: 300 },
    notes: { type: String, default: "", trim: true, maxlength: 400 },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountCode: { type: String, default: "", trim: true, uppercase: true, maxlength: 24 },
    discountLabel: { type: String, default: "", trim: true, maxlength: 60 },
    discountAmount: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, maxlength: 8 },
    source: { type: String, default: "whatsapp" },
    channel: { type: String, default: "whatsapp" },
    status: {
      type: String,
      enum: [...ORDER_STATUSES, "whatsapp_pending"],
      default: "new",
      index: true,
    },
    adminNote: { type: String, default: "", trim: true, maxlength: 500 },
  },
  { timestamps: true, versionKey: false },
);

orderSchema.index({ createdAt: -1 });

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema, "orders");
