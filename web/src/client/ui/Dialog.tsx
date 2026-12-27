"use client";

import { type ReactNode, useRef, useEffect } from "react";
import { X, type LucideIcon } from "lucide-react";
import { ButtonIcon } from "./ButtonIcon";
import { t as uiText } from "../i18n";

export function Dialog({
  title,
  children,
  close,
  icon: Icon,
  custom = false,
  compact = false,
  fullscreen = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  icon?: LucideIcon;
  custom?: boolean;
  compact?: boolean;
  fullscreen?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!,
      previous = document.body.style.overflow;
    d.showModal();
    d.querySelector<HTMLElement>("[data-start]")?.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={
        "s-dialog" +
        (fullscreen ? " fullscreen" : compact ? " compact" : "") +
        (Icon ? " entry-dialog" : "")
      }
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="s-modal">
        {!fullscreen && !custom && (
          <div className="s-dialog-head">
            <h2>
              {Icon && (
                <span className="entry-icon">
                  <Icon size={20} aria-hidden="true" />
                </span>
              )}
              {title}
            </h2>
            <ButtonIcon label={uiText("Затвори")} click={close}>
              <X size={20} />
            </ButtonIcon>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
