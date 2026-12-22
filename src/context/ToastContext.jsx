import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext(null);

const TONE_CONFIG = {
  success: { icon: CheckCircle2, iconClass: "text-moss", borderClass: "border-moss/25" },
  error: { icon: AlertCircle, iconClass: "text-clay", borderClass: "border-clay/30" },
  warning: { icon: AlertTriangle, iconClass: "text-[#7a4b12]", borderClass: "border-[#d8b885]" },
  info: { icon: Info, iconClass: "text-ink", borderClass: "border-line" },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, tone = "info", durationMs = 4200) => {
      const text = String(message || "").trim();
      if (!text) return "";
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `toast_${Date.now()}_${timersRef.current.size}`;
      const normalizedTone = Object.hasOwn(TONE_CONFIG, tone) ? tone : "info";
      setToasts((current) => [...current.slice(-4), { id, message: text, tone: normalizedTone }]);
      if (durationMs > 0) {
        const timer = window.setTimeout(() => dismiss(id), durationMs);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    [dismiss],
  );

  const success = useCallback((msg, ms) => showToast(msg, "success", ms), [showToast]);
  const error = useCallback((msg, ms) => showToast(msg, "error", ms), [showToast]);
  const warning = useCallback((msg, ms) => showToast(msg, "warning", ms), [showToast]);
  const info = useCallback((msg, ms) => showToast(msg, "info", ms), [showToast]);

  const value = useMemo(
    () => ({ showToast, success, error, warning, info, dismiss }),
    [showToast, success, error, warning, info, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed right-4 top-4 z-[90] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
        aria-live="polite"
        aria-relevant="additions"
      >
        {toasts.map((item) => {
          const config = TONE_CONFIG[item.tone] || TONE_CONFIG.info;
          const Icon = config.icon;
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border bg-foam px-4 py-3 text-sm text-ink shadow-lg ${config.borderClass}`}
            >
              <Icon size={18} className={`mt-0.5 shrink-0 ${config.iconClass}`} />
              <p className="min-w-0 flex-1 leading-5">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-muted hover:bg-sand hover:text-ink"
                aria-label="Dismiss notification"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
