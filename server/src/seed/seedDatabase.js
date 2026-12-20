import { Product } from "../models/Product.js";
import { Settings } from "../models/Settings.js";
import { Promotion } from "../models/Promotion.js";
import { Hero } from "../models/Hero.js";
import {
  buildDefaultHero,
  buildDefaultPromotions,
  buildDefaultSettings,
  seedProducts,
} from "./seedData.js";

export async function ensureSeeded(env) {
  const settingsExists = await Settings.exists({ _id: "store" });
  if (!settingsExists) {
    await Settings.create(buildDefaultSettings(env));
  }

  const promoExists = await Promotion.exists({ _id: "promo_store" });
  if (!promoExists) {
    await Promotion.create(buildDefaultPromotions(env));
  }

  const heroExists = await Hero.exists({ _id: "hero_store" });
  if (!heroExists) {
    await Hero.create(buildDefaultHero(env));
  }

  const productCount = await Product.countDocuments();
  if (env.seedDefaultProducts && productCount === 0) {
    await Product.insertMany(seedProducts);
  }

  return {
    products: await Product.countDocuments(),
    settings: Boolean(await Settings.exists({ _id: "store" })),
    promotions: Boolean(await Promotion.exists({ _id: "promo_store" })),
    hero: Boolean(await Hero.exists({ _id: "hero_store" })),
  };
}
