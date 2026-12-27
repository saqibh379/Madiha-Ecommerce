import mongoose from "mongoose";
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

const globalCache =
  globalThis.__mdhMongooseCache ||
  (globalThis.__mdhMongooseCache = { conn: null, promise: null, seeded: false });

export async function ensureSeeded(env) {
  const settingsExists = await Settings.exists({ _id: "store" });
  if (!settingsExists) {
    await Settings.create(buildDefaultSettings(env)).catch((err) => {
      if (err?.code !== 11000) throw err;
    });
  }

  const promoExists = await Promotion.exists({ _id: "promo_store" });
  if (!promoExists) {
    await Promotion.create(buildDefaultPromotions(env)).catch((err) => {
      if (err?.code !== 11000) throw err;
    });
  }

  const heroExists = await Hero.exists({ _id: "hero_store" });
  if (!heroExists) {
    await Hero.create(buildDefaultHero(env)).catch((err) => {
      if (err?.code !== 11000) throw err;
    });
  }

  const metaCollection = mongoose.connection.db.collection("system_meta");
  const alreadySeeded = await metaCollection.findOne({ _id: "initial_seed" });
  if (!alreadySeeded) {
    const productCount = await Product.countDocuments();
    if (env.seedDefaultProducts && productCount === 0) {
      await Product.insertMany(seedProducts, { ordered: false }).catch((err) => {
        if (err?.code !== 11000) throw err;
      });
    }
    await metaCollection.updateOne(
      { _id: "initial_seed" },
      { $setOnInsert: { seededAt: new Date() } },
      { upsert: true },
    );
  }

  return {
    products: await Product.countDocuments(),
    settings: Boolean(await Settings.exists({ _id: "store" })),
    promotions: Boolean(await Promotion.exists({ _id: "promo_store" })),
    hero: Boolean(await Hero.exists({ _id: "hero_store" })),
  };
}

export async function ensureSeededOnce(env) {
  if (globalCache.seeded) return null;
  if (!globalCache.seedPromise) {
    globalCache.seedPromise = ensureSeeded(env)
      .then((result) => {
        globalCache.seeded = true;
        return result;
      })
      .finally(() => {
        globalCache.seedPromise = null;
      });
  }
  return globalCache.seedPromise;
}
