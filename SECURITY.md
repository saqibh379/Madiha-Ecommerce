# Madiha security memory

Read this file before changing auth, inputs, parsers, APIs, headers, crypto, storage, or deployment config. Re-check every control you touch before finishing the task. Do not mark a control pass unless the current code still matches the file references below.

This app is a Phase 1 browser storefront. There is no Express server, database, or identity provider in the repo. Controls that need those systems are guardrails for later phases, not claims that the shop is already secure.

## 1. Agent pre-flight

Before editing, answer these:

1. Which of the 20 controls does this change touch?
2. Does the change add a login identifier, token, parser, merge, regex, redirect, header, cookie, or crypto call?
3. If yes, does the new code follow the Do / Don't rules in this file?
4. After the edit, are the cited files still the place the protection lives? Update this file if a path moves.

`CONTEXT_HANDOFF.md` points here. Before a Vercel deploy or custom domain change, also read `vercel.md`. `CLAUDE.md`, `AGENTS.md`, and `GEMINI.md` are not in the repo.

## 2. Twenty-point matrix

| # | Control | Status | Where it lives | When a guardrail becomes mandatory |
| --- | --- | --- | --- | --- |
| 1 | Username truncation and identity collisions | N/A — GUARDRAIL | No login usernames. Customer name is order text in `src/services/orderService.js`. | Phase 2 auth. Canonicalize before storage, enforce unique canonical form, test overlong input and trailing spaces. Do not invent a 30-character cutoff. |
| 2 | Unicode homograph username cloning | N/A — GUARDRAIL | No login identifiers. Display names (customer, store, product) stay Unicode on purpose. | Phase 2 auth. ASCII-only login id, plus a separate display name. Do not rely on NFKC alone. |
| 3 | Forged SAML logins | N/A — GUARDRAIL | No SAML library or assertion parser. | If SAML is added, read attributes only from the assertion element the library verified. |
| 4 | Microsoft OAuth email spoofing | N/A — GUARDRAIL | No Microsoft or OAuth client. | If Microsoft login is added, verify signature, issuer, audience, and expiry with the provider library. Link accounts on `tid`+`oid` or `sub`. Never merge on email alone. |
| 5 | 2FA brute force via GraphQL aliases | N/A — GUARDRAIL | No GraphQL server and no 2FA. | If GraphQL and 2FA are added, limit aliases and complexity, and count every verification attempt inside the resolver, including batched operations. |
| 6 | 2FA TOTP replay | N/A — GUARDRAIL | No TOTP. | If TOTP is added, atomically store the accepted time step in shared durable storage. Do not store raw codes or use a fixed 60-second cache as the only replay check. |
| 7 | JWT algorithm confusion | FIXED (Phase 2 API) | `verifyAdminToken` in `server/src/utils/security.js` passes explicit `algorithms: ["HS256"]` allowlist and verifies `role === "admin"`. `requireAdmin` in `server/src/middleware/auth.js` protects all mutating routes and `GET /api/orders`. | Keep explicit `algorithms` allowlist on every `jwt.verify` call. Never trust the token header. |
| 8 | Predictable `Math.random()` tokens | PASS | Order ids `src/services/orderService.js` (`crypto.randomUUID`). Product ids `src/services/productService.js` (`crypto.randomUUID`). No `Math.random` in `src`. SKU fallback uses `Date.now` and is not an auth lookup key. | Keep using Web Crypto for any new token, order id, session id, OTP, or invite code. |
| 9 | Token timing attacks | FIXED | Frontend Phase 1 fallback uses `src/utils/security.js` `secretsMatch`. Phase 2 API login uses `constantTimePasswordMatch` (`crypto.timingSafeEqual` on SHA-256 digests) in `server/src/utils/security.js`. | Keep constant-time comparison for all credential checks. |
| 10 | Cookie padding oracle | N/A — GUARDRAIL | No custom cookie crypto and no AES-CBC. | If cookies or payloads are encrypted, use AES-256-GCM with a unique IV and a checked auth tag. |
| 11 | HTTP/2 Rapid Reset | INFRASTRUCTURE-DEPENDENT | No production proxy or Node server in the repo. Vite is the dev server only (`vite.config.js`). | On the host that terminates HTTP/2 (Cloudflare, Nginx, Caddy, or the platform edge), confirm the vendor Rapid Reset advisory is patched and stream/`RST_STREAM` limits are set. |
| 12 | HTTP request smuggling | INFRASTRUCTURE-DEPENDENT | No Nginx, Express, or other request parser config in the repo. | The edge and origin must reject requests that send both `Content-Length` and `Transfer-Encoding`. Re-check when `server/` is added. |
| 13 | Web cache poisoning via headers | PASS | API URLs come from `VITE_API_BASE_URL` in `src/config/appConfig.js` and `src/services/apiClient.js`. Hero media URLs and promo modal banner URLs (`src/services/promotionService.js`, `src/features/storefront/components/PromoOfferModal.jsx`) go through `safeMediaUrl` (`http`, `https`, or `/` path) and product images go through `safeProductImageUrl` in `src/utils/mediaUrl.js` (also allowing bounded raster `data:image/{jpeg,png,webp};base64,`). No `X-Forwarded-Host` reflection. | Any new redirect, canonical, or asset URL must come from validated env config, not from a request header. |
| 14 | Rate-limit bypass via spoofed IP | FIXED (Phase 2 API) | `createLoginRateLimiter` in `server/src/middleware/auth.js` uses `req.socket.remoteAddress` by default and trusts `req.ip` only when `TRUST_PROXY=true` in `server/.env`. | On production deployment, set `TRUST_PROXY=true` only when the origin sits behind a verified reverse proxy. |
| 15 | Row-level security on SQL views | N/A — GUARDRAIL | No PostgreSQL. The data plan is MongoDB Atlas (`docs/MONGODB_ATLAS_SCHEMA.md`). | If SQL views are added, set `security_invoker=true` where intended and test table RLS as the real client role. |
| 16 | ReDoS | PASS | Patterns are linear and bounded: currency `src/services/settingsService.js` (length check, then `^[A-Z]{3}$`), digits-only phone replaces, slug `src/services/productService.js`, WhatsApp digits `src/utils/whatsapp.js`, iOS UA check `src/hooks/usePWAInstall.js`. YouTube ids and uploaded image base64 payloads are checked character by character in `src/utils/mediaUrl.js`, not with a backtracking expression. | New regex must be linear. Cap the input length before the regex runs. No nested quantifiers on user text. |
| 17 | Prototype pollution | FIXED | `sanitizeStored` in `src/utils/security.js` (frontend) and `sanitizeBody` / `sanitizeMiddleware` in `server/src/utils/security.js` and `server/src/middleware/sanitize.js` (API) drop `__proto__`, `constructor`, and `prototype` before merge. | Any new deep merge or query parser must use these helpers or `Object.create(null)` / `Map`. |
| 18 | Server-side template injection | PASS | UI is React JSX. No `dangerouslySetInnerHTML`, `innerHTML`, EJS, Pug, Handlebars, or Jinja. Text renders as React children. | Keep user text in JSX children or attributes React escapes. Do not build HTML strings from input. |
| 19 | XML external entities | N/A — GUARDRAIL | No XML or SVG parser. `public/favicon.svg` is a static file. | If XML or untrusted SVG is parsed, disable DTDs and external entities. |
| 20 | Cross-site WebSocket hijacking | N/A — GUARDRAIL | The app opens no WebSocket. Vite HMR is a dev-tool socket, not an app endpoint. | If the app adds a WebSocket, check `Origin` against an allowlist and require a short-lived one-time ticket. Do not rely on cookies alone. |

## 3. Coding rules

Do:

- Generate tokens and record ids with `crypto.randomUUID()` or `crypto.getRandomValues()`.
- Compare secrets with `secretsMatch` (`src/utils/security.js`). Do not return early on length.
- Run `sanitizeStored` on every `JSON.parse` of localStorage, API JSON, or query objects before spreading or assigning.
- Cap string length before a regex. Keep patterns linear.
- Build API and redirect URLs from `appConfig` / validated env values.
- Keep secrets out of `VITE_` variables. `VITE_ADMIN_PASSWORD` is a Phase 1 exception and must not be copied into new features.

Don't:

- Don't use `Math.random()` for tokens, order ids, OTPs, sessions, or invite codes.
- Don't compare secrets with `===` or `!==`.
- Don't copy `__proto__`, `constructor`, or `prototype` from parsed objects.
- Don't call `jwt.verify` without an explicit algorithm allowlist.
- Don't merge accounts on email alone.
- Don't reflect `X-Forwarded-Host` or trust `X-Forwarded-For` from the open internet.
- Don't concatenate user input into HTML or template source.
- Don't add SAML, GraphQL 2FA, TOTP, cookie encryption, SQL views, XML parsing, or WebSockets without implementing the matching guardrail above.

## 4. Infrastructure checklist

Verify these outside the repo before a public deploy:

- HTTP/2 Rapid Reset: patched edge, limited concurrent streams, limited `RST_STREAM` abuse.
- Request smuggling: reject requests that carry both `Content-Length` and `Transfer-Encoding`.
- Trusted proxy: forwarding headers accepted only from the real proxy hop. Origin not reachable directly.
- TLS: HTTPS only, HSTS at the edge, no mixed content.
- Cache: cache keys must not depend on unkeyed host headers. This static app does not generate those URLs.
- Phase 2 API: JWT allowlist, server-side desk auth, no admin password in the frontend bundle, MongoDB access control as documented in `docs/MONGODB_ATLAS_SCHEMA.md`.
- Vercel: follow `vercel.json` and `vercel.md`. Do not commit `.env` or `.vercel`. Confirm the live A/CNAME values in the Vercel domain panel before editing DNS.

## 5. Residual Phase 1 risk

Desk access is not a server boundary. `VITE_ADMIN_PASSWORD` is still compiled into the frontend, and `src/App.jsx` treats `sessionStorage` flag `"1"` as signed-in. A person with the built JavaScript, or with DevTools on the same browser, can open the Desk. Constant-time compare and removing the password from the login screen do not change that. Replace this with server JWT in Phase 2. Do not hide the same password behind extra client-side hashing and call it fixed.

## 6. Audit log

### 2026-12-05

Inspected the Phase 1 React/Vite app. No backend, SAML, OAuth, GraphQL, TOTP, JWT verify, cookie crypto, PostgreSQL, XML parser, or app WebSocket exists.

Fixed:

- Desk password compare moved from `!==` to `secretsMatch` (fixed 256-step compare). The login screen no longer prints the password.
- Stored JSON is sanitized before merge so `__proto__`, `constructor`, and `prototype` keys are dropped.
- Currency regex now runs only after a length check of 3.

Verified:

- `node --test tests/security.test.js`
- `npm run build`

Not fixed, on purpose: client-bundled desk password and the sessionStorage gate. Those need Phase 2.

### 2026-12-05 — Hero media

Added hero and product sliders. New media URLs pass `safeMediaUrl` (`src/utils/mediaUrl.js`): only `http`, `https`, or a root-relative path. YouTube ids are read with `new URL()` from `youtube.com`, `www.youtube.com`, `m.youtube.com`, and `youtu.be`, then checked as 11 safe characters. The embed URL is built by the app. Hero saves run through `sanitizeStored` before field copy.

Verified: `node --test tests/security.test.js` covers rejected `javascript:` and `data:` URLs, YouTube allowlist, and lenient blanking of a bad stored slide.

### 2026-12-05 — Vercel config

Added `vercel.json` (SPA rewrite, fresh `sw.js` and manifest, nosniff, SAMEORIGIN, referrer policy, camera/mic/geo off). Node `20.x` was initially set in `package.json` (upgraded to `26.x` on 2026-12-20). `.vercel` is gitignored. Deploy steps live in `vercel.md`. No production deploy and no custom domain were applied.

### 2026-12-13 — Product image upload & card fitting

Added client-side raster image upload optimization (`src/utils/imageUpload.js`) and `safeProductImageUrl` / `safeProductImageUrlLenient` (`src/utils/mediaUrl.js`). Uploaded files are restricted to JPEG/PNG/WebP, re-encoded through HTML canvas to strip non-raster payloads, capped at 450,000 characters, and validated character by character for base64 data. Hero media remains restricted to `safeMediaUrl` (`http`, `https`, `/` only). `ProductImage` (`src/components/common/ProductImage.jsx`) enforces `safeProductImageUrlLenient` and frames any image dimensions safely.

### 2026-12-20 — QA smoke fixes

Enforced `safeMediaUrl` on promo modal banner images in `src/services/promotionService.js` (rejecting unsafe URLs on save and blanking them on read) and in `src/features/storefront/components/PromoOfferModal.jsx` (with error-state reset on URL change). Added linear digit validation to checkout phone numbers (`src/features/cart/WhatsAppCheckoutForm.jsx`, `src/services/orderService.js`). Added `mute` parameter support on `youtubeEmbedUrl` in `src/utils/mediaUrl.js`.

### 2026-12-20 — Phase 2 Express + MongoDB Atlas API

Added `server/` backend with Mongoose schemas matching `docs/MONGODB_ATLAS_SCHEMA.md`, `helmet`, strict `CORS_ORIGINS` allowlist, recursive `sanitizeMiddleware`, `constantTimePasswordMatch` (`crypto.timingSafeEqual`), HS256-allowlisted JWT auth (`verifyAdminToken`), per-IP login rate limiter, atomic stock decrement with compensation rollback on `POST /api/orders`, and server-side media URL validation. Backend secrets (`MONGODB_URI`, `JWT_SECRET`, `ADMIN_PASSWORD`) live exclusively in gitignored `server/.env`. Frontend `apiClient` attaches Bearer tokens from `sessionStorage`, sanitizes API JSON responses, and clears tokens on `401`.

### 2026-12-20 — PWA update prompt & Web Push API

Switched PWA service worker to `injectManifest` (`src/sw.js`) with `registerType: "prompt"` and excluded `/api/` from SPA fallback rewrites in `vercel.json`. Added Vercel Serverless push routes (`api/push/{subscribe,unsubscribe,stats,send}.js` + `_lib/pushServer.js`) with `https://` endpoint validation, prototype-pollution stripping (`sanitizeObject`), constant-time `ADMIN_PUSH_SECRET` auth (`crypto.timingSafeEqual`), HS256 JWT fallback verification, strict title/body length bounds (80/200 chars), safe `image`/`url` validation, and automatic pruning of expired (`404`/`410`) push subscriptions. Only `VITE_VAPID_PUBLIC_KEY` is exposed to the frontend.

### 2026-12-21 — Store Desk upgrade (Modals, Discounts, Multi-Image & Push Media)

- Added `custom_modals` (`server/src/models/CustomModal.js`, `server/src/routes/modalRoutes.js`) with `requireAdmin` protection, `safeProductImageUrl` validation, and atomic single-active enforcement.
- Added `discount_codes` (`server/src/models/DiscountCode.js`, `server/src/routes/discountRoutes.js`, `src/utils/discount.js`, `server/src/utils/discount.js`) with linear code validation, `crypto.getRandomValues` / `crypto.randomFillSync` code generation, strict `isActive === true` & expiry checks, bounded math (no negative/`NaN` totals), and server-side re-validation on `POST /api/orders` with stock rollback on rejection.
- Added `push_media` endpoint (`api/push/media.js` + `handlePushMedia`) restricted to authenticated admin uploads of bounded JPEG/PNG/WebP base64 images (blocks SVG/HTML) and served with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'`.
- Expanded `products` to dynamic validated categories (2–40 chars) and up to 6 validated images per piece, plus `PATCH /api/products/:id/status`.

### 2026-12-27 — Vercel Serverless Store API (`api/store.js`) & Same-Origin Live Sync

- Mounted full Express store/admin API via a single Vercel Serverless entry (`api/store.js`, total 6 functions under Hobby's 12 limit) with cached MongoDB pooling (`bufferCommands: false`, `maxPoolSize: 5`), one-time `system_meta` `initial_seed` guard, pre-parsed body guard, `Cache-Control: no-store` on dynamic `/api/*` routes, and Workbox `NetworkOnly` for `/api/*`.
- Restricted CORS to explicit `CORS_ORIGINS`, Vercel deployment URLs, and verified same-origin `Origin` matching `Host` (rejecting untrusted third-party origins with `403`).
- Protected `POST /api/products/sync` with `requireAdmin` JWT auth, product image validation (`safeProductImageUrl`), and bounded batch size (`1..25`).
- Defaulted production frontend (`src/config/env.js`) to same-origin `/api` with no silent `localStorage` fallback; failed mutations show explicit error toasts and clear stale tokens on `401`.

### 2026-12-27 — Admin Carts Management (`/admin/carts` & `/api/orders*`)

- Added admin-only `GET /api/orders`, `PATCH /api/orders/:id`, `PATCH /api/orders/bulk-status`, `DELETE /api/orders/:id`, and `POST /api/orders/bulk-delete` inside the existing `api/store.js` serverless handler (still 6/12 Hobby limit).
- Enforced HS256 JWT `requireAdmin` on all read/update/delete endpoints, strict status enum allowlist (`new`, `confirmed`, `processing`, `dispatched`, `delivered`, `no_response`, `cancelled`), linear order ID validation (`isValidOrderId`), bounded bulk arrays (max 200), literal substring search (no user regex / ReDoS), and `Cache-Control: no-store` / SW `NetworkOnly`.
- Order statuses and internal `adminNote` remain strictly private to `/admin/carts`.

### 2026-12-27 — Shop Settings: Delivery Time, Store Address, Social Links & Privacy Policy

- Shared pure-JS defaults and validators live in `src/utils/settingsShared.js` (used by both frontend and `server/src/routes/settingsRoutes.js`).
- Enforced strict `https://` URL validation (`validateHttpsSocialUrl`) on `socialLinks` (max 12 items, rejecting `javascript:`, `data:`, `http:`, credentials, and malformed hosts with `400`), bounded linear `supportEmail` check (max 160 chars, no backtracking regex), and `privacyPolicy.content` length cap (15,000 chars).
- Protected both `PUT /api/settings` and `PATCH /api/settings` with HS256 JWT `requireAdmin` and set `Cache-Control: no-store` on all settings responses (still 6/12 Vercel Hobby serverless functions).
- `src/features/storefront/pages/PrivacyPolicyPage.jsx` parses `## ` headings, `- ` list items, and paragraphs into React JSX with zero `dangerouslySetInnerHTML`. Brand icons render via minimal static inline SVGs in `src/components/common/SocialIcon.jsx`.
