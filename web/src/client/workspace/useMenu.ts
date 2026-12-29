"use client";

import { useEffect, useState } from "react";
import { readPreference, useBrowser } from "../useBrowser";

/** The side menu: folded on a wide screen, or a drawer over the page on a narrow one. */
export function useMenu() {
  const [folded, fold] = useState<boolean>(),
    [drawer, slide] = useState(false);
  const browser = useBrowser();
  const collapsed = folded ?? (browser && readPreference("summit-folded") === "1");
  function toggleCollapsed() {
    fold(!collapsed);
    try {
      localStorage.setItem("summit-folded", collapsed ? "0" : "1");
    } catch {}
  }
  useEffect(() => {
    if (!drawer) return;
    const old = document.body.style.overflow;
    const screen = window.matchMedia("(min-width:961px)");
    const closeOnDesktop = () => {
      if (screen.matches) slide(false);
    };
    screen.addEventListener("change", closeOnDesktop);
    document.body.style.overflow = "hidden";
    const opener = document.querySelector<HTMLElement>(".mobile-nav button");
    document.querySelector<HTMLElement>(".s-brandline .s-mobile")?.focus();
    return () => {
      screen.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = old;
      opener?.focus({ preventScroll: true });
    };
  }, [drawer]);
  return { collapsed, toggleCollapsed, drawer, openMenu: () => slide(true), closeMenu: () => slide(false) };
}
