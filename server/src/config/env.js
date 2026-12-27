import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  DEFAULT_DELIVERY_TIME,
  DEFAULT_PRIVACY_POLICY_CONTENT,
  DEFAULT_PRIVACY_POLICY_UPDATED_AT,
  DEFAULT_STORE_ADDRESS,
  DEFAULT_SUPPORT_EMAIL,
  buildDefaultSocialLinks,
} from "../../../src/utils/settingsShared.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "..", "..");

// Load server/.env locally if present; on Vercel, process.env is already populated.
dotenv.config({ path: path.join(serverRoot, ".env") });

function text(name, fallback = "") {
  const value = process.env[name];
  return value === undefined || value === "" ? fallback : String(value);
}

function firstText(names, fallback = "") {
  for (const name of names) {
    const value = process.env[name];
    if (value !== undefined && String(value).trim() !== "") return String(value);
  }
  return fallback;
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

function firstNum(names, fallback) {
  for (const name of names) {
    const value = process.env[name];
    if (value !== undefined && String(value).trim() !== "") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

export function resolveEffectiveJwtSecret(envSource = process.env) {
  const explicit = String(envSource.JWT_SECRET || "").trim();
  if (explicit.length >= 16) return explicit;
  const pushSecret = String(envSource.ADMIN_PUSH_SECRET || "").trim();
  if (pushSecret.length >= 16) {
    return crypto
      .createHmac("sha256", pushSecret)
      .update("mdhexpress-admin-jwt-v1")
      .digest("hex");
  }
  return "";
}

const tones = ["dark", "brand", "sale", "info"];
const frequencies = ["once_per_session", "always"];
const tone = firstText(["ANNOUNCEMENT_TONE", "VITE_ANNOUNCEMENT_TONE"], "brand");
const frequency = firstText(["PROMO_MODAL_FREQUENCY", "VITE_PROMO_MODAL_FREQUENCY"], "once_per_session");
const heroInterval = firstNum(["HERO_SLIDE_INTERVAL_MS", "VITE_HERO_SLIDE_INTERVAL_MS"], 5000);
const productInterval = firstNum(["PRODUCT_SLIDE_INTERVAL_MS", "VITE_PRODUCT_SLIDE_INTERVAL_MS"], 3500);

function collectVercelOrigins() {
  const origins = [];
  for (const key of ["VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"]) {
    const host = String(process.env[key] || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (host) origins.push(`https://${host}`);
  }
  return origins;
}

const configuredCors = text(
  "CORS_ORIGINS",
  "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const defaultWhatsappNumber = firstText(
  ["WHATSAPP_NUMBER", "VITE_WHATSAPP_NUMBER"],
  "923102708660",
).replace(/\D/g, "");

export const env = {
  port: num("PORT", 5000),
  mongoUri: text("MONGODB_URI", ""),
  jwtSecret: resolveEffectiveJwtSecret(process.env),
  jwtExpiresIn: text("JWT_EXPIRES_IN", "12h"),
  adminPassword: firstText(["ADMIN_PASSWORD", "VITE_ADMIN_PASSWORD"], "madiha-admin"),
  trustProxy: flag("TRUST_PROXY", Boolean(process.env.VERCEL)),
  corsOrigins: Array.from(new Set([...configuredCors, ...collectVercelOrigins()])),
  seedDefaultProducts: flag("SEED_DEFAULT_PRODUCTS", flag("VITE_SEED_DEFAULT_PRODUCTS", true)),
  categories: ["Apparel", "Accessories", "Footwear", "Beauty", "Home"],
  defaults: {
    storeName: firstText(["STORE_NAME", "VITE_STORE_NAME"], "MDHexpress"),
    tagline: firstText(["STORE_TAGLINE", "VITE_STORE_TAGLINE"], "Modern Essentials, Delivered Fast"),
    announcement: "",
    whatsappNumber: defaultWhatsappNumber,
    currency: firstText(["CURRENCY_CODE", "VITE_CURRENCY_CODE"], "PKR").toUpperCase(),
    deliveryFee: Math.max(0, firstNum(["DELIVERY_FEE", "VITE_DELIVERY_FEE"], 250)),
    freeDeliveryThreshold: Math.max(
      0,
      firstNum(["FREE_DELIVERY_THRESHOLD", "VITE_FREE_DELIVERY_THRESHOLD"], 8000),
    ),
    deliveryTime: firstText(["DELIVERY_TIME", "VITE_DELIVERY_TIME"], DEFAULT_DELIVERY_TIME),
    storeAddress: firstText(["STORE_ADDRESS", "VITE_STORE_ADDRESS"], DEFAULT_STORE_ADDRESS),
    supportEmail: firstText(["SUPPORT_EMAIL", "VITE_SUPPORT_EMAIL"], DEFAULT_SUPPORT_EMAIL),
    socialLinks: buildDefaultSocialLinks(defaultWhatsappNumber),
    privacyPolicy: {
      content: DEFAULT_PRIVACY_POLICY_CONTENT,
      updatedAt: new Date(DEFAULT_PRIVACY_POLICY_UPDATED_AT),
    },
  },
  promotionSeed: {
    _id: "promo_store",
    announcementBar: {
      isActive: flag("ANNOUNCEMENT_ACTIVE", flag("VITE_ANNOUNCEMENT_ACTIVE", true)),
      message: firstText(
        ["ANNOUNCEMENT_TEXT", "VITE_ANNOUNCEMENT_TEXT"],
        "Free delivery on orders above Rs 8,000 — Limited Time Offer",
      ),
      ctaLabel: firstText(["ANNOUNCEMENT_CTA", "VITE_ANNOUNCEMENT_CTA"], "Shop Now"),
      ctaTarget: "catalog",
      ctaCategory: "Apparel",
      tone: tones.includes(tone) ? tone : "brand",
    },
    promoModal: {
      isActive: flag("PROMO_MODAL_ACTIVE", flag("VITE_PROMO_MODAL_ACTIVE", false)),
      image: "",
      eyebrow: firstText(["PROMO_MODAL_BADGE", "VITE_PROMO_MODAL_BADGE"], "Special Offer"),
      headline: firstText(["PROMO_MODAL_TITLE", "VITE_PROMO_MODAL_TITLE"], "Welcome to MDHexpress"),
      description: firstText(
        ["PROMO_MODAL_DESC", "VITE_PROMO_MODAL_DESC"],
        "Explore our latest curated collection and order directly on WhatsApp.",
      ),
      highlight: "",
      ctaLabel: firstText(["PROMO_MODAL_CTA", "VITE_PROMO_MODAL_CTA"], "Explore Featured"),
      ctaTarget: "featured",
      ctaCategory: "Apparel",
      ctaProductId: "",
      delayMs: Math.min(
        20000,
        Math.max(0, firstNum(["PROMO_MODAL_DELAY_MS", "VITE_PROMO_MODAL_DELAY_MS"], 1500)),
      ),
      frequency: frequencies.includes(frequency) ? frequency : "once_per_session",
    },
    featuredSectionEnabled: flag(
      "FEATURED_SECTION_ACTIVE",
      flag("VITE_FEATURED_SECTION_ACTIVE", true),
    ),
  },
  heroSeed: {
    mode: firstText(["HERO_MODE", "VITE_HERO_MODE"], "slides") === "video" ? "video" : "slides",
    autoSlide: flag("HERO_AUTO_SLIDE", flag("VITE_HERO_AUTO_SLIDE", true)),
    slideIntervalMs: [3000, 5000, 7000, 10000].includes(heroInterval) ? heroInterval : 5000,
    productAutoSlide: flag("PRODUCT_AUTO_SLIDE", flag("VITE_PRODUCT_AUTO_SLIDE", true)),
    productSlideIntervalMs: [2500, 3500, 4000, 6000].includes(productInterval) ? productInterval : 3500,
  },
};
