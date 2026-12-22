import assert from "node:assert/strict";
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
