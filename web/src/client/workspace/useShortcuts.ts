"use client";

import { useEffect, useEffectEvent } from "react";

type Actions = {
  closeMenu: () => void;
  search: () => void;
  addTask: () => void;
  addNote: () => void;
  /** A form is open, so new records must wait. */
  busy: boolean;
};

const typing = (e: KeyboardEvent) =>
  !!(e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable]");

/** Ctrl K and / open the search, Alt T adds a task, Alt N adds a note, and Escape closes the menu. */
export function useShortcuts({ closeMenu, search, addTask, addNote, busy }: Actions) {
  const pressed = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape") closeMenu();
    if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !typing(e))) {
      e.preventDefault();
      if (!document.querySelector("dialog[open]")) search();
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && !busy && !e.repeat && !typing(e)) {
      if (e.code === "KeyT") {
        e.preventDefault();
        addTask();
      }
      if (e.code === "KeyN") {
        e.preventDefault();
        addNote();
      }
    }
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => pressed(e);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);
}
