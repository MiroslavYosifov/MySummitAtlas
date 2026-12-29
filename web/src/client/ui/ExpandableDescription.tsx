"use client";

import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { t } from "../i18n";

const lines = 7;

export function ExpandableDescription({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null),
    content = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false),
    [long, setLong] = useState(false);
  useEffect(() => {
    const outer = box.current!,
      el = content.current!;
    // Content can grow later: Markdown is lazy, images load and the column can become narrower.
    const watch = new ResizeObserver(() => {
      const { lineHeight, fontSize } = getComputedStyle(outer);
      const line = parseFloat(lineHeight) || parseFloat(fontSize) * 1.5;
      setLong(el.offsetHeight > line * lines + 2);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const clipped = long && !open;
  return (
    <div className={"expandable " + className}>
      <div
        id={id}
        ref={box}
        className="expandable-body"
        data-open={open}
        data-clipped={clipped}
        style={{ "--lines": lines } as CSSProperties}
        onClickCapture={(e) => {
          // Section links scroll to their heading, which has to be visible first.
          if (clipped && (e.target as Element).closest("nav")) flushSync(() => setOpen(true));
        }}
        onFocus={(e) => {
          if (
            clipped &&
            e.target.getBoundingClientRect().bottom > box.current!.getBoundingClientRect().bottom
          )
            setOpen(true);
        }}
      >
        <div ref={content} className="expandable-content">
          {children}
        </div>
      </div>
      {long && (
        <button
          type="button"
          className="s-link expandable-toggle"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            setOpen(!open);
            if (open)
              requestAnimationFrame(() => {
                if (box.current && box.current.getBoundingClientRect().top < 0)
                  box.current.scrollIntoView({ block: "start" });
              });
          }}
        >
          {t(open ? "Покажи по-малко" : "Покажи още")}
        </button>
      )}
    </div>
  );
}
