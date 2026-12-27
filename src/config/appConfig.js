import { resolveApiConfig } from "./env";
import {
  DEFAULT_DELIVERY_TIME,
  DEFAULT_PRIVACY_POLICY_CONTENT,
  DEFAULT_PRIVACY_POLICY_UPDATED_AT,
  DEFAULT_STORE_ADDRESS,
  DEFAULT_SUPPORT_EMAIL,
  buildDefaultSocialLinks,
} from "../utils/settingsShared";

const env = import.meta.env;
const apiConfig = resolveApiConfig(env);

function text(name, fallback) {
  const value = env[name];
  return value === undefined || value === "" ? fallback : String(value);
}

function flag(name, fallback) {
  const value = env[name];
  if (value === undefined || value === "") return fallback;
  return String(value).toLowerCase() === "true";
}

function num(name, fallback) {
  const value = Number(env[name]);
  return Number.isFinite(value) ? value : fallback;
}

const tones = ["dark", "brand", "sale", "info"];
const frequencies = ["once_per_session", "always"];
const tone = text("VITE_ANNOUNCEMENT_TONE", "brand");
const frequency = text("VITE_PROMO_MODAL_FREQUENCY", "once_per_session");
const prefix = text("VITE_STORAGE_PREFIX", "madiha_v1_");
const storeName = text("VITE_STORE_NAME", "MDHexpress");
const tagline = text("VITE_STORE_TAGLINE", "Modern Essentials, Delivered Fast");
const currencyCode = text("VITE_CURRENCY_CODE", "PKR").toUpperCase();
const defaultWhatsappNumber = text("VITE_WHATSAPP_NUMBER", "923102708660").replace(/\D/g, "");

export const appConfig = {
  appName: storeName,
  shortName: text("VITE_STORE_SHORT_NAME", storeName),
  tagline,
  themeColor: text("VITE_THEME_COLOR", "#0f172a"),
  currencySymbol: text("VITE_CURRENCY_SYMBOL", "Rs"),
  currencyCode,
  lowStockThreshold: Math.max(0, num("VITE_LOW_STOCK_THRESHOLD", 5)),
  whatsappGreeting: text(
    "VITE_WHATSAPP_GREETING",
    "Assalam-o-Alaikum! I would like to place the following order:",
  ),
  adminPassword: text("VITE_ADMIN_PASSWORD", "madiha-admin"),
  seedDefaultProducts: flag("VITE_SEED_DEFAULT_PRODUCTS", true),
  envSeedVersion: text("VITE_ENV_SEED_VERSION", "2"),
  useRemoteApi: apiConfig.useRemoteApi,
  apiBaseUrl: apiConfig.apiBaseUrl,
  isProduction: apiConfig.isProduction,
  vapidPublicKey: text("VITE_VAPID_PUBLIC_KEY", "").trim(),
  heroMode: text("VITE_HERO_MODE", "slides") === "video" ? "video" : "slides",
  heroAutoSlide: flag("VITE_HERO_AUTO_SLIDE", true),
  heroSlideIntervalMs: [3000, 5000, 7000, 10000].includes(num("VITE_HERO_SLIDE_INTERVAL_MS", 5000))
    ? num("VITE_HERO_SLIDE_INTERVAL_MS", 5000)
    : 5000,
  productAutoSlide: flag("VITE_PRODUCT_AUTO_SLIDE", true),
  productSlideIntervalMs: [2500, 3500, 4000, 6000].includes(num("VITE_PRODUCT_SLIDE_INTERVAL_MS", 3500))
    ? num("VITE_PRODUCT_SLIDE_INTERVAL_MS", 3500)
    : 3500,
  categories: ["Apparel", "Accessories", "Footwear", "Beauty", "Home"],
  storageKeys: {
    products: `${prefix}products`,
    settings: `${prefix}settings`,
    cart: `${prefix}cart`,
    orders: `${prefix}orders`,
    adminSession: `${prefix}admin_session`,
    adminToken: `${prefix}admin_token`,
    adminPushSecret: `${prefix}admin_push_secret`,
    appJustUpdated: `${prefix}app_just_updated`,
    pushHistory: `${prefix}push_history`,
    pushPromptDismissed: `${prefix}push_prompt_dismissed`,
    pwaDismissed: `${prefix}pwa_dismissed`,
    promotions: `${prefix}promotions`,
    hero: `${prefix}hero`,
    announcementDismiss: `${prefix}announcement_dismissed`,
    promoSeen: `${prefix}promo_seen`,
    customCategories: `${prefix}custom_categories`,
    customModals: `${prefix}custom_modals`,
    discountCodes: `${prefix}discount_codes`,
    localSyncDismissed: `${prefix}local_sync_dismissed`,
    envSeedVersion: `${prefix}env_seed_version`,
  },
  defaultSettings: {
    storeName,
    tagline,
    announcement: "",
    whatsappNumber: defaultWhatsappNumber,
    currency: currencyCode,
    deliveryFee: Math.max(0, num("VITE_DELIVERY_FEE", 250)),
    freeDeliveryThreshold: Math.max(0, num("VITE_FREE_DELIVERY_THRESHOLD", 8000)),
    deliveryTime: text("VITE_DELIVERY_TIME", DEFAULT_DELIVERY_TIME),
    storeAddress: text("VITE_STORE_ADDRESS", DEFAULT_STORE_ADDRESS),
    supportEmail: text("VITE_SUPPORT_EMAIL", DEFAULT_SUPPORT_EMAIL),
    socialLinks: buildDefaultSocialLinks(defaultWhatsappNumber),
    privacyPolicy: {
      content: DEFAULT_PRIVACY_POLICY_CONTENT,
      updatedAt: DEFAULT_PRIVACY_POLICY_UPDATED_AT,
    },
  },
  promotionSeed: {
    _id: "promo_store",
    announcementBar: {
      isActive: flag("VITE_ANNOUNCEMENT_ACTIVE", true),
      message: text("VITE_ANNOUNCEMENT_TEXT", "Free delivery on orders above Rs 8,000 — Limited Time Offer"),
      ctaLabel: text("VITE_ANNOUNCEMENT_CTA", "Shop Now"),
      ctaTarget: "catalog",
      ctaCategory: "Apparel",
      tone: tones.includes(tone) ? tone : "brand",
    },
    promoModal: {
      isActive: flag("VITE_PROMO_MODAL_ACTIVE", false),
      image: "",
      eyebrow: text("VITE_PROMO_MODAL_BADGE", "Special Offer"),
      headline: text("VITE_PROMO_MODAL_TITLE", "Welcome to MDHexpress"),
      description: text(
        "VITE_PROMO_MODAL_DESC",
        "Explore our latest curated collection and order directly on WhatsApp.",
      ),
      highlight: "",
      ctaLabel: text("VITE_PROMO_MODAL_CTA", "Explore Featured"),
      ctaTarget: "featured",
      ctaCategory: "Apparel",
      ctaProductId: "",
      delayMs: Math.min(20000, Math.max(0, num("VITE_PROMO_MODAL_DELAY_MS", 1500))),
      frequency: frequencies.includes(frequency) ? frequency : "once_per_session",
    },
    featuredSectionEnabled: flag("VITE_FEATURED_SECTION_ACTIVE", true),
    updatedAt: "2026-04-04T09:00:00.000Z",
  },
};
