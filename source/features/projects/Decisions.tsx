"use client";

import { CheckCircle2, Lightbulb, CircleHelp, Plus, Search, Pencil, Link2 } from "lucide-react";
import { useState } from "react";
import { type Decision, states } from "@/domain/plan/model";
import { getPlanning } from "@/domain/workspace/planning";
import { t as uiText } from "@/i18n";
import { Empty } from "../shared/Empty";
import { TaskRow } from "./TaskRow";
import type { Context } from "../workspace/context";
import type { Project } from "@/domain/workspace/model";

type Props = { ctx: Context; project: Project };

function State({ state }: { state: Decision["state"] }) {
  const Icon = state === "Accepted" ? CheckCircle2 : state === "Proposed" ? Lightbulb : CircleHelp;
  return (
    <span className={"ep-state " + state}>
      <Icon size={14} />
      {state}
    </span>
  );
}

export function Decisions({ ctx, project: p, current }: Props & { current: number }) {
  const [filter, by] = useState(""),
    [query, search] = useState("");
  const all = getPlanning(p).decisions;
  const list = all.filter(
    (d) =>
      (!filter || d.state === filter) &&
      [d.title, d.summary, d.rationale].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const d = list.find((x) => x.id === current) || list[0];
  const tasks = d ? p.todos.filter((t) => t.decision === d.id) : [];
  function edit(id?: number) {
    if (!id) {
      by("");
      search("");
    }
    ctx.open({ type: "planning", project: p, kind: "decision", id });
  }
  return (
    <section>
      <div className="ep-heading">
        <h2>{uiText("Решения")}</h2>
        <button className="s-btn accent" onClick={() => edit()}>
          <Plus size={16} />
          {uiText("Ново решение")}
        </button>
      </div>
      {all.length > 0 && (
        <div className="ep-tools ep-filters">
          <div className="s-tabs">
            {["", ...states].map((s) => (
              <button
                key={s}
                onClick={() => by(s)}
                className={s === filter ? "chosen" : ""}
                aria-pressed={s === filter}
              >
                {s || uiText("Всички")}
              </button>
            ))}
          </div>
          <div className="s-inline-search">
            <Search size={16} />
            <input
              aria-label={uiText("Търси в решенията")}
              placeholder={uiText("Търси в решенията…")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </div>
        </div>
      )}
      {!d ? (
        <Empty>
          {all.length
            ? uiText("Няма решения за този филтър.")
            : uiText("Добави първото решение за проекта и опиши мотивите си.")}
        </Empty>
      ) : (
        <div className="ep-split">
          <div className="ep-options">
            {list.map((x) => (
              <button
                key={x.id}
                aria-pressed={x.id === d.id}
                onClick={() => ctx.go("engineering", p.id + "~decisions~" + x.id, true)}
              >
                <State state={x.state} />
                {x.title}
              </button>
            ))}
          </div>
          <article className="s-panel ep-detail">
            <div className="ep-tools">
              <State state={d.state} />
              <button className="s-btn" onClick={() => edit(d.id)}>
                <Pencil size={15} />
                {uiText("Редактирай")}
              </button>
            </div>
            <h2>{d.title}</h2>
            {d.summary && <p>{d.summary}</p>}
            {d.rationale && (
              <>
                <h3>{uiText("Мотиви и компромиси")}</h3>
                <p>{d.rationale}</p>
              </>
            )}
            <h3>
              <Link2 size={16} />
              {uiText("Свързани задачи (")}{tasks.length})
            </h3>
            {!tasks.length && <p>{uiText("Избери това решение при редакция на задача или добави нова тук.")}</p>}
            {tasks.map((t) => (
              <TaskRow ctx={ctx} key={t.id} t={{ ...t, project: p.id }} />
            ))}
            {!p.archived && (
              <button className="s-link" onClick={() => ctx.addTask(p.id, { decision: d.id })}>
                <Plus size={16} />
                {uiText("Добави задача")}
              </button>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
