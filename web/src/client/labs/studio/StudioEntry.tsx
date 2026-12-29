"use client";

import { lazy, Suspense } from "react";
import { Sparkles } from "lucide-react";
import type { Context } from "../../core/context";
import { labActivity, studioPath } from "../../core/labPaths";
import { t as uiText } from "../../i18n";
import type { Card } from "@/shared/workspace/catalog";

const Studio = lazy(() => import("./LabStudio"));

export function StudioPage({
  ctx,
  detail,
  newSlot,
}: {
  ctx: Context;
  detail: string;
  newSlot: HTMLElement | null;
}) {
  const [, canvas] = detail.split("~");
  // Explicit older canvas links remain usable, but exercises are never offered for selection.
  const card = labActivity(ctx.labs, detail);
  if (!card)
    return (
      <div className="s-panel ls-missing">
        <h2>{uiText("Тази задача вече не е налична.")}</h2>
        <p>{uiText("Отвори лаб и избери дейност.")}</p>
        <button className="s-btn" onClick={() => ctx.go("labs")}>
          {uiText("Всички лабове")}
        </button>
      </div>
    );

  const topic = ctx.labs.topicOf(card);
  const only = topic?.created && ctx.labs.items(topic.id).length === 1;
  return (
    <Suspense fallback={<p role="status">{uiText("Зареждане на студиото…")}</p>}>
      <Studio key={card.id} card={card} labName={only ? topic.name : undefined} initialCanvas={canvas} newSlot={newSlot} />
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
