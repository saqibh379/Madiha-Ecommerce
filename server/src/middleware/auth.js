import { verifyAdminToken } from "../utils/security.js";

export function createRequireAdmin(getSecret) {
  return function requireAdmin(req, res, next) {
    const header = req.get("authorization") || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ message: "Admin sign-in required." });
    }
    try {
      req.admin = verifyAdminToken(token, getSecret());
      return next();
    } catch {
      return res.status(401).json({ message: "Your admin session expired. Sign in again." });
    }
  };
}

export function createLoginRateLimiter({ windowMs = 15 * 60 * 1000, max = 15, trustProxy = false } = {}) {
  const attempts = new Map();

  return function loginRateLimiter(req, res, next) {
    const now = Date.now();
    const key = trustProxy ? req.ip || req.socket?.remoteAddress || "unknown" : req.socket?.remoteAddress || "unknown";
    const entry = attempts.get(key);

    if (!entry || now - entry.windowStart >= windowMs) {
      attempts.set(key, { count: 1, windowStart: now });
      return next();
    }

    if (entry.count >= max) {
      return res.status(429).json({ message: "Too many sign-in attempts. Try again later." });
    }

    entry.count += 1;
    return next();
  };
}
