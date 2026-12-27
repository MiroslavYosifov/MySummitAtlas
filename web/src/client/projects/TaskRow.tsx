"use client";

import { Check } from "lucide-react";
import { type WorkTask, simID, stageBG, priorityBG } from "@/shared/workspace/model";
import { displayDate } from "../workspace/dates";
import type { Context } from "../workspace/context";
import { t as uiText } from "../i18n";
import { code } from "@/shared/plan/model";

export function TaskRow({
  t,
  ctx,
  showProject = false,
}: {
  t: WorkTask;
  ctx: Context;
  showProject?: boolean;
}) {
  const p = ctx.projects.find((pr) => pr.id === t.project);
  const done = t.status === "Done",
    editing = () => ctx.open({ type: "task", entry: t });
  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        editing();
      }}
      className={"s-task" + (done ? " complete" : "")}
    >
      <button
        className="s-tick"
        role="checkbox"
        aria-label={(done ? uiText("Отвори отново · ") : uiText("Завърши · ")) + t.title}
        aria-checked={done}
        disabled={ctx.api.saving}
        onClick={() => ctx.api.saveTask({ ...t, status: done ? "To do" : "Done" })}
      >
        {done && <Check size={14} />}
      </button>
      <button className="s-task-body" onClick={editing}>
        <span>
          {t.title} {t.repeat ? "↻" : ""}
        </span>
        {t.depends &&
          p?.todos
            .filter((x) => x.id === t.depends && x.status !== "Done")
            .map((x) => <small key={x.id}>{uiText("Изчаква ·")}{" "}{x.title}</small>)}
        {!!t.steps?.length && (
          <small className={t.steps.every(x=>x.done) ? "checks-complete" : undefined}>
            {uiText("Чеклист ·")}{" "}{t.steps.filter((x) => x.done).length}/{t.steps.length}
          </small>
        )}
        {showProject && (
          <small>
            {p?.name}
            {t.project === simID ? " · " + code(Number(t.id)) : ""}
          </small>
        )}
      </button>
      {t.date && <span className="s-task-date">{displayDate(t.date)}</span>}
      {showProject ? (
        <button onClick={editing} className={"s-stage st-" + t.status.replace(" ", "")}>
          {uiText(stageBG[t.status])}
        </button>
      ) : t.project === simID ? (
        <button onClick={editing} title={uiText("Редактирай задачата")} className="s-code">
          {code(Number(t.id))}
        </button>
      ) : (
        <span title={uiText("Приоритет · ") + uiText(priorityBG[t.priority])} className={"s-priority " + t.priority}>
          {uiText(priorityBG[t.priority])}
        </span>
      )}
    </div>
  );
}
