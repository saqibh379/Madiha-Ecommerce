function isLocalHostname(hostname) {
  const host = String(hostname || "").toLowerCase();
  return !host || host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

function isLocalApiUrl(rawUrl) {
  const value = String(rawUrl || "").trim();
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return isLocalHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function resolveApiConfig(
  envSource = {},
  locationObj = typeof window !== "undefined" ? window.location : null,
) {
  const forceLocal = String(envSource.VITE_FORCE_LOCAL_STORAGE || "").toLowerCase() === "true";
  const explicitRaw = String(envSource.VITE_API_URL || envSource.VITE_API_BASE_URL || "")
    .trim()
    .replace(/\/$/, "");
  const isProd = Boolean(envSource.PROD) || !isLocalHostname(locationObj?.hostname);

  if (forceLocal) {
    return {
      useRemoteApi: false,
      apiBaseUrl: explicitRaw || "http://localhost:5000/api",
      isProduction: isProd,
    };
  }

  if (isProd) {
    const sameOriginBase =
      locationObj?.origin && locationObj.origin !== "null"
        ? `${locationObj.origin}/api`
        : "/api";
    const apiBaseUrl = !explicitRaw || isLocalApiUrl(explicitRaw) ? sameOriginBase : explicitRaw;
    return {
      useRemoteApi: true,
      apiBaseUrl,
      isProduction: true,
    };
  }

  const envFlag = String(envSource.VITE_USE_REMOTE_API || "").toLowerCase() === "true";
  const useRemoteApi = Boolean(envSource.VITE_API_URL) || envFlag;
  return {
    useRemoteApi,
    apiBaseUrl: explicitRaw || "http://localhost:5000/api",
    isProduction: false,
  };
}
