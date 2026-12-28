"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowDownUp, Plus, Minus, Pencil, PinOff, Pin, Check, House, ChevronDown, ChevronUp, ListChecks } from "lucide-react";
import type { Context } from "../workspace/context";
import type { Widget, Board } from "@/shared/workspace/catalog";
import { TaskRow } from "../projects/TaskRow";
import { t as uiText } from "../i18n";
import { CourseRow } from "../learning/CourseRow";
import { LinkList, Connections } from "../ui/Connections";
import { targets } from "../workspace/navigation";
import { Agenda } from "../workspace/Agenda";
import { Steps } from "../ui/Steps";
import { displayDate } from "../workspace/dates";
import { ButtonIcon } from "../ui/ButtonIcon";
import { Meter } from "../ui/Meter";
import { useSort } from "../ui/ordering";
import { Title } from "../ui/Title";
import { widgetTitle } from "./widgetTitle";
import { icons } from "./icons";
import { Empty } from "../ui/Empty";

function WidgetList<T>({
  items, previewLimit, className = "", empty, action, children,
}: {
  items: T[];
  previewLimit?: number;
  className?: string;
  empty: ReactNode;
  action?: ReactNode;
  children: (item: T) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const canExpand = previewLimit !== undefined && items.length > previewLimit;
  const visible = canExpand && !expanded ? items.slice(0, previewLimit) : items;
  const Icon = expanded ? ChevronUp : ChevronDown;
  return (
    <>
      <div id={id} className={("x-scroll " + className).trim()}>
        {visible.map(children)}
        {!items.length && <p className="x-muted">{empty}</p>}
      </div>
      {canExpand ? (
        <div className="widget-list-actions">
          {action}
          <button
            type="button"
            className="s-link"
            aria-expanded={expanded}
            aria-controls={id}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? uiText("Виж по-малко") : uiText("Виж повече")}
            <Icon size={16} aria-hidden="true" />
          </button>
        </div>
      ) : action}
    </>
  );
}

export function WidgetBody({
  ctx,
  w,
  patch,
  previewLimit,
}: {
  previewLimit?: number;
  ctx: Context;
  w: Widget;
  patch: (p: Partial<Widget>) => void;
}) {
  switch (w.type) {
    case "tasks": {
      const canAddTask = ctx.projects.some(p=>!p.archived);
      const tasks = ctx.tasks.filter(
        (t) =>
          (!w.source || w.source === t.project) &&
          (w.filter === "all" ||
            (w.filter === "active" ? t.status !== "Done" : t.status === w.filter)),
      );
      return (
        <WidgetList
          items={tasks}
          previewLimit={previewLimit}
          empty={
            previewLimit ? (
              <span className="home-empty">
                <ListChecks size={22} aria-hidden="true" />
                {uiText(
                  canAddTask
                    ? "Задачите, по които работиш в момента, ще се показват тук."
                    : "Създай проект, за да добавиш задачи.",
                )}
              </span>
            ) : (
              uiText(canAddTask ? "Няма задачи с този филтър." : "Създай проект, за да добавиш задачи.")
            )
          }
          action={
            <button
              type="button"
              className="s-link"
              onClick={() =>
                canAddTask ? ctx.addTask(ctx.projects.find((p) => p.id === w.source && !p.archived)?.id) : ctx.addProject()
              }
            >
              <Plus size={16} />
              {uiText(canAddTask ? "Добави задача" : "Нов проект")}
            </button>
          }
        >
          {(t) => <TaskRow key={t.project + ":" + t.id} t={t} ctx={ctx} showProject />}
        </WidgetList>
      );
    }
    case "progress": {
      const courses = ctx.courses.filter((c) => !w.source || w.source === c.id);
      return (
        <WidgetList
          className="s-course-list"
          items={courses}
          previewLimit={previewLimit}
          empty={uiText("Избери учебна пътека.")}
        >
          {(c) => <CourseRow key={c.id} course={c} ctx={ctx} />}
        </WidgetList>
      );
    }
    case "links":
      return <LinkList ids={w.ids} ctx={ctx} />;
    case "collection":
      return (
        <LinkList
          ids={
            ctx.categories.some((c) => c.id === w.source)
              ? targets(ctx)
                  .filter((x) => x.group === w.source)
                  .map((x) => x.id)
              : []
          }
          ctx={ctx}
        />
      );
    case "favorites":
      return <LinkList ids={ctx.apps.filter((a) => a.star).map((a) => a.id)} ctx={ctx} />;
    case "agenda":
      return <Agenda ctx={ctx} />;
    case "note":
      return (
        <p className="x-pre">{w.details || uiText("Добави текст от редактора на уиджета.")}</p>
      );
    case "checklist":
      return (
        <Steps
          items={w.steps}
          disabled={ctx.api.saving}
          change={(steps) => patch({ steps })}
          tone={w.tone}
        />
      );
    case "date": {
      const now = new Date(),
        days = Math.round(
          (Date.parse(w.date) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
            86400000,
        );
      return (
        <>
          <strong className="x-number">
            {days === 0
              ? uiText("Днес")
              : days > 0
                ? days === 1
                  ? uiText("1 ден")
                  : days + uiText(" дни")
                : uiText("Преди ") + -days + (days === -1 ? uiText(" ден") : uiText(" дни"))}
          </strong>
          <p className="x-muted">{displayDate(w.date)}</p>
        </>
      );
    }
    case "counter":
      return (
        <>
          <div className="x-line">
            <ButtonIcon
              label={uiText("Намали")}
              disabled={ctx.api.saving || w.value <= 0}
              click={() => patch({ value: w.value - 1 })}
            >
              <Minus size={20} />
            </ButtonIcon>
            <strong className="x-number" aria-live="polite">
              {w.value} / {w.target}
            </strong>
            <ButtonIcon
              label={uiText("Увеличи")}
              disabled={ctx.api.saving || w.value >= 10000000}
              click={() => patch({ value: w.value + 1 })}
            >
              <Plus size={20} />
            </ButtonIcon>
          </div>
          <Meter tone={w.tone} value={Math.min(100, Math.round((w.value / w.target) * 100))} />
        </>
      );
  }
}

export function Dashboard({ ctx, b }: { ctx: Context; b: Board }) {
  const store = (widgets: Widget[]) => {
    if (!ctx.api.saving) void ctx.api.store({ ...b, widgets }, "");
  };
  const [sorting, setSorting] = useState(false);
  const sort = useSort(b.widgets, store);
  const make = () => ctx.open({ type: "widget", board: b });
  const active = ctx.prefs.start === b.id;
  return (
    <>
      <Title
        button={b.widgets.length < 60 ? uiText("Добави уиджет") : undefined}
        action={b.widgets.length < 60 ? make : undefined}
      >
        {b.name}
      </Title>
      <div className="x-tools">
        {b.widgets.length > 1 && (
          <button
            type="button"
            className="s-link"
            aria-pressed={sorting}
            onClick={() => setSorting(!sorting)}
          >
            <ArrowDownUp size={15} />
            {uiText(sorting ? "Готово" : "Пренареди")}
          </button>
        )}
        <button className="s-link" onClick={() => ctx.open({ type: "record", entry: b })}>
          <Pencil size={15} />
          {uiText("Редактирай таблото")}
        </button>
        <button className="s-link" onClick={() => ctx.api.store({ ...b, pin: !b.pin })}>
          {b.pin ? <PinOff size={16} /> : <Pin size={16} />}
          {b.pin ? uiText("Откачи") : uiText("Закачи")}
        </button>
        <button
          className="s-link"
          aria-pressed={active}
          disabled={ctx.api.saving}
          onClick={() =>
            ctx.api.store(
              { ...ctx.prefs, start: active ? "" : b.id },
              active
                ? uiText("Възстановен е началният екран")
                : uiText("Таблото ще се отваря при следващото посещение"),
            )
          }
        >
          {active ? <Check size={16} /> : <House size={16} />}
          {active ? uiText("Премахни като начален екран") : uiText("Направи начален екран")}
        </button>
      </div>
      {b.widgets.length ? (
        <div className="x-board">
          {b.widgets.map((w, i) => {
            const Icon = icons[w.type];
            const title = widgetTitle(w);
            return (
              <section
                className={"s-panel x-widget " + w.tone + (w.wide ? " x-wide" : "")}
                key={w.id}
                {...sort.row(i)}
                style={w.height ? { height: w.height, overflow: "auto" } : undefined}
              >
                <div className="x-line">
                  {sorting && b.widgets.length > 1 && sort.grip(i)}
                  <Icon size={19} />
                  <h2>{title}</h2>
                  <div className="x-actions">
                    {sorting && b.widgets.length > 1 && sort.controls(i, title)}
                    <ButtonIcon
                      label={uiText("Редактирай · ") + title}
                      click={() => ctx.open({ type: "widget", board: b, widget: w })}
                    >
                      <Pencil size={16} />
                    </ButtonIcon>
                  </div>
                </div>
                <WidgetBody
                  w={w}
                  ctx={ctx}
                  patch={(p) => store(b.widgets.map((x) => (x.id === w.id ? { ...w, ...p } : x)))}
                />
              </section>
            );
          })}
        </div>
      ) : (
        <Empty label={uiText("Нов уиджет")} action={make}>
          {uiText("Избери задачи, напредък по курсове, бележки или други уиджети за това табло.")}
        </Empty>
      )}
      <Connections ctx={ctx} id={b.id} />
    </>
  );
}
