import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { appConfig } from "../config/appConfig";
import * as settingsService from "../services/settingsService";

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(appConfig.defaultSettings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await settingsService.getSettings();
      setSettings({ ...appConfig.defaultSettings, ...data });
    } catch (err) {
      setError(err.message || "Settings could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    document.title = settings.storeName || appConfig.appName;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", `${settings.storeName || appConfig.appName}. ${settings.tagline || appConfig.tagline}`);
  }, [settings.storeName, settings.tagline]);

  const updateSettings = useCallback(async (input) => {
    const saved = await settingsService.updateSettings(input);
    setSettings({ ...appConfig.defaultSettings, ...saved });
    return saved;
  }, []);

  const resetSettings = useCallback(async () => {
    const saved = await settingsService.resetSettings();
    setSettings({ ...appConfig.defaultSettings, ...saved });
    return saved;
  }, []);

  const value = useMemo(
    () => ({ settings, loading, error, refresh, updateSettings, resetSettings }),
    [settings, loading, error, refresh, updateSettings, resetSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used within SettingsProvider");
  return context;
}
