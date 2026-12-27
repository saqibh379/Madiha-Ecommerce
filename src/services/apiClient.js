import { appConfig } from "../config/appConfig";
import { sanitizeStored } from "../utils/security";

const SAVE_FAILED_MESSAGE =
  "Could not save to live database — please check connection or sign in again.";

function resolveUrl(path) {
  const rawBase = String(appConfig.apiBaseUrl || "").replace(/\/$/, "");
  const base =
    !rawBase && typeof window !== "undefined" && window.location?.origin
      ? `${window.location.origin}/api`
      : rawBase;
  if (!base) {
    throw new Error("Live API base URL is not configured.");
  }
  const route = path.startsWith("/") ? path : `/${path}`;
  if (base.endsWith("/api") && route.startsWith("/api/")) {
    return `${base}${route.slice(4)}`;
  }
  return `${base}${route}`;
}

async function request(path, options = {}) {
  const method = String(options.method || "GET").toUpperCase();
  const isMutation = method !== "GET" && method !== "HEAD";
  const token = sessionStorage.getItem(appConfig.storageKeys.adminToken);

  let response;
  try {
    response = await fetch(resolveUrl(path), {
      cache: "no-store",
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error(
      isMutation
        ? SAVE_FAILED_MESSAGE
        : "Could not reach the live store database. Check your connection and refresh.",
    );
  }

  if (response.status === 204) return null;

  const rawPayload = await response.json().catch(() => ({}));
  const payload = sanitizeStored(rawPayload) ?? {};

  if (!response.ok) {
    if (response.status === 401 && path !== "/api/auth/login") {
      sessionStorage.removeItem(appConfig.storageKeys.adminToken);
      sessionStorage.removeItem(appConfig.storageKeys.adminSession);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("mdh:admin-unauthorized"));
      }
      const authError = new Error(isMutation ? SAVE_FAILED_MESSAGE : payload.message || "Your admin session expired. Sign in again.");
      authError.status = 401;
      throw authError;
    }
    const fallbackMessage =
      isMutation && response.status >= 500
        ? response.status === 503 && payload.message
          ? payload.message
          : SAVE_FAILED_MESSAGE
        : payload.message || `Request failed (${response.status})`;
    const error = new Error(fallbackMessage);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export const apiClient = {
  get: (path) => request(path),
  post: (path, data) => request(path, { method: "POST", body: JSON.stringify(data) }),
  put: (path, data) => request(path, { method: "PUT", body: JSON.stringify(data) }),
  patch: (path, data) => request(path, { method: "PATCH", body: JSON.stringify(data) }),
  delete: (path) => request(path, { method: "DELETE" }),
};
