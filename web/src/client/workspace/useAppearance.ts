"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Preferences } from "@/shared/workspace/model";
import { currentLanguage, setUiLanguage, subscribeLanguage, t } from "../i18n";

/** The chosen language, and the theme with "auto" resolved from the system. */
export function useAppearance(prefs: Preferences) {
  const language = useSyncExternalStore(subscribeLanguage, currentLanguage, currentLanguage);
  useEffect(() => {
    const next = prefs.language || "bg";
    setUiLanguage(next);
    document.documentElement.lang = next;
    document.title = "MySummitAtlas · " + t("Лично работно пространство");
    try {
      localStorage.setItem("summit-language", next);
    } catch {}
  }, [prefs.language]);
  const [systemTheme, setSystemTheme] = useState<"light" | "dark" | "auto">("auto");
  useEffect(() => {
    const q = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemTheme(q.matches ? "dark" : "light");
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  const theme = prefs.theme === "dark" || prefs.theme === "light" ? prefs.theme : systemTheme;
  return { language, theme };
}
