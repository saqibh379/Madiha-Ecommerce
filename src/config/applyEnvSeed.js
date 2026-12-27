import { appConfig } from "./appConfig";

/**
 * When VITE_ENV_SEED_VERSION changes, drop seeded records so the next read
 * rebuilds settings, promotions, the hero, and the catalog from the current .env.
 * The bag and logged WhatsApp orders are left in place.
 */
export function applyEnvSeed() {
  const key = appConfig.storageKeys.envSeedVersion;
  if (localStorage.getItem(key) === appConfig.envSeedVersion) return;
  // Preserve any locally edited products when remote API is active so the admin can sync them to Atlas.
  if (!appConfig.useRemoteApi) {
    localStorage.removeItem(appConfig.storageKeys.products);
  }
  localStorage.removeItem(appConfig.storageKeys.settings);
  localStorage.removeItem(appConfig.storageKeys.promotions);
  localStorage.removeItem(appConfig.storageKeys.hero);
  localStorage.setItem(key, appConfig.envSeedVersion);
}
