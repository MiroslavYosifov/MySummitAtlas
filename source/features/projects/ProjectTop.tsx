"use client";

import { Ellipsis, Pencil, FolderKanban, ClipboardList, PinOff, Pin, Plus } from "lucide-react";
import { type Project, projectStats, simID } from "@/domain/workspace/model";
import type { Context } from "../workspace/context";
import { Sign } from "../shared/Sign";
import { t as uiText } from "@/i18n";
import { Menu } from "../shared/Menu";
import { Meter } from "../shared/Meter";

export function ProjectTop({ p, ctx }: { p: Project; ctx: Context }) {
  const stats = projectStats(p.todos);
  const sim = p.id === simID;
  return (
    <>
      <div className="s-project-head">
        <button className="s-ident" onClick={() => ctx.visitProject(p)}>
          <Sign item={p} />
          <span>
            <b>{p.name}</b>
            <small>
              {stats.done}{" "}{uiText("от")}{" "}{stats.total} {stats.total === 1 ? uiText("задача") : uiText("задачи")}
            </small>
          </span>
        </button>
        <div className="s-actions">
          <span
            className={
              "s-state" + (p.archived ? " archived" : stats.percent === 100 ? " all-done" : "")
            }
          >
            {p.archived ? uiText("Архив") : stats.percent === 100 ? uiText("Завършен") : uiText("Активен")}
          </span>
          <Menu label={uiText("Опции · ") + p.name} button={<Ellipsis size={19} />}>
            {(close) => (
              <>
                <button
                  onClick={() => {
                    close();
                    ctx.open(
                      sim
                        ? { type: "planning", kind: "title", project: p }
                        : { type: "project", entry: p },
                    );
                  }}
                >
                  <Pencil />
                  {uiText("Редактирай")}
                </button>
                <button
                  onClick={() => {
                    close();
                    ctx.go("engineering", p.id + "~roadmap");
                  }}
                >
                  <FolderKanban />
                  {uiText("Roadmap")}
                </button>
                <button
                  onClick={() => {
                    close();
                    ctx.go("engineering", p.id + "~decisions");
                  }}
                >
                  <ClipboardList />
                  {uiText("Decisions")}
                </button>
                <button
                  onClick={() => {
                    close();
                    void ctx.api.store(sim ? { ...ctx.prefs, simPin: !p.pin } : { ...p, pin: !p.pin });
                  }}
                >
                  {p.pin ? <PinOff /> : <Pin />}
                  {p.pin ? uiText("Откачи") : uiText("Закачи")}
                </button>
                {!p.archived && (
                  <button
                    onClick={() => {
                      close();
                      ctx.addTask(p.id);
                    }}
                  >
                    <Plus />
                    {uiText("Добави задача")}
                  </button>
                )}
              </>
            )}
          </Menu>
        </div>
      </div>
      <div className="s-progress-line">
        <Meter tone={p.tone} value={stats.percent} />
        <strong>{stats.percent}%</strong>
      </div>
    </>
  );
}
