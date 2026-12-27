import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { appConfig } from "../config/appConfig";
import { seedPromotions, getPromotions, updatePromotions } from "../services/promotionService";

const PromotionContext = createContext(null);

export function PromotionProvider({ children }) {
  const [promotions, setPromotions] = useState(seedPromotions);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPromotions(await getPromotions());
    } catch (err) {
      setError(err.message || "Promotions could not be loaded.");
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
      getPromotions().then((data) => {
        if (data) setPromotions(data);
      }).catch(() => {});
    };
    document.addEventListener("visibilitychange", syncSilently);
    window.addEventListener("focus", syncSilently);
    return () => {
      document.removeEventListener("visibilitychange", syncSilently);
      window.removeEventListener("focus", syncSilently);
    };
  }, []);

  const savePromotions = useCallback(async (input) => {
    const saved = await updatePromotions(input);
    setPromotions(saved);
    return saved;
  }, []);

  const value = useMemo(
    () => ({ promotions, loading, error, refresh, savePromotions }),
    [promotions, loading, error, refresh, savePromotions],
  );

  return <PromotionContext.Provider value={value}>{children}</PromotionContext.Provider>;
}

export function usePromotions() {
  const context = useContext(PromotionContext);
  if (!context) throw new Error("usePromotions must be used within PromotionProvider");
  return context;
}
