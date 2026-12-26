"use client";

import { useState, useMemo } from "react";
import { Search } from "lucide-react";
import type { Context } from "../workspace/context";
import { type Project, simID, stageBG } from "@/domain/workspace/model";
import { getPlanning } from "@/domain/workspace/planning";
import { code, stages, type Stage } from "@/domain/plan/model";
import { Head } from "../shared/PageHead";
import { t as uiText } from "@/i18n";
import { Kanban } from "./Kanban";
import { TaskRow } from "./TaskRow";
import { Empty } from "../shared/Empty";

export function Tasks({
  ctx,
  project,
  initialFilter = "active",
  initialMilestone = -1,
}: {
  ctx: Context;
  project?: Project;
  initialFilter?: string;
  initialMilestone?: number;
}) {
  const [milestone, selectMilestone] = useState(initialMilestone);
  const plan = project ? getPlanning(project) : null;
  const phase = milestone > 0 && !plan?.milestones.some((m) => m.id === milestone) ? -1 : milestone;
  const [board, kanban] = useState(false),
    [priority, rank] = useState(""),
    [pageSize, more] = useState(60);
  const [filter, set] = useState(initialFilter),
    [source, choose] = useState(project?.id || "all"),
    [query, search] = useState("");
  const [area, selectArea] = useState("");
  const areaOptions = Array.from(new Set(project?.todos.map((t) => t.area).filter(Boolean)));
  const needle = query.trim().toLowerCase();
  const notes = useMemo(
    () => new Map(ctx.api.data.snapshot.plan.tasks.map((t) => [String(t.id), t.notes])),
    [ctx.api.data.snapshot.plan.tasks],
  );
  const list = ctx.tasks.filter(
    (t) =>
      (!area ||
        !areaOptions.includes(area as NonNullable<(typeof areaOptions)[number]>) ||
        t.area === area) &&
      (phase < 0 || (t.milestone ?? 0) === phase) &&
      (!priority || t.priority === priority) &&
      (source === "all" || t.project === source) &&
      (filter === "all" || (filter === "active" ? t.status !== "Done" : t.status === filter)) &&
      (!needle ||
        [
          t.title,
          t.summary,
          t.area,
          t.notes,
          t.project === simID ? notes.get(t.id) : "",
          t.project === simID ? code(Number(t.id)) : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  return (
    <section className="s-task-view">
      <Head
        name={project ? uiText("Задачи") : uiText("Моите задачи")}
        button={uiText("Нова задача")}
        action={
          project?.archived
            ? undefined
            : () =>
                ctx.addTask(
                  source === "all" ? undefined : source,
                  phase > 0 ? { milestone: phase } : {},
                )
        }
      />
      <div className="s-filterbar">
        <button
          className="s-btn"
          onClick={() => {
            kanban(!board);
            if (!board) set("all");
          }}
        >
          {board ? uiText("Списък") : uiText("Kanban")}
        </button>
        {!!plan?.milestones.length && (
          <select
            aria-label={uiText("Етап")}
            value={phase}
            onChange={(e) => selectMilestone(Number(e.target.value))}
          >
            <option value={-1}>{uiText("Всички етапи")}</option>
            {plan.milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
            <option value={0}>{uiText("Без етап")}</option>
          </select>
        )}
        {!!areaOptions.length && (
          <select aria-label={uiText("Област")} value={area} onChange={(e) => selectArea(e.target.value)}>
            <option value="">{uiText("Всички области")}</option>
            {areaOptions.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        )}
        <select aria-label={uiText("Приоритет")} value={priority} onChange={(e) => rank(e.target.value)}>
          <option value="">{uiText("Всеки приоритет")}</option>
          <option value="High">{uiText("Висок")}</option>
          <option value="Medium">{uiText("Среден")}</option>
          <option value="Low">{uiText("Нисък")}</option>
        </select>
        <select aria-label={uiText("Статус на задача")} value={filter} onChange={(e) => set(e.target.value)}>
          <option value="active">{uiText("Незавършени")}</option>
          {stages.map((s) => (
            <option key={s} value={s}>
              {uiText(stageBG[s])}
            </option>
          ))}
          <option value="all">{uiText("Всички задачи")}</option>
        </select>
        {!project && (
          <select
            aria-label={uiText("Филтрирай по проект")}
            value={source}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="all">{uiText("Всички проекти")}</option>
            {ctx.projects
              .filter((p) => !p.archived)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        )}
        <div className="s-inline-search">
          <Search size={17} />
          <input
            value={query}
            aria-label={uiText("Търси в задачите")}
            placeholder={uiText("Търси в задачите…")}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      {board ? (
        <Kanban ctx={ctx} list={list} />
      ) : (
        (["In progress", "To do", "Backlog", "Done"] as Stage[]).map((s) => {
          const items = list.filter((t) => t.status === s);
          if (!items.length) return null;
          return (
            <div className="s-panel s-task-group" key={s}>
              <h3>
                {uiText(stageBG[s])}
                <small>{items.length}</small>
              </h3>
              {items.slice(0, pageSize).map((t) => (
                <TaskRow key={t.project + "-" + t.id} t={t} ctx={ctx} showProject />
              ))}
            </div>
          );
        })
      )}
      {!board && stages.some((s) => list.filter((t) => t.status === s).length > pageSize) && (
        <button className="s-btn" onClick={() => more(pageSize + 60)}>
          {uiText("Още задачи")}
        </button>
      )}
      {!list.length && <Empty>{uiText("Няма задачи в тази група.")}</Empty>}
    </section>
  );
}
