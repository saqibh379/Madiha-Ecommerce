import { seedProducts as clientSeedProducts } from "../../../src/services/seedData.js";
import { sanitizeHeroConfig } from "../utils/validators.js";

export const seedProducts = clientSeedProducts.map((item) => ({
  ...item,
  imageFit: item.imageFit === "contain" ? "contain" : "cover",
}));

function productImage(id) {
  return seedProducts.find((item) => item._id === id)?.images?.[0] || "";
}

export function buildDefaultSettings(env) {
  return {
    _id: "store",
    ...env.defaults,
  };
}

export function buildDefaultPromotions(env) {
  return {
    ...env.promotionSeed,
    _id: "promo_store",
  };
}

export function buildDefaultHero(env) {
  const copy = {
    eyebrow: "The spring edit",
    title: env.defaults.tagline,
    subtitle:
      "Twelve pieces for the week: linen, leather, and a few things for the house. Choose what you want, then send the order on WhatsApp.",
    primaryCtaLabel: "Browse the edit",
    primaryCtaTarget: "catalog",
    secondaryCtaLabel: "Apparel",
    secondaryCtaCategory: "Apparel",
  };

  return sanitizeHeroConfig(
    {
      _id: "hero_store",
      mode: env.heroSeed.mode,
      autoSlide: env.heroSeed.autoSlide,
      slideIntervalMs: env.heroSeed.slideIntervalMs,
      productSlider: {
        autoSlide: env.heroSeed.productAutoSlide,
        intervalMs: env.heroSeed.productSlideIntervalMs,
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
    },
    {
      lenient: true,
      fallbackInterval: env.heroSeed.slideIntervalMs,
      fallbackProductInterval: env.heroSeed.productSlideIntervalMs,
    },
  );
}
