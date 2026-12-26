"use client";
import { t as uiText, setUiLanguage, languages, languageNames, type Language } from "./i18n";

import { useEffect, useState, useMemo } from "react";
import { PlanEditor } from "./ProjectPlan";
import { buildLabs, labLocation } from "./labTree";
import { LabNodeEditor } from "./LabLibrary";
import {
  ArrowLeft,
  House,
  LayoutDashboard,
  Tags,
  NotebookPen,
  LayoutGrid,
  ListChecks,
  GraduationCap,
  FolderKanban,
  Search,
  Settings,
  Plus,
  ChevronRight,
  ChevronDown,
  PanelLeft,
  Menu as MenuIcon,
  X,
  Ellipsis,
  CheckCircle2,
  UserRound,
  CloudUpload,
  Globe2,
} from "lucide-react";
import {
  type Page,
  type AppLink,
  type Workspace,
  type Modal,
  type Project,
  type Course,
  type Preferences,
  simID,
  simProject,
  pageNames,
  idFor,
} from "./model";
import { Sign, Menu, ButtonIcon, Notice, type Context } from "./parts";
import { useWorkspace } from "./useWorkspace";
import { Editor, PickList } from "./Editors";
import { studyLocation, studyPath } from "./lessons";
import { Finder, Home, Apps, Projects, Learning, Tasks } from "./Views";

import { spaces, arrange, type Graph } from "./catalog";
import { ConnectDialog, OrderButton, OrderDialog, visit, add, spaceIcons } from "./Shared";
import { RecordEditor } from "./RecordEditor";
import { SpaceView, Categories } from "./Spaces";
import { Boards, WidgetEditor } from "./Boards";
const icons = {
  home: House,
  apps: LayoutGrid,
  projects: FolderKanban,
  tasks: ListChecks,
  boards: LayoutDashboard,
  categories: Tags,
  ...spaceIcons,
};
const menuPages = Object.keys(icons) as Page[];
export default function Hub({ initial }: { initial: Workspace }) {
  const [page, setPage] = useState<Page>("home"),
    [detail, setDetail] = useState("");
  const [collapsed, fold] = useState(false),
    [drawer, slide] = useState(false);
  const [modal, show] = useState<Modal | null>(null);
  const [mac, detect] = useState(false);
  const api = useWorkspace(initial, !!modal);
  const { data, saving } = api;
  const entries = data.library.items;

  const prefs = entries.find((e): e is Preferences => e.kind === "profile")!;
  const [language, setLanguage] = useState<Language>("bg");
  useEffect(() => {
    const next = prefs.language || "bg";
    setUiLanguage(next);
    setLanguage(next);
    document.documentElement.lang = next;
    document.title = "Summit · " + uiText("Лично работно пространство");
    try { localStorage.setItem("summit-language", next); } catch {}
  }, [prefs.language]);
  const order = prefs.order || {};
  const apps = arrange(
    entries.filter((e): e is AppLink => e.kind === "app" && e.id !== "app-sim"),
    order.apps,
  );
  const courses = arrange(
    entries.filter((e): e is Course => e.kind === "course"),
    order.courses,
  );
  const cards = useMemo(
    () =>
      arrange(
        entries.filter((e) => e.kind === "card"),
        order.cards,
      ),
    [entries, order.cards],
  );
  const categories = arrange(
    entries.filter((e) => e.kind === "category"),
    order.categories,
  );
  const boards = arrange(
    entries.filter((e) => e.kind === "board"),
    order.boards,
  );
  const graph = entries.find((e): e is Graph => e.kind === "graph")!;
  const ordered = arrange(
    spaces.map((id) => ({ id, name: uiText(pageNames[id]) })),
    order.spaces,
  );
  const start = boards.find((b) => b.id === prefs.start)?.id || "";
  const general: Page[] = ["home", "apps", "boards"];
  const projects = arrange(
    [
      simProject(data.snapshot, prefs.simPin),
      ...entries.filter((e): e is Project => e.kind === "project"),
    ],
    order.projects,
  );
  const project =
    page === "projects" || page === "engineering"
      ? projects.find((p) => p.id === detail.split("~")[0])
      : undefined;
  const study = page === "learning" ? studyLocation(courses, cards, detail) : undefined;
  const lesson = study?.lesson;
  const tasks = projects
    .filter((p) => !p.archived || p === project)
    .flatMap((p) => p.todos.map((t) => ({ ...t, project: p.id })));
  const pinned = arrange(
    [...projects.filter((p) => !p.archived), ...courses, ...boards, ...cards].filter((p) => p.pin),
    order.pins,
  );
  const open = (m: Modal | null) => {
    slide(false);
    show(m);
  };
  function go(next: Page, id = "", keepScroll = false) {
    if (next === "tasks" || next === "categories") { next = next === "tasks" ? "engineering" : "apps"; id = ""; }
    setPage(next);
    setDetail(id);
    open(null);
    const hash = "#" + next + (id ? "/" + id : "");
    if (location.hash !== hash) history.pushState(null, "", hash);
    if (!keepScroll) window.scrollTo(0, 0);
  }
  useEffect(() => {
    function read() {
      const [current, id] = location.hash.slice(1).split("/");
      const legacy = current === "tasks" || current === "categories";
      const found = legacy ? (current === "tasks" ? "engineering" : "apps") : menuPages.find((p) => p === current) || (!current && start ? "boards" : "home");
      if (legacy) history.replaceState(null, "", "#" + found);
      setPage(found);
      setDetail(legacy ? "" : id || (!current ? start : ""));
      window.scrollTo(0, 0);
      slide(false);
      show(null);
    }
    read();
    detect(/Mac|iPhone|iPad/.test(navigator.platform));
    try {
      fold(localStorage.getItem("summit-folded") === "1");
    } catch {}
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("hashchange", read);
    };
  }, [start]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.key === "Escape") slide(false);
      if (
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") ||
        (e.key === "/" &&
          !(e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable]"))
      ) {
        e.preventDefault();
        if (!document.querySelector("dialog[open]")) open({ type: "search" });
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  useEffect(() => {
    if (!drawer) return;
    const old = document.body.style.overflow;
    const screen = window.matchMedia("(min-width:961px)");
    const closeOnDesktop = () => {
      if (screen.matches) slide(false);
    };
    screen.addEventListener("change", closeOnDesktop);
    document.body.style.overflow = "hidden";
    return () => {
      screen.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = old;
    };
  }, [drawer]);
  const labs = useMemo(() => buildLabs(entries, cards), [entries, cards]);
  const ctx: Context = {
    labs,
    go,
    cards,
    categories,
    boards,
    graph,
    spaces: ordered.map((o) => o.id),
    apps,
    prefs,
    projects,
    courses,
    tasks,
    api,
    open,
    visitProject: (p) => go("engineering", p.id),
    visitCourse: (c) => go("learning", c.id),
    addTask: (pid = project && !project.archived ? project.id : simID, links = {}) =>
      open({
        type: "task",
        entry: {
          project: pid,
          ...links,
          id: "",
          status: "To do",
          title: "",
          summary: "",
          date: "",
          priority: "Medium",
        },
      }),
    addProject: () =>
      open({
        type: "project",
        entry: {
          kind: "project",
          id: idFor("project"),
          name: "",
          details: "",
          url: "",
          tone: "violet",
          date: "",
          pin: true,
          archived: false,
          todos: [],
        },
      }),
    addApp: () =>
      open({
        type: "app",
        entry: {
          kind: "app",
          id: idFor("app"),
          name: "",
          url: "",
          tone: "violet",
          icon: "globe",
          group: "Други",
          star: true,
        },
      }),
    addCourse: () =>
      open({
        type: "course",
        entry: {
          kind: "course",
          id: idFor("course"),
          name: "",
          details: "",
          url: "",
          tone: "violet",
          symbol: "book",
          pin: false,
          lessons: [],
        },
      }),
  };
  const labPage = page === "labs" && detail ? labLocation(labs, detail) : undefined;
  const current =
    project ||
    study?.note ||
    study?.course ||
    labPage?.current ||
    [...boards, ...cards, ...categories].find((e) => e.id === detail);
  const count = tasks.filter((t) => t.status === "In progress").length;
  const [night, darken] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => darken(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!current) return;
    try {
      const key = "summit-recent-" + data.account;
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      localStorage.setItem(
        key,
        JSON.stringify([current.id, ...list.filter((x: string) => x !== current.id)].slice(0, 8)),
      );
    } catch {}
  }, [current?.id]);
  useEffect(() => {
    function quick(e: KeyboardEvent) {
      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !modal &&
        !e.repeat &&
        !(e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable]")
      ) {
        if (e.code === "KeyT") {
          e.preventDefault();
          ctx.addTask();
        }
        if (e.code === "KeyN") {
          e.preventDefault();
          add(ctx, "note");
        }
      }
    }
    document.addEventListener("keydown", quick);
    return () => document.removeEventListener("keydown", quick);
  });
  const settings = () => open({ type: "settings" });
  return (
    <div
      key={language}
      lang={language}
      data-theme={
        prefs.theme === "dark" || ((!prefs.theme || prefs.theme === "auto") && night) ? "dark" : "light"
      }
      data-accent={prefs.accent}
      data-compact={prefs.compact || undefined}
      className={"summit s-shell" + (collapsed ? " folded" : "") + (drawer ? " drawer" : "")}
    >
      {drawer && (
        <button aria-label={uiText("Затвори менюто")} className="s-shade" onClick={() => slide(false)} />
      )}
      <aside className="s-rail">
        <div className="s-brandline">
          <a
            href="#home"
            className="s-brand"
            onClick={(e) => {
              e.preventDefault();
              go("home");
            }}
            aria-label="Summit"
          >
            <img src="/hub/peak.svg" alt="" width="36" height="34" />
            <span>Summit</span>
          </a>
          <ButtonIcon label={uiText("Затвори навигацията")} extra="s-mobile" click={() => slide(false)}>
            <X size={20} />
          </ButtonIcon>
        </div>
        <div className="s-rail-content">
          <nav className="s-nav" aria-label={uiText("Навигация")}>
            {[...general, ...ordered.map((o) => o.id)].map((k, index) => {
              const Icon = icons[k];
              return (
                <div key={k} className="x-nav-item">
                  {index === general.length && (
                    <div className="s-pin-head x-section">
                      <b>{uiText("Пространства")}</b>
                      <OrderButton ctx={ctx} scope="spaces" title={uiText("Пространства")} list={ordered} />
                    </div>
                  )}
                  <a
                    key={k}
                    href={"#" + k}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                        e.preventDefault();
                        go(k);
                      }
                    }}
                    aria-current={
                      page === k || (k === "engineering" && page === "projects") ? "page" : undefined
                    }
                    title={uiText(pageNames[k])}
                  >
                    <Icon size={20} />
                    <span>{uiText(pageNames[k])}</span>
                    {k === "tasks" && count > 0 && <small title={uiText("В ход")}>{count}</small>}
                  </a>
                </div>
              );
            })}
          </nav>
          <div className="s-pins">
            <div className="s-pin-head">
              <b>{uiText("Закачени")}</b>
              <OrderButton ctx={ctx} scope="pins" list={pinned} title={uiText("Закачени")} />
              <ButtonIcon label={uiText("Управлявай закачените връзки")} click={() => open({ type: "pins" })}>
                <Plus size={17} />
              </ButtonIcon>
            </div>
            {pinned.map((item) => (
              <button
                key={item.id}
                className={"s-pin" + (item.id === (study?.course.id ?? current?.id) ? " selected" : "")}
                onClick={() => visit(ctx, item)}
                title={item.name}
                aria-label={item.name}
              >
                <Sign item={item} />
                <span className="s-pin-title">
                  {item.name === "Алгоритми и структури от данни" ? uiText("Алгоритми") : item.name}
                </span>
              </button>
            ))}
            {!pinned.length && (
              <button className="s-link" onClick={() => open({ type: "pins" })}>
                {uiText("Закачи проект или пътека")}
              </button>
            )}
          </div>
        </div>
        <div className="s-bottom">
          <button className="s-config" title={uiText("Настройки")} aria-label={uiText("Настройки")} onClick={settings}>
            <Settings size={19} />
            <span>{uiText("Настройки")}</span>
          </button>
          <button className="s-user" title={uiText("Личен профил")} aria-label={uiText("Личен профил")} onClick={settings}>
            <span className="s-avatar">
              {prefs.name ? prefs.name.charAt(0).toUpperCase() : <UserRound size={18} />}
            </span>
            <span>
              <b>{prefs.name || uiText("Моят профил")}</b>
              <small>{uiText("Личен профил")}</small>
            </span>
            <Ellipsis size={18} />
          </button>
        </div>
      </aside>
      <div className="s-content" inert={drawer}>
        <header className="s-top">
          <div className="s-topline">
            <div className={"s-crumbs" + (lesson ? " study-crumbs" : "")}>
              <ButtonIcon
                extra="s-desktop"
                label={collapsed ? uiText("Разгъни менюто") : uiText("Свий менюто")}
                click={() => {
                  fold(!collapsed);
                  try {
                    localStorage.setItem("summit-folded", collapsed ? "0" : "1");
                  } catch {}
                }}
              >
                <PanelLeft size={20} />
              </ButtonIcon>
              <ButtonIcon extra="s-mobile" label={uiText("Отвори менюто")} click={() => slide(true)}>
                <MenuIcon size={22} />
              </ButtonIcon>
              {current && page !== "labs" && !lesson && (
                <>
                  <button className="s-desktop" onClick={() => go("home")}>
                    {uiText("Начало")}
                  </button>
                  <ChevronRight className="s-desktop" size={14} />
                </>
              )}
              {labPage ? (
                <button
                  type="button"
                  className="s-btn lb-back"
                  title={uiText("Назад към ") + labPage.label}
                  onClick={() => go("labs", labPage.back)}
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                  {uiText("Назад")}
                </button>
              ) : study && lesson ? (
                <nav className="study-trail" aria-label={uiText("Учебна тема")}>
                  <button type="button" className="s-desktop" onClick={() => go("learning")}>
                    {uiText("Learning")}
                  </button>
                  <ChevronRight className="s-desktop" size={14} aria-hidden="true" />
                  <button type="button" className="s-desktop" onClick={() => go("learning", study.course.id)}>
                    {study.course.name}
                  </button>
                  <ChevronRight className="s-desktop" size={14} aria-hidden="true" />
                  {study.note ? (
                    <>
                      <button type="button" className="s-desktop" onClick={() => go("learning", studyPath(study.course.id, lesson.id))}>
                        {lesson.name}
                      </button>
                      <ChevronRight className="s-desktop" size={14} aria-hidden="true" />
                      <b aria-current="page">{study.note.name}</b>
                    </>
                  ) : <b aria-current="page">{lesson.name}</b>}
                </nav>
              ) : current && page !== "labs" ? (
                <>
                  <button
                    onClick={() =>
                      current.kind === "card"
                        ? go(page, current.type)
                        : go(page === "projects" ? "engineering" : page)
                    }
                  >
                    {uiText(pageNames[page])}
                  </button>
                  <ChevronRight size={14} />
                  <b>{current.name}</b>
                </>
              ) : page === "home" ? (
                <>
                  <b className="s-desktop">{uiText("Начало")}</b>
                  <span className="s-mobile s-brand">
                    <img src="/hub/peak.svg" alt="" />
                    Summit
                  </span>
                </>
              ) : (
                <b>{uiText(pageNames[page])}</b>
              )}
            </div>
            <button
              className="s-global"
              onClick={() => open({ type: "search" })}
              aria-label={uiText("Търси навсякъде")}
            >
              <Search size={18} />
              <span>{uiText("Търси навсякъде…")}</span>
              <kbd>{mac ? "⌘ K" : "Ctrl K"}</kbd>
            </button>
            <div className="s-create">
              {saving && <CloudUpload size={19} aria-label={uiText("Запазване")} />}
              {page !== "labs" && (
                <Menu
                  label={uiText("Добави")}
                  className="s-btn accent"
                  button={
                    <>
                      <Plus size={19} />
                      <span>{uiText("Добави")}</span>
                      <ChevronDown size={16} />
                    </>
                  }
                >
                  {(close) => (
                    <>
                      <button
                        onClick={() => {
                          close();
                          ctx.addTask();
                        }}
                      >
                        <ListChecks />
                        {uiText("Задача")}
                      </button>
                      <button
                        onClick={() => {
                          close();
                          ctx.addProject();
                        }}
                      >
                        <FolderKanban />
                        {uiText("Проект")}
                      </button>
                      <button
                        onClick={() => {
                          close();
                          ctx.addApp();
                        }}
                      >
                        <LayoutGrid />
                        {uiText("Приложение")}
                      </button>
                      <button
                        onClick={() => {
                          close();
                          ctx.addCourse();
                        }}
                      >
                        <GraduationCap />
                        {uiText("Учебна пътека")}
                      </button>
                      <button
                        onClick={() => {
                          close();
                          add(ctx, "note");
                        }}
                      >
                        <NotebookPen />
                        {uiText("Бележка")}
                      </button>
                      <button
                        onClick={() => {
                          close();
                          add(ctx, "board");
                        }}
                      >
                        <LayoutDashboard />
                        {uiText("Табло")}
                      </button>
                    </>
                  )}
                </Menu>
              )}
              <label className="s-language" title={uiText("Език")}>
                <Globe2 size={18} aria-hidden="true" />
                <span aria-hidden="true">{language.toUpperCase()}</span>
                <ChevronDown size={14} aria-hidden="true" />
                <select
                  aria-label={uiText("Език")}
                  value={prefs.language || "bg"}
                  disabled={saving}
                  onChange={(event) => {
                    const next = event.target.value as Language;
                    if (languages.includes(next) && next !== (prefs.language || "bg"))
                      void api.store({ ...prefs, language: next });
                  }}
                >
                  {languages.map((option) => (
                    <option key={option} value={option} lang={option}>{languageNames[option]}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </header>
        <main className="s-page">
          {!modal && <Notice api={api} />}
          {page === "home" ? (
            <Home ctx={ctx} go={go} />
          ) : page === "apps" ? (
            <Apps ctx={ctx} />
          ) : project ? (
            <Projects key={project.id} detail={detail} ctx={ctx} project={project} />
          ) : page === "learning" ? (
            <Learning ctx={ctx} key={study?.course.id ?? "learning"} study={study} />
          ) : page === "boards" ? (
            <Boards ctx={ctx} detail={detail} />
          ) : page === "categories" ? (
            <Categories ctx={ctx} detail={detail} />
          ) : page !== "tasks" ? (
            <SpaceView
              ctx={ctx}
              key={page === "labs" ? "labs" : page + detail}
              page={page === "projects" ? "engineering" : page}
              detail={detail}
            />
          ) : (
            <Tasks
              key={detail}
              ctx={ctx}
              initialFilter={detail === "in-progress" ? "In progress" : "active"}
            />
          )}
        </main>
      </div>
      {modal &&
        (modal.type === "search" ? (
          <Finder ctx={ctx} go={go} />
        ) : modal.type === "favorites" || modal.type === "pins" ? (
          <PickList ctx={ctx} pins={modal.type === "pins"} />
        ) : modal.type === "planning" ? (
          <PlanEditor ctx={ctx} modal={modal} />
        ) : modal.type === "labNode" ? (
          <LabNodeEditor
            key={modal.entry.id}
            ctx={ctx}
            entry={modal.entry}
            pendingTopic={modal.pendingTopic}
          />
        ) : modal.type === "record" ? (
          <RecordEditor ctx={ctx} entry={modal.entry} confirmRemove={modal.confirmRemove} study={modal.study} />
        ) : modal.type === "connect" ? (
          <ConnectDialog ctx={ctx} id={modal.id} />
        ) : modal.type === "order" ? (
          <OrderDialog ctx={ctx} m={modal} />
        ) : modal.type === "widget" ? (
          <WidgetEditor ctx={ctx} board={modal.board} initial={modal.widget} />
        ) : (
          <Editor modal={modal} ctx={ctx} />
        ))}
      {api.notice && !modal && (
        <div className="s-toast" role="status">
          <CheckCircle2 size={18} />
          {uiText(api.notice)}
        </div>
      )}
    </div>
  );
}
