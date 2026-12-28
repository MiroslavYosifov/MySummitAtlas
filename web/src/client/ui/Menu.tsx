"use client";

import { type ReactNode, useState, useRef, useEffect } from "react";

export function Menu({
  label,
  button,
  children,
  className = "s-ib",
}: {
  label: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  className?: string;
}) {
  const [on, set] = useState(false),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const other = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) set(false);
    };
    const esc = (e: KeyboardEvent) => {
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
  return (
    <div ref={ref} className="s-menu">
      <button
        aria-label={label}
        className={className}
        onClick={() => set(!on)}
        aria-expanded={on}
        title={label}
      >
        {button}
      </button>
      {on && <div className="s-popup">{children(() => set(false))}</div>}
    </div>
  );
}
