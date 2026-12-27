import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "../server/src/app.js";
import { connectDatabase } from "../server/src/config/db.js";
import { createLoginRateLimiter } from "../server/src/middleware/auth.js";
import {
  constantTimePasswordMatch,
  sanitizeBody,
  signAdminToken,
  verifyAdminToken,
} from "../server/src/utils/security.js";
import { safeMediaUrl, safeProductImageUrl } from "../server/src/utils/validators.js";
import {
  sanitizeObject,
  validatePushMediaDataUrl,
  validatePushPayload,
  validateSubscription,
  verifyAdminPushAuth,
} from "../api/push/_lib/pushServer.js";
import { evaluateDiscount as serverEvaluateDiscount } from "../server/src/utils/discount.js";
import { normalizeStoreRequestUrl } from "../api/store.js";

const TEST_SECRET = "test-jwt-secret-must-be-at-least-32-chars";
const TEST_ADMIN_PASSWORD = "test-desk-password";

test("constantTimePasswordMatch validates exact secret only", () => {
  assert.equal(constantTimePasswordMatch("desk-pass", "desk-pass"), true);
  assert.equal(constantTimePasswordMatch("desk-pasS", "desk-pass"), false);
  assert.equal(constantTimePasswordMatch("desk-pass ", "desk-pass"), false);
  assert.equal(constantTimePasswordMatch("", "desk-pass"), false);
  assert.equal(constantTimePasswordMatch("a".repeat(300), "a".repeat(300)), false);
});

test("JWT helpers enforce HS256 allowlist and reject forged alg=none tokens", () => {
  const token = signAdminToken(TEST_SECRET, "1h");
  const verified = verifyAdminToken(token, TEST_SECRET);
  assert.equal(verified.role, "admin");

  assert.throws(() => verifyAdminToken(token, "wrong-secret-value-at-least-32-chars"));

  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ role: "admin" })).toString("base64url");
  assert.throws(() => verifyAdminToken(`${header}.${payload}.`, TEST_SECRET));
});

test("sanitizeBody drops prototype pollution keys recursively", () => {
  const raw = JSON.parse(
    '{"name":"Shirt","__proto__":{"isAdmin":true},"nested":{"constructor":{"prototype":{"x":1}},"ok":true}}',
  );
  const clean = sanitizeBody(raw);
  assert.equal(Object.hasOwn(clean, "__proto__"), false);
  assert.equal(Object.hasOwn(clean.nested, "constructor"), false);
  assert.equal(clean.name, "Shirt");
  assert.equal(clean.nested.ok, true);
  assert.equal(Object.prototype.isAdmin, undefined);
});

test("server media validators block unsafe URLs and SVG data payloads", () => {
  assert.throws(() => safeMediaUrl("javascript:alert(1)"));
  assert.throws(() => safeMediaUrl("data:text/html,<script>1</script>"));
  assert.equal(safeMediaUrl("https://images.unsplash.com/photo-1"), "https://images.unsplash.com/photo-1");
  assert.equal(safeMediaUrl("/pwa-512x512.png"), "/pwa-512x512.png");

  const validWebp = "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAv";
  assert.equal(safeProductImageUrl(validWebp), validWebp);
  assert.throws(() => safeProductImageUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="));
});

test("connectDatabase refuses placeholder password URI clearly", async () => {
  await assert.rejects(
    () =>
      connectDatabase(
        "mongodb+srv://user:<db_password>@cluster.mongodb.net/madiha",
      ),
    /Replace <db_password>/,
  );
});

test("login rate limiter returns 429 after max attempts", () => {
  const limiter = createLoginRateLimiter({ windowMs: 60000, max: 2, trustProxy: false });
  const req = { socket: { remoteAddress: "127.0.0.1" } };
  let statusCode = 200;
  let nextCount = 0;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };
  limiter(req, res, () => {
    nextCount += 1;
  });
  limiter(req, res, () => {
    nextCount += 1;
  });
  limiter(req, res, () => {
    nextCount += 1;
  });
  assert.equal(nextCount, 2);
  assert.equal(statusCode, 429);
});

test("Express API enforces JWT auth on admin routes and issues token on valid login", async () => {
  const app = createApp({
    jwtSecret: TEST_SECRET,
    adminPassword: TEST_ADMIN_PASSWORD,
    corsOrigins: ["http://127.0.0.1:5173"],
  });

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    const healthJson = await health.json();
    assert.equal(healthJson.ok, true);

    const createUnauth = await fetch(`${base}/api/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Blocked" }),
    });
    assert.equal(createUnauth.status, 401);

    const ordersUnauth = await fetch(`${base}/api/orders`);
    assert.equal(ordersUnauth.status, 401);

    const badLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "wrong-password" }),
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: TEST_ADMIN_PASSWORD }),
    });
    assert.equal(goodLogin.status, 200);
    const { token } = await goodLogin.json();
    assert.equal(typeof token, "string");
    assert.ok(token.length > 20);

    const meRes = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.role, "admin");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("push validation enforces https endpoints, bounds, and blocks unsafe URLs", () => {
  const validSub = {
    endpoint: "https://fcm.googleapis.com/fcm/send/example-token-123456",
    keys: {
      p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
      auth: "tBHItJI5svbpez7KI4CCXg",
    },
  };
  const checked = validateSubscription(validSub);
  assert.equal(checked.endpoint, validSub.endpoint);

  assert.throws(() => validateSubscription({ ...validSub, endpoint: "http://insecure.example/sub" }));
  assert.throws(() => validateSubscription({ ...validSub, keys: { p256dh: "short", auth: "x" } }));

  const validPayload = validatePushPayload({
    title: "New Drop",
    body: "Fresh linen arrivals are live.",
    image: "https://images.unsplash.com/photo-1",
    url: "/product/prd_linen_shirt",
  });
  assert.equal(validPayload.url, "/product/prd_linen_shirt");
  assert.throws(() => validatePushPayload({ title: "A".repeat(81), body: "ok" }));
  assert.throws(() => validatePushPayload({ title: "ok", body: "B".repeat(201) }));
  assert.throws(() => validatePushPayload({ title: "ok", body: "ok", image: "javascript:alert(1)" }));
  assert.throws(() => validatePushPayload({ title: "ok", body: "ok", url: "https://evil.example/phish" }));

  const polluted = JSON.parse('{"title":"Hi","__proto__":{"admin":true}}');
  const clean = sanitizeObject(polluted);
  assert.equal(Object.hasOwn(clean, "__proto__"), false);
  assert.equal(Object.prototype.admin, undefined);
});

test("verifyAdminPushAuth enforces constant-time secret matching", () => {
  const envMock = { ADMIN_PUSH_SECRET: "push-secret-1234567890" };
  assert.equal(
    verifyAdminPushAuth({ headers: { "x-admin-push-secret": "push-secret-1234567890" } }, envMock).ok,
    true,
  );
  assert.equal(
    verifyAdminPushAuth({ headers: { "x-admin-push-secret": "wrong-secret" } }, envMock).ok,
    false,
  );
  assert.equal(verifyAdminPushAuth({ headers: {} }, envMock).ok, false);
});

test("push media validator rejects SVG and accepts bounded WebP", () => {
  const valid = validatePushMediaDataUrl("data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAv");
  assert.equal(valid.mimeType, "image/webp");
  assert.throws(() => validatePushMediaDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="));
  assert.throws(() => validatePushMediaDataUrl("data:text/html;base64,PHNjcmlwdD48L3NjcmlwdD4="));
});

test("server discount helper blocks inactive codes and caps totals cleanly", () => {
  const inactive = serverEvaluateDiscount({ code: "OLD50", type: "percentage", value: 50, isActive: false }, 4000);
  assert.equal(inactive.ok, false);
  assert.equal(inactive.message, "This discount code is not active right now.");
  const fixed = serverEvaluateDiscount({ code: "BIG", type: "fixed", value: 9000, isActive: true }, 1500);
  assert.equal(fixed.ok, true);
  assert.equal(fixed.discountAmount, 1500);
});

test("Express protects modal and discount admin write endpoints with JWT", async () => {
  const app = createApp({
    jwtSecret: TEST_SECRET,
    adminPassword: TEST_ADMIN_PASSWORD,
    corsOrigins: ["http://127.0.0.1:5173"],
  });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });
  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;
    const resModal = await fetch(`${base}/api/modals`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ internalName: "Blocked", headline: "No auth" }),
    });
    assert.equal(resModal.status, 401);
    const resDisc = await fetch(`${base}/api/discounts`);
    assert.equal(resDisc.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("normalizeStoreRequestUrl reconstructs rewritten Vercel API paths cleanly", () => {
  assert.equal(
    normalizeStoreRequestUrl("/api/store?__route=products/prd_123&sort=price"),
    "/api/products/prd_123?sort=price",
  );
  assert.equal(normalizeStoreRequestUrl("/api/store?__route=auth/login"), "/api/auth/login");
  assert.equal(normalizeStoreRequestUrl("/api/modals"), "/api/modals");
  assert.equal(normalizeStoreRequestUrl("/api/health"), "/api/health");
});

test("Express sets Cache-Control no-store, enforces same-origin vs evil CORS, and protects /api/products/sync", async () => {
  const app = createApp({
    jwtSecret: TEST_SECRET,
    adminPassword: TEST_ADMIN_PASSWORD,
    corsOrigins: ["http://127.0.0.1:5173"],
  });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });
  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    const health = await fetch(`${base}/api/health`, {
      headers: { Origin: base },
    });
    assert.equal(health.status, 200);
    assert.match(health.headers.get("cache-control") || "", /no-store/);

    const evilCors = await fetch(`${base}/api/health`, {
      headers: { Origin: "https://evil.example" },
    });
    assert.equal(evilCors.status, 403);

    const syncUnauth = await fetch(`${base}/api/products/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ products: [{ name: "Test" }] }),
    });
    assert.equal(syncUnauth.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
