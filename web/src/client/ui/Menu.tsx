"use client";

import { type KeyboardEvent, type ReactNode, useState, useRef, useEffect, useLayoutEffect } from "react";

const gap = 7;
const margin = 8;

export function Menu({
  label,
  button,
  children,
  className = "s-ib",
  floating = false,
}: {
  label: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  className?: string;
  // Opens in the top layer, so a card with hidden overflow cannot clip it.
  floating?: boolean;
}) {
  const [on, set] = useState(false),
    ref = useRef<HTMLDivElement>(null),
    popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const other = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) set(false);
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        set(false);
        ref.current?.querySelector("button")?.focus();
      }
    };
    // Clicks inside a sandboxed preview never reach this document.
    const frame = () => {
      if (document.activeElement instanceof HTMLIFrameElement) set(false);
    };
    window.addEventListener("blur", frame);
    window.addEventListener("keydown", esc);
    document.addEventListener("pointerdown", other);
    document.addEventListener("focusin", other);
    return () => {
      window.removeEventListener("blur", frame);
      window.removeEventListener("keydown", esc);
      document.removeEventListener("pointerdown", other);
      document.removeEventListener("focusin", other);
    };
  }, [on]);
  useLayoutEffect(() => {
    const el = popup.current,
      anchor = ref.current;
    if (!on || !floating || !el || !anchor) return;
    el.showPopover?.();
    const place = () => {
      const box = anchor.getBoundingClientRect();
      const width = document.documentElement.clientWidth,
        height = window.innerHeight;
      const below = height - box.bottom - gap - margin;
      const top =
        el.offsetHeight <= below || below >= box.top ? box.bottom + gap : box.top - gap - el.offsetHeight;
      const clamp = (value: number, max: number) => Math.max(margin, Math.min(value, max - margin)) + "px";
      Object.assign(el.style, {
        right: "auto",
        bottom: "auto",
        top: clamp(top, height - el.offsetHeight),
        left: clamp(box.right - el.offsetWidth, width - el.offsetWidth),
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [on, floating]);
  // Focus is lost with the popup. A dialog opened by an action restores it here on close.
  useLayoutEffect(() => {
    if (!on) return;
    const menu = ref.current;
    return () => {
      if (document.activeElement === document.body)
        menu?.querySelector("button")?.focus({ preventScroll: true });
    };
  }, [on]);
  function move(e: KeyboardEvent) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    if (e.target instanceof Element && e.target.closest("input, select, textarea")) return;
    const step = () => {
      const items = [
        ...(popup.current?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]") ?? []),
      ];
      const at = items.findIndex((item) => item === document.activeElement);
      const next =
        e.key === "Home" || (at < 0 && e.key === "ArrowDown")
          ? 0
          : e.key === "End" || at < 0
            ? items.length - 1
            : (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    };
    if (on) {
      e.preventDefault();
      step();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      set(true);
      requestAnimationFrame(step);
    }
  }
  return (
    <div ref={ref} className="s-menu" onKeyDown={move}>
      <button
        type="button"
        aria-label={label}
        className={className}
        onClick={() => set(!on)}
        aria-expanded={on}
        title={label}
      >
        {button}
      </button>
      {on && (
        <div ref={popup} className="s-popup" popover={floating ? "manual" : undefined}>
          {children(() => set(false))}
        </div>
      )}
    </div>
  );
}
