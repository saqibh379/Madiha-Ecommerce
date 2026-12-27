import { appConfig } from "../config/appConfig";
import { apiClient } from "./apiClient";
import { sanitizeStored } from "../utils/security";
import {
  normalizeSettingsRecord,
  sanitizeSettingsPayload,
} from "../utils/settingsShared";

const wait = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

function readSettings() {
  const raw = localStorage.getItem(appConfig.storageKeys.settings);
  if (!raw) {
    const seeded = normalizeSettingsRecord(appConfig.defaultSettings, appConfig.defaultSettings);
    localStorage.setItem(appConfig.storageKeys.settings, JSON.stringify(seeded));
    return seeded;
  }
  try {
    const parsed = sanitizeStored(JSON.parse(raw));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return normalizeSettingsRecord(appConfig.defaultSettings, appConfig.defaultSettings);
    }
    return normalizeSettingsRecord(parsed, appConfig.defaultSettings);
  } catch {
    return normalizeSettingsRecord(appConfig.defaultSettings, appConfig.defaultSettings);
  }
}

export async function getSettings() {
  if (appConfig.useRemoteApi) {
    const data = await apiClient.get("/api/settings");
    return normalizeSettingsRecord(data, appConfig.defaultSettings);
  }
  await wait();
  return readSettings();
}

export async function updateSettings(input) {
  const existingDoc = appConfig.useRemoteApi ? null : readSettings();
  const next = sanitizeSettingsPayload(input, {
    existingDoc,
    partial: false,
    baseDefaults: appConfig.defaultSettings,
  });
  if (appConfig.useRemoteApi) {
    const saved = await apiClient.put("/api/settings", next);
    return normalizeSettingsRecord(saved, appConfig.defaultSettings);
  }
  await wait();
  const saved = normalizeSettingsRecord(
    { ...existingDoc, ...next, updatedAt: new Date().toISOString() },
    appConfig.defaultSettings,
  );
  localStorage.setItem(appConfig.storageKeys.settings, JSON.stringify(saved));
  return saved;
}

export async function patchSettings(partialInput) {
  if (appConfig.useRemoteApi) {
    const saved = await apiClient.patch("/api/settings", partialInput);
    return normalizeSettingsRecord(saved, appConfig.defaultSettings);
  }
  const existingDoc = readSettings();
  const next = sanitizeSettingsPayload(partialInput, {
    existingDoc,
    partial: true,
    baseDefaults: appConfig.defaultSettings,
  });
  await wait();
  const saved = normalizeSettingsRecord(
    { ...existingDoc, ...next, updatedAt: new Date().toISOString() },
    appConfig.defaultSettings,
  );
  localStorage.setItem(appConfig.storageKeys.settings, JSON.stringify(saved));
  return saved;
}

export async function resetSettings() {
  const defaults = normalizeSettingsRecord(
    { ...appConfig.defaultSettings, updatedAt: new Date().toISOString() },
    appConfig.defaultSettings,
  );
  if (appConfig.useRemoteApi) {
    const saved = await apiClient.put("/api/settings", defaults);
    return normalizeSettingsRecord(saved, appConfig.defaultSettings);
  }
  await wait();
  localStorage.setItem(appConfig.storageKeys.settings, JSON.stringify(defaults));
  return defaults;
}
