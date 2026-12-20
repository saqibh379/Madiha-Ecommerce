import { useEffect, useState } from "react";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function usePresence(open, duration = 280) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    const reduce = prefersReducedMotion();
    if (open) {
      setMounted(true);
      if (reduce) {
        setVisible(true);
        return undefined;
      }
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }

    setVisible(false);
    const timer = window.setTimeout(() => setMounted(false), reduce ? 0 : duration);
    return () => window.clearTimeout(timer);
  }, [open, duration]);

  return { mounted, visible };
}
