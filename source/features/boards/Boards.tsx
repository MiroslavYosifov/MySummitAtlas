"use client";
import { t as uiText } from "@/i18n";

import { useState } from "react";
import {
  LayoutDashboard,
  House,
  Pencil,
  Plus,
  Minus,
  Check,
  Pin,
  PinOff,
  ListChecks,
  GraduationCap,
  Link2,
  StickyNote,
  ListTodo,
  CalendarDays,
  Hash,
  Star,
  Tags,
  CalendarClock,
} from "lucide-react";
import type { Context } from "../workspace/context";
import { ButtonIcon, CourseRow, Meter, TaskRow, Empty } from "../shared/parts";
import { idFor, displayDate, stageBG } from "@/domain/workspace/model";
import { type Widget, type WidgetType, type Board, widgetTypes, widgetNames, widget } from "@/domain/workspace/catalog";
import {
  Agenda,
  Choose,
  Title,
  LinkList,
  OrderButton,
  Connections,
  targets,
  useSort,
  add,
  visit,
} from "../shared/Shared";
import { Label, Shade, CheckField } from "../editors/Editors";
import { clean, Form, StepFields } from "../knowledge/RecordEditor";
import { Tile, Steps } from "../knowledge/Spaces";
const icons = {
  tasks: ListChecks,
  progress: GraduationCap,
  links: Link2,
  note: StickyNote,
  checklist: ListTodo,
  date: CalendarDays,
  counter: Hash,
  favorites: Star,
  collection: Tags,
  agenda: CalendarClock,
};
export function WidgetEditor({
  ctx,
  board,
  initial,
}: {
  ctx: Context;
  board: Board;
  initial?: Widget;
}) {
  const [base] = useState(() => initial || widget(idFor("widget"), "tasks"));
  const [w, set] = useState(base),
    [issue, warn] = useState("");
  const patch = (p: Partial<Widget>) => {
    set({ ...w, ...p });
    warn("");
  };
  const store = async (widgets: Widget[]) => {
    if (await ctx.api.store({ ...board, widgets })) ctx.open(null);
  };
  const save = async () => {
    const v = { ...w, name: w.name.trim(), steps: clean(w.steps) };
    if (!v.name) return warn(uiText("Въведи заглавие."));
    if (v.type === "links" && !v.ids.length) return warn(uiText("Избери поне една връзка."));
    if (v.type === "checklist" && !v.steps.length) return warn(uiText("Добави поне една стъпка."));
    if (v.type === "collection" && !ctx.categories.some((c) => c.id === v.source))
      return warn(uiText("Първо създай категория от менюто „Категории“."));
    await store(initial ? board.widgets.map((x) => (x.id === v.id ? v : x)) : [...board.widgets, v]);
  };
  function switchType(k: WidgetType) {
    const next = widget(w.id, k);
    set({
      ...next,
      name: w.name === widgetNames[w.type] ? next.name : w.name,
      tone: w.tone,
      wide: w.wide,
      source: k === "collection" ? ctx.categories[0]?.id || "" : "",
    });
    warn("");
  }
  return (
    <Form
      ctx={ctx}
      existing={!!initial}
      title={initial ? uiText("Редактирай уиджет") : uiText("Нов уиджет")}
      dirty={JSON.stringify(w) !== JSON.stringify(base)}
      save={save}
      remove={() => store(board.widgets.filter((x) => x.id !== w.id))}
      info={
        uiText("Да изтрия ли уиджета „") +
        w.name +
        uiText("“ заедно със съдържанието му? Свързаните записи ще се запазят.")
      }
    >
      <Label title={uiText("Вид уиджет")}>
        <select data-start value={w.type} onChange={(e) => switchType(e.target.value as WidgetType)}>
          {widgetTypes.map((k) => (
            <option key={k} value={k}>
              {uiText(widgetNames[k])}
            </option>
          ))}
        </select>
      </Label>
      <Label title={uiText("Заглавие")}>
        <input
          required
          maxLength={120}
          value={w.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Label>
      {w.type === "tasks" && (
        <div className="s-pair">
          <Label title={uiText("Проект")}>
            <select value={w.source} onChange={(e) => patch({ source: e.target.value })}>
              <option value="">{uiText("Всички")}</option>
              {ctx.projects
                .filter((p) => !p.archived)
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </Label>
          <Label title={uiText("Статус")}>
            <select value={w.filter} onChange={(e) => patch({ filter: e.target.value })}>
              <option value="active">{uiText("Незавършени")}</option>
              {Object.entries(stageBG).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
              <option value="all">{uiText("Всички")}</option>
            </select>
          </Label>
        </div>
      )}
      {w.type === "progress" && (
        <Label title={uiText("Учебна пътека")}>
          <select value={w.source} onChange={(e) => patch({ source: e.target.value })}>
            <option value="">{uiText("Всички")}</option>
            {ctx.courses.map((c) => (
              <option value={c.id} key={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Label>
      )}
      {w.type === "collection" && (
        <Label title={uiText("Категория")}>
          <select value={w.source} onChange={(e) => patch({ source: e.target.value })}>
            <option value="">{uiText("Избери категория")}</option>
            {ctx.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Label>
      )}
      {w.type === "counter" && (
        <div className="s-pair">
          <Label title={uiText("Стойност")}>
            <input
              type="number"
              min={0}
              max={10000000}
              required
              value={w.value}
              onChange={(e) => patch({ value: +e.target.value })}
            />
          </Label>
          <Label title={uiText("Цел")}>
            <input
              type="number"
              required
              min={1}
              max={10000000}
              value={w.target || ""}
              onChange={(e) => patch({ target: +e.target.value })}
            />
          </Label>
        </div>
      )}
      {w.type === "date" && (
        <Label title={uiText("Крайна дата")}>
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            required
            value={w.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Label>
      )}
      {w.type === "note" && (
        <Label title={uiText("Съдържание")}>
          <textarea
            maxLength={8000}
            rows={6}
            value={w.details}
            onChange={(e) => patch({ details: e.target.value })}
          />
        </Label>
      )}
      {w.type === "links" && (
        <Choose ctx={ctx} exclude={board.id} ids={w.ids} set={(ids) => patch({ ids })} />
      )}
      {w.type === "checklist" && <StepFields items={w.steps} update={(steps) => patch({ steps })} />}
      <Shade value={w.tone} choose={(tone) => patch({ tone })} />
      <Label title={uiText("Височина")}>
        <select
          value={w.height || 0}
          onChange={(e) => patch({ height: Number(e.target.value) || undefined })}
        >
          <option value={0}>{uiText("Автоматична")}</option>
          <option value={200}>{uiText("Компактна")}</option>
          <option value={340}>{uiText("Средна")}</option>
          <option value={540}>{uiText("Голяма")}</option>
        </select>
      </Label>
      <CheckField title={uiText("На цял ред")} value={w.wide} toggle={() => patch({ wide: !w.wide })} />
      {issue && (
        <div className="s-error" role="alert">
          {issue}
        </div>
      )}
    </Form>
  );
}
function WidgetBody({
  ctx,
  w,
  patch,
}: {
  ctx: Context;
  w: Widget;
  patch: (p: Partial<Widget>) => void;
}) {
  switch (w.type) {
    case "tasks": {
      const tasks = ctx.tasks.filter(
        (t) =>
          (!w.source || w.source === t.project) &&
          (w.filter === "all" || (w.filter === "active" ? t.status !== "Done" : t.status === w.filter)),
      );
      return (
        <>
          <div className="x-scroll">
            {tasks.map((t) => (
              <TaskRow key={t.project + ":" + t.id} t={t} ctx={ctx} showProject />
            ))}
            {!tasks.length && <p className="x-muted">{uiText("Няма задачи с този филтър.")}</p>}
          </div>
          <button
            className="s-link"
            onClick={() => ctx.addTask(ctx.projects.find((p) => p.id === w.source && !p.archived)?.id)}
          >
            <Plus size={16} />
            {uiText("Добави задача")}
          </button>
        </>
      );
    }
    case "progress": {
      const courses = ctx.courses.filter((c) => !w.source || w.source === c.id);
      return (
        <div className="s-course-list x-scroll">
          {courses.map((c) => (
            <CourseRow key={c.id} course={c} ctx={ctx} />
          ))}
          {!courses.length && <p className="x-muted">{uiText("Избери учебна пътека.")}</p>}
        </div>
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
      return <p className="x-pre">{w.details || uiText("Добави текст от редактора на уиджета.")}</p>;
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
          (Date.parse(w.date) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000,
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
function Dashboard({ ctx, b }: { ctx: Context; b: Board }) {
  const store = (widgets: Widget[]) => {
    if (!ctx.api.saving) void ctx.api.store({ ...b, widgets }, "");
  };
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
            return (
              <section
                className={"s-panel x-widget " + w.tone + (w.wide ? " x-wide" : "")}
                key={w.id}
                {...sort.row(i)}
                style={w.height ? { height: w.height, overflow: "auto" } : undefined}
              >
                <div className="x-line">
                  {sort.grip(i)}
                  <Icon size={19} />
                  <h2>{w.name}</h2>
                  <div className="x-actions">
                    {sort.controls(i, w.name)}
                    <ButtonIcon
                      label={uiText("Редактирай · ") + w.name}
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
export function Boards({ ctx, detail }: { ctx: Context; detail: string }) {
  const current = ctx.boards.find((b) => b.id === detail);
  if (current) return <Dashboard ctx={ctx} b={current} key={current.id} />;
  const make = () => add(ctx, "board");
  return (
    <>
      <Title
        button={uiText("Ново табло")}
        action={make}
        extra={<OrderButton ctx={ctx} scope="boards" title={uiText("Табла")} list={ctx.boards} />}
      >
        {uiText("Моите табла")}
      </Title>
      <p className="s-learning-note">
        {uiText("Подреди задачите, ресурсите и напредъка си в общ изглед. Можеш да избереш всяко табло за начален екран.")}
      </p>
      <div className="x-grid">
        {ctx.boards.map((b) => (
          <Tile
            key={b.id}
            title={b.name}
            tone={b.tone}
            icon={<LayoutDashboard />}
            sub={ctx.prefs.start === b.id ? uiText("Начален екран") : uiText("Уиджети · ") + b.widgets.length}
            details={b.widgets
              .slice(0, 5)
              .map((w) => w.name)
              .join(" · ")}
            actions={
              <ButtonIcon
                label={uiText("Редактирай · ") + b.name}
                click={() => ctx.open({ type: "record", entry: b })}
              >
                <Pencil size={16} />
              </ButtonIcon>
            }
            go={() => visit(ctx, b)}
            foot={<span className="s-link">{uiText("Отвори таблото")}</span>}
          />
        ))}
        <button className="s-add-project" onClick={make}>
          <Plus size={22} />
          {uiText("Създай табло")}
        </button>
      </div>
    </>
  );
}
