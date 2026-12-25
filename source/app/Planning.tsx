"use client";
import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  Pencil,
  Flag,
  CalendarDays,
  Columns3,
  FileText,
  Search,
  CircleHelp,
  CheckCircle2,
  Lightbulb,
  Link2,
  X,
} from "lucide-react";
import { type WorkProps } from "./Board";
import { type Edit } from "./Forms";
import { completion, code, states, day, type Milestone, type Decision } from "./model";
import { Checks, Status, Tag, Empty, Priority } from "./ui";
type Props = WorkProps & { edit: (e: Edit) => void };
export function Roadmap({
  plan,
  edit,
  editTask,
  newTask,
  toBoard,
  update,
}: Props & { toBoard: (i: number) => void }) {
  const [shut, collapse] = useState<number[]>([]);
  function shift(i: number, step: number) {
    const milestones = [...plan.milestones];
    const [m] = milestones.splice(i, 1);
    milestones.splice(i + step, 0, m);
    update({ ...plan, milestones }, "Milestones reordered");
  }
  function change(m?: Milestone) {
    edit({
      type: "milestone",
      value: m || { id: plan.nextMilestone, title: "", date: "", summary: "" },
      isNew: !m,
    });
  }
  const phases = plan.milestones.slice();
  if (plan.tasks.some((t) => !t.milestone))
    phases.push({ id: 0, title: "No milestone", summary: "Tasks waiting for a milestone.", date: "" });
  return (
    <section>
      <div className="section-title">
        <div>
          <h2>Roadmap</h2>
          <p>Set the order and target date for each milestone.</p>
        </div>
        <button className="button primary" onClick={() => change()}>
          <Plus size={18} />
          New milestone
        </button>
      </div>
      {!phases.length ? (
        <Empty
          heading="Plan your first milestone"
          body="Create a milestone to group tasks around a goal."
        />
      ) : (
        <div className="roadmap">
          {phases.map((m, i) => {
            const tasks = plan.tasks.filter((t) => t.milestone === m.id),
              stats = completion(tasks);
            const closed = shut.includes(m.id);
            return (
              <div key={m.id} className="phase">
                <span className={"phase-marker" + (stats.pct === 100 ? " finished" : "")}>
                  {stats.pct === 100 ? <Check size={18} /> : <Flag size={17} />}
                </span>
                <div className="phase-card">
                  <div className="phase-top">
                    <button
                      className="phase-name"
                      aria-expanded={!closed}
                      onClick={() => collapse(closed ? shut.filter((n) => n !== m.id) : [...shut, m.id])}
                    >
                      {closed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                      <h3>{m.title}</h3>
                    </button>
                    <div className="phase-actions">
                      {m.date && (
                        <span>
                          <CalendarDays size={15} />
                          {day(m.date)}
                        </span>
                      )}
                      {!!m.id && (
                        <>
                          <button
                            className="icon-button"
                            disabled={!i}
                            aria-label={"Move " + m.title + " earlier"}
                            title="Move earlier"
                            onClick={() => shift(i, -1)}
                          >
                            <ChevronUp size={17} />
                          </button>
                          <button
                            className="icon-button"
                            disabled={i === plan.milestones.length - 1}
                            aria-label={"Move " + m.title + " later"}
                            title="Move later"
                            onClick={() => shift(i, 1)}
                          >
                            <ChevronDown size={17} />
                          </button>
                          <button
                            className="icon-button"
                            title="Edit milestone"
                            aria-label={"Edit " + m.title}
                            onClick={() => change(m)}
                          >
                            <Pencil size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {m.summary && <p>{m.summary}</p>}
                  <div className="phase-progress">
                    <div className="meter">
                      <div style={{ width: stats.pct + "%" }} />
                    </div>
                    <b>{stats.pct}%</b>
                    {stats.count} of {stats.total} complete
                  </div>
                  {!closed && (
                    <div className="phase-body">
                      {tasks.map((t) => (
                        <button
                          className="phase-row"
                          key={t.id}
                          title={t.status}
                          onClick={() => editTask(t)}
                        >
                          <Status value={t.status} />
                          <span className="task-code">{code(t.id)}</span>
                          <span className="phase-task">{t.title}</span>
                          <Tag area={t.area} />
                          <Checks task={t} />
                          <Priority level={t.priority} />
                        </button>
                      ))}
                      <div className="phase-links">
                        <button className="text-button" onClick={() => newTask("To do", m.id)}>
                          <Plus size={16} />
                          Add task
                        </button>
                        <button className="text-button" onClick={() => toBoard(m.id)}>
                          <Columns3 size={15} />
                          View tasks
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function Decisions({
  plan,
  edit,
  editTask,
  select,
  current,
}: Props & { current: number; select: (id: number) => void }) {
  const [filter, filterBy] = useState("All");
  const [q, setQ] = useState("");
  const list = plan.decisions.filter(
    (d) =>
      (filter === "All" || d.state === filter) &&
      [d.title, d.summary, d.rationale].join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
  const active = list.find((d) => d.id === current) || list[0];
  const linked = active ? plan.tasks.filter((t) => t.decision === active.id) : [];
  function change(d?: Decision) {
    edit({
      type: "decision",
      isNew: !d,
      value: d || { id: plan.nextDecision, title: "", summary: "", rationale: "", state: "Open" },
    });
    filterBy("All");
    setQ("");
  }
  return (
    <section>
      <div className="section-title">
        <div>
          <h2>Decisions</h2>
          <p>Track design questions, proposals and agreed requirements.</p>
        </div>
        <button className="button primary" onClick={() => change()}>
          <Plus size={18} />
          New decision
        </button>
      </div>
      <div className="decision-filters">
        <div className="view-switch">
          {["All", ...states].map((state) => (
            <button
              key={state}
              className={state === filter ? "active" : ""}
              onClick={() => filterBy(state)}
            >
              {state}
            </button>
          ))}
        </div>
        <div className="searchbox">
          <Search size={16} />
          <input
            aria-label="Search decisions"
            value={q}
            placeholder="Search decisions…"
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button className="icon-button" onClick={() => setQ("")} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>
      </div>
      {!active ? (
        <Empty
          heading={plan.decisions.length ? "No matching decisions" : "No decisions yet"}
          body={
            plan.decisions.length
              ? "Change the filter or search for a different term."
              : "Add your first question, proposal or requirement."
          }
        />
      ) : (
        <div className="decision-layout">
          <div className="decision-list">
            {list.map((d) => (
              <button
                key={d.id}
                aria-pressed={active.id === d.id}
                className={active.id === d.id ? "active" : ""}
                onClick={() => select(d.id)}
              >
                <span className={"decision-state " + d.state}>
                  {d.state === "Open" ? (
                    <CircleHelp />
                  ) : d.state === "Accepted" ? (
                    <CheckCircle2 />
                  ) : (
                    <Lightbulb />
                  )}
                  {d.state}
                </span>
                {d.title}
              </button>
            ))}
          </div>
          <div className="decision-detail">
            <div className="between">
              <span className={"decision-state " + active.state}>
                <FileText />
                {active.state}
              </span>
              <button className="button compact" onClick={() => change(active)}>
                <Pencil size={15} />
                Edit decision
              </button>
            </div>
            <h3>{active.title}</h3>
            {active.summary && <p>{active.summary}</p>}
            {active.rationale && (
              <>
                <h4>Rationale and trade-offs</h4>
                <p>{active.rationale}</p>
              </>
            )}
            <h4>
              <Link2 size={17} />
              Linked tasks ({linked.length})
            </h4>
            {!linked.length && (
              <p className="hint">Select this decision when editing a task to link it here.</p>
            )}
            {linked.map((t) => (
              <button className="phase-row" key={t.id} onClick={() => editTask(t)}>
                <Status value={t.status} />
                <span className="task-code">{code(t.id)}</span>
                <span className="phase-task">{t.title}</span>
                <Tag area={t.area} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
