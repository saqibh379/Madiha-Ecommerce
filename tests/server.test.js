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
import { Order } from "../server/src/models/Order.js";
import { Product } from "../server/src/models/Product.js";
import { Settings } from "../server/src/models/Settings.js";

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

test("Orders API enforces JWT on admin endpoints and supports public submit, single/bulk status, and bulk delete", async () => {
  const store = new Map();
  const origProductFindOneAndUpdate = Product.findOneAndUpdate;
  const origSettingsFindById = Settings.findById;
  const origOrderCreate = Order.create;
  const origOrderFind = Order.find;
  const origOrderFindByIdAndUpdate = Order.findByIdAndUpdate;
  const origOrderUpdateMany = Order.updateMany;
  const origOrderDeleteMany = Order.deleteMany;
  const origOrderFindByIdAndDelete = Order.findByIdAndDelete;

  Product.findOneAndUpdate = () => ({
    lean: async () => ({
      _id: "prd_test_1",
      name: "Test Lip Tint",
      price: 1500,
      stock: 10,
      images: ["https://example.com/tint.jpg"],
      active: true,
    }),
  });
  Settings.findById = () => ({
    lean: async () => ({
      currency: "PKR",
      deliveryFee: 250,
      freeDeliveryThreshold: 8000,
    }),
  });
  Order.create = async (doc) => {
    const record = {
      ...doc,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    store.set(record._id, record);
    return { toJSON: () => record };
  };
  Order.find = () => ({
    sort: () => ({
      limit: () => ({
        lean: async () => Array.from(store.values()),
      }),
    }),
  });
  Order.findByIdAndUpdate = (id, update) => ({
    lean: async () => {
      const existing = store.get(id);
      if (!existing) return null;
      const next = { ...existing, ...update.$set, updatedAt: new Date().toISOString() };
      store.set(id, next);
      return next;
    },
  });
  Order.updateMany = async (filter, update) => {
    const ids = filter?._id?.$in || [];
    let modified = 0;
    for (const id of ids) {
      if (store.has(id)) {
        store.set(id, { ...store.get(id), ...update.$set });
        modified += 1;
      }
    }
    return { matchedCount: modified, modifiedCount: modified };
  };
  Order.deleteMany = async (filter) => {
    const ids = filter?._id?.$in || [];
    let deleted = 0;
    for (const id of ids) {
      if (store.delete(id)) deleted += 1;
    }
    return { deletedCount: deleted };
  };
  Order.findByIdAndDelete = (id) => ({
    lean: async () => {
      const existing = store.get(id);
      if (!existing) return null;
      store.delete(id);
      return existing;
    },
  });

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

    // Unauthenticated admin routes must reject with 401
    assert.equal((await fetch(`${base}/api/orders`)).status, 401);
    assert.equal(
      (await fetch(`${base}/api/orders/bulk-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: ["ord_11111111"], status: "delivered" }),
      })).status,
      401,
    );
    assert.equal(
      (await fetch(`${base}/api/orders/bulk-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: ["ord_11111111"] }),
      })).status,
      401,
    );
    assert.equal(
      (await fetch(`${base}/api/orders/ord_11111111`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "delivered" }),
      })).status,
      401,
    );
    assert.equal(
      (await fetch(`${base}/api/orders/ord_11111111`, { method: "DELETE" })).status,
      401,
    );

    // Public POST /api/orders saves with default status "new"
    const submitPayload = (name) => ({
      customer: {
        name,
        phone: "03102708660",
        city: "Lahore",
        address: "Model Town Street 4",
        notes: "Ring bell",
      },
      items: [{ productId: "prd_test_1", title: "Test Lip Tint", quantity: 2, price: 1500 }],
    });

    const create1 = await fetch(`${base}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submitPayload("Ayesha")),
    });
    assert.equal(create1.status, 201);
    const order1 = await create1.json();
    assert.equal(order1.status, "new");
    assert.equal(order1.customer.name, "Ayesha");
    assert.equal(order1.subtotal, 3000);
    assert.equal(order1.total, 3250);
    assert.ok(order1.orderNumber.startsWith("MDH-"));

    const create2 = await fetch(`${base}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submitPayload("Bilal")),
    });
    const order2 = await create2.json();

    const create3 = await fetch(`${base}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submitPayload("Sana")),
    });
    const order3 = await create3.json();

    // Missing city returns 400
    const badCity = await fetch(`${base}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer: { name: "Ali", phone: "03001234567", city: "", address: "Main Road 10" },
        items: [{ productId: "prd_test_1", quantity: 1 }],
      }),
    });
    assert.equal(badCity.status, 400);

    // Admin login
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: TEST_ADMIN_PASSWORD }),
    });
    const { token } = await loginRes.json();
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    // Single status & adminNote update
    const patch1 = await fetch(`${base}/api/orders/${order1._id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "no_response", adminNote: "Called twice" }),
    });
    assert.equal(patch1.status, 200);
    const patched1 = await patch1.json();
    assert.equal(patched1.status, "no_response");
    assert.equal(patched1.adminNote, "Called twice");

    // Invalid status rejected with 400
    const badStatus = await fetch(`${base}/api/orders/${order1._id}`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ status: "hacked_status" }),
    });
    assert.equal(badStatus.status, 400);

    // Bulk status update
    const bulkStatusRes = await fetch(`${base}/api/orders/bulk-status`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ ids: [order2._id, order3._id], status: "delivered" }),
    });
    assert.equal(bulkStatusRes.status, 200);
    const bulkStatusJson = await bulkStatusRes.json();
    assert.equal(bulkStatusJson.updatedCount, 2);

    // GET list returns counts & supports search
    const listRes = await fetch(`${base}/api/orders?search=Sana`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = await listRes.json();
    assert.equal(listJson.orders.length, 1);
    assert.equal(listJson.orders[0].status, "delivered");
    assert.equal(listJson.counts.all, 3);
    assert.equal(listJson.counts.no_response, 1);
    assert.equal(listJson.counts.delivered, 2);

    // Bulk delete
    const bulkDelRes = await fetch(`${base}/api/orders/bulk-delete`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ ids: [order1._id, order2._id] }),
    });
    assert.equal(bulkDelRes.status, 200);
    const bulkDelJson = await bulkDelRes.json();
    assert.equal(bulkDelJson.deletedCount, 2);

    // Confirm only order3 remains
    const afterDel = await fetch(`${base}/api/orders`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const afterDelJson = await afterDel.json();
    assert.equal(afterDelJson.total, 1);
    assert.equal(afterDelJson.orders[0]._id, order3._id);
  } finally {
    Product.findOneAndUpdate = origProductFindOneAndUpdate;
    Settings.findById = origSettingsFindById;
    Order.create = origOrderCreate;
    Order.find = origOrderFind;
    Order.findByIdAndUpdate = origOrderFindByIdAndUpdate;
    Order.updateMany = origOrderUpdateMany;
    Order.deleteMany = origOrderDeleteMany;
    Order.findByIdAndDelete = origOrderFindByIdAndDelete;
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Settings API serves legacy defaults, requires JWT on PUT/PATCH, persists updates, and blocks unsafe URLs", async () => {
  let savedDoc = {
    _id: "store",
    storeName: "MDHexpress",
    tagline: "Modern Essentials, Delivered Fast",
    announcement: "",
    whatsappNumber: "923102708660",
    currency: "PKR",
    deliveryFee: 250,
    freeDeliveryThreshold: 8000,
  };
  const origFindById = Settings.findById;
  const origFindByIdAndUpdate = Settings.findByIdAndUpdate;

  Settings.findById = () => ({
    lean: async () => savedDoc,
  });
  Settings.findByIdAndUpdate = (_id, update) => ({
    lean: async () => {
      savedDoc = { ...savedDoc, ...update.$set, updatedAt: new Date().toISOString() };
      return savedDoc;
    },
  });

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

    // 1. Public GET /api/settings fills defaults for legacy MongoDB document
    const getRes = await fetch(`${base}/api/settings`);
    assert.equal(getRes.status, 200);
    assert.match(getRes.headers.get("cache-control") || "", /no-store/);
    const getJson = await getRes.json();
    assert.equal(getJson.deliveryTime, "2–4 working days across Pakistan");
    assert.equal(getJson.storeAddress, "Karachi, Pakistan");
    assert.equal(getJson.supportEmail, "hdexpress965@gmail.com");
    assert.ok(getJson.privacyPolicy.content.includes("## Privacy Policy — MDHexpress"));
    assert.equal(Array.isArray(getJson.socialLinks), true);
    assert.equal(getJson.socialLinks.length, 6);

    // 2. Unauthenticated PUT and PATCH must return 401
    assert.equal(
      (await fetch(`${base}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(getJson),
      })).status,
      401,
    );
    assert.equal(
      (await fetch(`${base}/api/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryTime: "1 day" }),
      })).status,
      401,
    );

    // Sign in as admin
    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: TEST_ADMIN_PASSWORD }),
    });
    const { token } = await loginRes.json();
    const authHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    // 3. Reject javascript: and http:// social URLs with 400
    const badJsRes = await fetch(`${base}/api/settings`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        ...getJson,
        socialLinks: [
          { id: "soc_fb", platform: "facebook", label: "Facebook", url: "javascript:alert(1)", enabled: true },
        ],
      }),
    });
    assert.equal(badJsRes.status, 400);

    const badHttpRes = await fetch(`${base}/api/settings`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({
        socialLinks: [
          { id: "soc_fb", platform: "facebook", label: "Facebook", url: "http://facebook.com/mdh", enabled: false },
        ],
      }),
    });
    assert.equal(badHttpRes.status, 400);

    // 4. Valid PUT updates all fields cleanly
    const putRes = await fetch(`${base}/api/settings`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify({
        ...getJson,
        deliveryTime: "Same-day Karachi, 2–3 days nationwide",
        storeAddress: "Clifton Block 4, Karachi, Pakistan",
        supportEmail: "care@mdhexpress.com",
        socialLinks: [
          { id: "soc_ig", platform: "instagram", label: "Instagram", url: "https://instagram.com/mdhexpress", enabled: true },
          { id: "soc_daraz", platform: "custom", label: "Daraz Store", url: "https://www.daraz.pk/shop/mdhexpress", enabled: true },
        ],
        privacyPolicy: { content: "## Privacy Policy — MDHexpress\n\nCustom updated policy text." },
      }),
    });
    assert.equal(putRes.status, 200);
    const putJson = await putRes.json();
    assert.equal(putJson.deliveryTime, "Same-day Karachi, 2–3 days nationwide");
    assert.equal(putJson.storeAddress, "Clifton Block 4, Karachi, Pakistan");
    assert.equal(putJson.supportEmail, "care@mdhexpress.com");
    assert.equal(putJson.socialLinks.length, 2);
    assert.equal(putJson.privacyPolicy.content, "## Privacy Policy — MDHexpress\n\nCustom updated policy text.");

    // 5. PATCH updates delivery time without altering custom privacy policy
    const patchRes = await fetch(`${base}/api/settings`, {
      method: "PATCH",
      headers: authHeaders,
      body: JSON.stringify({ deliveryTime: "24–48 hours" }),
    });
    assert.equal(patchRes.status, 200);
    const patchJson = await patchRes.json();
    assert.equal(patchJson.deliveryTime, "24–48 hours");
    assert.equal(patchJson.privacyPolicy.content, "## Privacy Policy — MDHexpress\n\nCustom updated policy text.");
  } finally {
    Settings.findById = origFindById;
    Settings.findByIdAndUpdate = origFindByIdAndUpdate;
    await new Promise((resolve) => server.close(resolve));
  }
});
