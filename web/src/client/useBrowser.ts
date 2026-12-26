"use client";

import { useSyncExternalStore } from "react";

// Use the server fallback during hydration, then read the browser's own settings.
const subscribe = () => () => {};
export function useBrowser() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

export function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
