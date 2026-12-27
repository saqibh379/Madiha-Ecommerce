# Vercel deployment and custom domain

Read this file with `SECURITY.md` and `.env.example` before preparing or deploying Madiha to Vercel. Never commit `.env`, `.vercel`, API tokens, or credentials.

This is a Vite React SPA + PWA with Vercel Serverless API routes connecting directly to MongoDB Atlas (total **6** functions in `api/`, staying well under Vercel Hobby's **12-function limit**):
- `api/store.js` — single bundled Express serverless handler for `/api/auth/*`, `/api/products/*`, `/api/modals/*`, `/api/discounts/*`, `/api/settings/*`, `/api/promotions/*`, `/api/hero/*`, `/api/orders/*`, and `/api/health`.
- `api/push/{subscribe,unsubscribe,stats,send,media}.js` — 5 Web Push serverless functions.

In production, the frontend automatically connects to same-origin `/api` (`src/config/env.js`) and never silently falls back to `localStorage`. `src/sw.js` uses `NetworkOnly` for `/api/*`.

## 1. Build profile

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Root directory | `./` |
| Install command | `npm install` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js | `26.x` (`engines` in `package.json`) |

`vercel.json` in the project root sets the framework, build, output, SPA rewrites, service-worker cache headers, and security headers.

## 2. What `vercel.json` does

1. **API & SPA rewrites.** `/api/push/(.*)` maps to the 5 push serverless functions, `/api/(.*)` routes to `api/store.js?__route=$1`, and only non-`/api/` paths fall back to `/index.html`. Dynamic `/api/*` routes return `Cache-Control: no-store`.
2. **PWA freshness.** Both `sw.js` and `manifest.webmanifest` are served with `no-cache, no-store, must-revalidate` so installed PWAs always detect new deployments cleanly.
3. **Headers.** `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, and a Permissions-Policy that turns off camera, microphone, and geolocation. `SAMEORIGIN` stops other sites from framing the shop. The shop can still embed YouTube nocookie films, because those frames are outgoing.

Do not put secrets in `vercel.json`.

## 3. Environment variables

Copy names from `.env.example` into **Vercel → Project → Settings → Environment Variables** for **Production** and **Preview**. Use the shop's real values. Do not paste this file's examples into Git.

Store and PWA:

- `VITE_STORE_NAME`
- `VITE_STORE_SHORT_NAME`
- `VITE_STORE_TAGLINE`
- `VITE_THEME_COLOR`

Commerce and WhatsApp:

- `VITE_CURRENCY_SYMBOL`
- `VITE_CURRENCY_CODE`
- `VITE_DELIVERY_FEE`
- `VITE_FREE_DELIVERY_THRESHOLD`
- `VITE_LOW_STOCK_THRESHOLD`
- `VITE_WHATSAPP_NUMBER`
- `VITE_WHATSAPP_GREETING`

Admin and seeding:

- `VITE_ADMIN_PASSWORD` (Phase 1 only; it is bundled into the frontend. Do not use a production secret. See `SECURITY.md`.)
- `VITE_SEED_DEFAULT_PRODUCTS`
- `VITE_STORAGE_PREFIX`
- `VITE_ENV_SEED_VERSION`

Promotions and sliders:

- `VITE_ANNOUNCEMENT_ACTIVE`
- `VITE_ANNOUNCEMENT_TEXT`
- `VITE_ANNOUNCEMENT_CTA`
- `VITE_ANNOUNCEMENT_TONE`
- `VITE_PROMO_MODAL_ACTIVE`
- `VITE_PROMO_MODAL_BADGE`
- `VITE_PROMO_MODAL_TITLE`
- `VITE_PROMO_MODAL_DESC`
- `VITE_PROMO_MODAL_CTA`
- `VITE_PROMO_MODAL_DELAY_MS`
- `VITE_PROMO_MODAL_FREQUENCY`
- `VITE_FEATURED_SECTION_ACTIVE`
- `VITE_HERO_MODE`
- `VITE_HERO_AUTO_SLIDE`
- `VITE_HERO_SLIDE_INTERVAL_MS`
- `VITE_PRODUCT_AUTO_SLIDE`
- `VITE_PRODUCT_SLIDE_INTERVAL_MS`

API switch:

- `VITE_USE_REMOTE_API` — `false` until Phase 2 is live, then `true`
- `VITE_API_BASE_URL`
- `VITE_VAPID_PUBLIC_KEY` — public key only (generated via `npm run generate:vapid`)

Backend-only Vercel Environment Variables (NEVER prefix with `VITE_`):

- `MONGODB_URI` — MongoDB Atlas connection string (shared by `api/store.js` and `api/push/*`)
- `JWT_SECRET` — random secret (`>= 16` chars, recommended 32+) for signing Admin Desk HS256 JWT tokens
- `ADMIN_PASSWORD` — Store Desk sign-in password (server-side only; constant-time comparison)
- `JWT_EXPIRES_IN` (optional, default `12h`)
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (e.g. `mailto:hdexpress965@gmail.com`)
- `ADMIN_PUSH_SECRET` (random secret for authenticating `/api/push/stats` and `/api/push/send`)

Never prefix `MONGODB_URI`, `JWT_SECRET`, `VAPID_PRIVATE_KEY`, `ADMIN_PUSH_SECRET`, or private API keys with `VITE_`. Those stay on the server only.

After any `VITE_*` change in Vercel, redeploy. Vite does not read those values at runtime.

## 4. Deploy workflow

Deploy only when the user gives a Vercel account email, a project URL, or a direct deploy request. Agents cannot complete email or OAuth login. Stop and ask the user to open the verification link.

### Pre-flight

1. `vercel.json` exists and is valid JSON.
2. `npm run build` finishes with no Vite or PWA errors.
3. `.gitignore` ignores `.env`, `.env.local`, `.vercel`, `node_modules`, and `dist`.

### GitHub (preferred)

1. Push the repo without `.env` or `.vercel`.
2. Vercel Dashboard → Add New Project → Import Git Repository.
3. Confirm Vite: build `npm run build`, output `dist`.
4. Add the variables from section 3, then Deploy.
5. Later pushes to `main` deploy production.

### Permanent Dual-Repo Git Push & Vercel Hobby Author Rule

Every commit and push in this repo MUST satisfy both requirements so the personal repo and the Vercel deployment repo stay identical and Vercel Hobby never blocks a deploy:

1. **Repository-local Git author (NEVER `--global`):**
   ```powershell
   git config --local user.name "hdexpress965"
   git config --local user.email "hdexpress965@gmail.com"
   ```
   Vercel Hobby rejects deployments when the commit author does not match `hdexpress965 <hdexpress965@gmail.com>`.
2. **Push to both GitHub repositories on `main`:**
   - `origin` (Personal): `https://github.com/saqibh379/Madiha-Ecommerce.git`
   - `vercel-repo` (Vercel): `https://github.com/hdexpress965/madiha-ecommerce.git`

   `origin` is configured with both push URLs (`git remote set-url --add --push origin https://github.com/hdexpress965/madiha-ecommerce.git`). Push and verify matching SHAs:
   ```powershell
   git push origin main
   git push vercel-repo main
   git rev-parse HEAD
   git ls-remote origin refs/heads/main
   git ls-remote vercel-repo refs/heads/main
   ```

### CLI

1. `npx vercel --version`
2. `npx vercel login <user-email>` — wait for the user to verify the email.
3. `npx vercel link` — match the project name or URL the user gave.
4. Add variables in the dashboard, or `npx vercel env add <KEY> production`. Do not echo secret values into the chat or the shell history if it can be avoided.
5. `npx vercel --prod`

## 5. Custom domain

Ask for the purchased domain before changing DNS. Do not invent an A record. Read the values Vercel shows for this project.

1. `npx vercel domains add <domain>` and `npx vercel domains add www.<domain>`, or add both under Project → Settings → Domains.
2. `npx vercel domains inspect <domain>` and copy the A record for the apex and the CNAME for `www` exactly as Vercel prints them.
3. At GoDaddy, Namecheap, or Cloudflare, delete parked A records and any old `www` CNAME, then save the new records.
4. Wait until `npx vercel domains inspect <domain>` (or the Domains panel) says Valid Configuration and automatic HTTPS is on.
5. In Vercel, set one canonical host: `www` to apex, or apex to `www`, with a `308` redirect.
6. After the live HTTPS URL is known, update CORS allowlists and the deployment note in `SECURITY.md`. Do not hardcode a domain before it exists.

## 6. Phase 2

When Express and MongoDB Atlas are live:

- Set `VITE_API_BASE_URL` to `https://api.<domain>/api` (or the real backend HTTPS URL) and `VITE_USE_REMOTE_API` to `true`, then redeploy.
- Backend CORS must allow only `https://<domain>` and `https://www.<domain>`. Do not use `*` with credentials.
- Keep `MONGODB_URI` and `JWT_SECRET` on the server only.

## 7. After deploy

- [ ] `/` loads over HTTPS with no console errors.
- [ ] Refresh on `/admin`, `/admin/promotions`, and `/admin/hero` does not 404.
- [ ] `manifest.webmanifest` and `sw.js` return `200`. The install banner can appear on HTTPS.
- [ ] Hero slider, product row, floating cart bar, and WhatsApp checkout work at `375px` and on desktop.
- [ ] Apex and `www` both resolve with a valid certificate, and one redirects to the other.

## 8. Log

2026-12-05: Added `vercel.json`, Node `20.x` in `package.json`, and `.vercel` to `.gitignore`. No Vercel login or production deploy was run. No custom domain was supplied.
2026-12-20: Upgraded project Node.js target to `26.x` in `package.json`, `server/package.json`, `.nvmrc`, and `.node-version`.
2026-12-21: Locked local Git author to `hdexpress965 <hdexpress965@gmail.com>`, configured permanent dual-repo push (`origin` + `vercel-repo`), and recorded rules in `AGENTS.md` and `.agents/rules/dual-git-push.md`.
2026-12-27: Mounted full Store & Admin Express API on Vercel Serverless via single `api/store.js` handler (6/12 Hobby limit), defaulted production frontend to same-origin `/api` (`src/config/env.js`), added `NetworkOnly` SW rule for `/api/*`, added Catalog `"Sync to Live Store"` helper (`POST /api/products/sync`), and fixed mobile opaque sticky header overlap.
