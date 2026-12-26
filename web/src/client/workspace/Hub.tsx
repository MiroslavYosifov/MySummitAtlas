"use client";
import { t as uiText, setUiLanguage, subscribeLanguage, currentLanguage } from "../i18n";

import { readPreference, useBrowser } from "../useBrowser";
import { useEffect, useState, useMemo, useSyncExternalStore } from "react";
import { buildLabs } from "@/shared/labs/labTree";
import { labLocation } from "../labs/paths";
import { studyLocation } from "../learning/lessons";
import { CheckCircle2 } from "lucide-react";
import { type Page, pageNames, menuPages } from "./pages";
import { type AppLink, type Workspace, type Project, type Course, type Preferences, simID, simProject, idFor } from "@/shared/workspace/model";
import type { Modal, Context } from "./context";
import { Notice } from "../ui/Notice";
import { Header } from "./Header";
import { ModalHost } from "./ModalHost";
import { Sidebar } from "./Sidebar";
import { useWorkspace } from "./useWorkspace";
import { Home } from "./Home";
import { Apps } from "./Apps";
import { Projects } from "../projects/Projects";
import { Learning } from "../learning/Learning";
import { Tasks } from "../projects/Tasks";

import { spaces, arrange, type Graph } from "@/shared/workspace/catalog";
import { add } from "./navigation";
import { SpaceView } from "./SpaceView";
import { Categories } from "./Categories";
import { Boards } from "../boards/Boards";
export default function Hub({ initial }: { initial: Workspace }) {
  const [page, setPage] = useState<Page>("home"),
    [detail, setDetail] = useState("");
  const [folded, fold] = useState<boolean>(),
    [drawer, slide] = useState(false);
  const [modal, show] = useState<Modal | null>(null);
  const browser = useBrowser();
  const mac = browser && /Mac|iPhone|iPad/.test(navigator.platform);
  const collapsed = folded ?? (browser && readPreference("summit-folded") === "1");
  const api = useWorkspace(initial, !!modal);
  const { data } = api;
  const entries = data.library.items;

  const { prefs, cards, labs } = useMemo(() => {
    const prefs = entries.find((e): e is Preferences => e.kind === "profile")!;
    const cards = arrange(entries.filter((entry) => entry.kind === "card"), prefs.order?.cards);
    return { prefs, cards, labs: buildLabs(entries, cards) };
  }, [entries]);
  const language = useSyncExternalStore(subscribeLanguage, currentLanguage, currentLanguage);
  useEffect(() => {
    const next = prefs.language || "bg";
    setUiLanguage(next);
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
      <Sidebar
        ctx={ctx}
        page={page}
        currentId={study?.course.id ?? current?.id}
        ordered={ordered}
        pinned={pinned}
        close={() => slide(false)}
      />
      <div className="s-content" inert={drawer}>
        <Header
          ctx={ctx}
          page={page}
          current={current}
          labPage={labPage}
          study={study}
          language={language}
          mac={mac}
          collapsed={collapsed}
          toggleCollapsed={() => {
            fold(!collapsed);
            try {
              localStorage.setItem("summit-folded", collapsed ? "0" : "1");
            } catch {}
          }}
          openMenu={() => slide(true)}
        />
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
      {modal && <ModalHost ctx={ctx} modal={modal} />}
      {api.notice && !modal && (
        <div className="s-toast" role="status">
          <CheckCircle2 size={18} />
          {uiText(api.notice)}
        </div>
      )}
    </div>
  );
}
