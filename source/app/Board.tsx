"use client";
import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  Columns3,
  List,
  Flag,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Plus,
  Ellipsis,
  Check,
  X,
  Copy,
  Pencil,
  FileText,
  GripVertical,
} from "lucide-react";
import { areas, levels, code, moveTask, stages, type Stage, type Plan, type Task } from "./model";
import { Tag, Checks, Priority, Status, DateLabel, Menu, Empty, Choice } from "./ui";
import { Diagram } from "./Art";

export type WorkProps = {
  plan: Plan;
  update: (p: Plan, message: string) => void;
  editTask: (t: Task, isNew?: boolean) => void;
  newTask: (status?: Stage, m?: number) => void;
  openDecision: (id: number) => void;
};
type BoardProps = WorkProps & { milestone: number; selectMilestone: (n: number) => void };
type Drop = { stage: Stage; before?: number };
const initialFilters = {
  area: "All areas",
  priority: "All priorities",
  status: "All statuses",
  order: "Manual",
};
function Actions({
  task: t,
  editTask,
  clone,
  move,
  openDecision,
}: {
  task: Task;
  editTask: WorkProps["editTask"];
  clone: () => void;
  move: (s: Stage) => void;
  openDecision: WorkProps["openDecision"];
}) {
  return (
    <Menu
      label={"Actions for " + code(t.id)}
      trigger={<Ellipsis size={19} />}
      className="icon-button dots"
    >
      {(close) => (
        <>
          <button
            onClick={() => {
              editTask(t);
              close();
            }}
          >
            <Pencil />
            Edit task
          </button>
          <button
            onClick={() => {
              clone();
              close();
            }}
          >
            <Copy />
            Duplicate
          </button>
          {!!t.decision && (
            <button
              onClick={() => {
                openDecision(t.decision);
                close();
              }}
            >
              <FileText />
              View decision
            </button>
          )}
          <hr />
          <div className="menu-label">Move to</div>
          {stages.map((s) => (
            <button
              key={s}
              onClick={() => {
                if (s !== t.status) move(s);
                close();
              }}
            >
              <Status value={s} />
              {s}
              {s === t.status && <Check className="mark" />}
            </button>
          ))}
        </>
      )}
    </Menu>
  );
}
export function Board({
  plan,
  update,
  editTask,
  newTask,
  openDecision,
  milestone,
  selectMilestone,
}: BoardProps) {
  const [view, setView] = useState<"Board" | "List">("Board");
  const [search, setSearch] = useState("");
  const [filter, set] = useState(initialFilters);
  const [drag, setDrag] = useState<number | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [mobile, setMobile] = useState<Stage>("Backlog");
  const previousNextTask = useRef(plan.nextTask);
  useEffect(() => {
    if (previousNextTask.current < plan.nextTask) {
      const added = plan.tasks.find((t) => t.id === plan.nextTask - 1);
      if (added) setMobile(added.status);
    }
    previousNextTask.current = plan.nextTask;
  }, [plan.nextTask, plan.tasks]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.querySelector("dialog[open]") ||
        ["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName)
      )
        return;
      if (e.key === "/") {
        e.preventDefault();
        input.current?.focus();
      }
    }
    const last = localStorage.getItem("simplan-view");
    if (last === "List") setView(last);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const filterCount = Object.entries(initialFilters).filter(
    ([k, v]) => filter[k as keyof typeof filter] !== v,
  ).length;
  const filtered = !!(search.trim() || filterCount || milestone !== -1);
  function reset() {
    setSearch("");
    set(initialFilters);
    selectMilestone(-1);
  }
  const shown = plan.tasks.filter(
    (t) =>
      (milestone === -1 || t.milestone === milestone) &&
      (filter.area === initialFilters.area || filter.area === t.area) &&
      (filter.priority === initialFilters.priority || filter.priority === t.priority) &&
      (filter.status === initialFilters.status || filter.status === t.status) &&
      (!search.trim() ||
        [t.title, t.summary, t.notes, t.area, t.status, code(t.id), ...t.steps.map((s) => s.text)]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase())),
  );
  if (filter.order === "Priority")
    shown.sort((a, b) => levels.indexOf(a.priority) - levels.indexOf(b.priority));
  if (filter.order === "Due date")
    shown.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  if (filter.order === "Newest first") shown.sort((a, b) => b.id - a.id);
  const columnTasks = (s: Stage) => shown.filter((t) => t.status === s);
  const selected =
    plan.milestones.find((m) => m.id === milestone)?.title ||
    (milestone === 0 ? "No milestone" : "All milestones");
  const available = stages.filter((s) => filter.status === initialFilters.status || filter.status === s);
  const currentMobile =
    available.find((s) => s === mobile && (!filtered || columnTasks(s).length)) ||
    available.find((s) => columnTasks(s).length) ||
    available[0];
  const move = (t: Task, status: Stage, before?: number) => {
    const tasks = moveTask(plan.tasks, t.id, status, before);
    if (tasks.every((it, i) => it.id === plan.tasks[i].id && it.status === plan.tasks[i].status)) return;
    update(
      { ...plan, tasks },
      t.status === status ? "Task reordered" : code(t.id) + " moved to " + status,
    );
  };
  function start(e: DragEvent, id: number) {
    if ((e.target as HTMLElement).closest(".popup")) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData("text/plain", String(id));
    e.dataTransfer.effectAllowed = "move";
    setDrag(id);
  }
  function location(e: DragEvent, stage: Stage): Drop {
    if (filter.order !== "Manual") return { stage };
    const before = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-task]")].find((el) => {
      const box = el.getBoundingClientRect();
      return Number(el.dataset.task) !== drag && e.clientY < box.top + box.height / 2;
    });
    return { stage, before: before ? Number(before.dataset.task) : undefined };
  }
  function over(e: DragEvent, stage: Stage) {
    if (!drag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const target = location(e, stage);
    if (drop?.stage !== stage || drop?.before !== target.before) setDrop(target);
  }
  function finish() {
    setDrag(null);
    setDrop(null);
  }
  function dropped(e: DragEvent, stage: Stage) {
    if (!drag) return;
    e.preventDefault();
    const t = plan.tasks.find((t) => t.id === drag),
      target = location(e, stage);
    if (t && (stage !== t.status || filter.order === "Manual")) move(t, stage, target.before);
    finish();
  }
  function actions(t: Task) {
    return (
      <Actions
        task={t}
        editTask={editTask}
        openDecision={openDecision}
        clone={() =>
          editTask(
            {
              ...t,
              id: plan.nextTask,
              title: (t.title + " (copy)").slice(0, 160),
              status: "To do",
              steps: t.steps.map((s) => ({ ...s, done: false })),
            },
            true,
          )
        }
        move={(s) => move(t, s)}
      />
    );
  }
  return (
    <section aria-label="Task workspace">
      <div className="toolbar">
        <div className="view-switch">
          {(["Board", "List"] as const).map((v) => (
            <button
              className={view === v ? "active" : ""}
              key={v}
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                localStorage.setItem("simplan-view", v);
              }}
            >
              {v === "Board" ? <Columns3 /> : <List />}
              {v}
            </button>
          ))}
        </div>
        <span className="separator" />
        <Menu
          label="Filter by milestone"
          align="left"
          className={"milestones-button" + (milestone !== -1 ? " chosen" : "")}
          trigger={
            <>
              <Flag size={16} />
              <span>{selected}</span>
              <ChevronDown size={15} />
            </>
          }
        >
          {(close) => (
            <>
              {[
                { title: "All milestones", id: -1 },
                ...plan.milestones,
                { title: "No milestone", id: 0 },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    selectMilestone(m.id);
                    close();
                  }}
                >
                  {m.title}
                  {m.id === milestone && <Check className="mark" />}
                </button>
              ))}
            </>
          )}
        </Menu>
        <div className="spacer" />
        <div className="searchbox">
          <Search size={17} />
          <input
            ref={input}
            aria-label="Search tasks"
            value={search}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearch("");
                input.current?.blur();
              }
            }}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks…"
          />
          {search ? (
            <button aria-label="Clear search" onClick={() => setSearch("")} className="icon-button">
              <X size={15} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </div>
        <Menu
          label="Filter and sort tasks"
          className={"button filter-button" + (filterCount ? " selected" : "")}
          wide
          trigger={
            <>
              <SlidersHorizontal size={16} />
              Filter{filterCount > 0 && <b>{filterCount}</b>}
            </>
          }
        >
          {(close) => (
            <div className="filters">
              <div className="between">
                <strong>Filter & sort</strong>
                <button className="icon-button" aria-label="Close filters" onClick={close}>
                  <X size={18} />
                </button>
              </div>
              <Choice
                label="Area"
                value={filter.area}
                options={[initialFilters.area, ...areas]}
                change={(area) => set({ ...filter, area })}
              />
              <Choice
                label="Priority"
                value={filter.priority}
                options={[initialFilters.priority, ...levels]}
                change={(priority) => set({ ...filter, priority })}
              />
              <Choice
                label="Status"
                value={filter.status}
                options={[initialFilters.status, ...stages]}
                change={(status) => set({ ...filter, status })}
              />
              <Choice
                label="Sort by"
                value={filter.order}
                options={["Manual", "Priority", "Due date", "Newest first"]}
                change={(order) => set({ ...filter, order })}
              />
              <div className="between">
                <button className="text-button" onClick={() => set(initialFilters)}>
                  Reset
                </button>
                <button className="button primary compact" onClick={close}>
                  Show {shown.length} {shown.length === 1 ? "task" : "tasks"}
                </button>
              </div>
            </div>
          )}
        </Menu>
        <button
          className="button primary new-task"
          onClick={() =>
            newTask(
              filter.status === initialFilters.status ? "To do" : (filter.status as Stage),
              milestone,
            )
          }
        >
          <Plus size={19} strokeWidth={2.25} />
          New task
        </button>
      </div>
      {filtered && (
        <div className="result-info">
          {shown.length} of {plan.tasks.length} tasks
          {filter.order !== "Manual" ? " · Sorted by " + filter.order.toLowerCase() : ""}
          <button className="text-button" onClick={reset}>
            Clear all
          </button>
        </div>
      )}
      {!shown.length && filtered ? (
        <Empty heading="No matching tasks" body="Try another search or clear the current filters.">
          <button className="button" onClick={reset}>
            Clear filters
          </button>
        </Empty>
      ) : view === "Board" ? (
        <>
          <div className="mobile-tabs">
            {available.map((s) => (
              <button key={s} className={s === currentMobile ? "on" : ""} onClick={() => setMobile(s)}>
                <Status value={s} />
                {s} <span>{columnTasks(s).length}</span>
              </button>
            ))}
          </div>
          <div className={"board" + (available.length === 1 ? " single" : "")}>
            {available.map((s) => {
              const group = columnTasks(s);
              return (
                <section
                  key={s}
                  aria-label={s + " tasks"}
                  className={
                    "column" +
                    (drop?.stage === s ? " target" : "") +
                    (s === currentMobile ? " current" : "")
                  }
                  onDragOver={(e) => over(e, s)}
                  onDrop={(e) => dropped(e, s)}
                >
                  <div className="column-heading">
                    <Status value={s} />
                    <h2>{s}</h2>
                    <span className="count">{group.length}</span>
                    <button
                      className="icon-button"
                      onClick={() => newTask(s, milestone)}
                      aria-label={"Add task to " + s}
                      title={"Add task to " + s}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                  <div className="task-stack">
                    {group.map((t) => (
                      <article
                        key={t.id}
                        data-task={t.id}
                        draggable
                        onDragStart={(e) => start(e, t.id)}
                        onDragEnd={finish}
                        className={
                          "card" +
                          (t.status === "Done" ? " done" : "") +
                          (drop?.before === t.id ? " before" : "") +
                          (drag === t.id ? " dragging" : "")
                        }
                        onClick={() => editTask(t)}
                      >
                        <div className="card-line">
                          <Tag area={t.area} />
                          <div className="spacer" />
                          <Priority level={t.priority} />
                          {actions(t)}
                        </div>
                        <h3>
                          <button
                            className="card-title"
                            onClick={(e) => {
                              e.stopPropagation();
                              editTask(t);
                            }}
                          >
                            {t.title}
                          </button>
                        </h3>
                        {t.cover !== "None" ? (
                          <Diagram cover={t.cover} />
                        ) : (
                          t.summary && <p>{t.summary}</p>
                        )}
                        <div className="card-foot">
                          <span className="task-code">{code(t.id)}</span>
                          <div className="spacer" />
                          <DateLabel date={t.date} />
                          <Checks task={t} />
                        </div>
                      </article>
                    ))}
                    <button
                      className={"add-bottom" + (drop?.stage === s && !drop.before ? " before" : "")}
                      onClick={() => newTask(s, milestone)}
                    >
                      <Plus size={16} />
                      Add task
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
        </>
      ) : (
        <div className="task-list">
          {available.map((s) => (
            <section
              key={s}
              onDragOver={(e) => over(e, s)}
              onDrop={(e) => dropped(e, s)}
              className={drop?.stage === s ? "target" : ""}
            >
              <div className="column-heading">
                <Status value={s} />
                <h2>{s}</h2>
                <span className="count">{columnTasks(s).length}</span>
                <button
                  className="icon-button"
                  aria-label={"Add task to " + s}
                  onClick={() => newTask(s, milestone)}
                >
                  <Plus size={18} />
                </button>
              </div>
              {columnTasks(s).map((t) => (
                <div
                  className={
                    "list-row" +
                    (drop?.before === t.id ? " before" : "") +
                    (t.status === "Done" ? " done" : "")
                  }
                  data-task={t.id}
                  key={t.id}
                  draggable
                  onDragStart={(e) => start(e, t.id)}
                  onDragEnd={finish}
                >
                  <GripVertical className="grip" size={16} />
                  <span className="task-code">{code(t.id)}</span>
                  <button className="card-title" onClick={() => editTask(t)}>
                    {t.title}
                  </button>
                  <Tag area={t.area} />
                  <div>
                    <DateLabel date={t.date} />
                  </div>
                  <div>
                    <Checks task={t} />
                  </div>
                  <Priority level={t.priority} text />
                  {actions(t)}
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
