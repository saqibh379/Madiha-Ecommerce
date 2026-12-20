# Madiha — context handoff

Fresh session: read this file, then `.env.example`, `src/config/appConfig.js`, and `docs/MONGODB_ATLAS_SCHEMA.md`. Do not start Phase 2 unless asked.

## 1. Overview and architecture

Mobile-first storefront plus an admin Desk for a WhatsApp-checkout shop named Madiha. Phase 1 runs entirely in the browser. UI talks only to async services. Local storage is the repository until `VITE_USE_REMOTE_API=true`.

**Stack:** React 18 + Vite 6, JavaScript (no TypeScript), Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react` only, `react-router-dom` v7, `vite-plugin-pwa` (Workbox). State is React Context, not Redux.

**Decisions**

- Feature folders under `src/features/{storefront,cart,admin}`. Shared UI in `src/components/{common,layout}`.
- Services: `productService`, `settingsService`, `promotionService`, `orderService`, plus `apiClient`. Remote paths are `/api/products`, `/api/settings`, `/api/promotions`, `/api/orders`. `src/services/apiClient.js` strips a duplicate `/api` when `VITE_API_BASE_URL` already ends in `/api`.
- Product field `isFeatured` is the source of truth. `featured` is kept in sync for older reads.
- Settings announcement string is seeded empty. The visible top bar is the promotions announcement, not `settings.announcement`.
- Env seed: `src/config/applyEnvSeed.js` runs in `src/main.jsx` before render. If `VITE_ENV_SEED_VERSION` changed, it deletes products, settings, and promotions keys, then services write fresh defaults. Cart and orders are not cleared.
- Storage prefix is `VITE_STORAGE_PREFIX` (`madiha_v1_`). Old keys (`madiha.products.v1`, etc.) are abandoned and not migrated.
- PWA name, short name, description, and `theme_color` come from env inside `vite.config.js` via `loadEnv`. Runtime tab title and `theme-color` meta are set in `src/main.jsx`.
- Desk auth is a client password in `sessionStorage` (`VITE_ADMIN_PASSWORD`). It is bundled into the frontend. Phase 2 replaces it with JWT. Never put `MONGODB_URI` or `JWT_SECRET` behind a `VITE_` prefix.

**Run:** `npm run dev` → http://127.0.0.1:5173/ . Desk: `/admin`, password from `.env` (`madiha-admin` unless changed). Restart Vite after any `.env` edit.

## 2. Completed work

### Phase 1 — store, bag, PWA, Desk

- Routes: `src/App.jsx`. Shells: `src/components/layout/StoreLayout.jsx`, `AdminLayout.jsx`, `StoreNavbar.jsx`, `MobileBottomNav.jsx`, `Footer.jsx`, `AdminSidebar.jsx`, `PWAInstallBanner.jsx`.
- Shop: `src/features/storefront/pages/HomePage.jsx`, `ProductDetailsPage.jsx`, and components `HeroBanner.jsx`, `CategoryBar.jsx`, `ProductCard.jsx`, `ProductGrid.jsx`, `ProductDetailModal.jsx`.
- Bag and WhatsApp: `src/features/cart/CartDrawer.jsx`, `CartItem.jsx`, `WhatsAppCheckoutForm.jsx`, `src/utils/whatsapp.js`, `src/utils/currency.js`.
- Desk: `src/features/admin/pages/AdminLogin.jsx`, `AdminDashboard.jsx`, `AdminProducts.jsx`, `AdminSettings.jsx`. Components: `StatsCards.jsx`, `ProductTable.jsx`, `ProductFormModal.jsx`, `QuickStockEditor.jsx`, `StoreSettingsForm.jsx`.
- Contexts: `src/context/ProductContext.jsx`, `CartContext.jsx`, `SettingsContext.jsx`.
- Hooks: `src/hooks/usePWAInstall.js`, `useDebounce.js`, `useLocalStorage.js`.
- Catalog seed (12 products, 5 categories): `src/services/seedData.js`.
- Phase 2 contract: `docs/MONGODB_ATLAS_SCHEMA.md`.
- PWA: `vite.config.js`, `public/favicon.svg`, `public/pwa-192x192.png`, `public/pwa-512x512.png`.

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

## 3. Current task and last state

No task is in progress. Last completed task was env centralization.

Dev server is running: `npm run dev -- --host 127.0.0.1 --port 5173` (started after `.env` was added). The previous server was killed on purpose so Vite would reload env. Do not assume an older terminal is the live one.

Working tree is the whole app. There is no request to commit. User prefers chat in Roman Urdu/English. This handoff stays English on purpose.

## 4. Bugs, blockers, next steps

**Not bugs, but easy to misread**

- Changing `.env` does nothing until Vite restarts. Seeded local data also stays until `VITE_ENV_SEED_VERSION` is bumped (products, settings, promotions only).
- New storage prefix dropped the previous bag and desk session. That was expected, not a migration.
- `settings.announcement` still exists on the settings form and in `StoreLayout.jsx`. It is seeded as `""`. Filling it adds a second strip under the navbar.
- Hero body copy in `HeroBanner.jsx` still says “Twelve pieces…” and is not env-driven.
- `VITE_ADMIN_PASSWORD` is visible in the login screen and in the JS bundle. Phase 1 only.
- Corporate network: FortiGate blocks `registry.npmjs.org` (Application Control, HTTP 403) and TLS inspection breaks npm’s cert check. Install that worked: `NODE_TLS_REJECT_UNAUTHORIZED=0` and `--registry https://registry.npmmirror.com`. `esbuild` postinstall needed `npm install-scripts approve esbuild` on npm 11. Do not commit `strict-ssl=false`.

**Not started**

- Phase 2 Node/Express + MongoDB Atlas. Schema and routes are documented only. No `server/` folder.
- Orders are stored locally (`orderService`) and opened in WhatsApp. Stock is not decremented on checkout.
- No git remote / commit was requested.

## 5. Rules we are following

- JavaScript only, matching the existing `.js` / `.jsx` files.
- Icons: `lucide-react` only. No emoji in the UI.
- Light shop aesthetic already in `src/index.css`: paper/ink/clay/moss, Fraunces + Outfit, glass sticky header. Do not restyle the whole shop when changing `VITE_THEME_COLOR` (that color is PWA/browser chrome).
- New data access goes through an async service with a local branch and a `useRemoteApi` branch. Do not call `localStorage` from pages for catalog, settings, or promotions.
- Do not break storefront, bag/WhatsApp checkout, PWA, or Desk when adding features.
- User asked for discussion in Roman English. Code, docs, and UI copy stay English.
- Do not commit unless asked. Do not put secrets in `VITE_` variables.
- Before auth, input, parser, API, header, crypto, storage, or deploy changes, read and enforce `SECURITY.md`. For Vercel or a custom domain, also read `vercel.md`.
