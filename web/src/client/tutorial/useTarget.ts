import { useEffect, useState } from "react";

export type Box = { left: number; top: number; width: number; height: number };

const visible = (el: Element) => {
  const { width, height, right, left } = el.getBoundingClientRect();
  return width > 0 && height > 0 && right > 0 && left < innerWidth && getComputedStyle(el).visibility !== "hidden";
};

/**
 * Follows the highlighted control. The page can load it later or move it, so it is looked up again.
 * `inside` is the open dialog, if there is one.
 */
export function useTarget(name: string | undefined, inside: HTMLElement | null) {
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    let shown: Element | undefined;
    function measure() {
      const found = name
        ? [...(inside ?? document).querySelectorAll(`[data-tutorial-id="${name}"]`)].find(visible)
        : undefined;
      if (found && found !== shown) {
        const { top, bottom } = found.getBoundingClientRect();
        if (top < 70 || bottom > innerHeight - 20) found.scrollIntoView({ block: "center" });
      }
      shown = found;
      const rect = found?.getBoundingClientRect();
      setBox((old) => {
        if (!rect) return null;
        const { left, top, width, height } = rect;
        return old && old.left === left && old.top === top && old.width === width && old.height === height
          ? old
          : { left, top, width, height };
      });
    }
    measure();
    const timer = setInterval(measure, 250);
    addEventListener("scroll", measure, true);
    addEventListener("resize", measure);
    return () => {
      clearInterval(timer);
      removeEventListener("scroll", measure, true);
      removeEventListener("resize", measure);
    };
  }, [name, inside]);
  return box;
}

const gap = 16;
const margin = 12;

/** Next to the target on the side with room, or in the corner when the target fills the page. */
export function placeHint(box: Box | null, width: number, height: number) {
  const w = innerWidth, h = innerHeight;
  const clamp = (value: number, max: number) => Math.max(margin, Math.min(value, max - margin));
  const corner = { left: margin + 8, top: h - height - margin - 8 };
  if (!box) return { left: w - width - margin - 8, top: corner.top };
  const right = box.left + box.width, bottom = box.top + box.height;
  const top = clamp(box.top, h - height), left = clamp(box.left + box.width / 2 - width / 2, w - width);
  if (box.width < w * 0.6) {
    if (right + gap + width + margin <= w && box.left < w / 2) return { left: right + gap, top };
    if (box.left - gap - width >= margin && box.left > w / 2 && box.height > 60) return { left: box.left - gap - width, top };
  }
  if (bottom + gap + height + margin <= h) return { left, top: bottom + gap };
  if (box.top - gap - height >= margin) return { left, top: box.top - gap - height };
  return corner;
}
