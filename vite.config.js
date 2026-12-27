import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const storeName = env.VITE_STORE_NAME || "MDHexpress";
  const shortName = env.VITE_STORE_SHORT_NAME || storeName;
  const tagline = env.VITE_STORE_TAGLINE || "Modern Essentials, Delivered Fast";
  const themeColor = env.VITE_THEME_COLOR || "#0f172a";

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.js",
        registerType: "autoUpdate",
        injectRegister: false,
        includeAssets: [
          "favicon.png",
          "favicon-32x32.png",
          "apple-touch-icon.png",
          "pwa-192x192.png",
          "pwa-512x512.png",
        ],
        manifest: {
          name: `${storeName} — ${tagline}`,
          short_name: shortName,
          description: `${storeName}. ${tagline}`,
          theme_color: themeColor,
          background_color: "#f3efe8",
          display: "standalone",
          orientation: "portrait",
          start_url: "/",
          scope: "/",
          icons: [
            {
              src: "/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        injectManifest: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,webmanifest}"],
        },
        devOptions: {
          enabled: true,
          type: "module",
        },
      }),
    ],
  };
});
