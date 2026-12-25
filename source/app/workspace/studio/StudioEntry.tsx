"use client";
import { t as uiText } from "../i18n";

import { lazy, Suspense } from "react";
import { Sparkles } from "lucide-react";
import { labActivity } from "../labTree";
import type { Card } from "../catalog";
import type { Context } from "../parts";

const Studio = lazy(() => import("./LabStudio"));

export function studioPath(card?: Card, canvas?: string) {
  return card ? "studio-" + card.id + (canvas ? "~" + canvas : "") : "studio";
}
export function StudioPage({ ctx, detail }: { ctx: Context; detail: string }) {
  const [, canvas] = detail.split("~");
  // Explicit older canvas links remain usable, but exercises are never offered for selection.
  const card = labActivity(ctx.labs, detail);
  if (!card)
    return (
      <div className="s-panel ls-missing">
        <h2>{uiText("Тази задача вече не е налична.")}</h2>
        <p>{uiText("Отвори лаб и избери дейност в някоя от темите му.")}</p>
        <button className="s-btn" onClick={() => ctx.go("labs")}>
          {uiText("Всички в Labs")}
        </button>
      </div>
    );

  return (
    <Suspense fallback={<p role="status">{uiText("Зареждане на студиото…")}</p>}>
      <Studio key={card.id} card={card} initialCanvas={canvas} />
    </Suspense>
  );
}
export function StudioEntry({ ctx, card }: { ctx: Context; card: Card }) {
  return (
    <section className="ls-invite ls-small">
      <div className="ls-art" aria-hidden="true">
        <svg viewBox="0 0 124 90" fill="none">
          <defs>
            <linearGradient id="lspane" x1="0%" y1="0%" x2="95%" y2="100%">
              <stop stopColor="#a697ff" />
              <stop offset="1" stopColor="#5944de" />
            </linearGradient>
          </defs>
          <path d="M16 62 61 39 106 62 61 85Z" fill="#c7c0fa" stroke="#aca2eb" />
          <path d="M16 49 61 26 106 49 61 72Z" fill="#f3f0ff" stroke="#a197f3" />
          <path d="M16 36 61 13 106 36 61 59Z" fill="url(#lspane)" stroke="#6755d8" />
          <path
            d="m31 36 13-6 15 13 6-16 12 12 13-6"
            stroke="white"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="31" cy="36" r="3" fill="white" />
          <circle cx="90" cy="33" r="3" fill="white" />
          <path
            d="M99 2Q99 14 111 14Q99 14 99 26Q99 14 87 14Q99 14 99 2M20 6Q20 13 27 13Q20 13 20 20Q20 13 13 13Q20 13 20 6"
            fill="#715adc"
          />
        </svg>
      </div>
      <div>
        <h2>{uiText("Платна и чат")}</h2>
        <p>{uiText("Създай интерактивен пример за тази дейност.")}</p>
      </div>
      <button className="s-btn accent" onClick={() => ctx.go("labs", studioPath(card))}>
        <Sparkles size={17} />
        {uiText("AI студио")}
      </button>
    </section>
  );
}
