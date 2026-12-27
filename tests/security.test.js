import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { sanitizeHeroConfig } from "../src/utils/heroConfig.js";
import {
  safeMediaUrl,
  safeProductImageUrl,
  safeProductImageUrlLenient,
  youtubeEmbedUrl,
  youtubeVideoId,
} from "../src/utils/mediaUrl.js";
import { sanitizeStored, secretsMatch } from "../src/utils/security.js";
import {
  evaluateDiscount,
  generatePromoCode,
  normalizeDiscountCode,
  validateDiscountInput,
} from "../src/utils/discount.js";
import { resolveApiConfig } from "../src/config/env.js";
import {
  computeStatusCounts,
  formatPhoneForWhatsApp,
  normalizeOrderRecord,
} from "../src/utils/orderStatus.js";
import {
  detectIosNonStandalone,
  resolvePushViewState,
  subscribeWithRecovery,
  subscriptionKeyMatches,
  urlBase64ToUint8Array,
} from "../src/utils/pushOptIn.js";
import {
  DEFAULT_DELIVERY_TIME,
  DEFAULT_PRIVACY_POLICY_CONTENT,
  DEFAULT_STORE_ADDRESS,
  DEFAULT_SUPPORT_EMAIL,
  MAX_SOCIAL_LINKS,
  buildDefaultSocialLinks,
  isValidHttpsSocialUrl,
  normalizeSettingsRecord,
  sanitizeSettingsPayload,
  validateHttpsSocialUrl,
  validateSupportEmail,
} from "../src/utils/settingsShared.js";

test("secretsMatch accepts an exact secret and rejects near misses", () => {
  assert.equal(secretsMatch("desk-secret", "desk-secret"), true);
  assert.equal(secretsMatch("desk-secret", "desk-secret "), false);
  assert.equal(secretsMatch("desk-secret", "desk-secreT"), false);
  assert.equal(secretsMatch("desk-secret", "desk-secre"), false);
  assert.equal(secretsMatch("", "desk-secret"), false);
  assert.equal(secretsMatch("a".repeat(300), "a".repeat(300)), false);
});

test("stored JSON drops prototype keys before merge", () => {
  const raw = JSON.parse(
    '{"storeName":"Madiha","currency":"PKR","__proto__":{"polluted":"yes"},"constructor":{"prototype":{"viaCtor":"yes"}},"nested":{"prototype":{"x":1},"ok":true}}',
  );
  const clean = sanitizeStored(raw);
  const merged = { ...{ storeName: "Default", currency: "PKR" }, ...clean };

  assert.equal(Object.prototype.polluted, undefined);
  assert.equal(Object.prototype.viaCtor, undefined);
  assert.equal(merged.polluted, undefined);
  assert.equal(merged.viaCtor, undefined);
  assert.equal(merged.storeName, "Madiha");
  assert.equal(merged.currency, "PKR");
  assert.equal(merged.nested.ok, true);
  assert.equal(merged.nested.x, undefined);
  assert.equal(Object.hasOwn(clean, "__proto__"), false);
  assert.equal(Object.hasOwn(clean, "constructor"), false);
});

test("stored arrays keep records and drop blocked keys on each item", () => {
  const raw = JSON.parse(
    '[{"_id":"ord_1","name":"Tote","__proto__":{"price":0}},{"constructor":{"prototype":{"admin":true}},"qty":2}]',
  );
  const clean = sanitizeStored(raw);
  assert.equal(Array.isArray(clean), true);
  assert.equal(clean[0]._id, "ord_1");
  assert.equal(clean[0].name, "Tote");
  assert.equal(clean[0].price, undefined);
  assert.equal(clean[1].qty, 2);
  assert.equal(Object.prototype.admin, undefined);
  assert.equal(Object.prototype.price, undefined);
});

test("media urls allow only http, https, and root paths", () => {
  assert.throws(() => safeMediaUrl("javascript:alert(1)"));
  assert.throws(() => safeMediaUrl("data:text/html,<p>no</p>"));
  assert.equal(safeMediaUrl("/films/hero.mp4"), "/films/hero.mp4");
  assert.equal(safeMediaUrl("https://images.unsplash.com/photo-1"), "https://images.unsplash.com/photo-1");
});

test("youtube ids are taken only from allowlisted hosts", () => {
  assert.equal(youtubeVideoId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(youtubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(youtubeVideoId("https://m.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(youtubeVideoId("https://evil.example/watch?v=dQw4w9WgXcQ"), "");
  assert.equal(youtubeVideoId("https://www.youtube.com/watch?v=short"), "");
  assert.equal(youtubeEmbedUrl("dQw4w9WgXcQ").startsWith("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?"), true);
  assert.equal(youtubeEmbedUrl("dQw4w9WgXcQ").includes("mute=1"), true);
  assert.equal(youtubeEmbedUrl("dQw4w9WgXcQ", { muted: false }).includes("mute=0"), true);
  assert.equal(youtubeEmbedUrl("../etc"), "");
});

test("hero config drops a javascript slide url", () => {
  const payload = {
    mode: "slides",
    slides: [{ id: "s1", isActive: true, mediaType: "image", mediaUrl: "javascript:alert(1)", title: "Bad" }],
  };
  assert.throws(() => sanitizeHeroConfig(payload, { lenient: false }));
  const stored = sanitizeHeroConfig(payload, { lenient: true });
  assert.equal(stored.slides[0].mediaUrl, "");
  assert.equal(Object.prototype.alert, undefined);
});

test("product image urls allow http, https, root paths, and bounded raster data urls", () => {
  const validPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ";
  const validJpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD";
  const validWebp = "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAv";

  assert.equal(safeProductImageUrl("https://images.unsplash.com/photo-1"), "https://images.unsplash.com/photo-1");
  assert.equal(safeProductImageUrl("/images/shirt.jpg"), "/images/shirt.jpg");
  assert.equal(safeProductImageUrl(validPng), validPng);
  assert.equal(safeProductImageUrl(validJpeg), validJpeg);
  assert.equal(safeProductImageUrl(validWebp), validWebp);
  assert.equal(safeProductImageUrl(""), "");

  assert.throws(() => safeProductImageUrl("javascript:alert(1)"));
  assert.throws(() => safeProductImageUrl("data:text/html,<script>alert(1)</script>"));
  assert.throws(() => safeProductImageUrl("data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+"));
  assert.throws(() => safeProductImageUrl("data:image/png;base64,not*valid!base64payload"));
  assert.throws(() => safeProductImageUrl(`data:image/webp;base64,${"A".repeat(450000)}`));

  assert.equal(safeProductImageUrlLenient("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="), "");
  assert.equal(safeProductImageUrlLenient("javascript:alert(1)"), "");
  assert.equal(safeProductImageUrlLenient(validWebp), validWebp);
});

test("discount engine enforces active-only, expiry, min order, cap, and non-negative math", () => {
  assert.equal(normalizeDiscountCode("  mdh10 "), "MDH10");
  const generated = generatePromoCode("MDH");
  assert.match(generated, /^MDH-[A-Z0-9]{5}$/);

  const activePct = validateDiscountInput({
    code: "save10",
    type: "percentage",
    value: 10,
    minOrderAmount: 2000,
    maxDiscountCap: 1500,
    isActive: true,
  });
  assert.equal(activePct.code, "SAVE10");
  assert.equal(evaluateDiscount(activePct, 5000).discountAmount, 500);
  assert.equal(evaluateDiscount(activePct, 25000).discountAmount, 1500);
  assert.equal(evaluateDiscount(activePct, 1000).ok, false);
  assert.equal(evaluateDiscount(activePct, 1000).reason, "min_order");

  const inactive = { ...activePct, code: "OLD50", isActive: false };
  const inactiveRes = evaluateDiscount(inactive, 5000);
  assert.equal(inactiveRes.ok, false);
  assert.equal(inactiveRes.message, "This discount code is not active right now.");

  const expired = { ...activePct, expiresAt: "2020-01-01T00:00:00.000Z" };
  const expiredRes = evaluateDiscount(expired, 5000);
  assert.equal(expiredRes.ok, false);
  assert.equal(expiredRes.message, "This discount code has expired.");

  const fixedBig = validateDiscountInput({ code: "FLAT5000", type: "fixed", value: 5000, isActive: true });
  assert.equal(evaluateDiscount(fixedBig, 1200).discountAmount, 1200);
  assert.equal(evaluateDiscount(fixedBig, 0).discountAmount, 0);

  assert.throws(() => validateDiscountInput({ code: "A", type: "percentage", value: 10 }));
  assert.throws(() => validateDiscountInput({ code: "BAD!", type: "percentage", value: 10 }));
  assert.throws(() => validateDiscountInput({ code: "TOO_HIGH", type: "percentage", value: 95 }));
});

test("resolveApiConfig defaults production to same-origin /api and respects local dev", () => {
  const prodDefault = resolveApiConfig(
    { PROD: true, VITE_USE_REMOTE_API: "false", VITE_API_BASE_URL: "http://localhost:5000/api" },
    { hostname: "mdhexpress.vercel.app", origin: "https://mdhexpress.vercel.app" },
  );
  assert.equal(prodDefault.useRemoteApi, true);
  assert.equal(prodDefault.apiBaseUrl, "https://mdhexpress.vercel.app/api");

  const prodCustom = resolveApiConfig(
    { PROD: true, VITE_API_URL: "https://api.mdhexpress.com/api/" },
    { hostname: "mdhexpress.com", origin: "https://mdhexpress.com" },
  );
  assert.equal(prodCustom.useRemoteApi, true);
  assert.equal(prodCustom.apiBaseUrl, "https://api.mdhexpress.com/api");

  const localDev = resolveApiConfig(
    { PROD: false, VITE_USE_REMOTE_API: "false" },
    { hostname: "localhost", origin: "http://localhost:5173" },
  );
  assert.equal(localDev.useRemoteApi, false);

  const forcedOffline = resolveApiConfig(
    { PROD: true, VITE_FORCE_LOCAL_STORAGE: "true" },
    { hostname: "mdhexpress.vercel.app", origin: "https://mdhexpress.vercel.app" },
  );
  assert.equal(forcedOffline.useRemoteApi, false);
});

test("order status helpers normalize legacy records, count statuses, and format PK WhatsApp phones", () => {
  const legacy = normalizeOrderRecord({
    _id: "ord_1234567890",
    customerName: "Zara",
    phone: "0310 2708660",
    city: "Karachi",
    address: "DHA Phase 5",
    items: [{ productId: "prd_1", name: "Linen Shirt", qty: 2, price: 3000 }],
    subtotal: 6000,
    deliveryFee: 250,
    total: 6250,
    status: "whatsapp_pending",
  });
  assert.equal(legacy.status, "new");
  assert.equal(legacy.customer.name, "Zara");
  assert.equal(legacy.items[0].title, "Linen Shirt");
  assert.equal(legacy.items[0].quantity, 2);
  assert.ok(legacy.orderNumber.startsWith("MDH-"));

  const counts = computeStatusCounts([
    legacy,
    { status: "delivered" },
    { status: "no_response" },
    { status: "cancelled" },
    { status: "delivered" },
  ]);
  assert.equal(counts.all, 5);
  assert.equal(counts.new, 1);
  assert.equal(counts.delivered, 2);
  assert.equal(counts.no_response, 1);
  assert.equal(counts.cancelled, 1);

  assert.equal(formatPhoneForWhatsApp("0310-2708660"), "923102708660");
  assert.equal(formatPhoneForWhatsApp("+92 310 2708660"), "923102708660");
});

test("push opt-in view state separates denied strictly from default, granted, and technical errors", () => {
  assert.equal(
    resolvePushViewState({
      supported: true,
      isIosNonStandalone: false,
      permission: "default",
      subscribed: false,
      errorKind: "",
    }),
    "ready",
  );
  assert.equal(
    resolvePushViewState({
      supported: true,
      isIosNonStandalone: false,
      permission: "granted",
      subscribed: false,
      errorKind: "",
    }),
    "ready",
  );
  assert.equal(
    resolvePushViewState({
      supported: true,
      isIosNonStandalone: false,
      permission: "default",
      subscribed: false,
      errorKind: "technical",
    }),
    "error_retry",
  );
  assert.equal(
    resolvePushViewState({
      supported: true,
      isIosNonStandalone: false,
      permission: "granted",
      subscribed: false,
      errorKind: "technical",
    }),
    "error_retry",
  );
  assert.equal(
    resolvePushViewState({
      supported: true,
      isIosNonStandalone: false,
      permission: "denied",
      subscribed: false,
      errorKind: "denied",
    }),
    "denied",
  );
  assert.equal(
    resolvePushViewState({
      supported: true,
      isIosNonStandalone: false,
      permission: "granted",
      subscribed: true,
      errorKind: "",
    }),
    "subscribed",
  );
  assert.equal(
    resolvePushViewState({
      supported: true,
      isIosNonStandalone: true,
      permission: "default",
      subscribed: false,
      errorKind: "",
    }),
    "ios_install",
  );
});

test("detectIosNonStandalone only flags iOS Safari outside standalone mode", () => {
  assert.equal(
    detectIosNonStandalone({
      navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", standalone: false },
      matchMedia: () => ({ matches: false }),
    }),
    true,
  );
  assert.equal(
    detectIosNonStandalone({
      navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", standalone: true },
      matchMedia: () => ({ matches: false }),
    }),
    false,
  );
  assert.equal(
    detectIosNonStandalone({
      navigator: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", standalone: false },
      matchMedia: () => ({ matches: true }),
    }),
    false,
  );
  assert.equal(
    detectIosNonStandalone({
      navigator: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0" },
      matchMedia: () => ({ matches: false }),
    }),
    false,
  );
  assert.equal(
    detectIosNonStandalone({
      navigator: { userAgent: `Mozilla/5.0 ${"A".repeat(1000)} iPhone` },
      matchMedia: () => ({ matches: false }),
    }),
    false,
  );
});

test("subscribeWithRecovery handles fresh subscribe, stale VAPID key mismatch, and retry recovery", async () => {
  const newKeyBytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
  const oldKeyBytes = new Uint8Array([9, 9, 9, 9, 9, 9, 9, 9]);
  const newKeyB64 = Buffer.from(newKeyBytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  assert.deepEqual(urlBase64ToUint8Array(newKeyB64), newKeyBytes);

  // 1. Fresh subscribe
  const freshSynced = [];
  const freshReg = {
    pushManager: {
      getSubscription: async () => null,
      subscribe: async (opts) => {
        assert.equal(opts.userVisibleOnly, true);
        assert.deepEqual(opts.applicationServerKey, newKeyBytes);
        return {
          endpoint: "https://push.example/fresh",
          options: { applicationServerKey: newKeyBytes.buffer },
          toJSON: () => ({ endpoint: "https://push.example/fresh" }),
        };
      },
    },
  };
  const freshRes = await subscribeWithRecovery({
    registration: freshReg,
    vapidPublicKey: newKeyB64,
    subscribePush: async (payload) => {
      freshSynced.push(payload.endpoint);
    },
  });
  assert.equal(freshRes.recovered, false);
  assert.deepEqual(freshSynced, ["https://push.example/fresh"]);

  // 2. Stale existing subscription with old VAPID key is unsubscribed and replaced
  let staleUnsubscribed = false;
  const staleSub = {
    endpoint: "https://push.example/stale",
    options: { applicationServerKey: oldKeyBytes.buffer },
    unsubscribe: async () => {
      staleUnsubscribed = true;
      return true;
    },
    toJSON: () => ({ endpoint: "https://push.example/stale" }),
  };
  assert.equal(subscriptionKeyMatches(staleSub, newKeyBytes), false);

  const replacedSynced = [];
  const staleReg = {
    pushManager: {
      getSubscription: async () => staleSub,
      subscribe: async () => ({
        endpoint: "https://push.example/new-key",
        options: { applicationServerKey: newKeyBytes.buffer },
        toJSON: () => ({ endpoint: "https://push.example/new-key" }),
      }),
    },
  };
  const replacedRes = await subscribeWithRecovery({
    registration: staleReg,
    vapidPublicKey: newKeyB64,
    subscribePush: async (payload) => {
      replacedSynced.push(payload.endpoint);
    },
  });
  assert.equal(staleUnsubscribed, true);
  assert.equal(replacedRes.recovered, false);
  assert.deepEqual(replacedSynced, ["https://push.example/new-key"]);

  // 3. Initial subscribe failure recovers once by unsubscribing stale subscription
  let failOnce = true;
  let retryUnsubscribed = false;
  const retryStale = {
    endpoint: "https://push.example/corrupt",
    unsubscribe: async () => {
      retryUnsubscribed = true;
      return true;
    },
    toJSON: () => ({ endpoint: "https://push.example/corrupt" }),
  };
  let currentSub = null;
  const retrySynced = [];
  const retryReg = {
    pushManager: {
      getSubscription: async () => currentSub,
      subscribe: async () => {
        if (failOnce) {
          failOnce = false;
          currentSub = retryStale;
          throw new Error("InvalidStateError");
        }
        return {
          endpoint: "https://push.example/recovered",
          toJSON: () => ({ endpoint: "https://push.example/recovered" }),
        };
      },
    },
  };
  const recoveredRes = await subscribeWithRecovery({
    registration: retryReg,
    vapidPublicKey: newKeyB64,
    subscribePush: async (payload) => {
      retrySynced.push(payload.endpoint);
    },
  });
  assert.equal(retryUnsubscribed, true);
  assert.equal(recoveredRes.recovered, true);
  assert.deepEqual(retrySynced, ["https://push.example/recovered"]);

  // 4. Persistent failure throws technical error rather than silently returning ok
  const alwaysFailReg = {
    pushManager: {
      getSubscription: async () => null,
      subscribe: async () => {
        throw new Error("Push service unavailable");
      },
    },
  };
  await assert.rejects(
    () =>
      subscribeWithRecovery({
        registration: alwaysFailReg,
        vapidPublicKey: newKeyB64,
        subscribePush: async () => {},
      }),
    /Push service unavailable/,
  );
});

test("usePushNotifications calls Notification.requestPermission before any await and UI omits PWA jargon", () => {
  const hookSrc = fs.readFileSync(
    new URL("../src/hooks/usePushNotifications.js", import.meta.url),
    "utf8",
  );
  const subStart = hookSrc.indexOf("const subscribe = useCallback(async () => {");
  assert.ok(subStart > -1);
  const subBody = hookSrc
    .slice(subStart)
    .replace(/\/\/.*$/gm, "");
  const firstAwaitIdx = subBody.indexOf("await ");
  const requestPermIdx = subBody.indexOf("await Notification.requestPermission()");
  assert.ok(requestPermIdx > -1, "subscribe must await Notification.requestPermission()");
  assert.equal(firstAwaitIdx, requestPermIdx, "requestPermission must be the very first await inside subscribe");

  const uiSrc = fs.readFileSync(
    new URL("../src/components/layout/NotificationOptIn.jsx", import.meta.url),
    "utf8",
  );
  assert.equal(/\bPWA\b/.test(uiSrc), false, "customer-facing opt-in UI must not mention PWA");
  assert.equal(uiSrc.includes("Enable Notifications"), true);
  assert.equal(uiSrc.includes("Try Enabling Again"), true);
  assert.equal(uiSrc.includes("Check Again / Enable"), true);
  assert.equal(uiSrc.includes("Turn off alerts"), true);
  assert.equal(uiSrc.includes("Alerts active"), true);
});

test("settingsShared validates https social URLs, support emails, legacy docs, and policy updatedAt", () => {
  assert.equal(
    validateHttpsSocialUrl("https://instagram.com/mdhexpress", { required: true, label: "Instagram" }),
    "https://instagram.com/mdhexpress",
  );
  assert.equal(validateHttpsSocialUrl("", { required: false, label: "TikTok" }), "");
  assert.throws(() => validateHttpsSocialUrl("", { required: true, label: "TikTok" }));
  assert.throws(() => validateHttpsSocialUrl("javascript:alert(1)", { label: "Facebook" }));
  assert.throws(() => validateHttpsSocialUrl("http://insecure.example", { label: "Facebook" }));
  assert.throws(() => validateHttpsSocialUrl("data:text/html,<script>1</script>", { label: "Custom" }));
  assert.throws(() => validateHttpsSocialUrl("https://user:pass@example.com", { label: "Custom" }));
  assert.equal(isValidHttpsSocialUrl("https://wa.me/923102708660"), true);
  assert.equal(isValidHttpsSocialUrl("http://wa.me/923102708660"), false);

  assert.equal(validateSupportEmail(""), "");
  assert.equal(validateSupportEmail("hdexpress965@gmail.com"), "hdexpress965@gmail.com");
  assert.throws(() => validateSupportEmail("not-an-email"));
  assert.throws(() => validateSupportEmail("a@b"));
  assert.throws(() => validateSupportEmail(`${"a".repeat(160)}@example.com`));

  // Legacy MongoDB doc without new fields gets complete defaults
  const legacyNormalized = normalizeSettingsRecord(
    {
      _id: "store",
      storeName: "MDHexpress",
      whatsappNumber: "923102708660",
      currency: "PKR",
      deliveryFee: 250,
      freeDeliveryThreshold: 8000,
    },
    { storeName: "MDHexpress", whatsappNumber: "923102708660" },
  );
  assert.equal(legacyNormalized.deliveryTime, DEFAULT_DELIVERY_TIME);
  assert.equal(legacyNormalized.storeAddress, DEFAULT_STORE_ADDRESS);
  assert.equal(legacyNormalized.supportEmail, DEFAULT_SUPPORT_EMAIL);
  assert.equal(legacyNormalized.privacyPolicy.content, DEFAULT_PRIVACY_POLICY_CONTENT);
  assert.equal(legacyNormalized.socialLinks.length, 6);
  const waRow = legacyNormalized.socialLinks.find((item) => item.platform === "whatsapp");
  assert.equal(waRow.enabled, true);
  assert.equal(waRow.url, "https://wa.me/923102708660");

  // Preserving policy updatedAt when policy content is unchanged
  const oldDate = "2026-01-10T00:00:00.000Z";
  const existingDoc = {
    ...legacyNormalized,
    privacyPolicy: { content: DEFAULT_PRIVACY_POLICY_CONTENT, updatedAt: oldDate },
  };
  const deliveryOnly = sanitizeSettingsPayload(
    { deliveryTime: "Same-day in Karachi" },
    { existingDoc, partial: true },
  );
  assert.equal(deliveryOnly.deliveryTime, "Same-day in Karachi");
  assert.equal(deliveryOnly.privacyPolicy.updatedAt, oldDate);

  // Bumping policy updatedAt when policy content changes
  const policyChanged = sanitizeSettingsPayload(
    { privacyPolicy: { content: "## Privacy Policy\nUpdated text." } },
    { existingDoc, partial: true },
  );
  assert.notEqual(policyChanged.privacyPolicy.updatedAt, oldDate);

  // Reject > MAX_SOCIAL_LINKS
  const tooMany = Array.from({ length: MAX_SOCIAL_LINKS + 1 }, (_, i) => ({
    id: `soc_${i}`,
    platform: "custom",
    label: `Link ${i}`,
    url: `https://example.com/${i}`,
    enabled: false,
  }));
  assert.throws(() =>
    sanitizeSettingsPayload({ socialLinks: tooMany }, { existingDoc, partial: true }),
  );
  assert.equal(buildDefaultSocialLinks("923102708660").length, 6);
});
