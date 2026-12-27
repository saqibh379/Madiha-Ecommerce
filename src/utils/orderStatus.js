export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "processing",
  "dispatched",
  "delivered",
  "no_response",
  "cancelled",
];

export const ORDER_STATUS_META = {
  new: { label: "New", tone: "clay", selectClass: "border-clay/40 bg-clay/10 text-clay" },
  confirmed: { label: "Confirmed", tone: "moss", selectClass: "border-moss/35 bg-moss/10 text-moss-deep" },
  processing: { label: "Processing", tone: "warning", selectClass: "border-[#d8b885] bg-[#f8efd9] text-[#7a4b12]" },
  dispatched: { label: "Dispatched", tone: "neutral", selectClass: "border-line bg-sand text-ink" },
  delivered: { label: "Delivered", tone: "moss", selectClass: "border-moss/45 bg-moss text-foam" },
  no_response: { label: "No Response", tone: "line", selectClass: "border-line bg-foam text-muted" },
  cancelled: { label: "Cancelled", tone: "line", selectClass: "border-clay/30 bg-foam text-clay" },
};

export function normalizeOrderStatus(status) {
  const raw = String(status || "").trim().toLowerCase();
  if (raw === "whatsapp_pending" || !raw) return "new";
  return ORDER_STATUSES.includes(raw) ? raw : "new";
}

export function normalizeOrderRecord(raw) {
  const record = raw && typeof raw === "object" ? raw : {};
  const customerObj = record.customer && typeof record.customer === "object" ? record.customer : {};
  const customer = {
    name: String(customerObj.name ?? record.customerName ?? "").trim(),
    phone: String(customerObj.phone ?? record.phone ?? "").trim(),
    city: String(customerObj.city ?? record.city ?? "").trim(),
    address: String(customerObj.address ?? record.address ?? "").trim(),
    notes: String(customerObj.notes ?? record.notes ?? "").trim(),
  };

  const items = Array.isArray(record.items)
    ? record.items.map((item) => {
        const title = String(item?.title ?? item?.name ?? "Item").trim();
        const quantity = Math.max(1, Math.floor(Number(item?.quantity ?? item?.qty ?? 1) || 1));
        const price = Math.max(0, Number(item?.price) || 0);
        return {
          productId: String(item?.productId || ""),
          title,
          name: title,
          quantity,
          qty: quantity,
          price,
          image: String(item?.image || ""),
        };
      })
    : [];

  const subtotal = Math.max(0, Number(record.subtotal) || 0);
  const discountAmount = Math.max(0, Number(record.discountAmount) || 0);
  const deliveryFee = Math.max(0, Number(record.deliveryFee) || 0);
  const total = Math.max(0, Number(record.total ?? subtotal - discountAmount + deliveryFee) || 0);
  const id = String(record._id || "");
  const fallbackNumber = id ? `MDH-${id.replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase()}` : "MDH-NEW";

  return {
    _id: id,
    orderNumber: String(record.orderNumber || fallbackNumber).trim(),
    customer,
    customerName: customer.name,
    phone: customer.phone,
    city: customer.city,
    address: customer.address,
    notes: customer.notes,
    items,
    subtotal,
    discountCode: String(record.discountCode || "").trim().toUpperCase(),
    discountLabel: String(record.discountLabel || "").trim(),
    discountAmount,
    deliveryFee,
    total,
    currency: String(record.currency || "PKR").toUpperCase(),
    status: normalizeOrderStatus(record.status),
    adminNote: String(record.adminNote || "").trim(),
    source: String(record.source || record.channel || "whatsapp"),
    createdAt: record.createdAt || new Date().toISOString(),
    updatedAt: record.updatedAt || record.createdAt || new Date().toISOString(),
  };
}

export function computeStatusCounts(orders = []) {
  const counts = {
    all: 0,
    new: 0,
    confirmed: 0,
    processing: 0,
    dispatched: 0,
    delivered: 0,
    no_response: 0,
    cancelled: 0,
  };
  for (const order of orders) {
    const status = normalizeOrderStatus(order?.status);
    counts.all += 1;
    counts[status] = (counts[status] || 0) + 1;
  }
  return counts;
}

export function formatPhoneForWhatsApp(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("03")) return `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) return `92${digits}`;
  return digits;
}
