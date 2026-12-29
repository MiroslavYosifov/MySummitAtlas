"use client";

import { useState } from "react";
import {
  Plus,
  CheckCircle2,
  Flag,
  ChevronRight,
  ChevronDown,
  CalendarDays,
  ChevronUp,
  Pencil,
  ArrowRight,
} from "lucide-react";
import { getPlanning, shiftPhase } from "@/shared/domain/planning";
import { t as uiText } from "../i18n";
import { Empty } from "../ui/Empty";
import { projectStats, type Project } from "@/shared/workspace/model";
import { displayDate } from "../i18n/format";
import { commit } from "./savePlanning";
import { Meter } from "../ui/Meter";
import { TaskRow } from "./TaskRow";
import type { Context } from "../core/context";

type Props = { ctx: Context; project: Project };

export function Roadmap({ ctx, project: p, show }: Props & { show: (id: number) => void }) {
  const [closed, setClosed] = useState<number[]>([]);
  const plan = getPlanning(p);
  const phases = [...plan.milestones];
  if (p.todos.some((t) => !t.milestone))
    phases.push({ id: 0, title: uiText("Без етап"), summary: "", date: "" });
  const edit = (id?: number) => ctx.open({ type: "planning", project: p, kind: "milestone", id });
  return (
    <section>
      <div className="ep-heading" data-tutorial-id="project-roadmap">
        <h2>{uiText("Етапи")}</h2>
        <button className="s-btn accent" onClick={() => edit()}>
          <Plus size={16} />
          {uiText("Нов етап")}
        </button>
      </div>
      {!phases.length && (
        <Empty>{uiText("Добави първия етап, за да групираш задачи и да следиш напредъка им.")}</Empty>
      )}
      <div className="ep-phases">
        {phases.map((m, i) => {
          const tasks = p.todos.filter((t) => (t.milestone || 0) === m.id),
            stats = projectStats(tasks),
            shut = closed.includes(m.id);
          return (
            <article className="s-panel ep-phase" key={m.id}>
              <span className={"ep-flag" + (stats.percent === 100 ? " done" : "")}>
                {stats.percent === 100 ? <CheckCircle2 size={17} /> : <Flag size={17} />}
              </span>
              <div className="ep-phase-head">
                <button
                  className="ep-toggle"
                  aria-expanded={!shut}
                  onClick={() => setClosed(shut ? closed.filter((x) => x !== m.id) : [...closed, m.id])}
                >
                  {shut ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
                  {m.title}
                </button>
                {m.date && (
                  <small>
                    <CalendarDays size={14} />
                    {displayDate(m.date)}
                  </small>
                )}
                {m.id > 0 && (
                  <div className="ep-controls">
                    {([-1, 1] as const).map((offset) => (
                      <button
                        key={offset}
                        className="s-ib"
                        aria-label={(offset === -1 ? uiText("Нагоре · ") : uiText("Надолу · ")) + m.title}
                        disabled={ctx.api.saving || !plan.milestones[i + offset]}
                        onClick={() => void commit(ctx, p, shiftPhase(plan, i, offset))}
                      >
                        {offset === -1 ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                      </button>
                    ))}
                    <button
                      className="s-ib"
                      aria-label={uiText("Редактирай етап · ") + m.title}
                      onClick={() => edit(m.id)}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                )}
              </div>
              {m.summary && <p>{m.summary}</p>}
              <div className="ep-stats">
                <Meter tone={stats.percent === 100 ? "teal" : p.tone} value={stats.percent} />
                <b>{stats.percent}%</b>
                <small>
                  {stats.done}{" "}{uiText("от")}{" "}{stats.total}{" "}{uiText("завършени")}
                </small>
              </div>
              {!shut && (
                <>
                  {tasks.map((t) => (
                    <TaskRow key={t.id} t={{ ...t, project: p.id }} ctx={ctx} />
                  ))}
                  <div className="ep-tools">
                    {!p.archived && (
                      <button className="s-link" onClick={() => ctx.addTask(p.id, { milestone: m.id })}>
                        <Plus size={15} />
                        {uiText("Добави задача")}
                      </button>
                    )}
                    {tasks.length > 0 && (
                      <button className="s-link" onClick={() => show(m.id)}>
                        {uiText("Виж задачите")}
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
