"use client";
import { t as uiText, uiLocale } from "@/i18n";

import { collectDecisions } from "@/domain/workspace/planning";
import { projectRecordOwner, projectRecordPath } from "@/domain/workspace/projectRecords";
import { studioPath } from "@/domain/labs/paths";
import { useState, useRef, type PointerEvent, type ReactNode } from "react";
import {
  CodeXml,
  GraduationCap,
  LibraryBig,
  FlaskConical,
  Compass,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Link2,
  Plus,
  Check,
  Search,
  LayoutDashboard,
  Tags,
  BookText,
  FileCode2,
  NotebookPen,
  BookOpen,
  Globe,
  Cpu,
  Lightbulb,
  SquareCheck,
  Target,
  CalendarDays,
  GitFork,
  ListChecks,
  FolderKanban,
  AppWindow,
} from "lucide-react";
import type { Context } from "../workspace/context";
import { ButtonIcon, Notice, Dialog, Empty } from "./parts";
import {
  type Extra,
  type Kind,
  type OrderKey,
  type ExtraModal,
  parent,
  labels,
  taskId,
  linked,
  replaceLinks,
  move,
  card,
} from "@/domain/workspace/catalog";
import { pageNames, idFor, simID, type Tone, type Project, type AppLink, type Course } from "@/domain/workspace/model";
export const spaceIcons = {
  engineering: CodeXml,
  learning: GraduationCap,
  knowledge: LibraryBig,
  labs: FlaskConical,
  personal: Compass,
};
export const spaceColors = {
  engineering: "blue",
  learning: "violet",
  knowledge: "orange",
  labs: "teal",
  personal: "pink",
};
export const cardIcons = {
  decision: GitFork,
  doc: BookText,
  sheet: FileCode2,
  note: NotebookPen,
  book: BookOpen,
  resource: Globe,
  simulator: Cpu,
  experiment: Lightbulb,
  exercise: SquareCheck,
  goal: Target,
  plan: CalendarDays,
  application: GraduationCap,
};
export function Jump({ ctx }: { ctx: Context }) {
  return (
    <nav className="x-jump" aria-label={uiText("Пространства")}>
      {ctx.spaces.map((k) => {
        const Icon = spaceIcons[k];
        return (
          <a key={k} href={"#" + k}>
            <span className={"s-symbol " + spaceColors[k]}>
              <Icon />
            </span>
            {uiText(pageNames[k])}
          </a>
        );
      })}
      <a href="#boards" className="x-boards-link">
        <span className="s-symbol slate">
          <LayoutDashboard />
        </span>
        {uiText("Моите табла")}
      </a>
    </nav>
  );
}
export function add(ctx: Context, k: Kind | "board" | "category") {
  const id = idFor(k === "board" || k === "category" ? k : "card");
  ctx.open({
    type: "record",
    entry:
      k === "category"
        ? { id, kind: k, name: "", tone: "blue" }
        : k === "board"
          ? { id, kind: k, name: "", tone: "violet", widgets: [], pin: false }
          : card(id, k),
  });
}
export function visit(
  ctx: Context,
  x: Extra | Project | Course | AppLink | import("@/domain/labs/labTree").LabNode,
) {
  if (x.kind === "lab" || x.kind === "topic") {
    ctx.go("labs", x.id);
    return;
  }
  if (x.kind === "app") {
    ctx.open(null);
    if (x.id !== "app-sim" && ctx.prefs.external) window.open(x.url, "_blank", "noopener,noreferrer");
    else window.location.assign(x.url);
    return;
  }
  if (x.kind === "card" && (x.type === "decision" || x.type === "doc")) {
    const p = projectRecordOwner(x, ctx.projects, ctx.graph);
    ctx.go("engineering", p ? projectRecordPath(p.id, x.type, x.id) : "");
    return;
  }
  ctx.go(
    x.kind === "board"
      ? "boards"
      : x.kind === "category"
        ? "categories"
        : x.kind === "card"
          ? parent(x.type)
          : x.kind === "course"
            ? "learning"
            : "engineering",
    x.kind === "card" && x.type === "simulator" ? studioPath(x) : x.id,
  );
}
export function targets(ctx: Context) {
  const records = [
    ...ctx.projects,
    ...ctx.courses,
    ...ctx.cards,
    ...ctx.apps,
    ...ctx.boards,
  ];
  return [
    ...records.map((e) => ({
      id: e.id,
      name: e.name,
      group: "group" in e ? e.group : "",
      tone: e.tone,
      icon:
        e.kind === "card"
          ? cardIcons[e.type]
          : {
              category: Tags,
              board: LayoutDashboard,
              app: AppWindow,
              course: GraduationCap,
              project: FolderKanban,
            }[e.kind],
      label:
        e.kind === "card"
          ? uiText(labels[e.type][1])
          : {
              category: uiText("Категория"),
              board: uiText("Табло"),
              course: uiText("Learning"),
              project: uiText("Проект"),
              app: uiText("Приложение"),
            }[e.kind],
      run: () => visit(ctx, e),
    })),
    ...collectDecisions(ctx.projects).map((d) => ({
      id: "decision:" + (d.project === simID ? "" : d.project + ":") + d.id,
      name: d.title,
      group: "",
      label: d.projectName + uiText(" · Решение"),
      tone: "blue" as Tone,
      icon: GitFork,
      run: () => ctx.go("engineering", d.project + "~decisions~" + d.id),
    })),
    ...ctx.tasks.map((t) => ({
      id: taskId(t),
      name: t.title,
      group: "",
      label: uiText("Задача · ") + (ctx.projects.find((x) => x.id === t.project)?.name || ""),
      tone: "slate" as Tone,
      icon: ListChecks,
      run: () => ctx.open({ type: "task", entry: t }),
    })),
  ];
}
export function LinkList({
  ctx,
  ids,
  empty = uiText("Няма записи."),
}: {
  ctx: Context;
  ids: string[];
  empty?: string;
}) {
  const data = new Map(targets(ctx).map((t) => [t.id, t]));
  const list = ids.flatMap((id) => data.get(id) || []);
  return list.length ? (
    <div className="x-links">
      {list.map((t) => (
        <button type="button" className="x-ref" key={t.id} onClick={t.run}>
          <span className={"s-symbol " + t.tone}>
            <t.icon />
          </span>
          <span>
            {t.name}
            <small>{t.label}</small>
          </span>
        </button>
      ))}
    </div>
  ) : (
    <p className="x-muted">{empty}</p>
  );
}
export function Connections({ ctx, id }: { ctx: Context; id: string }) {
  const ids = linked(ctx.graph, id);
  return (
    <section className="s-panel x-related">
      <div className="x-line">
        <h2>
          <Link2 size={19} />
          {uiText("Свързани записи")}
        </h2>
        <button className="s-link" type="button" onClick={() => ctx.open({ type: "connect", id })}>
          <Plus size={16} />
          {ids.length ? uiText("Промени връзките") : uiText("Свържи")}
        </button>
      </div>
      <LinkList ctx={ctx} ids={ids} empty={uiText("Свържи със задача, проект, учебна тема или друг запис.")} />
    </section>
  );
}
export function Choose({
  ctx,
  ids,
  set,
  exclude,
}: {
  ctx: Context;
  ids: string[];
  set: (ids: string[]) => void;
  exclude: string;
}) {
  const [q, query] = useState("");
  const list = targets(ctx).filter(
    (t) => t.id !== exclude && (t.name + " " + t.label).toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="x-pick">
      <div className="s-inline-search">
        <Search size={16} />
        <input
          aria-label={uiText("Филтрирай записите")}
          placeholder={uiText("Търси във всички раздели…")}
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </div>
      <div>
        {list.map((t) => (
          <button
            className="x-ref"
            type="button"
            key={t.id}
            aria-pressed={ids.includes(t.id)}
            onClick={() => set(ids.includes(t.id) ? ids.filter((i) => i !== t.id) : [...ids, t.id])}
          >
            <span className={"s-symbol " + t.tone}>
              <t.icon />
            </span>
            <span>
              {t.name}
              <small>{t.label}</small>
            </span>
            {ids.includes(t.id) && <Check size={18} />}
          </button>
        ))}
        {!list.length && <Empty>{uiText("Няма съвпадения.")}</Empty>}
      </div>
    </div>
  );
}
export function ConnectDialog({ ctx, id }: { ctx: Context; id: string }) {
  const list = targets(ctx);
  const [ids, set] = useState(() => linked(ctx.graph, id).filter((k) => list.some((x) => x.id === k)));
  const close = () => ctx.open(null);
  return (
    <Dialog title={uiText("Свържи записи")} close={close}>
      <div className="s-fields">
        <b>{list.find((t) => t.id === id)?.name}</b>
        <Choose ctx={ctx} ids={ids} set={set} exclude={id} />
        <Notice inline api={ctx.api} />
      </div>
      <div className="s-modal-actions">
        <span className="x-muted">{uiText("Избрани ·")}{" "}{ids.length}</span>
        <button className="s-btn" onClick={close}>
          {uiText("Отказ")}
        </button>
        <button
          className="s-btn accent"
          disabled={ctx.api.saving}
          onClick={async () => {
            if (await ctx.api.store(replaceLinks(ctx.graph, id, ids), uiText("Връзките са запазени"))) close();
          }}
        >
          {uiText("Запази")}
        </button>
      </div>
    </Dialog>
  );
}
export function OrderButton({
  ctx,
  scope,
  list,
  title,
}: {
  ctx: Context;
  scope: OrderKey;
  list: { id: string; name: string }[];
  title: string;
}) {
  return list.length > 1 ? (
    <ButtonIcon
      label={uiText("Подреди · ") + title}
      click={() => ctx.open({ type: "order", scope, list, title })}
    >
      <GripVertical size={17} />
    </ButtonIcon>
  ) : null;
}
export function useSort<T>(list: T[], save: (next: T[]) => void) {
  const start = useRef(-1);
  const [over, highlight] = useState(-1);
  function clear() {
    start.current = -1;
    highlight(-1);
  }
  function destination(e: PointerEvent<HTMLSpanElement>) {
    const item = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-pos]");
    if (!item || item.parentElement !== e.currentTarget.closest("[data-pos]")?.parentElement) return -1;
    return Number(item.getAttribute("data-pos"));
  }
  return {
    row: (i: number) => ({ "data-pos": i, "data-drag": i === over || undefined }),
    grip: (i: number) => (
      <span
        className="x-grip"
        title={uiText("Премести с влачене")}
        onPointerDown={(e: PointerEvent<HTMLSpanElement>) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = i;
          highlight(i);
        }}
        onPointerMove={(e) => {
          if (start.current < 0 || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          highlight(destination(e));
          const panel = e.currentTarget.closest(".x-rows");
          const viewport = panel?.getBoundingClientRect();
          const by =
            e.clientY < (viewport?.top ?? 0) + 40
              ? -13
              : e.clientY > (viewport?.bottom ?? window.innerHeight) - 40
                ? 13
                : 0;
          if (by) (panel || window).scrollBy(0, by);
        }}
        onPointerCancel={clear}
        onLostPointerCapture={clear}
        onPointerUp={(e) => {
          if (start.current < 0 || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const next = move(list, start.current, destination(e));
          clear();
          if (next !== list) save(next);
        }}
      >
        <GripVertical size={18} />
      </span>
    ),
    controls: (i: number, name: string) => (
      <>
        <ButtonIcon
          label={uiText("Премести напред · ") + name}
          disabled={!i}
          click={() => save(move(list, i, i - 1))}
        >
          <ChevronUp size={16} />
        </ButtonIcon>
        <ButtonIcon
          label={uiText("Премести назад · ") + name}
          disabled={i === list.length - 1}
          click={() => save(move(list, i, i + 1))}
        >
          <ChevronDown size={16} />
        </ButtonIcon>
      </>
    ),
  };
}
export function OrderDialog({ ctx, m }: { ctx: Context; m: Extract<ExtraModal, { type: "order" }> }) {
  const [list, sort] = useState(m.list);
  const drag = useSort(list, sort);
  const close = () => ctx.open(null);
  const ordered = [
    ...list,
    ...(m.scope === "cards" ? ctx.cards : m.scope === "apps" ? ctx.apps : []).filter(
      (x) => !list.some((l) => l.id === x.id),
    ),
  ];
  return (
    <Dialog title={uiText("Подреди · ") + m.title} close={close} compact>
      <div className="s-fields x-rows">
        {list.map((x, i) => (
          <div className="x-order" key={x.id} {...drag.row(i)}>
            {drag.grip(i)}
            <b>{x.name}</b>
            {drag.controls(i, x.name)}
          </div>
        ))}
        <Notice inline api={ctx.api} />
      </div>
      <div className="s-modal-actions">
        <button className="s-btn" onClick={close}>
          {uiText("Отказ")}
        </button>
        <button
          className="s-btn accent"
          disabled={ctx.api.saving}
          onClick={async () => {
            if (
              await ctx.api.store({
                ...ctx.prefs,
                order: { ...ctx.prefs.order, [m.scope]: ordered.map((x) => x.id) },
              })
            )
              close();
          }}
        >
          {uiText("Запази")}
        </button>
      </div>
    </Dialog>
  );
}
export function Title({
  children,
  button,
  action,
  extra,
}: {
  children: ReactNode;
  button?: string;
  action?: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="s-head x-head">
      <h1>{children}</h1>
      {extra}
      {action && (
        <button className="s-btn accent" onClick={action}>
          <Plus size={16} />
          {button}
        </button>
      )}
    </div>
  );
}
export function deadlines(ctx: Context) {
  return [
    ...ctx.cards.filter(
      (c) =>
        parent(c.type) === "personal" &&
        (c.type === "application"
          ? c.status < 2
          : c.steps.length
            ? c.steps.some((s) => !s.done)
            : c.status < 2),
    ),
    ...ctx.projects.filter(
      (p) =>
        p.id !== simID && !p.archived && (!p.todos.length || p.todos.some((t) => t.status !== "Done")),
    ),
    ...ctx.tasks
      .filter((t) => t.status !== "Done")
      .map((t) => ({ id: taskId(t), date: t.date, name: t.title })),
  ]
    .filter((e) => e.date)
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function Agenda({ ctx }: { ctx: Context }) {
  const data = targets(ctx);
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const items = deadlines(ctx);
  return items.length ? (
    <div className="x-list">
      {items.map((e) => (
        <button
          type="button"
          className="x-ref"
          key={e.id}
          onClick={data.find((t) => t.id === e.id)?.run}
        >
          <time className={e.date < today ? "past" : ""}>
            {new Date(e.date + "T12:00:00").toLocaleDateString(uiLocale(), {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </time>
          <span>
            {e.name}
            <small>{data.find((t) => t.id === e.id)?.label}</small>
          </span>
        </button>
      ))}
    </div>
  ) : (
    <p className="x-muted">
      {uiText("Няма предстоящи срокове. Добави дата към цел, план, кандидатура, проект или задача.")}
    </p>
  );
}
