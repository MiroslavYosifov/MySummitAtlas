"use client";

import { useState } from "react";
import { Plus, Pencil, ExternalLink } from "lucide-react";
import type { Context } from "../workspace/context";
import { type Project, simID } from "@/shared/workspace/model";
import { byCreation, displayDate } from "../workspace/dates";
import { DateOrder } from "../ui/DateOrder";
import { OrderButton } from "../ui/ordering";
import { t as uiText } from "../i18n";
import { ProjectTop } from "./ProjectTop";
import { Empty } from "../ui/Empty";
import { ProjectTabs } from "./ProjectTabs";
import { ProjectRecords } from "./ProjectRecords";
import { Tasks } from "./Tasks";
import { Connections } from "../ui/Connections";

export function Projects({
  ctx,
  project,
  detail = "",
}: {
  ctx: Context;
  project?: Project;
  detail?: string;
}) {
  const [archived, archive] = useState(false);
  const [order, setOrder] = useState("");
  if (project) return <ProjectView ctx={ctx} project={project} detail={detail} />;
  const visible = ctx.projects.filter((p) => p.archived === archived);
  if (order) visible.sort(byCreation(order));
  return (
    <>
      <div className="s-filterbar">
        {!order && <OrderButton scope="projects" title={uiText("Проекти")} list={ctx.projects} ctx={ctx} />}
        <div className="s-tabs">
          <button className={!archived ? "chosen" : ""} onClick={() => archive(false)}>
            {uiText("Текущи")}
          </button>
          <button className={archived ? "chosen" : ""} onClick={() => archive(true)}>
            {uiText("Архив")}
          </button>
        </div>
        {(visible.length > 1 || order) && <DateOrder value={order} change={setOrder} />}
      </div>
      <div className="s-catalog">
        {visible.map((p) => (
          <article key={p.id} className="s-panel">
            <ProjectTop p={p} ctx={ctx} />
            {p.details && <p className="s-summary-short">{p.details}</p>}
            <div className="s-row-foot">
              <button className="s-link" onClick={() => ctx.visitProject(p)}>
                {uiText("Отвори проекта")}
              </button>
              {p.date ? <small>{uiText("Срок до")} {displayDate(p.date)}</small> : null}
            </div>
          </article>
        ))}
        {!archived && (
          <button className="s-add-project" onClick={ctx.addProject} aria-label={uiText("Добави нов проект")}>
            <Plus size={22} />
            {uiText("Нов проект")}
          </button>
        )}
      </div>
      {!visible.length && archived && <Empty>{uiText("Няма архивирани проекти.")}</Empty>}
    </>
  );
}

function ProjectView({ ctx, project: p, detail }: { ctx: Context; project: Project; detail: string }) {
  const sim = p.id === simID;
  return (
    <>
      <div className="s-panel s-project-info">
        <ProjectTop p={p} ctx={ctx} />
        {p.details && <p>{p.details}</p>}
        {p.requires && (
          <div className="u-line">
            {uiText("Зависи от")}{" "}
            {ctx.projects
              .filter((x) => x.id === p.requires)
              .map((x) => (
                <button key={x.id} className="s-link" onClick={() => ctx.visitProject(x)}>
                  {x.name}
                </button>
              ))}
          </div>
        )}
        <div className="s-inline-actions">
          <button
            className="s-btn"
            onClick={() =>
              ctx.open(
                sim ? { type: "planning", kind: "title", project: p } : { type: "project", entry: p },
              )
            }
          >
            <Pencil size={16} />
            {uiText("Редактирай")}
          </button>
          {p.url && (
            <a href={p.url} className="s-link" target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
              {uiText("Ресурс")}
            </a>
          )}
          {p.date && <small>{uiText("Срок до")}{" "}{displayDate(p.date)}</small>}
        </div>
      </div>
      <ProjectTabs
        ctx={ctx}
        project={p}
        detail={detail}
        renderRecords={(type, target) => <ProjectRecords key={type} ctx={ctx} project={p} type={type} target={target}/>}
        renderTasks={(milestone) => (
          <Tasks
            key={milestone}
            ctx={ctx}
            project={p}
            initialFilter="all"
            initialMilestone={milestone}
          />
        )}
      />
      <Connections ctx={ctx} id={p.id} />
    </>
  );
}
