import crypto from "node:crypto";
import jwt from "jsonwebtoken";

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_SECRET_LENGTH = 256;
const ALLOWED_JWT_ALGORITHMS = ["HS256"];

export function sanitizeBody(value) {
  if (Array.isArray(value)) return value.map(sanitizeBody);
  if (!value || typeof value !== "object") return value;

  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (BLOCKED_KEYS.has(key)) continue;
    clean[key] = sanitizeBody(entry);
  }
  return clean;
}

export function constantTimePasswordMatch(input, expected) {
  const left = typeof input === "string" ? input : "";
  const right = typeof expected === "string" ? expected : "";
  if (!left || !right || left.length > MAX_SECRET_LENGTH || right.length > MAX_SECRET_LENGTH) {
    return false;
  }
  const leftHash = crypto.createHash("sha256").update(left, "utf8").digest();
  const rightHash = crypto.createHash("sha256").update(right, "utf8").digest();
  return crypto.timingSafeEqual(leftHash, rightHash);
}

export function signAdminToken(secret, expiresIn = "12h") {
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET must be at least 16 characters long.");
  }
  return jwt.sign({ role: "admin" }, secret, { algorithm: "HS256", expiresIn });
}

export function verifyAdminToken(token, secret) {
  if (!token || !secret) {
    throw new Error("Missing token or signing secret.");
  }
  const payload = jwt.verify(token, secret, { algorithms: ALLOWED_JWT_ALGORITHMS });
  if (!payload || typeof payload !== "object" || payload.role !== "admin") {
    throw new Error("Invalid token role.");
  }
  return payload;
}
