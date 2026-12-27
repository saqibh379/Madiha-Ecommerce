import crypto from "node:crypto";
import dns from "node:dns";
import { MongoClient } from "mongodb";
import * as webpush from "web-push";

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FALLBACK_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];
const MAX_ENDPOINT_LENGTH = 2048;
const MAX_TITLE_LENGTH = 80;
const MAX_BODY_LENGTH = 200;
const MAX_TAG_LENGTH = 64;
const MAX_URL_LENGTH = 500;
const MAX_SECRET_LENGTH = 256;
const MAX_PUSH_MEDIA_CHARS = 450000;
const ALLOWED_PUSH_MEDIA_PREFIXES = [
  { prefix: "data:image/jpeg;base64,", mime: "image/jpeg" },
  { prefix: "data:image/png;base64,", mime: "image/png" },
  { prefix: "data:image/webp;base64,", mime: "image/webp" },
];

function isValidBase64(payload) {
  if (typeof payload !== "string" || payload.length < 16) return false;
  for (let i = 0; i < payload.length; i += 1) {
    const code = payload.charCodeAt(i);
    const upper = code >= 65 && code <= 90;
    const lower = code >= 97 && code <= 122;
    const digit = code >= 48 && code <= 57;
    if (!upper && !lower && !digit && code !== 43 && code !== 47 && code !== 61) return false;
  }
  return true;
}

export function validatePushMediaDataUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw || raw.length > MAX_PUSH_MEDIA_CHARS) {
    throw new Error("Uploaded notification image must be 320 KB or smaller.");
  }
  const head = raw.slice(0, 32).toLowerCase();
  const matched = ALLOWED_PUSH_MEDIA_PREFIXES.find((entry) => head.startsWith(entry.prefix));
  if (!matched) {
    throw new Error("Only JPG, PNG, and WebP images are allowed.");
  }
  const base64 = raw.slice(matched.prefix.length);
  if (!isValidBase64(base64)) {
    throw new Error("Uploaded image data is invalid.");
  }
  return { mimeType: matched.mime, base64 };
}

let cachedClient = null;
let cachedDb = null;

function isLoopbackOnlyDns(servers) {
  if (!Array.isArray(servers) || servers.length === 0) return true;
  return servers.every((server) => server === "127.0.0.1" || server === "::1");
}

function applyFallbackDns() {
  try {
    dns.setServers(FALLBACK_DNS_SERVERS);
  } catch {
    // Ignore if unavailable
  }
  try {
    dns.promises.setServers(FALLBACK_DNS_SERVERS);
  } catch {
    // Ignore if unavailable
  }
}

export function sanitizeObject(value) {
  if (Array.isArray(value)) return value.map(sanitizeObject);
  if (!value || typeof value !== "object") return value;
  const clean = {};
  for (const [key, entry] of Object.entries(value)) {
    if (BLOCKED_KEYS.has(key)) continue;
    clean[key] = sanitizeObject(entry);
  }
  return clean;
}

export function constantTimeEqual(leftValue, rightValue) {
  const left = typeof leftValue === "string" ? leftValue : "";
  const right = typeof rightValue === "string" ? rightValue : "";
  if (!left || !right || left.length > MAX_SECRET_LENGTH || right.length > MAX_SECRET_LENGTH) {
    return false;
  }
  const leftHash = crypto.createHash("sha256").update(left, "utf8").digest();
  const rightHash = crypto.createHash("sha256").update(right, "utf8").digest();
  return crypto.timingSafeEqual(leftHash, rightHash);
}

function safeHttpsOrRootUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.length > MAX_URL_LENGTH) {
    throw new Error("URL is too long.");
  }
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) {
    return raw;
  }
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Enter a valid https:// URL or a root path starting with /.");
  }
  if (parsed.protocol !== "https:") {
    throw new Error("Only https:// URLs or root paths starting with / are allowed.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs cannot include credentials.");
  }
  return parsed.href;
}

export function safeTargetPath(value) {
  const raw = String(value ?? "/").trim();
  if (!raw) return "/";
  if (raw.length > MAX_URL_LENGTH || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    throw new Error("Target link must be a relative path starting with /.");
  }
  return raw;
}

export function validateSubscription(input) {
  const clean = sanitizeObject(input);
  if (!clean || typeof clean !== "object") {
    throw new Error("Invalid subscription payload.");
  }

  const endpoint = String(clean.endpoint || "").trim();
  if (!endpoint || endpoint.length > MAX_ENDPOINT_LENGTH) {
    throw new Error("Subscription endpoint is required.");
  }
  let parsed;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error("Subscription endpoint must be a valid URL.");
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    throw new Error("Subscription endpoint must use https:// without credentials.");
  }

  const p256dh = String(clean.keys?.p256dh || "").trim();
  const auth = String(clean.keys?.auth || "").trim();
  if (p256dh.length < 16 || p256dh.length > 256 || auth.length < 8 || auth.length > 128) {
    throw new Error("Subscription encryption keys are invalid.");
  }

  return {
    endpoint: parsed.href,
    expirationTime: typeof clean.expirationTime === "number" ? clean.expirationTime : null,
    keys: { p256dh, auth },
  };
}

export function validatePushPayload(input) {
  const clean = sanitizeObject(input);
  const title = String(clean?.title || "").trim();
  const body = String(clean?.body || "").trim();
  if (!title || title.length > MAX_TITLE_LENGTH) {
    throw new Error(`Title must be between 1 and ${MAX_TITLE_LENGTH} characters.`);
  }
  if (!body || body.length > MAX_BODY_LENGTH) {
    throw new Error(`Message body must be between 1 and ${MAX_BODY_LENGTH} characters.`);
  }

  const image = safeHttpsOrRootUrl(clean?.image || "");
  const url = safeTargetPath(clean?.url || "/");
  const tag = String(clean?.tag || "mdhexpress-alert").trim().slice(0, MAX_TAG_LENGTH) || "mdhexpress-alert";

  return {
    title,
    body,
    image,
    url,
    tag,
    icon: "/pwa-192x192.png",
    badge: "/favicon.png",
  };
}

export function getPushStatus(envSource = process.env) {
  const missing = [];
  if (!envSource.MONGODB_URI) missing.push("MONGODB_URI");
  if (!envSource.VAPID_PUBLIC_KEY) missing.push("VAPID_PUBLIC_KEY");
  if (!envSource.VAPID_PRIVATE_KEY) missing.push("VAPID_PRIVATE_KEY");
  if (!envSource.ADMIN_PUSH_SECRET) missing.push("ADMIN_PUSH_SECRET");
  return { configured: missing.length === 0, missing };
}

function getHeader(req, name) {
  if (typeof req.get === "function") return req.get(name) || "";
  const lower = name.toLowerCase();
  const headers = req.headers || {};
  return String(headers[lower] || headers[name] || "");
}

function base64UrlDecode(str) {
  return Buffer.from(str, "base64url").toString("utf8");
}

function verifyHs256Jwt(token, secret) {
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [headerB64, payloadB64, signatureB64] = parts;
  try {
    const header = JSON.parse(base64UrlDecode(headerB64));
    if (header?.alg !== "HS256") return false;
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest("base64url");
    if (!constantTimeEqual(signatureB64, expected)) return false;
    const payload = JSON.parse(base64UrlDecode(payloadB64));
    if (payload?.exp && Date.now() >= payload.exp * 1000) return false;
    return payload?.role === "admin";
  } catch {
    return false;
  }
}

export function verifyAdminPushAuth(req, envSource = process.env) {
  const secretHeader = getHeader(req, "x-admin-push-secret").trim();
  const authHeader = getHeader(req, "authorization").trim();
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (envSource.ADMIN_PUSH_SECRET) {
    if (secretHeader && constantTimeEqual(secretHeader, envSource.ADMIN_PUSH_SECRET)) {
      return { ok: true, mode: "push_secret" };
    }
    if (bearer && constantTimeEqual(bearer, envSource.ADMIN_PUSH_SECRET)) {
      return { ok: true, mode: "push_secret" };
    }
  }

  const jwtSecret =
    envSource.JWT_SECRET && String(envSource.JWT_SECRET).trim().length >= 16
      ? String(envSource.JWT_SECRET).trim()
      : envSource.ADMIN_PUSH_SECRET && String(envSource.ADMIN_PUSH_SECRET).trim().length >= 16
        ? crypto
            .createHmac("sha256", String(envSource.ADMIN_PUSH_SECRET).trim())
            .update("mdhexpress-admin-jwt-v1")
            .digest("hex")
        : "";
  if (bearer && jwtSecret && verifyHs256Jwt(bearer, jwtSecret)) {
    return { ok: true, mode: "jwt" };
  }

  return { ok: false };
}

function configureVapid(envSource = process.env) {
  const publicKey = envSource.VAPID_PUBLIC_KEY;
  const privateKey = envSource.VAPID_PRIVATE_KEY;
  const subject = envSource.VAPID_SUBJECT || "mailto:hdexpress965@gmail.com";
  if (!publicKey || !privateKey) {
    throw new Error("VAPID keys are not configured on the server.");
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export async function getDb(envSource = process.env) {
  const uri = envSource.MONGODB_URI;
  if (!uri || uri.includes("<db_password>") || uri.includes("<password>")) {
    throw new Error("MONGODB_URI is not configured.");
  }
  if (cachedDb && cachedClient) return cachedDb;

  if (uri.startsWith("mongodb+srv://") && isLoopbackOnlyDns(dns.getServers())) {
    applyFallbackDns();
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
  } catch (error) {
    if (error?.code === "ECONNREFUSED" && error?.syscall === "querySrv") {
      applyFallbackDns();
      await client.connect();
    } else {
      throw error;
    }
  }

  const db = client.db();
  await db.collection("push_subscriptions").createIndex({ endpoint: 1 }, { unique: true });
  cachedClient = client;
  cachedDb = db;
  return db;
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return sanitizeObject(JSON.parse(req.body));
    } catch {
      return {};
    }
  }
  return sanitizeObject(req.body);
}

function respond(res, status, data) {
  res.status(status).json(data);
}

export async function handleSubscribe(req, res) {
  if (req.method !== "POST") {
    return respond(res, 405, { message: "Method not allowed." });
  }
  if (!process.env.MONGODB_URI) {
    return respond(res, 503, {
      configured: false,
      message: "Push API waiting for MongoDB Atlas keys in Vercel.",
    });
  }
  try {
    const subscription = validateSubscription(parseBody(req));
    const db = await getDb();
    const now = new Date();
    await db.collection("push_subscriptions").updateOne(
      { endpoint: subscription.endpoint },
      {
        $set: {
          ...subscription,
          userAgent: String(getHeader(req, "user-agent")).slice(0, 240),
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true },
    );
    return respond(res, 201, { ok: true });
  } catch (error) {
    return respond(res, 400, { message: error.message || "Could not save subscription." });
  }
}

export async function handleUnsubscribe(req, res) {
  if (req.method !== "POST") {
    return respond(res, 405, { message: "Method not allowed." });
  }
  if (!process.env.MONGODB_URI) {
    return respond(res, 503, {
      configured: false,
      message: "Push API waiting for MongoDB Atlas keys in Vercel.",
    });
  }
  try {
    const body = parseBody(req);
    const endpoint = String(body.endpoint || "").trim();
    if (!endpoint || endpoint.length > MAX_ENDPOINT_LENGTH) {
      return respond(res, 400, { message: "Valid endpoint is required." });
    }
    const db = await getDb();
    await db.collection("push_subscriptions").deleteOne({ endpoint });
    return respond(res, 200, { ok: true });
  } catch (error) {
    return respond(res, 400, { message: error.message || "Could not unsubscribe." });
  }
}

export async function handleStats(req, res) {
  if (req.method !== "GET") {
    return respond(res, 405, { message: "Method not allowed." });
  }
  const status = getPushStatus();
  if (!status.configured) {
    return respond(res, 200, {
      configured: false,
      missing: status.missing,
      subscribers: 0,
      history: [],
    });
  }
  const auth = verifyAdminPushAuth(req);
  if (!auth.ok) {
    return respond(res, 401, { message: "Admin push authentication required." });
  }
  try {
    const db = await getDb();
    const subscribers = await db.collection("push_subscriptions").countDocuments();
    const history = await db
      .collection("push_notification_logs")
      .find({})
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray();
    return respond(res, 200, {
      configured: true,
      subscribers,
      history: history.map((entry) => ({
        _id: String(entry._id),
        title: entry.title,
        body: entry.body,
        url: entry.url,
        sent: entry.sent,
        failed: entry.failed,
        pruned: entry.pruned,
        createdAt: entry.createdAt,
      })),
    });
  } catch (error) {
    return respond(res, 500, { message: error.message || "Could not load push stats." });
  }
}

export async function handleSend(req, res) {
  if (req.method !== "POST") {
    return respond(res, 405, { message: "Method not allowed." });
  }
  const status = getPushStatus();
  if (!status.configured) {
    return respond(res, 503, {
      configured: false,
      missing: status.missing,
      message: "Push API waiting for VAPID & MongoDB Atlas keys in Vercel.",
    });
  }
  const auth = verifyAdminPushAuth(req);
  if (!auth.ok) {
    return respond(res, 401, { message: "Admin push authentication required." });
  }
  try {
    const payload = validatePushPayload(parseBody(req));
    configureVapid();
    const db = await getDb();
    const subscriptions = await db.collection("push_subscriptions").find({}).toArray();

    let sent = 0;
    let failed = 0;
    let pruned = 0;
    const staleEndpoints = [];
    const serialized = JSON.stringify(payload);

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys,
            },
            serialized,
          );
          sent += 1;
        } catch (error) {
          const code = Number(error?.statusCode);
          if (code === 404 || code === 410) {
            staleEndpoints.push(sub.endpoint);
            pruned += 1;
          } else {
            failed += 1;
          }
        }
      }),
    );

    if (staleEndpoints.length > 0) {
      await db.collection("push_subscriptions").deleteMany({ endpoint: { $in: staleEndpoints } });
    }

    const logEntry = {
      title: payload.title,
      body: payload.body,
      url: payload.url,
      image: payload.image || "",
      sent,
      failed,
      pruned,
      createdAt: new Date(),
    };
    await db.collection("push_notification_logs").insertOne(logEntry);

    return respond(res, 200, { ok: true, sent, failed, pruned, total: subscriptions.length });
  } catch (error) {
    return respond(res, 400, { message: error.message || "Could not send push notifications." });
  }
}

export async function handlePushMedia(req, res) {
  if (req.method === "GET") {
    if (!process.env.MONGODB_URI) {
      return respond(res, 503, { configured: false, message: "Media storage is not configured." });
    }
    const id = String(req.query?.id || "").trim();
    if (!id || id.length > 48 || !/^med_[0-9a-f-]+$/i.test(id)) {
      return respond(res, 400, { message: "Invalid media id." });
    }
    try {
      const db = await getDb();
      const doc = await db.collection("push_media").findOne({ _id: id });
      if (!doc) return respond(res, 404, { message: "Media not found." });
      const buffer = Buffer.from(String(doc.base64 || ""), "base64");
      res.setHeader("Content-Type", doc.mimeType || "image/webp");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.status(200).send(buffer);
    } catch {
      return respond(res, 500, { message: "Could not read notification image." });
    }
  }

  if (req.method !== "POST") {
    return respond(res, 405, { message: "Method not allowed." });
  }

  const status = getPushStatus();
  if (!status.configured) {
    return respond(res, 503, {
      configured: false,
      message: "Push API waiting for VAPID & MongoDB Atlas keys in Vercel.",
    });
  }
  const auth = verifyAdminPushAuth(req);
  if (!auth.ok) {
    return respond(res, 401, { message: "Admin push authentication required." });
  }
  try {
    const body = parseBody(req);
    const { mimeType, base64 } = validatePushMediaDataUrl(body.dataUrl);
    const db = await getDb();
    const id = `med_${crypto.randomUUID()}`;
    await db.collection("push_media").insertOne({
      _id: id,
      mimeType,
      base64,
      createdAt: new Date(),
    });
    const stale = await db
      .collection("push_media")
      .find({}, { projection: { _id: 1 } })
      .sort({ createdAt: -1 })
      .skip(60)
      .toArray();
    if (stale.length > 0) {
      await db.collection("push_media").deleteMany({ _id: { $in: stale.map((item) => item._id) } });
    }
    return respond(res, 201, { ok: true, url: `/api/push/media?id=${id}` });
  } catch (error) {
    return respond(res, 400, { message: error.message || "Could not upload notification image." });
  }
}
