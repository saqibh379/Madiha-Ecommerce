import { appConfig } from "../config/appConfig";
import { formatPrice } from "./currency";

export function buildOrderMessage({
  storeName,
  orderNumber = "",
  customer,
  items,
  subtotal,
  discountCode = "",
  discountLabel = "",
  discountAmount = 0,
  deliveryFee,
  total,
  currency,
}) {
  const lines = [
    appConfig.whatsappGreeting,
    "",
    `${storeName} order${orderNumber ? ` (${orderNumber})` : ""}`,
    "",
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}`,
    `City: ${customer.city}`,
    `Address: ${customer.address}`,
  ];

  if (customer.notes) lines.push(`Note: ${customer.notes}`);

  lines.push("", "Items:");
  items.forEach((item, index) => {
    const lineTotal = formatPrice(item.price * item.qty, currency);
    lines.push(`${index + 1}. ${item.name} x ${item.qty} — ${lineTotal}`);
  });

  const cleanDiscount = Math.max(0, Number(discountAmount) || 0);
  const summaryLines = ["", `Subtotal: ${formatPrice(subtotal, currency)}`];
  if (discountCode && cleanDiscount > 0) {
    const label = discountLabel || discountCode;
    summaryLines.push(`Discount (${label}): -${formatPrice(cleanDiscount, currency)}`);
  }
  summaryLines.push(
    `Delivery: ${deliveryFee === 0 ? "Free" : formatPrice(deliveryFee, currency)}`,
    `${cleanDiscount > 0 ? "Final Total" : "Total"}: ${formatPrice(Math.max(0, Number(total) || 0), currency)}`,
  );

  lines.push(...summaryLines);

  return lines.join("\n");
}

export function buildWhatsAppUrl(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
