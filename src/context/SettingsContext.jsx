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

  const updateSettings = useCallback(async (input) => {
    const saved = await settingsService.updateSettings(input);
    setSettings({ ...appConfig.defaultSettings, ...saved });
    return saved;
  }, []);

  const value = useMemo(
    () => ({ settings, loading, error, refresh, updateSettings }),
    [settings, loading, error, refresh, updateSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used within SettingsProvider");
  return context;
}
