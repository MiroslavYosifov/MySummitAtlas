"use client";

import { type Lesson, type Tone, totals } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { Meter } from "./Meter";

export function Steps({
  items,
  change,
  disabled,
  tone,
}: {
  items: Lesson[];
  change: (steps: Lesson[]) => void;
  disabled: boolean;
  tone: Tone;
}) {
  const stats = totals(items);
  return items.length ? (
    <div className="x-steps">
      <div className="x-line">
        <b>{uiText("Напредък")}</b>
        <span>
          {stats.done}{" "}{uiText("от")}{" "}{stats.total} · {stats.percent}%
        </span>
      </div>
      <Meter tone={tone} value={stats.percent} />
      {items.map((s, i) => (
        <label className={"s-topic" + (s.done ? " read" : "")} key={s.id}>
          <input
            disabled={disabled}
            type="checkbox"
            checked={s.done}
            onChange={() => change(items.map((l, n) => (n === i ? { ...l, done: !l.done } : l)))}
          />
          {s.name}
        </label>
      ))}
    </div>
  ) : null;
}
