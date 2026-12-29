"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Minus, X } from "lucide-react";
import { t } from "../i18n";
import { ButtonIcon } from "../ui/ButtonIcon";
import { Flight } from "./Flight";
import { placeHint, useTarget } from "./useTarget";

/** The highlight around a control and the short explanation next to it. */
export function Hint({
  target,
  dialog,
  label,
  progress,
  title,
  children,
  actions,
  minimized,
  minimize,
  stop,
}: {
  target?: string;
  /** The form that the step filled in. The hint moves inside, because the page behind it is blocked. */
  dialog: HTMLElement | null;
  label: string;
  progress: number;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  minimized: boolean;
  minimize: (on: boolean) => void;
  stop: () => void;
}) {
  const box = useTarget(minimized ? undefined : target, dialog);
  const card = useRef<HTMLElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  // The size of the hint is known only after it is drawn, and it changes with the text.
  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const update = () => {
      const around = dialog?.getBoundingClientRect();
      const next = placeHint(around && around.width < innerWidth - 700 ? around : box, el.offsetWidth, el.offsetHeight);
      setPlace((old) => (old?.left === next.left && old.top === next.top ? old : next));
    };
    update();
    const size = new ResizeObserver(update);
    size.observe(el);
    addEventListener("resize", update);
    return () => {
      size.disconnect();
      removeEventListener("resize", update);
    };
  }, [box, dialog, minimized]);
  const wide = box && box.width > innerWidth * 0.6 && box.height > innerHeight * 0.5;
  const content = (
    <div className="tour" data-dialog={!!dialog}>
      {box && !wide && (
        <div
          className="tour-spot"
          aria-hidden="true"
          style={{ left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12 }}
        />
      )}
      {minimized ? (
        <button type="button" className="tour-pill" onClick={() => minimize(false)} aria-label={t("Покажи стъпката") + " · " + title}>
          <Flight value={progress} />
          {label}
        </button>
      ) : (
        <section ref={card} className="tour-hint" aria-label={title} style={place ?? { visibility: "hidden" }}>
          <header>
            <small>{label}</small>
            <Flight value={progress} />
            <ButtonIcon label={t("Смали")} click={() => minimize(true)}>
              <Minus size={16} />
            </ButtonIcon>
            <ButtonIcon label={t("Спри засега")} click={stop}>
              <X size={16} />
            </ButtonIcon>
          </header>
          <div aria-live="polite">
            <h2>{title}</h2>
            {children}
          </div>
          <footer>{actions}</footer>
        </section>
      )}
    </div>
  );
  return createPortal(content, dialog ?? document.querySelector(".summit")!);
}
