import { useSyncExternalStore } from "react";
import type { ThemeMode } from "./theme";

const KEY = "deep-read:theme";
const listeners = new Set<() => void>();

export function readThemeMode(): ThemeMode {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Applies the mode to <html data-theme>, which switches the CSS color variables. */
export function applyThemeMode(mode: ThemeMode) {
  document.documentElement.dataset.theme = mode;
}

export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // Private mode or blocked storage, the choice just will not persist.
  }
  applyThemeMode(mode);
  listeners.forEach((l) => l());
}

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useThemeMode() {
  const mode = useSyncExternalStore(subscribe, readThemeMode);
  return { mode, toggle: () => setThemeMode(mode === "dark" ? "light" : "dark") };
}
