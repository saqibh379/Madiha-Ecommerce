import crypto from "node:crypto";
import { Router } from "express";
import { Hero } from "../models/Hero.js";
import { buildDefaultHero } from "../seed/seedData.js";
import { sanitizeHeroConfig, sanitizeSlide } from "../utils/validators.js";

async function loadHero(config) {
  let doc = await Hero.findById("hero_store").lean();
  if (!doc) {
    const created = await Hero.create(buildDefaultHero(config));
    doc = created.toJSON();
  }
  return doc;
}

export function createHeroRouter({ config, requireAdmin }) {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      res.json(await loadHero(config));
    } catch (error) {
      next(error);
    }
  });

  router.put("/", requireAdmin, async (req, res, next) => {
    try {
      let nextData;
      try {
        nextData = sanitizeHeroConfig(req.body, {
          lenient: false,
          fallbackInterval: config.heroSeed.slideIntervalMs,
          fallbackProductInterval: config.heroSeed.productSlideIntervalMs,
        });
      } catch (error) {
        error.status = 400;
        throw error;
      }
      const { _id: _ignore, ...fields } = nextData;
      const updated = await Hero.findByIdAndUpdate(
        "hero_store",
        { $set: fields },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      ).lean();
      res.json(updated);
    } catch (error) {
      next(error);
    }
  });

  router.post("/slides", requireAdmin, async (req, res, next) => {
    try {
      const hero = await loadHero(config);
      if ((hero.slides || []).length >= 12) {
        return res.status(400).json({ message: "Keep the hero to 12 slides." });
      }
      let slide;
      try {
        slide = sanitizeSlide(
          { ...req.body, id: req.body?.id || `slide_${crypto.randomUUID()}`, order: hero.slides.length },
          hero.slides.length,
          false,
        );
      } catch (error) {
        error.status = 400;
        throw error;
      }
      const nextSlides = [...(hero.slides || []), slide].map((item, order) => ({ ...item, order }));
      const updated = await Hero.findByIdAndUpdate(
        "hero_store",
        { $set: { slides: nextSlides } },
        { new: true },
      ).lean();
      return res.status(201).json(updated);
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/slides/:id", requireAdmin, async (req, res, next) => {
    try {
      const hero = await loadHero(config);
      const index = (hero.slides || []).findIndex((item) => item.id === req.params.id);
      if (index === -1) return res.status(404).json({ message: "Slide not found." });

      let slide;
      try {
        slide = sanitizeSlide({ ...hero.slides[index], ...req.body, id: req.params.id }, index, false);
      } catch (error) {
        error.status = 400;
        throw error;
      }
      const nextSlides = hero.slides.map((item, i) => (i === index ? slide : item));
      const updated = await Hero.findByIdAndUpdate(
        "hero_store",
        { $set: { slides: nextSlides } },
        { new: true },
      ).lean();
      return res.json(updated);
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/slides/:id", requireAdmin, async (req, res, next) => {
    try {
      const hero = await loadHero(config);
      const nextSlides = (hero.slides || [])
        .filter((item) => item.id !== req.params.id)
        .map((item, order) => ({ ...item, order }));
      if (nextSlides.length === (hero.slides || []).length) {
        return res.status(404).json({ message: "Slide not found." });
      }
      const updated = await Hero.findByIdAndUpdate(
        "hero_store",
        { $set: { slides: nextSlides } },
        { new: true },
      ).lean();
      return res.json(updated);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
