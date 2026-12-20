# Phase 2 — MongoDB Atlas schema and API contract

The storefront and admin UI already talk to async services in `src/services`. Phase 2 replaces the local-storage branch with the same JSON shapes over HTTP. Do not change React components when the API is connected.

## Switch

```bash
VITE_USE_REMOTE_API=true
VITE_API_BASE_URL=http://localhost:5000/api
```

`apiClient.js` joins `VITE_API_BASE_URL` with the paths below. If the base already ends in `/api`, a path that also starts with `/api` is not doubled. Responses are JSON. Errors use `{ "message": "..." }` and the matching HTTP status. Store name, currency, WhatsApp number, delivery, promotions, and the first catalog seed come from the root `.env`. See `.env.example`.

## Product

Collection: `products`

```js
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    sku: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    category: {
      type: String,
      required: true,
      enum: ["Apparel", "Accessories", "Footwear", "Beauty", "Home"],
      index: true,
    },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, default: null, min: 0 },
    stock: { type: Number, required: true, min: 0 },
    images: { type: [String], default: [] },
    imageFit: { type: String, enum: ["cover", "contain"], default: "cover" },
    featured: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false, index: true },
    offerBadge: { type: String, default: "" },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);
```

The frontend reads `_id`, `createdAt`, and `updatedAt`. Keep MongoDB’s default `_id` and let `timestamps: true` supply the dates. Return the plain object (`toJSON` with `virtuals` if you add any). Do not rename fields.

Suggested index:

```js
productSchema.index({ name: "text", description: "text", sku: "text" });
```

### Routes

| Method | Path | Service method | Body | Success |
| --- | --- | --- | --- | --- |
| GET | `/api/products` | `getProducts` | — | `Product[]` |
| GET | `/api/products/:id` | `getById` | — | `Product` or 404 |
| POST | `/api/products` | `create` | product fields without `_id` | `201 Product` |
| PUT | `/api/products/:id` | `update` | product fields | `Product` |
| PATCH | `/api/products/:id/stock` | `updateStockAndPrice` | `{ "stock": 4, "price": 7200 }` | `Product` |
| PATCH | `/api/products/:id/featured` | `toggleFeatured` | `{ "isFeatured": true }` | `Product` |
| DELETE | `/api/products/:id` | `remove` | — | `204` |

Create and update payload:

```json
{
  "name": "Stonewashed Linen Shirt",
  "category": "Apparel",
  "price": 4890,
  "compareAtPrice": 5900,
  "stock": 22,
  "sku": "MAD-APP-014",
  "description": "A relaxed shirt in garment-washed linen.",
  "images": ["https://images.example.com/linen.jpg"],
  "imageFit": "cover",
  "featured": true,
  "isFeatured": true,
  "offerBadge": "15% Off",
  "active": true
}
```

The server should generate `slug` from `name` and keep it unique. `compareAtPrice` may be `null`. `featured` stays in sync with `isFeatured` so older clients keep working. `offerBadge` is a short label such as `15% Off`.

## Promotions

Collection: `promotions`. One document, fixed id `promo_store`.

```js
const promotionSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "promo_store" },
    announcementBar: {
      isActive: { type: Boolean, default: false },
      message: { type: String, default: "" },
      ctaLabel: { type: String, default: "" },
      ctaTarget: { type: String, enum: ["catalog", "category", "product", "featured"], default: "catalog" },
      ctaCategory: { type: String, default: "" },
      tone: { type: String, enum: ["dark", "brand", "sale", "info"], default: "sale" },
    },
    promoModal: {
      isActive: { type: Boolean, default: false },
      image: { type: String, default: "" },
      eyebrow: { type: String, default: "" },
      headline: { type: String, default: "" },
      description: { type: String, default: "" },
      highlight: { type: String, default: "" },
      ctaLabel: { type: String, default: "" },
      ctaTarget: { type: String, enum: ["catalog", "category", "product", "featured"], default: "featured" },
      ctaCategory: { type: String, default: "" },
      ctaProductId: { type: String, default: "" },
      delayMs: { type: Number, default: 1500, min: 0 },
      frequency: { type: String, enum: ["once_per_session", "always"], default: "once_per_session" },
    },
    featuredSectionEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);
```

| Method | Path | Service method | Success |
| --- | --- | --- | --- |
| GET | `/api/promotions` | `getPromotions` | promotion config |
| PUT | `/api/promotions` | `updatePromotions` | promotion config |

Return the same nested shape the desk edits: `announcementBar`, `promoModal`, and `featuredSectionEnabled`, plus `_id` and `updatedAt`. The shop hides the bar, the popup, and the featured section when their active flags are false.

## Hero and product slider

Collection: `hero`. One document, fixed id `hero_store`. Media URLs are `http`, `https`, or a root-relative `/` path. Reject `javascript:` and `data:` before save. YouTube films are stored as the original URL; the shop builds a `youtube-nocookie.com` embed from an allowlisted host and an 11-character id.

```js
const heroSlideSchema = new mongoose.Schema(
  {
    id: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    mediaType: { type: String, enum: ["image", "video"], default: "image" },
    mediaUrl: { type: String, default: "" },
    posterUrl: { type: String, default: "" },
    eyebrow: { type: String, default: "" },
    title: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    primaryCtaLabel: { type: String, default: "" },
    primaryCtaTarget: { type: String, enum: ["catalog", "category", "product"], default: "catalog" },
    primaryCtaCategory: { type: String, default: "" },
    secondaryCtaLabel: { type: String, default: "" },
    secondaryCtaCategory: { type: String, default: "" },
    linkedProductId: { type: String, default: "" },
  },
  { _id: false }
);

const heroSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "hero_store" },
    mode: { type: String, enum: ["slides", "video"], default: "slides" },
    autoSlide: { type: Boolean, default: true },
    slideIntervalMs: { type: Number, enum: [3000, 5000, 7000, 10000], default: 5000 },
    video: { type: heroSlideSchema, default: () => ({}) },
    slides: { type: [heroSlideSchema], default: [] },
    productSlider: {
      autoSlide: { type: Boolean, default: true },
      intervalMs: { type: Number, enum: [2500, 3500, 4000, 6000], default: 3500 },
      source: { type: String, enum: ["featured", "all"], default: "featured" },
    },
  },
  { timestamps: true }
);
```

| Method | Path | Service method | Success |
| --- | --- | --- | --- |
| GET | `/api/hero` | `getHero` | hero config |
| PUT | `/api/hero` | `updateHero` | hero config |
| POST | `/api/hero/slides` | create slide, return hero config | hero config |
| PATCH | `/api/hero/slides/:id` | patch one slide, return hero config | hero config |
| DELETE | `/api/hero/slides/:id` | remove one slide, return hero config | hero config |

Phase 1 stores the whole document locally and writes it with `PUT /api/hero` when the remote switch is on. The slide routes are the Phase 2 shape for the same fields. Inactive slides stay in the document and are omitted from the shop rotation.

## Store settings

Collection: `settings`. One document, fixed id `store`.

```js
const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "store" },
    storeName: { type: String, required: true },
    tagline: { type: String, default: "" },
    announcement: { type: String, default: "" },
    whatsappNumber: { type: String, required: true },
    currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3 },
    deliveryFee: { type: Number, required: true, min: 0 },
    freeDeliveryThreshold: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);
```

| Method | Path | Service method | Success |
| --- | --- | --- | --- |
| GET | `/api/settings` | `getSettings` | settings object |
| PUT | `/api/settings` | `updateSettings` | settings object |

Seed this document on first boot so the shop never receives an empty settings payload.

## Orders

The bag already calls `orderService.createOrder` before opening WhatsApp, and the desk reads `getOrders`. Persist that payload so Phase 2 does not need a checkout rewrite.

Collection: `orders`

```js
const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true },
    phone: { type: String, required: true },
    city: { type: String, default: "" },
    address: { type: String, required: true },
    notes: { type: String, default: "" },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, required: true },
    total: { type: Number, required: true },
    currency: { type: String, required: true },
    channel: { type: String, default: "whatsapp" },
    status: {
      type: String,
      enum: ["whatsapp_pending", "confirmed", "cancelled"],
      default: "whatsapp_pending",
    },
  },
  { timestamps: true }
);
```

Phase 1 ids look like `prd_linen_shirt`. When moving seed data into Atlas, either keep string `_id` values or map them once. If you switch to ObjectIds, return those ids from the API and the UI will keep using `_id` as an opaque string.

| Method | Path | Service method | Success |
| --- | --- | --- | --- |
| GET | `/api/orders` | `getOrders` | `Order[]`, newest first |
| POST | `/api/orders` | `createOrder` | `201 Order` |

Decrement `stock` inside the create-order transaction so two checkouts cannot oversell the same piece. If stock is short, respond `409` with `{ "message": "..." }`. The service layer already throws `Error` with `message`, which the checkout form shows.

## Auth

Phase 1 checks a local desk password in `sessionStorage`. Phase 2 should replace only `AdminLogin`’s submit handler with `POST /api/auth/login`, store the token where `apiClient` can attach `Authorization`, and protect every mutating route. Catalog reads can stay public.

## CORS and images

Allow the Vite origin. Product image URLs stay absolute strings in `images[]`. The UI renders `images[0]` and falls back if the file fails to load.

## Web Push Subscriptions & Logs

### `push_subscriptions`

```js
{
  endpoint: String,       // unique index, https:// only
  expirationTime: Number | null,
  keys: {
    p256dh: String,
    auth: String,
  },
  userAgent: String,
  createdAt: Date,
  updatedAt: Date,
}
```

### `push_notification_logs`

```js
{
  title: String,          // max 80 chars
  body: String,           // max 200 chars
  url: String,            // root-relative "/" path
  image: String,          // optional https:// or "/" path
  sent: Number,
  failed: Number,
  pruned: Number,         // expired 404/410 subscriptions removed
  createdAt: Date,
}
```

Routes (implemented in Vercel Serverless `api/push/*` and mounted in `server/src/app.js`):

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/push/subscribe` | Public | Validate and upsert browser push subscription |
| POST | `/api/push/unsubscribe` | Public | Delete subscription by endpoint |
| GET | `/api/push/stats` | Admin (`ADMIN_PUSH_SECRET` or JWT) | Return configured state, subscriber count, and last 10 logs |
| POST | `/api/push/send` | Admin (`ADMIN_PUSH_SECRET` or JWT) | Broadcast push notification, prune `404`/`410`, log delivery counts |
