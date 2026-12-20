import { appConfig } from "../config/appConfig";
import { sanitizeStored } from "../utils/security";

function resolveUrl(path) {
  const base = String(appConfig.apiBaseUrl || "").replace(/\/$/, "");
  if (!base) {
    throw new Error(
      "Remote API is enabled, but VITE_API_BASE_URL is empty. Point it at the Phase 2 server.",
    );
  }
  const route = path.startsWith("/") ? path : `/${path}`;
  if (base.endsWith("/api") && route.startsWith("/api/")) {
    return `${base}${route.slice(4)}`;
  }
  return `${base}${route}`;
}

async function request(path, options = {}) {
  const token = sessionStorage.getItem(appConfig.storageKeys.adminToken);
  const response = await fetch(resolveUrl(path), {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (response.status === 204) return null;

  const rawPayload = await response.json().catch(() => ({}));
  const payload = sanitizeStored(rawPayload) ?? {};

  if (!response.ok) {
    if (response.status === 401 && path !== "/api/auth/login") {
      sessionStorage.removeItem(appConfig.storageKeys.adminToken);
      sessionStorage.removeItem(appConfig.storageKeys.adminSession);
    }
    const error = new Error(payload.message || `Request failed (${response.status})`);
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
