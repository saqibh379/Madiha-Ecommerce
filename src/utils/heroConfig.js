import { sanitizeStored } from "./security.js";
import { safeMediaUrl } from "./mediaUrl.js";

export const HERO_INTERVALS = [3000, 5000, 7000, 10000];
export const PRODUCT_INTERVALS = [2500, 3500, 4000, 6000];
export const HERO_MODES = ["slides", "video"];
export const CTA_TARGETS = ["catalog", "category", "product"];
export const PRODUCT_SOURCES = ["featured", "all"];
export const MEDIA_TYPES = ["image", "video"];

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

function sanitizeSlide(input, index, lenient) {
  const source = sanitizeStored(input) || {};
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

export function sanitizeHeroConfig(input, { lenient = false, fallbackInterval = 5000, fallbackProductInterval = 3500 } = {}) {
  const source = sanitizeStored(input) || {};
  const mode = HERO_MODES.includes(source.mode) ? source.mode : "slides";
  const slides = (Array.isArray(source.slides) ? source.slides : [])
    .slice(0, 12)
    .map((slide, index) => sanitizeSlide(slide, index, lenient))
    .sort((a, b) => a.order - b.order)
    .map((slide, index) => ({ ...slide, order: index }));

  if (!lenient && slides.length > 12) {
    throw new Error("Keep the hero to 12 slides.");
  }

  const videoSource = sanitizeStored(source.video) || {};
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

  const productSource = sanitizeStored(source.productSlider) || {};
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
    updatedAt: clip(source.updatedAt, 40),
  };
}
