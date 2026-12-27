"use client";

import { useState } from "react";
import { type WorkTask, stageBG, priorityBG } from "@/shared/workspace/model";
import { displayDate } from "../workspace/dates";
import type { Context } from "../workspace/context";
import { type Stage, stages } from "@/shared/plan/model";
import { t as uiText } from "../i18n";
import { Diagram } from "../ui/Diagram";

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
                    <small style={{ color: t.priority === "High" ? "var(--danger)" : "var(--muted)" }}>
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
