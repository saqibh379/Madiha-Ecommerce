import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "../config/appConfig";
import * as settingsService from "../services/settingsService";
import { normalizeSettingsRecord } from "../utils/settingsShared";

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() =>
    normalizeSettingsRecord(appConfig.defaultSettings, appConfig.defaultSettings),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await settingsService.getSettings();
      setSettings(normalizeSettingsRecord(data, appConfig.defaultSettings));
    } catch (err) {
      setError(err.message || "Settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  const lastSyncRef = useRef(0);

  useEffect(() => {
    refresh();
    lastSyncRef.current = Date.now();
  }, [refresh]);

  useEffect(() => {
    if (!appConfig.useRemoteApi) return undefined;
    const syncSilently = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      const now = Date.now();
      if (now - lastSyncRef.current < 4000) return;
      lastSyncRef.current = now;
      settingsService
        .getSettings()
        .then((data) => {
          if (data) setSettings(normalizeSettingsRecord(data, appConfig.defaultSettings));
        })
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", syncSilently);
    window.addEventListener("focus", syncSilently);
    return () => {
      document.removeEventListener("visibilitychange", syncSilently);
      window.removeEventListener("focus", syncSilently);
    };
  }, []);

  useEffect(() => {
    document.title = settings.storeName || appConfig.appName;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        `${settings.storeName || appConfig.appName}. ${settings.tagline || appConfig.tagline}`,
      );
  }, [settings.storeName, settings.tagline]);

  const updateSettings = useCallback(async (input) => {
    const saved = await settingsService.updateSettings(input);
    const normalized = normalizeSettingsRecord(saved, appConfig.defaultSettings);
    setSettings(normalized);
    return normalized;
  }, []);

  const patchSettings = useCallback(async (partialInput) => {
    const saved = await settingsService.patchSettings(partialInput);
    const normalized = normalizeSettingsRecord(saved, appConfig.defaultSettings);
    setSettings(normalized);
    return normalized;
  }, []);

  const resetSettings = useCallback(async () => {
    const saved = await settingsService.resetSettings();
    const normalized = normalizeSettingsRecord(saved, appConfig.defaultSettings);
    setSettings(normalized);
    return normalized;
  }, []);

  const value = useMemo(
    () => ({ settings, loading, error, refresh, updateSettings, patchSettings, resetSettings }),
    [settings, loading, error, refresh, updateSettings, patchSettings, resetSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used within SettingsProvider");
  return context;
}
