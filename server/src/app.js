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

export function createApp(overrides = {}) {
  const config = { ...env, ...overrides };
  const app = express();
  app.disable("x-powered-by");

  if (config.trustProxy) {
    app.set("trust proxy", 1);
  }

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (config.corsOrigins.includes(origin)) return callback(null, true);
        const error = new Error("Not allowed by CORS");
        error.status = 403;
        return callback(error);
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "Accept", "x-admin-push-secret"],
    }),
  );
  app.use(express.json({ limit: "4mb" }));
  app.use(sanitizeMiddleware);

  const requireAdmin = createRequireAdmin(() => config.jwtSecret);

  app.get("/api/health", (_req, res) => {
    const dbState = mongoose.connection.readyState;
    res.json({
      ok: true,
      service: "madiha-api",
      dbConnected: dbState === 1,
    });
  });

  app.use("/api/auth", createAuthRouter({ config, requireAdmin }));
  app.use("/api/products", createProductRouter({ config, requireAdmin }));
  app.use("/api/settings", createSettingsRouter({ config, requireAdmin }));
  app.use("/api/promotions", createPromotionRouter({ config, requireAdmin }));
  app.use("/api/hero", createHeroRouter({ config, requireAdmin }));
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
      console.error("[madiha-api]", error.message);
    }
    return res.status(status).json({ message });
  });

  return app;
}
