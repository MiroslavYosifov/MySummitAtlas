"use client";
import { t as uiText } from "./i18n";


import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  Globe,
  Star,
  Network,
  Braces,
  Cpu,
  BookOpen,
  Database,
  Layers,
  Calculator,
  Monitor,
  Check,
  Plus,
  FolderClosed,
  Ellipsis,
  ClipboardList,
  ExternalLink,
  Pin,
  PinOff,
  Pencil,
  FolderKanban,
  Info,
  RotateCcw,
} from "lucide-react";
import {
  type AppLink,
  type Course,
  type WorkTask,
  type Project,
  type Modal,
  type Preferences,
  simID,
  simAppID,
  totals,
  projectStats,
  displayDate,
  stageBG,
  priorityBG,
} from "./model";
import type { Extra, Card, Board, Category, Graph, Space } from "./catalog";
import { LayoutDashboard, Tags, FileText } from "lucide-react";
import type { StoreApi } from "./useWorkspace";
import { code } from "../model";
export const symbolsMap = {
  network: Network,
  braces: Braces,
  cpu: Cpu,
  book: BookOpen,
  data: Database,
  layers: Layers,
  math: Calculator,
  screen: Monitor,
};
export type Context = {
  labs: import("./labTree").LabIndex;
  apps: AppLink[];
  cards: Card[];
  categories: Category[];
  boards: Board[];
  graph: Graph;
  spaces: Space[];
  go: (page: import("./model").Page, id?: string, keepScroll?: boolean) => void;
  projects: Project[];
  tasks: WorkTask[];
  courses: Course[];
  prefs: Preferences;
  api: StoreApi;
  open: (modal: Modal | null) => void;
  visitProject: (p: Project) => void;
  visitCourse: (c: Course) => void;
  addTask: (pid?: string, links?: { milestone?: number; decision?: number }) => void;
  addProject: () => void;
  addCourse: () => void;
  addApp: () => void;
};
export function Sign({
  item,
}: {
  item: AppLink | Course | Project | Extra | import("./labTree").LabNode;
}) {
  if (item.kind === "lab" || item.kind === "topic") {
    const Symbol = item.kind === "lab" ? FolderClosed : Layers;
    return (
      <span className="s-symbol violet">
        <Symbol />
      </span>
    );
  }
  if (item.kind === "board" || item.kind === "card" || item.kind === "category") {
    const Icon = item.kind === "board" ? LayoutDashboard : item.kind === "category" ? Tags : FileText;
    return (
      <span className={"s-symbol " + item.tone}>
        <Icon />
      </span>
    );
  }
  if (item.kind === "app" && item.glyph)
    return <span className={"s-symbol " + item.tone}>{item.glyph}</span>;
  if (item.kind === "app" && item.icon === "hardware")
    return (
      <span className="s-symbol orange">
        <Cpu />
      </span>
    );
  if (item.kind === "app")
    return item.icon !== "globe" ? (
      <img
        className={"s-logo s-" + item.icon}
        src={item.icon === "sim" ? "/favicon.svg" : "/hub/" + item.icon + ".svg"}
        alt=""
      />
    ) : (
      <span className={"s-symbol " + item.tone}>
        <Globe />
      </span>
    );
  if (item.kind === "project")
    return item.id === simID ? (
      <img className="s-logo s-sim" src="/favicon.svg" alt="" />
    ) : (
      <span className={"s-symbol " + item.tone}>
        <FolderClosed />
      </span>
    );
  const Icon = symbolsMap[item.symbol];
  return (
    <span className={"s-symbol " + item.tone}>
      <Icon />
    </span>
  );
}
export function ButtonIcon({
  label,
  children,
  click,
  extra = "",
  disabled = false,
}: {
  label: string;
  children: ReactNode;
  click: () => void;
  extra?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={"s-ib " + extra}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={click}
    >
      {children}
    </button>
  );
}
export function Dialog({
  title,
  children,
  close,
  compact = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  compact?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!,
      previous = document.body.style.overflow;
    d.showModal();
    d.querySelector<HTMLElement>("[data-start]")?.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={"s-dialog" + (compact ? " compact" : "")}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="s-modal">
        <div className="s-dialog-head">
          <h2>{title}</h2>
          <ButtonIcon label={uiText("Затвори")} click={close}>
            <X size={20} />
          </ButtonIcon>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Menu({
  label,
  button,
  children,
  className = "s-ib",
}: {
  label: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  className?: string;
}) {
  const [on, set] = useState(false),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!on) return;
    const other = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) set(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        set(false);
        ref.current?.querySelector("button")?.focus();
      }
    };
    window.addEventListener("keydown", esc);
    document.addEventListener("pointerdown", other);
    document.addEventListener("focusin", other);
    return () => {
      window.removeEventListener("keydown", esc);
      document.removeEventListener("pointerdown", other);
      document.removeEventListener("focusin", other);
    };
  }, [on]);
  return (
    <div ref={ref} className="s-menu">
      <button
        aria-label={label}
        className={className}
        onClick={() => set(!on)}
        aria-expanded={on}
        title={label}
      >
        {button}
      </button>
      {on && <div className="s-popup">{children(() => set(false))}</div>}
    </div>
  );
}
export function Meter({ value, tone }: { value: number; tone: string }) {
  return (
    <span
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={uiText("Прогрес")}
      className={"s-meter " + tone}
    >
      <span style={{ width: value + "%" }} />
    </span>
  );
}
export function Empty({
  children,
  action,
  label,
}: {
  children: ReactNode;
  action?: () => void;
  label?: string;
}) {
  return (
    <div className="s-blank">
      <p>{children}</p>
      {action && (
        <button className="s-btn" onClick={action}>
          <Plus size={16} />
          {label}
        </button>
      )}
    </div>
  );
}
export function AppCard({ app, ctx, full = false }: { app: AppLink; ctx: Context; full?: boolean }) {
  const { prefs, api, open } = ctx;
  return (
    <article
      draggable={full}
      onDragStart={(e) => e.dataTransfer.setData("summit/app", app.id)}
      onContextMenu={(e) => {
        e.preventDefault();
        open({ type: "app", entry: app });
      }}
      className={"s-app" + (full ? " full" : "")}
    >
      <a
        href={app.url}
        target={app.id !== simAppID && prefs.external ? "_blank" : "_self"}
        rel="noreferrer"
        aria-label={uiText("Отвори ") + app.name}
      >
        <Sign item={app} />
        <span className="s-app-title">{app.name}</span>
        {full && (
          <small>
            {ctx.categories.find((c) => c.id === app.group)?.name ||
              uiText(app.group.startsWith("category-") ? "Други" : app.group)}
          </small>
        )}
      </a>
      <div className="s-app-actions">
        {full && (
          <ButtonIcon label={uiText("Редактирай ") + app.name} click={() => open({ type: "app", entry: app })}>
            <Pencil size={15} />
          </ButtonIcon>
        )}
        <ButtonIcon
          label={(app.star ? uiText("Премахни от любими · ") : uiText("Добави в любими · ")) + app.name}
          disabled={api.saving}
          extra={app.star ? "starred" : ""}
          click={() =>
            api.store(
              { ...app, star: !app.star },
              app.star ? uiText("Премахнато от любими") : uiText("Добавено в любими"),
            )
          }
        >
          <Star size={17} fill={app.star ? "currentColor" : "none"} />
        </ButtonIcon>
      </div>
    </article>
  );
}
export function TaskRow({
  t,
  ctx,
  showProject = false,
}: {
  t: WorkTask;
  ctx: Context;
  showProject?: boolean;
}) {
  const p = ctx.projects.find((pr) => pr.id === t.project);
  const done = t.status === "Done",
    editing = () => ctx.open({ type: "task", entry: t });
  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        editing();
      }}
      className={"s-task" + (done ? " complete" : "")}
    >
      <button
        className="s-tick"
        role="checkbox"
        aria-label={(done ? uiText("Отвори отново · ") : uiText("Завърши · ")) + t.title}
        aria-checked={done}
        disabled={ctx.api.saving}
        onClick={() => ctx.api.saveTask({ ...t, status: done ? "To do" : "Done" })}
      >
        {done && <Check size={14} />}
      </button>
      <button className="s-task-body" onClick={editing}>
        <span>
          {t.title} {t.repeat ? "↻" : ""}
        </span>
        {t.depends &&
          p?.todos
            .filter((x) => x.id === t.depends && x.status !== "Done")
            .map((x) => <small key={x.id}>{uiText("Изчаква ·")}{" "}{x.title}</small>)}
        {!!t.steps?.length && (
          <small>
            {uiText("Чеклист ·")}{" "}{t.steps.filter((x) => x.done).length}/{t.steps.length}
          </small>
        )}
        {showProject && (
          <small>
            {p?.name}
            {t.project === simID ? " · " + code(Number(t.id)) : ""}
          </small>
        )}
      </button>
      {t.date && <span className="s-task-date">{displayDate(t.date)}</span>}
      {showProject ? (
        <button onClick={editing} className={"s-stage st-" + t.status.replace(" ", "")}>
          {uiText(stageBG[t.status])}
        </button>
      ) : t.project === simID ? (
        <button onClick={editing} title={uiText("Редактирай задачата")} className="s-code">
          {code(Number(t.id))}
        </button>
      ) : (
        <span title={uiText("Приоритет · ") + uiText(priorityBG[t.priority])} className={"s-priority " + t.priority}>
          {uiText(priorityBG[t.priority])}
        </span>
      )}
    </div>
  );
}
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
export function CourseRow({ course: c, ctx }: { course: Course; ctx: Context }) {
  const stats = totals(c.lessons);
  return (
    <button className="s-course-row" onClick={() => ctx.visitCourse(c)}>
      <Sign item={c} />
      <span className="s-course-main">
        <span className="s-course-title">
          <b>{c.name}</b>
          <strong>{stats.percent}%</strong>
        </span>
        <Meter tone={c.tone} value={stats.percent} />
        <small>
          {stats.done}{" "}{uiText("от")}{" "}{stats.total} {stats.total === 1 ? uiText("тема") : uiText("теми")}
        </small>
      </span>
    </button>
  );
}
export function Notice({ api, inline = false }: { api: StoreApi; inline?: boolean }) {
  if (!api.error) return null;
  return (
    <div role="alert" className="s-error">
      <Info size={17} />
      <span>{uiText(api.error)}</span>
      {!inline && (
        <button onClick={() => void api.refresh(true)}>
          <RotateCcw size={15} />
          {uiText("Обнови")}
        </button>
      )}
      <ButtonIcon label={uiText("Скрий")} click={() => api.setError("")}>
        <X size={16} />
      </ButtonIcon>
    </div>
  );
}
export function SectionHeading({
  title,
  label,
  action,
  children,
}: {
  title: string;
  children?: ReactNode;
  label?: string;
  action?: () => void;
}) {
  return (
    <div className="s-section-title">
      <h2>{title}</h2>
      {children}
      {action && (
        <button className="s-link" onClick={action}>
          {label}
        </button>
      )}
    </div>
  );
}
