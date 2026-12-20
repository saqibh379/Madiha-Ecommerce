import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { buildHeroSeed, getHero, resetHero, updateHero } from "../services/heroService";

const HeroContext = createContext(null);

export function HeroProvider({ children }) {
  const [hero, setHero] = useState(buildHeroSeed);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setHero(await getHero());
    } catch (err) {
      setError(err.message || "The hero could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveHero = useCallback(async (input) => {
    const saved = await updateHero(input);
    setHero(saved);
    return saved;
  }, []);

  const restoreHero = useCallback(async () => {
    const saved = await resetHero();
    setHero(saved);
    return saved;
  }, []);

  const value = useMemo(
    () => ({ hero, loading, error, refresh, saveHero, restoreHero }),
    [hero, loading, error, refresh, saveHero, restoreHero],
  );

  return <HeroContext.Provider value={value}>{children}</HeroContext.Provider>;
}

export function useHero() {
  const context = useContext(HeroContext);
  if (!context) throw new Error("useHero must be used within HeroProvider");
  return context;
}
