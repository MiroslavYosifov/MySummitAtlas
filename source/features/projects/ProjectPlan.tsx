"use client";
import { t as uiText } from "@/i18n";

import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import {
  Flag,
  BookText,
  Network,
  ListChecks,
  GitFork,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Plus,
  Pencil,
  Search,
  CalendarDays,
  Trash2,
  ArrowRight,
  Link2,
  CheckCircle2,
  Lightbulb,
  CircleHelp,
} from "lucide-react";
import { states, type Decision, type Milestone } from "@/domain/plan/model";
import type { Context } from "../workspace/context";
import { TaskRow, Meter, Dialog, Notice, Empty } from "../shared/parts";
import { displayDate, projectStats, simID, type Project, type Planning, type Modal } from "@/domain/workspace/model";
import {
  getPlanning,
  shiftPhase,
  dropItem,
  saveItem,
  withPlanning,
  withSimulationPlanning,
} from "@/domain/workspace/planning";
import { useDraft } from "../recovery/useDraft";

type Props = { ctx: Context; project: Project };
type PlanModal = Extract<Modal, { type: "planning" }>;
function commit(ctx: Context, p: Project, plan: Planning) {
  return p.id === simID
    ? ctx.api.savePlan(withSimulationPlanning(ctx.api.data.snapshot.plan, plan))
    : ctx.api.store(withPlanning(p, plan));
}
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
function Roadmap({ ctx, project: p, show }: Props & { show: (id: number) => void }) {
  const [closed, setClosed] = useState<number[]>([]);
  const plan = getPlanning(p);
  const phases = [...plan.milestones];
  if (p.todos.some((t) => !t.milestone))
    phases.push({ id: 0, title: uiText("Без етап"), summary: "", date: "" });
  const edit = (id?: number) => ctx.open({ type: "planning", project: p, kind: "milestone", id });
  return (
    <section>
      <div className="ep-heading">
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
function State({ state }: { state: Decision["state"] }) {
  const Icon = state === "Accepted" ? CheckCircle2 : state === "Proposed" ? Lightbulb : CircleHelp;
  return (
    <span className={"ep-state " + state}>
      <Icon size={14} />
      {state}
    </span>
  );
}
function Decisions({ ctx, project: p, current }: Props & { current: number }) {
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
export function PlanEditor({ ctx, modal }: { ctx: Context; modal: PlanModal }) {
  const { kind, project: p, id } = modal,
    plan = getPlanning(p);
  const ms = plan.milestones.find((x) => x.id === id),
    d = plan.decisions.find((x) => x.id === id);
  const initial =
    kind === "title"
      ? { title: p.name, summary: p.details, date: "", state: "Open" as const, rationale: "" }
      : {
          title: "",
          summary: "",
          date: "",
          state: "Open" as Decision["state"],
          rationale: "",
          ...(kind === "decision" ? d : ms),
        };
  const [v, set] = useState(initial),
    [ask, confirm] = useState<"delete" | "discard" | null>(null);
  const backup = useDraft(p.id + "-" + kind + "-" + (id || "new"), initial, v, set);
  const { api } = ctx;
  const title =
    kind === "title"
      ? uiText("Редактирай проекта")
      : kind === "decision"
        ? id
          ? uiText("Редактирай решение")
          : uiText("Ново решение")
        : id
          ? uiText("Редактирай етап")
          : uiText("Нов етап");
  function close() {
    if (api.saving) return;
    if (ask) confirm(null);
    else if (JSON.stringify(v) !== JSON.stringify(initial)) confirm("discard");
    else ctx.open(null);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (api.saving) return;
    if (ask === "discard") {
      backup.clear();
      ctx.open(null);
      return;
    }
    const value = { title: v.title.trim(), summary: v.summary };
    if (!value.title && !ask) return;
    if (kind === "title") {
      if (
        await api.savePlan({ ...api.data.snapshot.plan, name: value.title, summary: value.summary })
      ) {
        backup.clear();
        ctx.open(null);
      }
      return;
    }
    const item: Decision | Milestone =
      kind === "decision"
        ? { ...value, id: id ?? plan.nextDecision, state: v.state, rationale: v.rationale }
        : { ...value, id: id ?? plan.nextMilestone, date: v.date };
    const next = ask === "delete" ? dropItem(plan, kind, item.id) : saveItem(plan, item);
    if (await commit(ctx, p, next)) {
      backup.clear();
      if (kind === "decision")
        ctx.go("engineering", p.id + "~decisions" + (ask ? "" : "~" + item.id), true);
      else ctx.open(null);
    }
  }
  return (
    <Dialog
      title={ask === "delete" ? uiText("Потвърди изтриването") : ask ? uiText("Незапазени промени") : title}
      close={close}
    >
      <form onSubmit={submit}>
        <div className="s-fields">
          {ask ? (
            <p>
              {ask === "discard"
                ? uiText("Да отхвърля ли промените?")
                : uiText("Да изтрия ли „") + v.title + uiText("“? Свързаните задачи ще останат в проекта.")}
            </p>
          ) : (
            <>
              {backup.bar}
              <label className="s-field">
                <span>{uiText("Заглавие")}</span>
                <input
                  data-start
                  required
                  maxLength={160}
                  value={v.title}
                  onChange={(e) => set({ ...v, title: e.target.value })}
                />
              </label>
              {kind === "milestone" && (
                <label className="s-field">
                  <span>{uiText("Целева дата")}</span>
                  <input
                    type="date"
                    min="0001-01-01"
                    max="9999-12-31"
                    value={v.date}
                    onChange={(e) => set({ ...v, date: e.target.value })}
                  />
                </label>
              )}
              {kind === "decision" && (
                <label className="s-field">
                  <span>{uiText("Статус")}</span>
                  <select
                    value={v.state}
                    onChange={(e) => set({ ...v, state: e.target.value as Decision["state"] })}
                  >
                    {states.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="s-field">
                <span>{uiText("Описание")}</span>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={v.summary}
                  onChange={(e) => set({ ...v, summary: e.target.value })}
                />
              </label>
              {kind === "decision" && (
                <label className="s-field">
                  <span>{uiText("Мотиви и компромиси")}</span>
                  <textarea
                    rows={6}
                    maxLength={16000}
                    value={v.rationale}
                    onChange={(e) => set({ ...v, rationale: e.target.value })}
                  />
                </label>
              )}
            </>
          )}
          <Notice api={api} inline />
        </div>
        <div className="s-modal-actions">
          {!!id && !ask && (
            <button
              className="s-ib s-delete"
              type="button"
              aria-label={uiText("Изтрий")}
              disabled={api.saving}
              onClick={() => confirm("delete")}
            >
              <Trash2 size={17} />
            </button>
          )}
          <button type="button" className="s-btn" onClick={close} disabled={api.saving}>
            {ask ? uiText("Назад") : uiText("Отказ")}
          </button>
          <button
            className={"s-btn " + (ask ? "danger" : "accent")}
            disabled={api.saving || (!ask && !v.title.trim())}
          >
            {ask === "delete" ? uiText("Изтрий") : ask ? uiText("Отхвърли") : uiText("Запази")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
