import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { sanitizeMiddleware } from "./middleware/sanitize.js";
import { createRequireAdmin } from "./middleware/auth.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createProductRouter } from "./routes/productRoutes.js";
import { createSettingsRouter } from "./routes/settingsRoutes.js";
import { createPromotionRouter } from "./routes/promotionRoutes.js";
import { createHeroRouter } from "./routes/heroRoutes.js";
import { createOrderRouter } from "./routes/orderRoutes.js";
import { createModalRouter } from "./routes/modalRoutes.js";
import { createDiscountRouter } from "./routes/discountRoutes.js";
import {
  handlePushMedia,
  handleSend as handlePushSend,
  handleStats as handlePushStats,
  handleSubscribe as handlePushSubscribe,
  handleUnsubscribe as handlePushUnsubscribe,
} from "../../api/push/_lib/pushServer.js";

function isSameHostOrigin(origin, req) {
  if (!origin || !req?.headers?.host) return false;
  try {
    return new URL(origin).host.toLowerCase() === String(req.headers.host).toLowerCase();
  } catch {
    return false;
  }
}

export function createApp(overrides = {}) {
  const config = { ...env, ...overrides };
  const app = express();
  app.disable("x-powered-by");

  if (config.trustProxy) {
    app.set("trust proxy", 1);
  }

  app.use(helmet());
  app.use(
    cors((req, callback) => {
      const origin = req.headers?.origin;
      const allowed =
        !origin ||
        config.corsOrigins.includes(origin) ||
        isSameHostOrigin(origin, req);
      if (allowed) {
        return callback(null, {
          origin: true,
          methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
          allowedHeaders: ["Content-Type", "Authorization", "Accept", "x-admin-push-secret"],
        });
      }
      const error = new Error("Not allowed by CORS");
      error.status = 403;
      return callback(error);
    }),
  );

  // Support both standard Node streams and Vercel's pre-parsed req.body without hanging.
  const jsonParser = express.json({ limit: "4mb" });
  app.use((req, res, next) => {
    if (req.body !== undefined && req.body !== null) {
      if (typeof req.body === "string") {
        try {
          req.body = req.body.trim() ? JSON.parse(req.body) : {};
        } catch {
          const err = new Error("Invalid JSON body.");
          err.status = 400;
          return next(err);
        }
      } else if (Buffer.isBuffer(req.body)) {
        try {
          const text = req.body.toString("utf8");
          req.body = text.trim() ? JSON.parse(text) : {};
        } catch {
          const err = new Error("Invalid JSON body.");
          err.status = 400;
          return next(err);
        }
      }
      return next();
    }
    return jsonParser(req, res, next);
  });
  app.use(sanitizeMiddleware);

  // Disable caching on all dynamic API responses except immutable push media images.
  app.use("/api", (req, res, next) => {
    if (!req.path.startsWith("/push/media")) {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
    }
    next();
  });

  const requireAdmin = createRequireAdmin(() => config.jwtSecret);

  app.get("/api/health", (_req, res) => {
    const dbState = mongoose.connection.readyState;
    res.json({
      ok: true,
      service: "mdhexpress-api",
      dbConfigured: Boolean(config.mongoUri),
      authConfigured: Boolean(config.jwtSecret && config.jwtSecret.length >= 16),
      dbConnected: dbState === 1,
    });
  });

  const promotionRouter = createPromotionRouter({ config, requireAdmin });
  const heroRouter = createHeroRouter({ config, requireAdmin });
  const settingsRouter = createSettingsRouter({ config, requireAdmin });

  app.use("/api/auth", createAuthRouter({ config, requireAdmin }));
  app.use("/api/products", createProductRouter({ config, requireAdmin }));
  app.use("/api/settings/promotions", promotionRouter);
  app.use("/api/settings/hero", heroRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/promotions", promotionRouter);
  app.use("/api/hero", heroRouter);
  app.use("/api/modals", createModalRouter({ requireAdmin }));
  app.use("/api/discounts", createDiscountRouter({ requireAdmin }));
  app.use("/api/orders", createOrderRouter({ config, requireAdmin }));

  app.post("/api/push/subscribe", (req, res) => handlePushSubscribe(req, res));
  app.post("/api/push/unsubscribe", (req, res) => handlePushUnsubscribe(req, res));
  app.get("/api/push/stats", (req, res) => handlePushStats(req, res));
  app.post("/api/push/send", (req, res) => handlePushSend(req, res));
  app.get("/api/push/media", (req, res) => handlePushMedia(req, res));
  app.post("/api/push/media", (req, res) => handlePushMedia(req, res));

  app.use((_req, res) => {
    res.status(404).json({ message: "Route not found." });
  });

  app.use((error, _req, res, _next) => {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "A record with that unique value already exists." });
    }
    const status = Number(error?.status) || 500;
    const message =
      status >= 500 ? "Something went wrong on the server." : error.message || "Request failed.";
    if (status >= 500) {
      console.error("[mdhexpress-api]", error.message);
    }
    return res.status(status).json({ message });
  });

  return app;
}
