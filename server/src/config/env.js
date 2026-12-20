import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "..", "..");

dotenv.config({ path: path.join(serverRoot, ".env") });

function text(name, fallback = "") {
  const value = process.env[name];
  return value === undefined || value === "" ? fallback : String(value);
}

function flag(name, fallback = false) {
  const value = process.env[name];
  if (value === undefined || value === "") return fallback;
  return String(value).toLowerCase() === "true";
}

function num(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

const tones = ["dark", "brand", "sale", "info"];
const frequencies = ["once_per_session", "always"];
const tone = text("ANNOUNCEMENT_TONE", "brand");
const frequency = text("PROMO_MODAL_FREQUENCY", "once_per_session");
const heroInterval = num("HERO_SLIDE_INTERVAL_MS", 5000);
const productInterval = num("PRODUCT_SLIDE_INTERVAL_MS", 3500);

export const env = {
  port: num("PORT", 5000),
  mongoUri: text("MONGODB_URI", ""),
  jwtSecret: text("JWT_SECRET", ""),
  jwtExpiresIn: text("JWT_EXPIRES_IN", "12h"),
  adminPassword: text("ADMIN_PASSWORD", "madiha-admin"),
  trustProxy: flag("TRUST_PROXY", false),
  corsOrigins: text(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  seedDefaultProducts: flag("SEED_DEFAULT_PRODUCTS", true),
  categories: ["Apparel", "Accessories", "Footwear", "Beauty", "Home"],
  defaults: {
    storeName: text("STORE_NAME", "MDHexpress"),
    tagline: text("STORE_TAGLINE", "Modern Essentials, Delivered Fast"),
    announcement: "",
    whatsappNumber: text("WHATSAPP_NUMBER", "923102708660").replace(/\D/g, ""),
    currency: text("CURRENCY_CODE", "PKR").toUpperCase(),
    deliveryFee: Math.max(0, num("DELIVERY_FEE", 250)),
    freeDeliveryThreshold: Math.max(0, num("FREE_DELIVERY_THRESHOLD", 8000)),
  },
  promotionSeed: {
    _id: "promo_store",
    announcementBar: {
      isActive: flag("ANNOUNCEMENT_ACTIVE", true),
      message: text("ANNOUNCEMENT_TEXT", "Free delivery on orders above Rs 8,000 — Limited Time Offer"),
      ctaLabel: text("ANNOUNCEMENT_CTA", "Shop Now"),
      ctaTarget: "catalog",
      ctaCategory: "Apparel",
      tone: tones.includes(tone) ? tone : "brand",
    },
    promoModal: {
      isActive: flag("PROMO_MODAL_ACTIVE", false),
      image: "",
      eyebrow: text("PROMO_MODAL_BADGE", "Special Offer"),
      headline: text("PROMO_MODAL_TITLE", "Welcome to MDHexpress"),
      description: text(
        "PROMO_MODAL_DESC",
        "Explore our latest curated collection and order directly on WhatsApp.",
      ),
      highlight: "",
      ctaLabel: text("PROMO_MODAL_CTA", "Explore Featured"),
      ctaTarget: "featured",
      ctaCategory: "Apparel",
      ctaProductId: "",
      delayMs: Math.min(20000, Math.max(0, num("PROMO_MODAL_DELAY_MS", 1500))),
      frequency: frequencies.includes(frequency) ? frequency : "once_per_session",
    },
    featuredSectionEnabled: flag("FEATURED_SECTION_ACTIVE", true),
  },
  heroSeed: {
    mode: text("HERO_MODE", "slides") === "video" ? "video" : "slides",
    autoSlide: flag("HERO_AUTO_SLIDE", true),
    slideIntervalMs: [3000, 5000, 7000, 10000].includes(heroInterval) ? heroInterval : 5000,
    productAutoSlide: flag("PRODUCT_AUTO_SLIDE", true),
    productSlideIntervalMs: [2500, 3500, 4000, 6000].includes(productInterval) ? productInterval : 3500,
  },
};
