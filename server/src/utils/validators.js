import { sanitizeBody } from "./security.js";

const MAX_URL_LENGTH = 2000;
const MAX_PRODUCT_DATA_URL_LENGTH = 450000;
const ALLOWED_DATA_IMAGE_PREFIXES = [
  "data:image/jpeg;base64,",
  "data:image/png;base64,",
  "data:image/webp;base64,",
];

export const HERO_INTERVALS = [3000, 5000, 7000, 10000];
export const PRODUCT_INTERVALS = [2500, 3500, 4000, 6000];
export const HERO_MODES = ["slides", "video"];
export const CTA_TARGETS = ["catalog", "category", "product"];
export const PRODUCT_SOURCES = ["featured", "all"];
export const MEDIA_TYPES = ["image", "video"];

function isBase64Payload(payload) {
  if (typeof payload !== "string" || payload.length < 16) return false;
  for (let index = 0; index < payload.length; index += 1) {
    const code = payload.charCodeAt(index);
    const upper = code >= 65 && code <= 90;
    const lower = code >= 97 && code <= 122;
    const digit = code >= 48 && code <= 57;
    const extra = code === 43 || code === 47 || code === 61;
    if (!upper && !lower && !digit && !extra) return false;
  }
  return true;
}

export function safeMediaUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.length > MAX_URL_LENGTH) {
    throw new Error("That media URL is too long.");
  }

  if (raw.startsWith("/") && !raw.startsWith("//")) {
    const probe = raw.slice(0, 48).toLowerCase();
    if (
      raw.includes("\\") ||
      raw.includes(" ") ||
      raw.includes("\n") ||
      raw.includes("\t") ||
      probe.includes("javascript:") ||
      probe.includes("data:")
    ) {
      throw new Error("That media URL is not allowed.");
    }
    return raw;
  }

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter an https URL or a path that starts with /.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https media URLs are allowed.");
  }
  if (url.username || url.password) {
    throw new Error("Media URLs cannot include a username or password.");
  }
  return url.href;
}

export function safeProductImageUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  if (raw.slice(0, 5).toLowerCase() === "data:") {
    if (raw.length > MAX_PRODUCT_DATA_URL_LENGTH) {
      throw new Error("That uploaded image is too large. Choose a smaller photo or use an image link.");
    }
    const lowerHead = raw.slice(0, 32).toLowerCase();
    const matchedPrefix = ALLOWED_DATA_IMAGE_PREFIXES.find((prefix) => lowerHead.startsWith(prefix));
    if (!matchedPrefix) {
      throw new Error("Only JPG, PNG, and WebP uploaded images are allowed.");
    }
    const payload = raw.slice(matchedPrefix.length);
    if (!isBase64Payload(payload)) {
      throw new Error("That uploaded image data is not valid.");
    }
    return `${matchedPrefix}${payload}`;
  }

  return safeMediaUrl(raw);
}

export function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function clip(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function pick(list, value, fallback) {
  const number = Number(value);
  return list.includes(number) ? number : fallback;
}

function readUrl(value, lenient) {
  try {
    return safeMediaUrl(value);
  } catch (error) {
    if (lenient) return "";
    throw error;
  }
}

export function sanitizeSlide(input, index, lenient = false) {
  const source = sanitizeBody(input) || {};
  const mediaType = MEDIA_TYPES.includes(source.mediaType) ? source.mediaType : "image";
  const primaryCtaTarget = CTA_TARGETS.includes(source.primaryCtaTarget) ? source.primaryCtaTarget : "catalog";
  const slide = {
    id: clip(source.id, 80) || `slide_${index + 1}`,
    isActive: source.isActive !== false,
    order: Number.isFinite(Number(source.order)) ? Number(source.order) : index,
    mediaType,
    mediaUrl: readUrl(source.mediaUrl, lenient),
    posterUrl: readUrl(source.posterUrl, lenient),
    eyebrow: clip(source.eyebrow, 48),
    title: clip(source.title, 140),
    subtitle: clip(source.subtitle, 320),
    primaryCtaLabel: clip(source.primaryCtaLabel, 40),
    primaryCtaTarget,
    primaryCtaCategory: clip(source.primaryCtaCategory, 40),
    secondaryCtaLabel: clip(source.secondaryCtaLabel, 40),
    secondaryCtaCategory: clip(source.secondaryCtaCategory, 40),
    linkedProductId: clip(source.linkedProductId, 80),
  };

  if (!lenient && slide.isActive && !slide.mediaUrl) {
    throw new Error("Add a media URL or mark the slide inactive.");
  }
  if (!lenient && slide.primaryCtaTarget === "product" && !slide.linkedProductId) {
    throw new Error("Choose a product for the primary button.");
  }
  if (!lenient && slide.primaryCtaTarget === "category" && !slide.primaryCtaCategory) {
    throw new Error("Choose a category for the primary button.");
  }
  return slide;
}

export function sanitizeHeroConfig(
  input,
  { lenient = false, fallbackInterval = 5000, fallbackProductInterval = 3500 } = {},
) {
  const source = sanitizeBody(input) || {};
  const mode = HERO_MODES.includes(source.mode) ? source.mode : "slides";
  const slides = (Array.isArray(source.slides) ? source.slides : [])
    .slice(0, 12)
    .map((slide, index) => sanitizeSlide(slide, index, lenient))
    .sort((a, b) => a.order - b.order)
    .map((slide, index) => ({ ...slide, order: index }));

  const videoSource = sanitizeBody(source.video) || {};
  const videoTarget = CTA_TARGETS.includes(videoSource.primaryCtaTarget) ? videoSource.primaryCtaTarget : "catalog";
  const video = {
    mediaUrl: readUrl(videoSource.mediaUrl, lenient),
    posterUrl: readUrl(videoSource.posterUrl, lenient),
    eyebrow: clip(videoSource.eyebrow, 48),
    title: clip(videoSource.title, 140),
    subtitle: clip(videoSource.subtitle, 320),
    primaryCtaLabel: clip(videoSource.primaryCtaLabel, 40),
    primaryCtaTarget: videoTarget,
    primaryCtaCategory: clip(videoSource.primaryCtaCategory, 40),
    secondaryCtaLabel: clip(videoSource.secondaryCtaLabel, 40),
    secondaryCtaCategory: clip(videoSource.secondaryCtaCategory, 40),
    linkedProductId: clip(videoSource.linkedProductId, 80),
  };

  if (!lenient && video.primaryCtaTarget === "product" && !video.linkedProductId) {
    throw new Error("Choose a product for the hero film button.");
  }

  const productSource = sanitizeBody(source.productSlider) || {};
  return {
    _id: "hero_store",
    mode,
    autoSlide: source.autoSlide !== false,
    slideIntervalMs: pick(HERO_INTERVALS, source.slideIntervalMs, fallbackInterval),
    productSlider: {
      autoSlide: productSource.autoSlide !== false,
      intervalMs: pick(PRODUCT_INTERVALS, productSource.intervalMs, fallbackProductInterval),
      source: PRODUCT_SOURCES.includes(productSource.source) ? productSource.source : "featured",
    },
    video,
    slides,
  };
}
