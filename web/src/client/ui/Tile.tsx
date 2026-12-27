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
  foot?: ReactNode;
  go: () => void;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article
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
        <h2 title={title}>{title}</h2>
        {details && <p>{details}</p>}
        {children}
        {foot && <div className="x-foot">{foot}</div>}
      </button>
    </article>
  );
}
