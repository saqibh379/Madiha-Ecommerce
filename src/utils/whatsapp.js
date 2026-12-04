import { appConfig } from "../config/appConfig";
import { formatPrice } from "./currency";

export function buildOrderMessage({
  storeName,
  customer,
  items,
  subtotal,
  deliveryFee,
  total,
  currency,
}) {
  const lines = [
    appConfig.whatsappGreeting,
    "",
    `${storeName} order`,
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

  lines.push(
    "",
    `Subtotal: ${formatPrice(subtotal, currency)}`,
    `Delivery: ${deliveryFee === 0 ? "Free" : formatPrice(deliveryFee, currency)}`,
    `Total: ${formatPrice(total, currency)}`,
  );

  return lines.join("\n");
}

export function buildWhatsAppUrl(phone, message) {
  const digits = String(phone || "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
