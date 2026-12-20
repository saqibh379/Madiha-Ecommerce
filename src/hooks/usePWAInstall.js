import { useCallback, useEffect, useState } from "react";

function detectStandalone() {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator.standalone === true,
  );
}

function detectIos() {
  if (typeof window === "undefined") return false;
  const ua = String(window.navigator.userAgent || "").slice(0, 300);
  const isAppleMobile = /iphone|ipad|ipod/i.test(ua);
  const isIpadOs =
    window.navigator.platform === "MacIntel" && Number(window.navigator.maxTouchPoints) > 1;
  return isAppleMobile || isIpadOs;
}

let initialized = false;
let state = {
  promptEvent: null,
  isInstalled: false,
  isIOS: false,
  guideOpen: false,
};

const listeners = new Set();

function emit() {
  for (const listener of listeners) {
    listener(state);
  }
}

function updateState(patch) {
  state = { ...state, ...patch };
  emit();
}

function initListeners() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  state = {
    promptEvent: null,
    isInstalled: detectStandalone(),
    isIOS: detectIos(),
    guideOpen: false,
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    updateState({ promptEvent: event });
  });

  window.addEventListener("appinstalled", () => {
    updateState({ isInstalled: true, promptEvent: null, guideOpen: false });
  });

  const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
  if (mediaQuery) {
    const onChange = (event) => {
      if (event.matches || window.navigator.standalone === true) {
        updateState({ isInstalled: true, promptEvent: null, guideOpen: false });
      } else {
        updateState({ isInstalled: detectStandalone() });
      }
    };
    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", onChange);
    } else if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(onChange);
    }
  }
}

initListeners();

export function usePWAInstall() {
  const [snapshot, setSnapshot] = useState(() => {
    initListeners();
    return state;
  });

  useEffect(() => {
    initListeners();
    setSnapshot(state);
    listeners.add(setSnapshot);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  const openGuide = useCallback(() => {
    if (state.isInstalled) return;
    updateState({ guideOpen: true });
  }, []);

  const closeGuide = useCallback(() => {
    updateState({ guideOpen: false });
  }, []);

  const handleInstallClick = useCallback(async () => {
    if (state.isInstalled) return "installed";
    const promptEvent = state.promptEvent;
    if (promptEvent && typeof promptEvent.prompt === "function") {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        const accepted = choice?.outcome === "accepted";
        updateState({
          promptEvent: null,
          ...(accepted ? { isInstalled: true, guideOpen: false } : {}),
        });
        return choice?.outcome || "dismissed";
      } catch {
        updateState({ promptEvent: null, guideOpen: true });
        return "guide";
      }
    }
    updateState({ guideOpen: true });
    return "guide";
  }, []);

  return {
    isInstalled: snapshot.isInstalled,
    canPromptNatively: Boolean(snapshot.promptEvent) && !snapshot.isInstalled,
    isIOS: snapshot.isIOS,
    guideOpen: snapshot.guideOpen,
    openGuide,
    closeGuide,
    handleInstallClick,
  };
}
