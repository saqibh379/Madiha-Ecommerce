import { env } from "../server/src/config/env.js";
import { connectDatabase } from "../server/src/config/db.js";
import { ensureSeededOnce } from "../server/src/seed/seedDatabase.js";
import { createApp } from "../server/src/app.js";

let appInstance = null;

function getApp() {
  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance;
}

export function normalizeStoreRequestUrl(rawUrl) {
  const parsed = new URL(String(rawUrl || "/api/health"), "http://localhost");
  if (parsed.pathname === "/api/store" && parsed.searchParams.has("__route")) {
    const route = String(parsed.searchParams.get("__route") || "").replace(/^\/+/, "");
    parsed.searchParams.delete("__route");
    const query = parsed.searchParams.toString();
    return `/api/${route}${query ? `?${query}` : ""}`;
  }
  parsed.searchParams.delete("__route");
  const query = parsed.searchParams.toString();
  const pathname = parsed.pathname.startsWith("/api/") ? parsed.pathname : `/api${parsed.pathname.startsWith("/") ? "" : "/"}${parsed.pathname}`;
  return `${pathname}${query ? `?${query}` : ""}`;
}

function needsDatabase(normalizedPath) {
  const pathname = normalizedPath.split("?")[0];
  if (pathname === "/api/health") return false;
  if (pathname === "/api/auth" || pathname.startsWith("/api/auth/")) return false;
  return true;
}

export default async function handler(req, res) {
  req.url = normalizeStoreRequestUrl(req.url);

  if (needsDatabase(req.url)) {
    if (!env.mongoUri) {
      return res.status(503).json({
        configured: false,
        message: "Live database is waiting for MONGODB_URI in Vercel Environment Variables.",
      });
    }
    try {
      await connectDatabase(env.mongoUri);
      await ensureSeededOnce(env);
    } catch (error) {
      console.error("[api/store] Database connection failed:", error?.message || error);
      return res.status(503).json({
        configured: false,
        message: "Could not connect to the live database. Please try again in a moment.",
      });
    }
  }

  return getApp()(req, res);
}
