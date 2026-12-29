"use client";

import { type ReactNode, useState, useEffect } from "react";
import { ListChecks, Settings2, GitFork, BookText } from "lucide-react";
import { t as uiText } from "../i18n";
import { projectRecords } from "@/shared/domain/recordLinks";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { Roadmap } from "./Roadmap";
import { Decisions } from "./Decisions";
import type { Context } from "../core/context";
import type { Project } from "@/shared/workspace/model";

type Props = { ctx: Context; project: Project };

export function ProjectTabs({
  ctx,
  project: p,
  detail,
  renderTasks,
  renderRecords,
}: Props & {
  detail: string;
  renderTasks: (milestone: number) => ReactNode;
  renderRecords: (type: "decision" | "doc", target?: string) => ReactNode;
}) {
  const [, section, target] = detail.split("~");
  const tab =
    section === "roadmap" ||
    section === "decisions" ||
    section === "architecture" ||
    section === "documentation"
      ? section
      : "tasks";
  const [filter, setFilter] = useState(-1);
  const [settings, configure] = useState(false);
  const active = tab === "architecture" ? "decisions" : tab;
  const enabled = ctx.prefs?.projectTabs?.[p.id] ?? {
    decisions:
      !!p.planning?.decisions.length ||
      !!projectRecords(ctx.cards, p, ctx.projects, ctx.graph, "decision").length,
    documentation: !!projectRecords(ctx.cards, p, ctx.projects, ctx.graph, "doc").length,
  };
  const items = [
    ["tasks", uiText("Задачи"), ListChecks],
    ["decisions", uiText("Решения"), GitFork],
    ["documentation", uiText("Документация"), BookText],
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
      <nav className="lb-tabs ep-tabs" data-tutorial-id="project-tabs" aria-label={uiText("Планиране на проекта")}>
        {items
          .filter(([id]) => id === "tasks" || enabled[id] || active === id)
          .map(([id, name, Icon]) => (
            <button
              key={id}
              onClick={() => {
                if (tab !== id) select(id);
              }}
              aria-current={active === id ? "page" : undefined}
            >
              <Icon size={17} />
              {name}
            </button>
          ))}
        <button
          style={{ marginInlineStart: "auto" }}
          aria-label={uiText("Настройки на проекта")}
          title={uiText("Настройки на проекта")}
          onClick={() => configure(true)}
        >
          <Settings2 size={18} />
        </button>
      </nav>
      {settings && (
        <Dialog title={uiText("Настройки на проекта")} close={() => configure(false)}>
          <form
            className="s-fields"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const next = { decisions: data.has("decisions"), documentation: data.has("documentation") };
              if (
                await ctx.api.store(
                  { ...ctx.prefs, projectTabs: { ...ctx.prefs.projectTabs, [p.id]: next } },
                  "",
                )
              ) {
                configure(false);
                if ((active === "decisions" || active === "documentation") && !next[active]) select("tasks");
              }
            }}
          >
            <b>{uiText("Видими раздели")}</b>
            {items.slice(1).map(
              ([id, name]) =>
                id !== "tasks" && (
                  <label className="u-line" key={id}>
                    <input type="checkbox" name={id} defaultChecked={enabled[id]} />
                    {name}
                  </label>
                ),
            )}
            <Notice api={ctx.api} inline />
            <button className="s-btn accent" disabled={ctx.api.saving}>
              {uiText("Готово")}
            </button>
          </form>
        </Dialog>
      )}
      {active === "decisions" && (
        <div className="u-line">
          {(["decisions", "architecture"] as const).map((key) => (
            <button
              key={key}
              className={"s-btn" + (key === tab ? " accent" : "")}
              aria-pressed={key === tab}
              onClick={() => select(key)}
            >
              {uiText(key === "architecture" ? "Architectural Decisions" : "Проектни решения")}
            </button>
          ))}
        </div>
      )}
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
