import { appConfig } from "../config/appConfig";
import { secretsMatch } from "../utils/security";
import { apiClient } from "./apiClient";

export function isAdminSignedIn() {
  if (appConfig.useRemoteApi) {
    return Boolean(sessionStorage.getItem(appConfig.storageKeys.adminToken));
  }
  return sessionStorage.getItem(appConfig.storageKeys.adminSession) === "1";
}

export async function loginAdmin(password) {
  if (appConfig.useRemoteApi) {
    const result = await apiClient.post("/api/auth/login", { password });
    if (!result?.token) {
      throw new Error("Server did not return a sign-in token.");
    }
    sessionStorage.setItem(appConfig.storageKeys.adminToken, result.token);
    sessionStorage.setItem(appConfig.storageKeys.adminSession, "1");
    return result;
  }

  if (!secretsMatch(password, appConfig.adminPassword)) {
    throw new Error("That password does not open the desk.");
  }
  sessionStorage.setItem(appConfig.storageKeys.adminSession, "1");
  return { ok: true };
}

export function logoutAdmin() {
  sessionStorage.removeItem(appConfig.storageKeys.adminToken);
  sessionStorage.removeItem(appConfig.storageKeys.adminSession);
}
