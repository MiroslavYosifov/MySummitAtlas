"use client";

import { type ReactNode, useState, useEffect } from "react";
import { ListChecks, Flag, GitFork, Network, BookText } from "lucide-react";
import { t as uiText } from "../i18n";
import { Roadmap } from "./Roadmap";
import { Decisions } from "./Decisions";
import type { Context } from "../workspace/context";
import type { Project } from "@/shared/workspace/model";

type Props = { ctx: Context; project: Project };

export function ProjectTabs({
  ctx,
  project: p,
  detail,
  renderTasks,
  renderRecords,
}: Props & { detail: string; renderTasks: (milestone: number) => ReactNode; renderRecords: (type: "decision" | "doc", target?: string) => ReactNode }) {
  const [, section, target] = detail.split("~");
  const tab = section === "roadmap" || section === "decisions" || section === "architecture" || section === "documentation" ? section : "tasks";
  const [filter, setFilter] = useState(-1);
  const items = [
    ["tasks", uiText("Tasks"), ListChecks],
    ["roadmap", uiText("Roadmap"), Flag],
    ["decisions", uiText("Decisions"), GitFork],
    ["architecture", uiText("Architectural Decisions"), Network],
    ["documentation", uiText("Documentation"), BookText],
  ] as const;
  useEffect(() => {
    if (tab !== "tasks" || !target) return;
    const t = p.todos.find((t) => t.id === target);
    history.replaceState(history.state, "", "#engineering/" + p.id);
    if (t) ctx.open({ type: "task", entry: { ...t, project: p.id } });
  }, [detail]);
  function select(next: string, ms = -1) {
    setFilter(ms);
    ctx.go("engineering", p.id + (next === "tasks" ? "" : "~" + next), true);
  }
  return (
    <div className="ep-plan">
      <nav className="lb-tabs ep-tabs" aria-label={uiText("Планиране на проекта")}>
        {items.map(([id, name, Icon]) => (
          <button
            key={id}
            onClick={() => {
              if (tab !== id) select(id);
            }}
            aria-current={tab === id ? "page" : undefined}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
      </nav>
      {tab === "roadmap" ? (
        <Roadmap
          ctx={ctx}
          project={p}
          show={(id) => {
            select("tasks", id);
            requestAnimationFrame(() =>
              document.querySelector(".ep-tabs")?.scrollIntoView({ block: "start" }),
            );
          }}
        />
      ) : tab === "decisions" ? (
        <Decisions ctx={ctx} project={p} current={Number(target)} />
      ) : tab === "architecture" || tab === "documentation" ? (
        renderRecords(tab === "architecture" ? "decision" : "doc", target)
      ) : (
        renderTasks(filter)
      )}
    </div>
  );
}
