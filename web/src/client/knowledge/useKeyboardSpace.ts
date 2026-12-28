import { useEffect, type RefObject } from "react";

/** Keeps the short add form inside the space a mobile keyboard leaves free. */
export function useKeyboardSpace(content: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const dialog = content.current?.closest("dialog");
    if (!active || !viewport || !dialog) return;
    // Mobile keyboards can shrink and pan the visual viewport without resizing the page.
    const update = () => {
      dialog.style.setProperty("--note-height", viewport.height + "px");
      dialog.style.setProperty("--note-offset", viewport.offsetTop + "px");
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [content, active]);
}
