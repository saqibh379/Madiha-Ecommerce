import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { seedProducts } from "./seedData";
import { sanitizeStored } from "../utils/security";
import { sanitizeHeroConfig } from "../utils/heroConfig";

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

function productImage(id) {
  return seedProducts.find((item) => item._id === id)?.images?.[0] || "";
}

export function buildHeroSeed() {
  const copy = {
    eyebrow: "The spring edit",
    title: appConfig.tagline,
    subtitle: "Twelve pieces for the week: linen, leather, and a few things for the house. Choose what you want, then send the order on WhatsApp.",
    primaryCtaLabel: "Browse the edit",
    primaryCtaTarget: "catalog",
    secondaryCtaLabel: "Apparel",
    secondaryCtaCategory: "Apparel",
  };

  return sanitizeHeroConfig(
    {
      _id: "hero_store",
      mode: appConfig.heroMode,
      autoSlide: appConfig.heroAutoSlide,
      slideIntervalMs: appConfig.heroSlideIntervalMs,
      productSlider: {
        autoSlide: appConfig.productAutoSlide,
        intervalMs: appConfig.productSlideIntervalMs,
        source: "featured",
      },
      video: {
        ...copy,
        mediaUrl: "",
        posterUrl: productImage("prd_linen_shirt"),
        linkedProductId: "prd_linen_shirt",
      },
      slides: [
        {
          id: "slide_linen",
          isActive: true,
          order: 0,
          mediaType: "image",
          mediaUrl: productImage("prd_linen_shirt"),
          posterUrl: "",
          ...copy,
          linkedProductId: "prd_linen_shirt",
        },
        {
          id: "slide_blazer",
          isActive: true,
          order: 1,
          mediaType: "image",
          mediaUrl: productImage("prd_ink_blazer"),
          posterUrl: "",
          eyebrow: "Tailoring",
          title: "Ink, cut soft",
          subtitle: "An unlined blazer for the days that ask for a sharper shoulder without the weight.",
          primaryCtaLabel: "Shop apparel",
          primaryCtaTarget: "category",
          primaryCtaCategory: "Apparel",
          secondaryCtaLabel: "",
          secondaryCtaCategory: "",
          linkedProductId: "prd_ink_blazer",
        },
        {
          id: "slide_tote",
          isActive: true,
          order: 2,
          mediaType: "image",
          mediaUrl: productImage("prd_saddle_tote"),
          posterUrl: "",
          eyebrow: "Leather",
          title: "Carry the week",
          subtitle: "Vegetable-tanned leather that darkens as it travels with you.",
          primaryCtaLabel: "See the tote",
          primaryCtaTarget: "product",
          primaryCtaCategory: "",
          secondaryCtaLabel: "Accessories",
          secondaryCtaCategory: "Accessories",
          linkedProductId: "prd_saddle_tote",
        },
      ],
      updatedAt: "2026-12-05T00:00:00.000Z",
    },
    {
      lenient: true,
      fallbackInterval: appConfig.heroSlideIntervalMs,
      fallbackProductInterval: appConfig.productSlideIntervalMs,
    },
  );
}

function readLocal() {
  const raw = localStorage.getItem(appConfig.storageKeys.hero);
  if (!raw) {
    const seed = buildHeroSeed();
    localStorage.setItem(appConfig.storageKeys.hero, JSON.stringify(seed));
    return seed;
  }
  try {
    return sanitizeHeroConfig(JSON.parse(raw), {
      lenient: true,
      fallbackInterval: appConfig.heroSlideIntervalMs,
      fallbackProductInterval: appConfig.productSlideIntervalMs,
    });
  } catch {
    return buildHeroSeed();
  }
}

function writeLocal(config) {
  localStorage.setItem(appConfig.storageKeys.hero, JSON.stringify(config));
  return config;
}

export async function getHero() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.get("/api/hero");
    return sanitizeHeroConfig(data, { lenient: true });
  }
  await wait();
  return readLocal();
}

export async function updateHero(input) {
  const clean = sanitizeStored(input) || {};
  const next = sanitizeHeroConfig(
    { ...clean, updatedAt: new Date().toISOString() },
    {
      lenient: false,
      fallbackInterval: appConfig.heroSlideIntervalMs,
      fallbackProductInterval: appConfig.productSlideIntervalMs,
    },
  );
  if (appConfig.useRemoteApi) {
    return sanitizeHeroConfig(await apiClient.put("/api/hero", next), { lenient: true });
  }
  await wait();
  return writeLocal(next);
}

export async function resetHero() {
  const seed = { ...buildHeroSeed(), updatedAt: new Date().toISOString() };
  if (appConfig.useRemoteApi) {
    return sanitizeHeroConfig(await apiClient.put("/api/hero", seed), { lenient: true });
  }
  await wait();
  return writeLocal(seed);
}
