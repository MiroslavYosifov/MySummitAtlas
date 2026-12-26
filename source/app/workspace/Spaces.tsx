"use client";
import { t as uiText } from "./i18n";

import { projectRecordOwner, projectRecordPath, projectRecords, type ProjectRecordKind } from "./projectRecords";
import { keyFor, studyPath, type StudyLocation } from "./lessons";
import { LessonLink } from "./Study";
const Notes = lazy(() => import("./Writing"));
import { lazy, Suspense, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Plus,
  Sparkles,
  Pin,
  PinOff,
  Pencil,
  Copy,
  ExternalLink,
  CalendarDays,
  Tags,
  Trash2,
  Check,
  GitFork,
  Search,
} from "lucide-react";
import { type Context, ButtonIcon, Empty, Meter, Menu } from "./parts";
import { pageNames, displayDate, totals, idFor, type Project, type Tone, type Lesson } from "./model";
import { type Card, type Kind, card, groups, labels, parent, statuses } from "./catalog";
import {
  Title,
  Connections,
  Agenda,
  OrderButton,
  add,
  visit,
  targets,
  LinkList,
  cardIcons,
} from "./Shared";
import { Projects } from "./Views";
import { supportsStudio } from "./labTree";
import { LabLibrary } from "./LabLibrary";
import { StudioEntry, studioPath } from "./studio/StudioEntry";
import { Practice, QuestionActions } from "./Questions";
import { Experiment } from "./Experiments";

type Ctx = { ctx: Context };
export function Steps({
  items,
  change,
  disabled,
  tone,
}: {
  items: Lesson[];
  change: (steps: Lesson[]) => void;
  disabled: boolean;
  tone: Tone;
}) {
  const stats = totals(items);
  return items.length ? (
    <div className="x-steps">
      <div className="x-line">
        <b>{uiText("Напредък")}</b>
        <span>
          {stats.done}{" "}{uiText("от")}{" "}{stats.total} · {stats.percent}%
        </span>
      </div>
      <Meter tone={tone} value={stats.percent} />
      {items.map((s, i) => (
        <label className={"s-topic" + (s.done ? " read" : "")} key={s.id}>
          <input
            disabled={disabled}
            type="checkbox"
            checked={s.done}
            onChange={() => change(items.map((l, n) => (n === i ? { ...l, done: !l.done } : l)))}
          />
          {s.name}
        </label>
      ))}
    </div>
  ) : null;
}
export function Tile({
  icon,
  title,
  sub,
  details,
  tone,
  foot,
  go,
  actions,
  children,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  details?: string;
  tone: Tone;
  foot?: ReactNode;
  go: () => void;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article
      className={"s-panel x-tile " + tone}
      onContextMenu={(e) => {
        const menu = e.currentTarget.querySelector<HTMLButtonElement>(
          ".s-menu>button,button[aria-label^=" + JSON.stringify(uiText("Редактирай")) + "]",
        );
        if (menu) {
          e.preventDefault();
          menu.click();
        }
      }}
    >
      <div className="x-line">
        <span className="s-symbol">{icon}</span>
        <small>{sub}</small>
        <div className="x-actions">{actions}</div>
      </div>
      <button className="x-body" onClick={go}>
        <h2>{title}</h2>
        {details && <p>{details}</p>}
        {children}
        {foot && <div className="x-foot">{foot}</div>}
      </button>
    </article>
  );
}
function CardTile({ ctx, item: c }: Ctx & { item: Card }) {
  const Icon = cardIcons[c.type];
  const lab = parent(c.type) === "labs";
  const stats = totals(c.steps);
  const category = ctx.categories.find((x) => x.id === c.group);
  return (
    <Tile
      icon={<Icon />}
      title={c.name}
      sub={[uiText(labels[c.type][1]), category?.name, ...(c.tags || []).map((t) => "#" + t)]
        .filter(Boolean)
        .join(" · ")}
      tone={c.tone}
      details={c.details
        .replace(/```\w*|^#+\s+|\*\*|\[\[|\]\]/gm, "")
        .replace(/\s+/g, " ")
        .slice(0, 320)}
      go={() => visit(ctx, c)}
      actions={
        <>
          {supportsStudio(c) && (
            <ButtonIcon label={uiText("AI студио · ") + c.name} click={() => ctx.go("labs", studioPath(c))}>
              <Sparkles size={16} />
            </ButtonIcon>
          )}
          <ButtonIcon
            label={(c.pin ? uiText("Откачи · ") : uiText("Закачи · ")) + c.name}
            click={() => ctx.api.store({ ...c, pin: !c.pin })}
          >
            {c.pin ? <PinOff size={16} /> : <Pin size={16} />}
          </ButtonIcon>
          <ButtonIcon
            label={uiText("Редактирай · ") + c.name}
            click={() => ctx.open({ type: "record", entry: c })}
          >
            <Pencil size={15} />
          </ButtonIcon>
          {lab && (
            <ButtonIcon
              label={uiText("Изтрий · ") + c.name}
              extra="ls-remove"
              disabled={ctx.api.saving}
              click={() => ctx.open({ type: "record", entry: c, confirmRemove: true })}
            >
              <Trash2 size={15} />
            </ButtonIcon>
          )}
        </>
      }
      foot={
        <>
          {statuses[c.type] && <span className="x-state">{uiText(statuses[c.type]![c.status])}</span>}
          {c.date && <span>{displayDate(c.date)}</span>}
          {!!stats.total && (
            <strong>
              {stats.done} / {stats.total} · {stats.percent}%
            </strong>
          )}
          {!stats.total && !statuses[c.type] && (
            <span className="s-link">{c.type === "simulator" ? uiText("Отвори в AI студио") : uiText("Отвори")}</span>
          )}
        </>
      }
    >
      {!!stats.total && <Meter value={stats.percent} tone={c.tone} />}
    </Tile>
  );
}
export function CardView({ ctx, c, study }: Ctx & { c: Card; study?: StudyLocation }) {
  const Icon = cardIcons[c.type];
  const [copied, mark] = useState(false);
  const note = c.type === "note";
  const topic = study?.lesson;
  const studyContext = study && topic ? { courseId: study.course.id, lessonId: topic.id } : undefined;
  const actions = (
    <div className="x-actions">
      <ButtonIcon
        label={c.pin ? uiText("Откачи") : uiText("Закачи")}
        click={() => ctx.api.store({ ...c, pin: !c.pin })}
      >
        {c.pin ? <PinOff size={17} /> : <Pin size={17} />}
      </ButtonIcon>
      <button className="s-btn" onClick={() => ctx.open({ type: "record", entry: c, study: studyContext })}>
        <Pencil size={16} />
        {uiText("Редактирай")}
      </button>
    </div>
  );
  const store = (steps: Lesson[]) =>
    ctx.api.store(
      {
        ...c,
        steps,
        ...(steps.length && ["goal", "plan", "exercise"].includes(c.type)
          ? { status: steps.every((x) => x.done) ? 2 : steps.some((x) => x.done) ? 1 : 0 }
          : {}),
      },
      "",
    );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(c.extra);
      mark(true);
      setTimeout(() => mark(false), 2000);
    } catch {
      ctx.api.setError(uiText("Избери командите и ги копирай с Ctrl+C."));
    }
  };
  return (
    <>
      <div className={"x-detail s-panel" + (note ? " note-document" : "")}>
        {studyContext && (
          <button type="button" className="s-link note-back" onClick={() => ctx.go("learning", studyPath(studyContext.courseId, studyContext.lessonId))}>
            <ArrowLeft size={16} aria-hidden="true" />
            {uiText("Към темата")}
          </button>
        )}
        {note ? (
          <header className="note-header">
            <div className="note-heading">
              <span className={"s-symbol " + c.tone}><Icon aria-hidden="true" /></span>
              <h1>{c.name}</h1>
            </div>
            {actions}
          </header>
        ) : (
          <div className="x-line">
            <span className={"s-symbol " + c.tone}>
              <Icon />
            </span>
            {parent(c.type) === "labs" ? (
              <span className="u-muted">{uiText(labels[c.type][1])}</span>
            ) : (
              <button className="s-link" onClick={() => {
                if (c.type === "doc" || c.type === "decision") {
                  const p = projectRecordOwner(c, ctx.projects, ctx.graph);
                  ctx.go("engineering", p ? projectRecordPath(p.id, c.type) : "");
                } else ctx.go(parent(c.type), c.type);
              }}>
                {uiText(labels[c.type][0])}
              </button>
            )}
            {actions}
          </div>
        )}
        {!note && <h1>{c.name}</h1>}
        {note ? (
          <div className="note-metadata">
            <span>{uiText("Бележка")}</span>
            {c.date && <span><CalendarDays size={14} aria-hidden="true" />{displayDate(c.date)}</span>}
            <LessonLink ctx={ctx} id={study && topic ? keyFor(study.course, topic) : c.lessonRef} />
          </div>
        ) : (
          <>
            <div className="x-meta">
              {statuses[c.type] && <span className="x-state">{uiText(statuses[c.type]![c.status])}</span>}
              {c.date && (
                <span>
                  <CalendarDays size={16} />
                  {displayDate(c.date)}
                </span>
              )}
            </div>
            {parent(c.type) !== "labs" && <LessonLink ctx={ctx} id={c.lessonRef} />}
          </>
        )}
        {c.requires &&
          ctx.cards
            .filter((x) => x.id === c.requires)
            .map((x) => (
              <button key={x.id} className="s-link" onClick={() => visit(ctx, x)}>
                {uiText("Предходен етап ·")}{" "}{x.name}
              </button>
            ))}
        {["knowledge", "engineering"].includes(parent(c.type)) ? (
          <Suspense fallback={<p>{uiText("Зареждане…")}</p>}>
            <Notes ctx={ctx} c={c} />
          </Suspense>
        ) : (
          <>
            {c.type !== "exercise" && c.details && <p>{c.details}</p>}
            {c.type === "sheet" && c.extra ? (
              <div className="x-snippet">
                <button className="s-btn" onClick={copy}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? uiText("Копирано") : uiText("Копирай")}
                </button>
                <pre>{c.extra}</pre>
              </div>
            ) : (
              c.type !== "exercise" &&
              c.extra && (
                <>
                  <h3>
                    {c.type === "decision"
                      ? uiText("Решение и последствия")
                      : c.type === "doc"
                        ? uiText("Описание")
                        : c.type === "application"
                          ? uiText("Програма и изисквания")
                          : c.type === "goal"
                            ? uiText("Критерий за успех")
                            : uiText("Бележки")}
                  </h3>
                  <p>{c.extra}</p>
                </>
              )
            )}
          </>
        )}
        {c.url && (
          <a
            href={c.url}
            className="s-btn"
            target={ctx.prefs.external ? "_blank" : "_self"}
            rel="noreferrer"
          >
            <ExternalLink size={16} />
            {uiText("Отвори ресурса")}
          </a>
        )}
        {supportsStudio(c) && <StudioEntry ctx={ctx} card={c} />}
        {c.type === "exercise" ? <Practice card={c} /> : supportsStudio(c) && <Experiment c={c} />}
        <Steps items={c.steps} disabled={ctx.api.saving} tone={c.tone} change={store} />
        {c.type === "exercise" && <QuestionActions ctx={ctx} card={c} />}
      </div>
      <Connections id={c.id} ctx={ctx} />
    </>
  );
}

export function Categories({ ctx, detail }: Ctx & { detail: string }) {
  const category = ctx.categories.find((c) => c.id === detail);
  const list = targets(ctx);
  const ids = (id: string) => list.filter((t) => t.group === id).map((t) => t.id);
  const create = () => add(ctx, "category");
  if (category)
    return (
      <>
        <Title
          extra={
            <button className="s-btn" onClick={() => ctx.open({ type: "record", entry: category })}>
              <Pencil size={16} />
              {uiText("Редактирай")}
            </button>
          }
        >
          {category.name}
        </Title>
        <div className="s-panel">
          <div className="u-line">
            {ctx.categories
              .filter((x) => x.parent === category.id || x.id === category.parent)
              .map((x) => (
                <button key={x.id} className="s-btn" onClick={() => visit(ctx, x)}>
                  {x.id === category.parent ? "↑ " : "↳ "}
                  {x.name}
                </button>
              ))}
          </div>
          <LinkList
            ctx={ctx}
            ids={ids(category.id)}
            empty={uiText("Избери тази категория при редакция на приложение, проект, учебна пътека или запис.")}
          />
        </div>
        <Connections id={category.id} ctx={ctx} />
      </>
    );
  return (
    <>
      <Title
        button={uiText("Нова категория")}
        action={create}
        extra={<OrderButton ctx={ctx} list={ctx.categories} scope="categories" title={uiText("Категории")} />}
      >
        {uiText("Категории")}
      </Title>
      <p className="s-learning-note">
        {uiText("Групирай приложения, проекти, пътеки и записи от различни раздели по обща тема.")}
      </p>
      {ctx.categories.length ? (
        <div className="x-grid">
          {ctx.categories.map((c) => (
            <Tile
              key={c.id}
              title={c.name}
              icon={<Tags />}
              tone={c.tone}
              sub={
                (ctx.categories.find((x) => x.id === c.parent)?.name || uiText("Записи")) +
                " · " +
                ids(c.id).length
              }
              go={() => visit(ctx, c)}
              actions={
                <ButtonIcon
                  label={uiText("Редактирай · ") + c.name}
                  click={() => ctx.open({ type: "record", entry: c })}
                >
                  <Pencil size={16} />
                </ButtonIcon>
              }
            />
          ))}
        </div>
      ) : (
        <Empty action={create} label={uiText("Създай категория")}>
          {uiText("Създай първата си категория, например „Подготовка за интервю“.")}
        </Empty>
      )}
    </>
  );
}
export function ProjectRecords({ ctx, project, type, target }: Ctx & { project: Project; type: ProjectRecordKind; target?: string }) {
  const [query, search] = useState("");
  const list = projectRecords(ctx.cards, project, ctx.projects, ctx.graph, type);
  const selected = list.find((c) => c.id === target);
  if (selected) return <CardView key={selected.id} ctx={ctx} c={selected}/>;
  const result = list.filter((c) => (c.name + " " + c.details + " " + c.extra).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <section className="ep-records">
    <div className="ep-heading">
      <h2>{uiText(labels[type][0])}</h2>
      <button className="s-btn accent" onClick={() => ctx.open({ type: "record", entry: { ...card(idFor("card"), type), projectId: project.id } })}><Plus size={16}/> {uiText(labels[type][2])}</button>
    </div>
    {!!list.length && <div className="x-tools"><div className="s-inline-search"><Search size={16}/><input aria-label={uiText("Филтрирай записи на проекта")} value={query} placeholder={uiText("Филтрирай…")} onChange={(e) => search(e.target.value)}/></div>
      {list.length > 1 && <OrderButton ctx={ctx} list={list} scope="cards" title={uiText(labels[type][0])}/>}</div>}
    <div className="x-grid">{result.map((c) => <CardTile key={c.id} ctx={ctx} item={c}/>)}</div>
    {!result.length && <Empty>{list.length ? uiText("Няма съвпадения.") : uiText("Все още няма записи в този проект.")}</Empty>}
  </section>;
}
export function SpaceView({ ctx, page, detail }: Ctx & { page: keyof typeof groups; detail: string }) {
  const [q, query] = useState(""),
    [tags, choose] = useState<string[]>([]),
    [cat, category] = useState(""),
    [max, show] = useState(36);
  const types: readonly Kind[] = groups[page];
  if (page === "labs")
    return (
      <LabLibrary
        detail={detail}
        ctx={ctx}
        tile={(c) => <CardTile key={c.id} ctx={ctx} item={c} />}
        renderCard={(c) => <CardView key={c.id} c={c} ctx={ctx} />}
      />
    );
  if (page === "engineering") {
    const old = ctx.cards.find((c) => c.id === detail && (c.type === "decision" || c.type === "doc"));
    if (old && (old.type === "decision" || old.type === "doc")) {
      const p = projectRecordOwner(old, ctx.projects, ctx.graph);
      if (p) return <Projects key={p.id} ctx={ctx} project={p} detail={projectRecordPath(p.id, old.type, old.id)}/>;
    }
    return <><Title extra={<button className="s-btn accent" onClick={ctx.addProject}><Plus size={16}/>{" "}{uiText("Нов проект")}</button>}>{uiText("Engineering")}</Title><Projects ctx={ctx}/></>;
  }
  const item = ctx.cards.find((x) => x.id === detail && types.includes(x.type));
  if (item) return <CardView c={item} ctx={ctx} />;
  const tabs: [string, string][] = [
    ["all", uiText("Всички")],
    ...types.map((k): [string, string] => [k, uiText(labels[k][0])]),
    ...(page === "personal" ? [["agenda", uiText("Всички срокове")] as [string, string]] : []),
  ];
  const current = tabs.find(([s]) => s === detail)?.[0] || tabs[0][0];
  const all = current === "all";
  const filtered = ctx.cards.filter((c) => types.includes(c.type) && (all || current === c.type));
  const matches = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const options = Array.from(new Set(filtered.flatMap((c) => c.tags || [])));
  const cards = filtered.filter(
    (c) =>
      (!cat || c.group === cat || ctx.categories.some((x) => x.id === c.group && x.parent === cat)) &&
      tags.every((t) => c.tags?.includes(t)) &&
      matches(
        c.name +
          " " +
          c.details +
          " " +
          uiText(labels[c.type][1]) +
          " " +
          (c.type === "exercise" ? "" : c.extra) +
          " " +
          c.steps.map((s) => s.name).join(" "),
      ),
  );
  const specific = types.find((t) => t === current);
  return (
    <>
      <Title
        extra={
          specific ? (
            <button className="s-btn accent" onClick={() => add(ctx, specific)}>
              <Plus size={16} />
              {uiText(labels[specific][2])}
            </button>
          ) : current === "projects" ? (
            <button className="s-btn accent" onClick={ctx.addProject}>
              <Plus size={16} />
              {uiText("Нов проект")}
            </button>
          ) : (
            <Menu
              label={uiText("Добави запис")}
              className="s-btn accent"
              button={
                <>
                  <Plus size={16} />
                  {uiText("Нов запис")}
                </>
              }
            >
              {(close) => (
                <>
                  {types.map((k) => {
                    const Icon = cardIcons[k];
                    return (
                      <button
                        key={k}
                        onClick={() => {
                          close();
                          add(ctx, k);
                        }}
                      >
                        <Icon />
                        {uiText(labels[k][1])}
                      </button>
                    );
                  })}
                </>
              )}
            </Menu>
          )
        }
      >
        {uiText(pageNames[page])}
      </Title>
      <div className="x-tabs">
        {tabs.map(([k, label]) => (
          <button key={k} aria-pressed={k === current} onClick={() => ctx.go(page, k)}>
            {label}
          </button>
        ))}
      </div>
      {current === "projects" ? (
        <Projects ctx={ctx} />
      ) : current === "agenda" ? (
        <div className="s-panel x-related">
          <h2>
            <CalendarDays size={18} />
            {uiText("Срокове по дати")}
          </h2>
          <Agenda ctx={ctx} />
        </div>
      ) : (
        <>
          <div className="x-tools">
            <b>
              {specific ? uiText(labels[specific][0]) : page === "personal" ? uiText("Лични планове") : uiText("Библиотека")}
            </b>
            {filtered.length > 1 && (
              <OrderButton
                ctx={ctx}
                list={filtered}
                scope="cards"
                title={specific ? uiText(labels[specific][0]) : uiText(pageNames[page])}
              />
            )}
            <div className="s-inline-search">
              <Search size={16} />
              <input
                aria-label={uiText("Филтрирай записи")}
                value={q}
                placeholder={uiText("Филтрирай…")}
                onChange={(e) => query(e.target.value)}
              />
            </div>
          </div>
          {(options.length > 0 || tags.length > 0) && (
            <div className="u-line u-filters">
              {options.map((t) => (
                <button
                  key={t}
                  className={"s-btn " + (tags.includes(t) ? "accent" : "")}
                  onClick={() => choose(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
                >
                  #{t}
                </button>
              ))}
              {(tags.length > 0 || cat) && (
                <button
                  className="s-link"
                  onClick={() => {
                    choose([]);
                    category("");
                  }}
                >
                  {uiText("Изчисти")}
                </button>
              )}
            </div>
          )}
          {page === "personal" && cards.some((c) => c.date) && (
            <details className="u-timeline">
              <summary>{uiText("Хронология · цели и етапи")}</summary>
              {cards
                .filter((c) => c.date)
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((x) => (
                  <div key={x.id} className="u-row">
                    <button className="s-link" onClick={() => visit(ctx, x)}>
                      {displayDate(x.date)} · {x.name}
                    </button>
                    {x.steps.map((s) => (
                      <small className="u-muted" key={s.id}>
                        {s.done ? "✓ " : "○ "}
                        {s.name}
                      </small>
                    ))}
                  </div>
                ))}
            </details>
          )}
          <div className="x-grid">
            {cards.slice(0, max).map((c) => (
              <CardTile key={c.id} ctx={ctx} item={c} />
            ))}
          </div>
          {max < cards.length && (
            <button className="s-btn" onClick={() => show(max + 36)}>
              {uiText("Още записи ·")}{" "}{cards.length - max}
            </button>
          )}
          {!cards.length && (
            <Empty
              label={q ? uiText("Изчисти филтъра") : uiText(labels[specific || types[0]][2])}
              action={() => (q ? query("") : add(ctx, specific || types[0]))}
            >
              {q ? uiText("Няма резултати за това търсене.") : uiText("Все още няма записи тук.")}
            </Empty>
          )}
          {page === "personal" && all && !q && (
            <section className="s-panel x-related">
              <div className="x-line">
                <h2>
                  <CalendarDays size={18} />
                  {uiText("Предстоящи срокове")}
                </h2>
                <button className="s-link" onClick={() => add(ctx, "goal")}>
                  <Plus size={16} />
                  {uiText("Нова цел")}
                </button>
              </div>
              <Agenda ctx={ctx} />
            </section>
          )}
        </>
      )}
    </>
  );
}
