"use client";

import type { ReactNode } from "react";
import type { Tone } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";

export function Tile({
  icon,
  title,
  sub,
  details,
  tone,
  kind,
  foot,
  go,
  actions,
  children,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  details?: string;
  tone: Tone;
  kind?: string;
  foot?: ReactNode;
  go: () => void;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article
      data-kind={kind}
      className={"s-panel x-tile " + tone}
      onContextMenu={(e) => {
        const menu = e.currentTarget.querySelector<HTMLButtonElement>(
          ".s-menu>button,button[aria-label^=" + JSON.stringify(uiText("Редактирай")) + "]",
        );
        if (menu) {
          e.preventDefault();
          menu.click();
        }
      }}
    >
      <div className="x-line">
        <span className="s-symbol">{icon}</span>
        <small>{sub}</small>
        <div className="x-actions">{actions}</div>
      </div>
      <button className="x-body" onClick={go}>
        {kind === "book" && (
          <span className="book-jacket" aria-hidden="true">
            {title
              .trim()
              .split(/\s+/)
              .slice(0, 3)
              .map((word) => Array.from(word)[0])
              .join("")
              .toUpperCase()}
          </span>
        )}
        <h2>{title}</h2>
        {details && <p>{details}</p>}
        {children}
        {foot && <div className="x-foot">{foot}</div>}
      </button>
    </article>
  );
}
