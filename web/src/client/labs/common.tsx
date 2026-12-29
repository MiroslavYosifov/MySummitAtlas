"use client";

import type { ReactNode } from "react";
import { t as uiText } from "../i18n";
import type { Context } from "../core/context";
import type { LabNode } from "@/shared/labs/labTree";

export const count = (n: number, single: string, plural: string) => n + " " + (n === 1 ? single : plural);

export const activityCount = (n: number) => count(n, uiText("дейност"), uiText("дейности"));

export function edit(ctx: Context, entry: LabNode) {
  ctx.open({ type: "labNode", entry });
}

export function Empty({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="lb-empty">
      <div className="lb-emblem">{icon}</div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}
