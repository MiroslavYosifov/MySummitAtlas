"use client";

import { RecordTime } from "../ui/RecordTime";
import { type Project, projectStats } from "@/shared/workspace/model";
import type { Context } from "../core/context";
import { Sign } from "../ui/Sign";
import { t as uiText } from "../i18n";
import { ResourceActions } from "../resources/ResourceActions";
import { Meter } from "../ui/Meter";

export function ProjectTop({ p, ctx }: { p: Project; ctx: Context }) {
  const stats = projectStats(p.todos);
  return (
    <>
      <div className="s-project-head">
        <button className="s-ident" onClick={() => ctx.visitProject(p)}>
          <Sign item={p} />
          <span>
            <b>{p.name}</b>
            <small>
              {stats.done} {uiText("от")} {stats.total}{" "}
              {stats.total === 1 ? uiText("задача") : uiText("задачи")}
            </small>
          </span>
        </button>
        <div className="s-actions">
          <span className={"s-state" + (p.archived ? " archived" : stats.percent === 100 ? " all-done" : "")}>
            {p.archived ? uiText("Архив") : stats.percent === 100 ? uiText("Завършен") : uiText("Активен")}
          </span>
          <ResourceActions detail ctx={ctx} item={p} />
        </div>
      </div>
      <div className="s-progress-line">
        <Meter tone={p.tone} value={stats.percent} />
        <strong>{stats.percent}%</strong>
      </div>
      <RecordTime createdAt={p.createdAt} updatedAt={p.updatedAt} />
    </>
  );
}
