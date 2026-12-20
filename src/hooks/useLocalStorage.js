import { useEffect, useState } from "react";
import { sanitizeStored } from "../utils/security";

export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? initialValue : sanitizeStored(JSON.parse(raw));
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage may be unavailable in private mode */
    }
  }, [key, value]);

  return [value, setValue];
}
