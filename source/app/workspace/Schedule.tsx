"use client";
import { t as uiText } from "./i18n";

import { useState } from "react";
import { Diagram } from "../Art";
import { type WorkTask, type Todo, displayDate, priorityBG, stageBG } from "./model";
import type { Context } from "./parts";
import { stages, type Stage } from "../model";
export function nextDate(date: string, repeat: NonNullable<Todo["repeat"]>) {
  const now = new Date(),
    start =
      date ||
      [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-");
  const d = new Date(start + "T12:00:00Z");
  if (repeat === "monthly") {
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 1);
    const last = new Date(d);
    last.setUTCMonth(last.getUTCMonth() + 1);
    last.setUTCDate(0);
    d.setUTCDate(Math.min(last.getUTCDate(), day));
  } else d.setUTCDate(d.getUTCDate() + (repeat === "daily" ? 1 : 7));
  return d.toISOString().slice(0, 10);
}
const key = (t: WorkTask) => t.project + ":" + t.id;
export function Kanban({ ctx, list }: { ctx: Context; list: WorkTask[] }) {
  const [chosen, pick] = useState<string[]>([]),
    [to, set] = useState<Stage>("To do"),
    [busy, wait] = useState(false);
  const selection = list.filter((t) => chosen.includes(key(t)));
  const move = async (items: WorkTask[], status: Stage) => {
    if (busy || ctx.api.saving) return;
    wait(true);
    try {
      if (items.length === 1) await ctx.api.saveTask({ ...items[0], status });
      else await ctx.api.bulk(items, status);
    } finally {
      wait(false);
      pick([]);
    }
  };
  return (
    <div className="u-stack">
      <div className="u-line">
        <button className="s-link" onClick={() => pick(selection.length ? [] : list.map(key))}>
          {selection.length ? uiText("Изчисти избора") : uiText("Избери всички")}
        </button>
        {selection.length > 0 && (
          <>
            <select aria-label={uiText("Нов статус")} value={to} onChange={(e) => set(e.target.value as Stage)}>
              {stages.map((s) => (
                <option key={s} value={s}>
                  {uiText(stageBG[s])}
                </option>
              ))}
            </select>
            <button className="s-btn accent" disabled={busy} onClick={() => move(selection, to)}>
              {uiText("Премести ·")}{" "}{selection.length}
            </button>
          </>
        )}
      </div>
      <div className="u-kanban">
        {stages.map((s) => {
          const items = list.filter((t) => t.status === s);
          return (
            <div
              key={s}
              className="u-lane"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const item = list.find((t) => key(t) === e.dataTransfer.getData("summit/task"));
                if (item) void move([item], s);
              }}
            >
              <b>
                {uiText(stageBG[s])} · {items.length}
              </b>
              {items.map((t) => (
                <article
                  className="u-stack"
                  key={key(t)}
                  draggable={!busy}
                  onDragStart={(e) => e.dataTransfer.setData("summit/task", key(t))}
                >
                  <div className="u-line">
                    <input
                      type="checkbox"
                      aria-label={uiText("Избери ") + t.title}
                      checked={chosen.includes(key(t))}
                      onChange={(e) =>
                        pick(
                          e.target.checked ? [...chosen, key(t)] : chosen.filter((k) => k !== key(t)),
                        )
                      }
                    />
                    <small style={{ color: t.priority === "High" ? "#d55d4c" : "var(--muted)" }}>
                      {uiText(priorityBG[t.priority])} {t.repeat ? "↻" : ""}
                    </small>
                  </div>
                  {t.cover && t.cover !== "None" && <Diagram cover={t.cover} />}
                  <button onClick={() => ctx.open({ type: "task", entry: t })}>{t.title}</button>
                  <small>
                    {ctx.projects.find((x) => x.id === t.project)?.name} · {displayDate(t.date)}
                  </small>
                  {!!t.steps?.length && (
                    <small>
                      {uiText("Чеклист ·")}{" "}{t.steps.filter((x) => x.done).length}/{t.steps.length}
                    </small>
                  )}
                  {t.depends &&
                    list.find(
                      (x) => x.id === t.depends && x.project === t.project && x.status !== "Done",
                    ) && <small>{uiText("Изчаква друга задача")}</small>}
                </article>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
