# MDHexpress — context handoff

Fresh session: read this file, `AGENTS.md`, `.env.example`, `src/config/appConfig.js`, and `docs/MONGODB_ATLAS_SCHEMA.md`.

## 1. Overview and architecture

Mobile-first storefront plus an admin Desk for a WhatsApp-checkout shop branded **MDHexpress** (default WhatsApp: `923102708660`). UI talks only to async services (`localStorage` fallback when `VITE_USE_REMOTE_API=false`, Express + MongoDB Atlas backend under `server/` when `true`).

**Stack:** React 18 + Vite 6, JavaScript (no TypeScript), Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react` only, `react-router-dom` v7, `vite-plugin-pwa` (`injectManifest` with custom Workbox `src/sw.js`), Node.js `26.x` target (`engines.node`, `.nvmrc`, `.node-version`). State is React Context, not Redux.

**Decisions**

- Feature folders under `src/features/{storefront,cart,admin}`. Shared UI in `src/components/{common,layout}`.
- Services: `productService`, `settingsService`, `promotionService`, `orderService`, `authService`, `pushService`, plus `apiClient`. Remote paths are `/api/products`, `/api/settings`, `/api/promotions`, `/api/orders`, `/api/push/*`. `src/services/apiClient.js` strips a duplicate `/api` when `VITE_API_BASE_URL` already ends in `/api`.
- Product field `isFeatured` is the source of truth. `featured` is kept in sync for older reads.
- Settings announcement string is seeded empty. The visible top bar is the promotions announcement, not `settings.announcement`.
- Env seed: `src/config/applyEnvSeed.js` runs in `src/main.jsx` before render. Current `VITE_ENV_SEED_VERSION` is `"2"` (rebrand to `MDHexpress` & WhatsApp `923102708660`). If `VITE_ENV_SEED_VERSION` changed, it deletes products, settings, and promotions keys, then services write fresh defaults. Cart and orders are not cleared.
- Storage prefix is `VITE_STORAGE_PREFIX` (`madiha_v1_`). Old keys (`madiha.products.v1`, etc.) are abandoned and not migrated.
- PWA name, short name, description, and `theme_color` come from env inside `vite.config.js` via `loadEnv`. Runtime tab title and `theme-color` meta are set in `src/main.jsx`.
- Phase 2 backend (`server/`) uses Express + MongoDB Atlas + JWT auth (`authService.js`). Never put `MONGODB_URI`, `JWT_SECRET`, `VAPID_PRIVATE_KEY`, or `ADMIN_PUSH_SECRET` behind a `VITE_` prefix.

**Run:** `npm run dev` → http://127.0.0.1:5173/ . Desk: `/admin`. Restart Vite after any `.env` edit.

## 2. Completed work

### Phase 1 — store, bag, PWA, Desk

- Routes: `src/App.jsx`. Shells: `src/components/layout/StoreLayout.jsx`, `AdminLayout.jsx`, `StoreNavbar.jsx`, `MobileBottomNav.jsx`, `Footer.jsx`, `AdminSidebar.jsx`, `InstallAppModal.jsx`, `PWAUpdatePrompt.jsx`, `NotificationOptIn.jsx`.
- Shop: `src/features/storefront/pages/HomePage.jsx`, `ProductDetailsPage.jsx`, and components `HeroBanner.jsx`, `CategoryBar.jsx`, `ProductCard.jsx`, `ProductGrid.jsx`, `ProductDetailModal.jsx`.
- Bag and WhatsApp: `src/features/cart/CartDrawer.jsx`, `CartItem.jsx`, `WhatsAppCheckoutForm.jsx`, `src/utils/whatsapp.js`, `src/utils/currency.js`.
- Desk: `src/features/admin/pages/AdminLogin.jsx`, `AdminDashboard.jsx`, `AdminProducts.jsx`, `AdminSettings.jsx`. Components: `StatsCards.jsx`, `ProductTable.jsx`, `ProductFormModal.jsx`, `QuickStockEditor.jsx`, `StoreSettingsForm.jsx`.
- Contexts: `src/context/ProductContext.jsx`, `CartContext.jsx`, `SettingsContext.jsx`.
- Hooks: `src/hooks/usePWAInstall.js`, `useDebounce.js`, `useLocalStorage.js`.
- Catalog seed (12 products, 5 categories): `src/services/seedData.js`.
- Phase 2 contract: `docs/MONGODB_ATLAS_SCHEMA.md`.
- PWA & brand assets: `vite.config.js`, `src/sw.js`, `src/assets/brand/`, `public/favicon.png`, `public/favicon-32x32.png`, `public/apple-touch-icon.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`.

### Phase 1.5 — promotions and featured

- `src/services/promotionService.js`, `src/context/PromotionContext.jsx`.
- Store UI: `src/features/storefront/components/AnnouncementBar.jsx` (above navbar, session dismiss), `PromoOfferModal.jsx` (delay + `once_per_session` or `always`), `FeaturedCollection.jsx`.
- Desk page: `src/features/admin/pages/AdminPromotions.jsx` (`/admin/promotions`). Toggle: `src/components/common/Toggle.jsx`.
- Catalog star toggle calls `toggleFeatured` in `src/services/productService.js`. Offer badge is on the product form and `ProductCard`.
- Seeded featured pieces in `seedData.js`: linen shirt (`15% Off`), ink blazer (`New`), saddle tote (`Bestseller`), cedar perfume (`Featured`).

### Env seeding

- `.env` (gitignored) and `.env.example` (tracked). `.gitignore` already ignores `.env` and `.env.local`.
- All defaults: `src/config/appConfig.js`. Version reset: `src/config/applyEnvSeed.js`.
- `VITE_SEED_DEFAULT_PRODUCTS=false` writes an empty catalog on first read (`productService.readAll`). Admin “Restore sample catalog” still loads `seedProducts`.
- Currency display uses `VITE_CURRENCY_SYMBOL` when the active code matches `VITE_CURRENCY_CODE` (`src/utils/currency.js`).
- WhatsApp body starts with `VITE_WHATSAPP_GREETING`.
- Low-stock cutoff is `VITE_LOW_STOCK_THRESHOLD` (`ProductCard.jsx`, `StatsCards.jsx`).

`npm run build` succeeded after the env refactor (Vite 6.4.6, PWA v1.3.0). Browser check: tagline “Modern Essentials, Delivered Fast”, announcement “Free delivery on orders above Rs 8,000 — Limited Time Offer”, theme-color `#0f172a`, featured section visible, promo modal hidden (`VITE_PROMO_MODAL_ACTIVE=false`).

### Phase 2, rebrand, Web Push & Install UX

- **Rebrand & assets:** Renamed visible storefront brand to **MDHexpress**, updated default WhatsApp to `923102708660`, bumped `VITE_ENV_SEED_VERSION="2"`, integrated logos/favicons/PWA icons under `src/assets/brand/` and `public/`.
- **Product images & QA fixes:** Added product image URL + direct upload (resized/compressed WebP/JPEG/PNG) with auto-fit `cover`/`contain` card rendering and resolved all 12 QA smoke test bugs.
- **Backend (`server/`):** Express + MongoDB Atlas API (`Product`, `Settings`, `Promotion`, `Hero`, `Order` models, JWT auth, security hardening, `tests/server.test.js`). Target Node.js `26.x` in `package.json`, `server/package.json`, `.nvmrc`, and `.node-version`.
- **PWA update & Web Push:** Switched `vite-plugin-pwa` to `injectManifest` (`src/sw.js`), added `PWAUpdatePrompt.jsx`, customer `NotificationOptIn.jsx`, Admin `PushBroadcastCard.jsx`, and Vercel serverless endpoints under `/api/push/{subscribe,unsubscribe,stats,send}.js` (`vercel.json` excludes `/api/` from SPA rewrites).
- **Install UX:** Replaced the old floating bottom install banner (`PWAInstallBanner.jsx`) with a Header **Install App** button (`StoreNavbar.jsx`), a persistent Footer **Install MDHexpress App** link (`Footer.jsx`), and a fallback `InstallAppModal.jsx`, all driven by `src/hooks/usePWAInstall.js`.
- **Store Desk upgrade:** Added `ToastContext.jsx`, Overview Quick Actions, multi-image product upload & inline `+ New Category` / status toggles (`ProductFormModal.jsx`, `ProductTable.jsx`, `QuickStockEditor.jsx`), dedicated Push Composer with live mobile preview & `api/push/media.js` (`/admin/push`), Multiple Custom Modals Manager with strict single-active enforcement (`/admin/modals`, `modalService.js`, `ModalContext.jsx`), and Active-Only Discount Codes engine wired end-to-end into Cart & WhatsApp checkout (`/admin/discounts`, `discountService.js`, `src/utils/discount.js`, `server/src/utils/discount.js`).
- **Vercel Serverless cross-device live sync:** Added single bundled `api/store.js` handler wrapping `server/src/app.js` (6 total functions in `api/`, under Hobby's 12 limit), global serverless Mongoose pool (`bufferCommands: false`, `maxPoolSize: 5`) with one-time `system_meta` seeding, `src/config/env.js` defaulting production builds to same-origin `/api`, `NetworkOnly` Workbox rule for `/api/*` in `src/sw.js`, Catalog `"Sync to Live Store"` helper (`POST /api/products/sync`, `/admin/catalog` alias), and solid opaque mobile sticky header (`StoreNavbar.jsx`, `StoreLayout.jsx`, `AdminLayout.jsx`).
- **Admin Carts management (`/admin/carts`):** Upgraded `Order` model & `/api/orders` routes with `orderNumber` (`MDH-...`), nested `customer`, 7 admin-only statuses (`new`, `confirmed`, `processing`, `dispatched`, `delivered`, `no_response`, `cancelled`), `adminNote`, single/bulk status update, and single/bulk delete. `CartDrawer.jsx` saves with `keepalive: true` + short timeout so WhatsApp always opens cleanly. Sidebar/Overview show live `New` cart counts.
- **Shop Settings expansion & `/privacy-policy`:** Added `deliveryTime`, `storeAddress`, `supportEmail`, `socialLinks` (up to 12, strict `https://` validation, inline brand SVGs in `SocialIcon.jsx`), and editable `privacyPolicy` (with `updatedAt` tracking & safe JSX line parser on `/privacy-policy`, zero `dangerouslySetInnerHTML`) via shared `src/utils/settingsShared.js` and `GET`/`PUT`/`PATCH /api/settings` (still 6/12 Hobby limit). Displayed live in `Footer.jsx`, `ProductDetailModal.jsx`, `ProductDetailsPage.jsx`, `CartDrawer.jsx`, and `PrivacyPolicyPage.jsx`.

## 3. Current task and last state

Dual-repo Git push (`origin` + `vercel-repo`) and repository-local `hdexpress965` Git author rules are permanently configured and documented in `AGENTS.md`, `.agents/rules/dual-git-push.md`, and `vercel.md`.

User prefers chat in Roman Urdu/English. This handoff stays English on purpose.

## 4. Notes & operational details

**Not bugs, but easy to misread**

- Changing `.env` does nothing until Vite restarts. Seeded local data also stays until `VITE_ENV_SEED_VERSION` is bumped (products, settings, promotions only).
- `settings.announcement` still exists on the settings form and in `StoreLayout.jsx`. It is seeded as `""`. Filling it adds a second strip under the navbar.
- Orders are saved via `orderService` and opened in WhatsApp. Stock is not decremented on checkout.
- Corporate network: FortiGate blocks `registry.npmjs.org` (Application Control, HTTP 403) and TLS inspection breaks npm’s cert check. Install that worked: `NODE_TLS_REJECT_UNAUTHORIZED=0` and `--registry https://registry.npmmirror.com`. `esbuild` postinstall needed `npm install-scripts approve esbuild` on npm 11. Do not commit `strict-ssl=false`.

## 5. Rules we are following

- JavaScript only, matching the existing `.js` / `.jsx` files.
- Icons: `lucide-react` only. No emoji in the UI. Never show `"PWA"` jargon in customer-facing UI.
- Light shop aesthetic already in `src/index.css`: paper/ink/clay/moss, Fraunces + Outfit, glass sticky header. Do not restyle the whole shop when changing `VITE_THEME_COLOR` (that color is PWA/browser chrome).
- New data access goes through an async service with a local branch and a `useRemoteApi` branch. Do not call `localStorage` from pages for catalog, settings, or promotions.
- Do not break storefront, bag/WhatsApp checkout, PWA, or Desk when adding features.
- User asked for discussion in Roman English. Code, docs, and UI copy stay English.
- Do not commit unless asked. Do not put secrets in `VITE_` variables.
- Before auth, input, parser, API, header, crypto, storage, or deploy changes, read and enforce `SECURITY.md`. For Vercel or a custom domain, also read `vercel.md`.

## 6. Permanent Git Author & Dual-Repo Push Rule

- **Repository-local Git author (NEVER `--global`):**
  - `user.name = "hdexpress965"`
  - `user.email = "hdexpress965@gmail.com"`
  - Required so Vercel Hobby never blocks deployments from `hdexpress965/madiha-ecommerce`.
- **Dual-repo push remotes (always update BOTH on `main`):**
  - `origin` (Personal): `https://github.com/saqibh379/Madiha-Ecommerce.git`
  - `vercel-repo` (Vercel): `https://github.com/hdexpress965/madiha-ecommerce.git`
- `origin` carries both push URLs so `git push origin main` updates both repos, and `git push vercel-repo main` keeps the `vercel-repo/main` tracking ref in sync. Verify with `git ls-remote origin refs/heads/main` and `git ls-remote vercel-repo refs/heads/main` matching `git rev-parse HEAD`.
