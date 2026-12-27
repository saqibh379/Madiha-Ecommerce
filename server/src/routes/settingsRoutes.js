import { Router } from "express";
import { Settings } from "../models/Settings.js";
import { buildDefaultSettings } from "../seed/seedData.js";
import {
  normalizeSettingsRecord,
  sanitizeSettingsPayload,
} from "../../../src/utils/settingsShared.js";

export function createSettingsRouter({ config, requireAdmin }) {
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      let doc = await Settings.findById("store").lean();
      if (!doc) {
        const created = await Settings.create(buildDefaultSettings(config));
        doc = created.toJSON();
      }
      res.json(normalizeSettingsRecord(doc, config.defaults));
    } catch (error) {
      next(error);
    }
  });

  router.put("/", requireAdmin, async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const existingDoc = await Settings.findById("store").lean();
      const nextData = sanitizeSettingsPayload(req.body, {
        existingDoc,
        partial: false,
        baseDefaults: config.defaults,
      });
      const updated = await Settings.findByIdAndUpdate(
        "store",
        { $set: nextData },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      ).lean();
      res.json(normalizeSettingsRecord(updated, config.defaults));
    } catch (error) {
      next(error);
    }
  });

  router.patch("/", requireAdmin, async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const existingDoc = (await Settings.findById("store").lean()) || buildDefaultSettings(config);
      const nextData = sanitizeSettingsPayload(req.body, {
        existingDoc,
        partial: true,
        baseDefaults: config.defaults,
      });
      const updated = await Settings.findByIdAndUpdate(
        "store",
        { $set: nextData },
        { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
      ).lean();
      res.json(normalizeSettingsRecord(updated, config.defaults));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
