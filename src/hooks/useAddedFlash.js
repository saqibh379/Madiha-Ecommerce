import { useCallback, useEffect, useRef, useState } from "react";

export function useAddedFlash(ms = 900) {
  const [added, setAdded] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flash = useCallback(() => {
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), ms);
  }, [ms]);

  const reset = useCallback(() => {
    window.clearTimeout(timer.current);
    setAdded(false);
  }, []);

  return { added, flash, reset };
}
