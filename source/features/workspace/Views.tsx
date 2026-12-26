"use client";
import { t as uiText, uiLocale } from "@/i18n";

import { collectDecisions, getPlanning } from "@/domain/workspace/planning";
import { ProjectTabs } from "../projects/ProjectPlan";
import { ProjectRecords } from "../knowledge/Spaces";
import { Kanban } from "../projects/Kanban";
import { Study } from "../learning/Study";
import Fuse from "fuse.js";
import { useMemo, useDeferredValue, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Search,
  Plus,
  ClipboardCheck,
  Pin,
  PinOff,
  FolderKanban,
  Pencil,
  ExternalLink,
  GraduationCap,
  CalendarDays,
  PanelsTopLeft,
  ListTodo,
  BookText,
  Network,
} from "lucide-react";
import {
  type Project,
  type Course,
  type Page,
  pageNames,
  totals,
  projectStats,
  simID,
  simAppID,
  stageBG,
  groupNames,
  displayDate,
  idFor,
} from "@/domain/workspace/model";
import type { Context } from "./context";
import {
  ButtonIcon,
  Dialog,
  Empty,
  Sign,
  TaskRow,
  ProjectTop,
  AppCard,
  CourseRow,
  Meter,
  SectionHeading,
  Notice,
} from "../shared/parts";
import { Jump, visit, Connections, OrderButton, add } from "../shared/Shared";
import { labels, parent } from "@/domain/workspace/catalog";
import { newLab } from "@/domain/labs/labTree";
import { code, stages, type Stage } from "@/domain/plan/model";

export function Finder({ ctx, go }: { ctx: Context; go: (page: Page) => void }) {
  const [query, set] = useState(""),
    [selected, pick] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const { apps, projects, courses, tasks, api, visitProject, visitCourse } = ctx;
  type Result = {
    key: string;
    title: string;
    keywords?: string;
    category: string;
    symbol: ReactNode;
    do: () => void;
  };
  const results = useMemo<Result[]>(
    () => [
      ...(
        [
          [uiText("Нова задача · Alt T"), () => ctx.addTask()],
          [uiText("Нова бележка · Alt N"), () => add(ctx, "note")],
          [uiText("Нов лаб"), () => ctx.open({ type: "labNode", entry: newLab() })],
          [uiText("Добави приложение"), ctx.addApp],
          [uiText("Настройки · Кошче и архив"), () => ctx.open({ type: "settings" })],
        ] as [string, () => void][]
      ).map(([title, doIt]) => ({
        title,
        do: doIt,
        key: title,
        symbol: <Plus />,
        category: uiText("Действие"),
      })),
      ...[...ctx.labs.labs, ...ctx.labs.topics].map((x) => ({
        key: x.id,
        title: x.name,
        keywords:
          x.details + " " + (x.kind === "topic" ? [ctx.labs.labOf(x)?.name, x.theory].join(" ") : ""),
        category: x.kind === "lab" ? uiText("Лаб") : uiText("Тема · ") + ctx.labs.labOf(x)?.name,
        symbol: <Sign item={x} />,
        do: () => visit(ctx, x),
      })),
      ...apps.map((a) => ({
        key: a.id,
        title: a.name,
        keywords: [
          a.group,
          ctx.categories.find((c) => c.id === a.group)?.name || "",
          a.url,
          a.id === simAppID ? "Simulation Editor Planner" : "",
        ].join(" "),
        category: uiText("Приложение"),
        symbol: <Sign item={a} />,
        do: () => {
          ctx.open(null);
          if (ctx.prefs.external && a.id !== simAppID)
            window.open(a.url, "_blank", "noopener,noreferrer");
          else window.location.assign(a.url);
        },
      })),
      ...[...ctx.cards, ...ctx.boards].map((x) => ({
        key: x.id,
        title: x.name,
        category: x.kind === "card" ? uiText(labels[x.type][1]) : uiText("Табло"),
        symbol: <Sign item={x} />,
        keywords:
          x.kind === "card"
            ? [
                x.details,
                ...(parent(x.type) === "labs" ? [ctx.labs.topicOf(x)?.name] : []),
                ...(x.tags || []),
                x.type === "exercise" ? x.moreQuestions?.map((q) => q.question).join(" ") : x.extra,
                x.steps.map((s) => s.name).join(" "),
              ].join(" ")
            : x.kind === "board"
              ? x.widgets.map((w) => w.name + " " + w.details).join(" ")
              : "",
        do: () => visit(ctx, x),
      })),
      ...projects.map((p) => ({
        key: p.id,
        title: p.name,
        keywords: p.details + " " + (p.id === simID ? "SimPlan" : ""),
        category: uiText("Проект"),
        symbol: <Sign item={p} />,
        do: () => visitProject(p),
      })),
      ...courses.map((c) => ({
        key: c.id,
        title: c.name,
        keywords: c.details,
        category: uiText("Обучение"),
        symbol: <Sign item={c} />,
        do: () => visitCourse(c),
      })),
      ...tasks.map((t) => ({
        key: t.project + "-" + t.id,
        title: t.title,
        keywords:
          (t.project === simID ? code(Number(t.id)) : "") +
          " " +
          (t.project === simID
            ? api.data.snapshot.plan.tasks.find((x) => String(x.id) === t.id)?.notes || ""
            : t.notes || "") +
          " " +
          t.summary +
          " " +
          uiText(stageBG[t.status]) +
          " " +
          (projects.find((p) => p.id === t.project)?.name || ""),
        category: uiText("Задача"),
        symbol: <ListTodo />,
        do: () => ctx.open({ type: "task", entry: t }),
      })),
      ...courses.flatMap((c) =>
        c.lessons.map((l) => ({
          key: c.id + "-" + l.id,
          title: l.name,
          category: uiText("Тема"),
          symbol: <BookText />,
          do: () => visitCourse(c),
        })),
      ),
      ...collectDecisions(projects).map((d) => ({
        key: d.project + "-d-" + d.id,
        title: d.title,
        keywords: d.projectName + " " + d.summary + " " + d.rationale,
        category: uiText("Решение · ") + d.projectName,
        symbol: <Network />,
        do: () => ctx.go("engineering", d.project + "~decisions~" + d.id),
      })),
      ...(Object.keys(pageNames) as Page[]).filter((k) => k !== "tasks" && k !== "categories").map((k) => ({
        key: k,
        title: uiText(pageNames[k]),
        category: uiText("Раздел"),
        symbol: <PanelsTopLeft />,
        do: () => go(k),
      })),
    ],
    [ctx, go],
  );
  const indexer = useMemo(
    () =>
      new Fuse(results, {
        keys: [{ name: "title", weight: 3 }, "keywords", "category"],
        threshold: 0.34,
        ignoreLocation: true,
        minMatchCharLength: 2,
      }),
    [results],
  );
  const q = useDeferredValue(query.toLocaleLowerCase().trim());
  const exact = q
    ? results
        .filter((r) =>
          (r.title + " " + (r.keywords || "") + " " + r.category).toLocaleLowerCase().includes(q),
        )
        .sort(
          (a, b) =>
            Number(b.title.toLowerCase().startsWith(q)) - Number(a.title.toLowerCase().startsWith(q)),
        )
    : [];
  const matches = q
    ? [
        ...new Set([
          ...exact,
          ...(q.length > 2 && exact.length < 20
            ? indexer.search(q, { limit: 30 }).map((x) => x.item)
            : []),
        ]),
      ].slice(0, 80)
    : results.filter(
        (r) =>
          r.category === uiText("Действие") ||
          r.category === uiText("Проект") ||
          r.category === uiText("Обучение") ||
          apps.some((a) => a.id === r.key && a.star),
      );
  const index = Math.min(selected, Math.max(0, matches.length - 1));
  useEffect(() => {
    box.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest" });
  }, [index, query]);
  return (
    <Dialog title={uiText("Търсене и действия")} close={() => ctx.open(null)}>
      <div className="s-searchfield">
        <Search size={20} />
        <input
          aria-label={uiText("Търси навсякъде")}
          data-start
          autoComplete="off"
          placeholder={uiText("Търси във всички раздели…")}
          value={query}
          onChange={(e) => {
            set(e.target.value);
            pick(0);
          }}
          onKeyDown={(e) => {
            if (!matches.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              pick((index + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (q === query.toLocaleLowerCase().trim()) matches[index].do();
            }
          }}
        />
      </div>
      <div className="s-search-caption" aria-live="polite">
        {!q ? uiText("Бърз достъп") : matches.length === 1 ? uiText("1 резултат") : matches.length + uiText(" резултата")}
      </div>
      <div className="s-results" role="listbox" aria-label={uiText("Резултати")} ref={box}>
        {matches.map((r, i) => (
          <button role="option" aria-selected={i === index} key={r.key} onClick={r.do}>
            <span className="s-search-glyph">{r.symbol}</span>
            <b>{r.title}</b>
            <small>{r.category}</small>
          </button>
        ))}
        {!matches.length && <Empty>{uiText("Няма съвпадения. Опитай с друга дума.")}</Empty>}
      </div>
    </Dialog>
  );
}
function Hero({ ctx, go }: { ctx: Context; go: (p: Page, id?: string) => void }) {
  const [today, setToday] = useState("");
  useEffect(() => {
    function stamp() {
      const text = new Date().toLocaleDateString(uiLocale(), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      setToday(text.charAt(0).toUpperCase() + text.slice(1));
    }
    stamp();
    const timer = setInterval(stamp, 60000);
    return () => clearInterval(timer);
  }, []);
  const active = ctx.tasks.filter((t) => t.status === "In progress").length;
  const count = ctx.projects.filter((p) => !p.archived && projectStats(p.todos).percent !== 100).length;
  return (
    <section className="s-hero">
      <div className="s-date">
        <CalendarDays size={16} />
        {today}
      </div>
      <h1>{uiText("Здравей")}{ctx.prefs.name ? ", " + ctx.prefs.name : ""}!</h1>
      <div className="s-summary">
        <button onClick={() => go("engineering")}>
          <FolderKanban size={17} />
          {count === 1 ? uiText("1 активен проект") : count + uiText(" активни проекта")}
        </button>
        <i />
        <button onClick={() => go("engineering")}>
          <ClipboardCheck size={17} />
          {active === 1 ? uiText("1 задача в ход") : active + uiText(" задачи в ход")}
        </button>
      </div>
    </section>
  );
}
export function Home({ ctx, go }: { ctx: Context; go: (p: Page, id?: string) => void }) {
  const { apps, projects, courses, visitProject, open } = ctx;
  const favorites = apps.filter((a) => a.star);
  const [recent, remember] = useState<string[]>([]);
  useEffect(() => {
    try {
      remember(JSON.parse(localStorage.getItem("summit-recent-" + ctx.api.data.account) || "[]"));
    } catch {}
  }, []);
  const last = recent
    .flatMap((id) =>
      [
        ...projects,
        ...courses,
        ...ctx.cards,
        ...ctx.boards,
        ...ctx.labs.labs,
        ...ctx.labs.topics,
      ].filter((x) => x.id === id),
    )
    .slice(0, 3);
  const fullRow = favorites.length > 0 && favorites.length % 6 === 0;
  const manageFavorites = () => open({ type: "favorites" });
  const visible = projects.filter((p) => !p.archived);
  const [projectId, show] = useState(simID);
  const p = visible.find((p) => p.id === projectId) || visible[0];
  const inProgress = p.todos.filter((t) => t.status === "In progress");
  const next = (
    inProgress.length
      ? inProgress
      : p.todos.filter((t) => t.status === "To do" || t.status === "Backlog")
  ).slice(0, 3);
  return (
    <>
      {!ctx.prefs.hideHero && <Hero ctx={ctx} go={go} />}
      <Jump ctx={ctx} />
      {last.length > 0 && (
        <div className="u-line u-recent">
          <b>{uiText("Продължи")}</b>
          {last.map((x) => (
            <button key={x.id} className="s-btn" onClick={() => visit(ctx, x)}>
              <Sign item={x} />
              {x.name}
            </button>
          ))}
        </div>
      )}
      <section className="s-favorites">
        <SectionHeading title={uiText("Любими приложения")} label={uiText("Всички приложения")} action={() => go("apps")}>
          <OrderButton ctx={ctx} scope="apps" list={favorites} title={uiText("Приложения")} />
          {fullRow && (
            <ButtonIcon label={uiText("Управлявай любимите приложения")} click={manageFavorites}>
              <Plus size={19} />
            </ButtonIcon>
          )}
        </SectionHeading>
        <div className="s-app-grid">
          {favorites.map((a) => (
            <AppCard app={a} key={a.id} ctx={ctx} />
          ))}
          {!fullRow && (
            <button
              className="s-add-app"
              onClick={manageFavorites}
              aria-label={uiText("Управлявай любимите приложения")}
            >
              <span>
                <Plus size={22} />
              </span>
              {uiText("Добави")}
            </button>
          )}
        </div>
      </section>
      <div className="s-twin">
        <section className="s-panel">
          <div className="s-box-heading">
            <h2>
              <FolderKanban />
              {uiText("Проекти")}
            </h2>
            <button className="s-link" onClick={() => go("engineering")}>
              {uiText("Всички проекти")}
            </button>
          </div>
          {visible.length > 1 && (
            <div className="s-tabs narrow">
              {visible.map((v) => (
                <button key={v.id} className={p.id === v.id ? "chosen" : ""} onClick={() => show(v.id)}>
                  {v.name}
                </button>
              ))}
            </div>
          )}
          <ProjectTop p={p} ctx={ctx} />
          <div className="s-divider" />
          <div className="s-minihead">
            <h3>{inProgress.length ? uiText("Задачи в ход") : uiText("Следващи задачи")}</h3>
            {!!next.length && (
              <ButtonIcon label={uiText("Добави задача")} click={() => ctx.addTask(p.id)}>
                <Plus size={18} />
              </ButtonIcon>
            )}
          </div>
          <div className="s-tasks home">
            {next.map((t) => (
              <TaskRow key={t.id} t={{ ...t, project: p.id }} ctx={ctx} />
            ))}
            {!next.length && (
              <Empty action={() => ctx.addTask(p.id)} label={uiText("Добави задача")}>
                {uiText("Няма отворени задачи.")}
              </Empty>
            )}
          </div>
          <div className="s-panel-foot">
            <button className="s-link" onClick={() => visitProject(p)}>
              {uiText("Към проекта")}
            </button>
          </div>
        </section>
        <section className="s-panel">
          <div className="s-box-heading">
            <h2>
              <GraduationCap />
              {uiText("Обучение")}
            </h2>
            <button className="s-link" onClick={() => go("learning")}>
              {uiText("Всички теми")}
            </button>
          </div>
          <div className="s-course-list">
            {courses.slice(0, 4).map((c) => (
              <CourseRow key={c.id} course={c} ctx={ctx} />
            ))}
            {!courses.length && <Empty>{uiText("Създай пътека, за да следиш темите си.")}</Empty>}
          </div>
          <div className="s-panel-foot">
            <button className="s-link" onClick={ctx.addCourse}>
              <Plus size={17} />
              {uiText("Нова учебна пътека")}
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
function Head({ name, button, action }: { name: string; button?: string; action?: () => void }) {
  return (
    <div className="s-head">
      <h1>{name}</h1>
      {action && (
        <button className="s-btn accent" onClick={action}>
          <Plus size={17} />
          {button}
        </button>
      )}
    </div>
  );
}
export function Apps({ ctx }: { ctx: Context }) {
  const [category, set] = useState("Всички");
  const [rows, layout] = useState(false);
  const [text, change] = useState("");
  const list = ctx.apps.filter(
    (a) =>
      (category === "Всички" ||
        category ===
          (a.group.startsWith("category-")
            ? "Други"
            : a.group) ||
        (category === "Любими" && a.star)) &&
      (a.name + " " + a.url).toLowerCase().includes(text.trim().toLowerCase()),
  );
  return (
    <>
      <Head name="Приложения" button={uiText("Ново приложение")} action={ctx.addApp} />
      <div className="s-filterbar">
        <div className="s-tabs">
          {["Всички", "Любими", ...groupNames].map((k) => (
            <button
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const app = ctx.apps.find((a) => a.id === e.dataTransfer.getData("summit/app"));
                if (app && k !== "Всички")
                  void ctx.api.store(k === "Любими" ? { ...app, star: true } : { ...app, group: k });
              }}
              key={k}
              className={k === category ? "chosen" : ""}
              onClick={() => set(k)}
            >
              {ctx.categories.find((c) => c.id === k)?.name || uiText(k)}
            </button>
          ))}
        </div>
        <div className="s-inline-search">
          <Search size={17} />
          <input
            value={text}
            placeholder={uiText("Филтрирай…")}
            aria-label={uiText("Филтрирай приложенията")}
            onChange={(e) => change(e.target.value)}
          />
        </div>
      </div>
      <div className="x-tools">
        <button className="s-link" onClick={() => layout(!rows)}>
          {rows ? uiText("Карти") : uiText("Списък")}
        </button>
        <OrderButton ctx={ctx} scope="apps" list={ctx.apps} title={uiText("Приложения")} />
      </div>
      <div className={rows ? "u-app-list" : "s-app-grid library"}>
        {list.map((a) => (
          <AppCard key={a.id} ctx={ctx} app={a} full />
        ))}
      </div>
      {!list.length && (
        <Empty
          label={uiText("Всички приложения")}
          action={() => {
            change("");
            set("Всички");
          }}
        >
          {uiText("Няма приложения с този филтър.")}
        </Empty>
      )}
    </>
  );
}
export function Projects({
  ctx,
  project,
  detail = "",
}: {
  ctx: Context;
  project?: Project;
  detail?: string;
}) {
  const [archived, archive] = useState(false);
  if (project) return <ProjectView ctx={ctx} project={project} detail={detail} />;
  const visible = ctx.projects.filter((p) => p.archived === archived);
  return (
    <>
      <div className="s-filterbar">
        <OrderButton scope="projects" title={uiText("Проекти")} list={ctx.projects} ctx={ctx} />
        <div className="s-tabs">
          <button className={!archived ? "chosen" : ""} onClick={() => archive(false)}>
            {uiText("Текущи")}
          </button>
          <button className={archived ? "chosen" : ""} onClick={() => archive(true)}>
            {uiText("Архив")}
          </button>
        </div>
      </div>
      <div className="s-catalog">
        {visible.map((p) => (
          <article key={p.id} className="s-panel">
            <ProjectTop p={p} ctx={ctx} />
            {p.details && <p className="s-summary-short">{p.details}</p>}
            <div className="s-row-foot">
              <button className="s-link" onClick={() => ctx.visitProject(p)}>
                {uiText("Отвори проекта")}
              </button>
              {p.date ? <small>{displayDate(p.date)}</small> : null}
            </div>
          </article>
        ))}
        {!archived && (
          <button className="s-add-project" onClick={ctx.addProject} aria-label={uiText("Добави нов проект")}>
            <Plus size={22} />
            {uiText("Нов проект")}
          </button>
        )}
      </div>
      {!visible.length && archived && <Empty>{uiText("Няма архивирани проекти.")}</Empty>}
    </>
  );
}
function ProjectView({ ctx, project: p, detail }: { ctx: Context; project: Project; detail: string }) {
  const sim = p.id === simID;
  return (
    <>
      <div className="s-panel s-project-info">
        <ProjectTop p={p} ctx={ctx} />
        {p.details && <p>{p.details}</p>}
        {p.requires && (
          <div className="u-line">
            {uiText("Зависи от")}{" "}
            {ctx.projects
              .filter((x) => x.id === p.requires)
              .map((x) => (
                <button key={x.id} className="s-link" onClick={() => ctx.visitProject(x)}>
                  {x.name}
                </button>
              ))}
          </div>
        )}
        <div className="s-inline-actions">
          <button
            className="s-btn"
            onClick={() =>
              ctx.open(
                sim ? { type: "planning", kind: "title", project: p } : { type: "project", entry: p },
              )
            }
          >
            <Pencil size={16} />
            {uiText("Редактирай")}
          </button>
          {p.url && (
            <a href={p.url} className="s-link" target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
              {uiText("Ресурс")}
            </a>
          )}
          {p.date && <small>{uiText("Срок до")}{" "}{displayDate(p.date)}</small>}
        </div>
      </div>
      <ProjectTabs
        ctx={ctx}
        project={p}
        detail={detail}
        renderRecords={(type, target) => <ProjectRecords key={type} ctx={ctx} project={p} type={type} target={target}/>}
        renderTasks={(milestone) => (
          <Tasks
            key={milestone}
            ctx={ctx}
            project={p}
            initialFilter="all"
            initialMilestone={milestone}
          />
        )}
      />
      <Connections ctx={ctx} id={p.id} />
    </>
  );
}
export function Tasks({
  ctx,
  project,
  initialFilter = "active",
  initialMilestone = -1,
}: {
  ctx: Context;
  project?: Project;
  initialFilter?: string;
  initialMilestone?: number;
}) {
  const [milestone, selectMilestone] = useState(initialMilestone);
  const plan = project ? getPlanning(project) : null;
  const phase = milestone > 0 && !plan?.milestones.some((m) => m.id === milestone) ? -1 : milestone;
  const [board, kanban] = useState(false),
    [priority, rank] = useState(""),
    [pageSize, more] = useState(60);
  const [filter, set] = useState(initialFilter),
    [source, choose] = useState(project?.id || "all"),
    [query, search] = useState("");
  const [area, selectArea] = useState("");
  const areaOptions = Array.from(new Set(project?.todos.map((t) => t.area).filter(Boolean)));
  const needle = query.trim().toLowerCase();
  const notes = useMemo(
    () => new Map(ctx.api.data.snapshot.plan.tasks.map((t) => [String(t.id), t.notes])),
    [ctx.api.data.snapshot.plan.tasks],
  );
  const list = ctx.tasks.filter(
    (t) =>
      (!area ||
        !areaOptions.includes(area as NonNullable<(typeof areaOptions)[number]>) ||
        t.area === area) &&
      (phase < 0 || (t.milestone ?? 0) === phase) &&
      (!priority || t.priority === priority) &&
      (source === "all" || t.project === source) &&
      (filter === "all" || (filter === "active" ? t.status !== "Done" : t.status === filter)) &&
      (!needle ||
        [
          t.title,
          t.summary,
          t.area,
          t.notes,
          t.project === simID ? notes.get(t.id) : "",
          t.project === simID ? code(Number(t.id)) : "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
  return (
    <section className="s-task-view">
      <Head
        name={project ? uiText("Задачи") : uiText("Моите задачи")}
        button={uiText("Нова задача")}
        action={
          project?.archived
            ? undefined
            : () =>
                ctx.addTask(
                  source === "all" ? undefined : source,
                  phase > 0 ? { milestone: phase } : {},
                )
        }
      />
      <div className="s-filterbar">
        <button
          className="s-btn"
          onClick={() => {
            kanban(!board);
            if (!board) set("all");
          }}
        >
          {board ? uiText("Списък") : uiText("Kanban")}
        </button>
        {!!plan?.milestones.length && (
          <select
            aria-label={uiText("Етап")}
            value={phase}
            onChange={(e) => selectMilestone(Number(e.target.value))}
          >
            <option value={-1}>{uiText("Всички етапи")}</option>
            {plan.milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
            <option value={0}>{uiText("Без етап")}</option>
          </select>
        )}
        {!!areaOptions.length && (
          <select aria-label={uiText("Област")} value={area} onChange={(e) => selectArea(e.target.value)}>
            <option value="">{uiText("Всички области")}</option>
            {areaOptions.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        )}
        <select aria-label={uiText("Приоритет")} value={priority} onChange={(e) => rank(e.target.value)}>
          <option value="">{uiText("Всеки приоритет")}</option>
          <option value="High">{uiText("Висок")}</option>
          <option value="Medium">{uiText("Среден")}</option>
          <option value="Low">{uiText("Нисък")}</option>
        </select>
        <select aria-label={uiText("Статус на задача")} value={filter} onChange={(e) => set(e.target.value)}>
          <option value="active">{uiText("Незавършени")}</option>
          {stages.map((s) => (
            <option key={s} value={s}>
              {uiText(stageBG[s])}
            </option>
          ))}
          <option value="all">{uiText("Всички задачи")}</option>
        </select>
        {!project && (
          <select
            aria-label={uiText("Филтрирай по проект")}
            value={source}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="all">{uiText("Всички проекти")}</option>
            {ctx.projects
              .filter((p) => !p.archived)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        )}
        <div className="s-inline-search">
          <Search size={17} />
          <input
            value={query}
            aria-label={uiText("Търси в задачите")}
            placeholder={uiText("Търси в задачите…")}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      {board ? (
        <Kanban ctx={ctx} list={list} />
      ) : (
        (["In progress", "To do", "Backlog", "Done"] as Stage[]).map((s) => {
          const items = list.filter((t) => t.status === s);
          if (!items.length) return null;
          return (
            <div className="s-panel s-task-group" key={s}>
              <h3>
                {uiText(stageBG[s])}
                <small>{items.length}</small>
              </h3>
              {items.slice(0, pageSize).map((t) => (
                <TaskRow key={t.project + "-" + t.id} t={t} ctx={ctx} showProject />
              ))}
            </div>
          );
        })
      )}
      {!board && stages.some((s) => list.filter((t) => t.status === s).length > pageSize) && (
        <button className="s-btn" onClick={() => more(pageSize + 60)}>
          {uiText("Още задачи")}
        </button>
      )}
      {!list.length && <Empty>{uiText("Няма задачи в тази група.")}</Empty>}
    </section>
  );
}
export function Learning({ ctx, course: c }: { ctx: Context; course?: Course }) {
  const [topic, add] = useState("");
  const [confirm, reset] = useState(false);
  if (!c)
    return (
      <>
        <Head name="Learning" button={uiText("Нова пътека")} action={ctx.addCourse} />
        <div className="x-tools">
          <b>{uiText("Учебни пътеки")}</b>
          <OrderButton ctx={ctx} scope="courses" title={uiText("Учебни пътеки")} list={ctx.courses} />
        </div>
        <p className="s-learning-note">
          {uiText("Прогресът показва каква част от темите си разгледал. Началните отметки са примерни. Можеш да ги променяш и да добавяш свои теми.")}
        </p>
        <div className="s-catalog">
          {ctx.courses.map((course) => {
            const next = course.lessons.find((t) => !t.done);
            return (
              <div className="s-panel s-course-tile" key={course.id}>
                <CourseRow ctx={ctx} course={course} />
                <p>
                  {!course.lessons.length
                    ? uiText("Добави първата си тема")
                    : next
                      ? uiText("Следваща тема · ") + next.name
                      : uiText("Всички теми са разгледани.")}
                </p>
                <div className="s-row-foot">
                  <button className="s-link" onClick={() => ctx.visitCourse(course)}>
                    {uiText("Отвори пътеката")}
                  </button>
                  <ButtonIcon
                    label={uiText("Редактирай · ") + course.name}
                    click={() => ctx.open({ type: "course", entry: course })}
                  >
                    <Pencil size={16} />
                  </ButtonIcon>
                </div>
              </div>
            );
          })}
          <button className="s-add-project" onClick={ctx.addCourse}>
            <Plus size={22} />
            {uiText("Нова учебна пътека")}
          </button>
        </div>
      </>
    );
  const hardwareLab =
    c.id === "course-hardware" ? ctx.apps.find((a) => a.id === "app-hardware-lab") : undefined;
  const stats = totals(c.lessons);
  const change = (lessons: Course["lessons"]) => ctx.api.store({ ...c, lessons }, "");
  return (
    <>
      <div className="s-panel s-open-path">
        <div className="s-project-head">
          <div className="s-ident">
            <Sign item={c} />
            <span>
              <b>{c.name}</b>
              <small>
                {stats.done}{" "}{uiText("от")}{" "}{stats.total} {stats.total === 1 ? uiText("тема") : uiText("теми")}
              </small>
            </span>
          </div>
          <div className="s-actions">
            <ButtonIcon
              label={uiText("Редактирай пътеката")}
              click={() => ctx.open({ type: "course", entry: c })}
            >
              <Pencil size={17} />
            </ButtonIcon>
            <ButtonIcon
              label={c.pin ? uiText("Откачи") : uiText("Закачи")}
              click={() => {
                void ctx.api.store({ ...c, pin: !c.pin });
              }}
            >
              {c.pin ? <PinOff size={17} /> : <Pin size={17} />}
            </ButtonIcon>
          </div>
        </div>
        <div className="s-progress-line">
          <Meter value={stats.percent} tone={c.tone} />
          <strong>{stats.percent}%</strong>
        </div>
        {c.details && <p>{c.details}</p>}
        <div className="s-inline-actions">
          {hardwareLab && (
            <a
              href={hardwareLab.url}
              target={ctx.prefs.external ? "_blank" : "_self"}
              rel="noreferrer"
              className="s-link"
            >
              <ExternalLink size={16} />
              {hardwareLab.name}
            </a>
          )}
          {c.url && c.url !== hardwareLab?.url && (
            <a href={c.url} target="_blank" rel="noreferrer" className="s-link">
              <ExternalLink size={16} />
              {uiText("Учебен ресурс")}
            </a>
          )}
          {!!stats.done && (
            <button className="s-link" onClick={() => reset(true)}>
              {uiText("Изчисти отметките")}
            </button>
          )}
        </div>
        <div className="s-divider" />
        <Study ctx={ctx} c={c} />
        {c.lessons.length < 500 ? (
          <form
            className="s-topic-add"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                topic.trim() &&
                (await change([...c.lessons, { id: idFor("topic"), name: topic.trim(), done: false }]))
              )
                add("");
            }}
          >
            <input
              value={topic}
              aria-label={uiText("Нова тема")}
              placeholder={uiText("Нова тема…")}
              maxLength={250}
              required
              onChange={(e) => add(e.target.value)}
            />
            <button className="s-btn" disabled={!topic.trim() || ctx.api.saving}>
              <Plus size={16} />
              {uiText("Добави")}
            </button>
          </form>
        ) : (
          <p>{uiText("Пътеката съдържа максималните 500 теми. За още теми създай нова пътека.")}</p>
        )}
        {confirm && (
          <Dialog compact title={uiText("Изчистване на отметките")} close={() => reset(false)}>
            <div className="s-fields">
              <Notice inline api={ctx.api} />
              <p>{uiText("Всички теми в „")}{c.name}{uiText("“ ще останат в списъка и прогресът ще започне от 0%.")}</p>
            </div>
            <div className="s-modal-actions">
              <button className="s-btn" onClick={() => reset(false)}>
                {uiText("Отказ")}
              </button>
              <button
                className="s-btn accent"
                onClick={async () => {
                  if (
                    await change(
                      c.lessons.map((l) => ({
                        ...l,
                        done: false,
                        progress: [false, false, false],
                        level: 0,
                        next: undefined,
                      })),
                    )
                  )
                    reset(false);
                }}
              >
                {uiText("Изчисти")}
              </button>
            </div>
          </Dialog>
        )}
      </div>
      <Connections ctx={ctx} id={c.id} />
    </>
  );
}
