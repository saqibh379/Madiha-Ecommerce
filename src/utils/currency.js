import { appConfig } from "../config/appConfig";

export function formatPrice(amount, currency = appConfig.currencyCode) {
  const value = Number(amount) || 0;
  const fractionDigits = currency === "PKR" ? 0 : 2;
  const formatted = new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);

  if (currency === appConfig.currencyCode) {
    return `${appConfig.currencySymbol} ${formatted}`;
  }

  try {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(value);
  } catch {
    return `${currency} ${formatted}`;
  }
}
