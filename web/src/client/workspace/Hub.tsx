"use client";
import { t as uiText } from "../i18n";

import { useBrowser } from "../useBrowser";
import { lazy, Suspense, useMemo, useState } from "react";
import { buildLabs } from "@/shared/labs/labTree";
import { labLocation } from "../core/labPaths";
import {effectiveGraph} from "../core/relations";
import { studyLocation } from "@/shared/domain/lessons";
import { CheckCircle2 } from "lucide-react";
import { pageNames } from "../core/pages";
import { type AppLink, type Workspace, type Project, type Course, type Preferences, simProject } from "@/shared/workspace/model";
import type { Modal, Context } from "../core/context";
import { withPrefill } from "../core/tutorial";
import { Notice } from "../ui/Notice";
import { Header } from "./Header";
import { ModalHost } from "./ModalHost";
import { Sidebar, MobileNav } from "./Sidebar";
import { useWorkspace } from "../core/useWorkspace";
import { Home } from "./Home";
import { Apps } from "./Apps";
import { Projects } from "../projects/Projects";
import { Learning } from "../learning/Learning";
import { Tasks } from "../projects/Tasks";

import { visibleSpaces, arrange, type Graph } from "@/shared/workspace/catalog";
import { add } from "../core/navigation";
import { SpaceView } from "./SpaceView";
import { Categories } from "./Categories";
import { Boards } from "../boards/Boards";
import { useAppearance } from "./useAppearance";
import { useMenu } from "./useMenu";
import { useRoute } from "./useRoute";
import { useShortcuts } from "./useShortcuts";
import { newApp, newCourse, newProject, newTask } from "./newRecords";

const Tutorial = lazy(() => import("../tutorial/Tutorial"));

export default function Hub({ initial }: { initial: Workspace }) {
  const [modal, show] = useState<Modal | null>(null);
  const menu = useMenu();
  const { page, detail, go } = useRoute(() => {
    menu.closeMenu();
    show(null);
  });
  const browser = useBrowser();
  const mac = browser && /Mac|iPhone|iPad/.test(navigator.platform);
  const api = useWorkspace(initial, !!modal);
  const { data } = api;
  const entries = data.library.items;

  const { prefs, cards, labs } = useMemo(() => {
    const prefs = entries.find((e): e is Preferences => e.kind === "profile")!;
    const cards = arrange(entries.filter((entry) => entry.kind === "card"), prefs.order?.cards);
    return { prefs, cards, labs: buildLabs(entries, cards) };
  }, [entries]);
  const { language, theme } = useAppearance(prefs);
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
  const folders = entries.filter((e) => e.kind === "folder");
  const boards = arrange(
    entries.filter((e) => e.kind === "board"),
    order.boards,
  );
  const graph = entries.find((e): e is Graph => e.kind === "graph")!;
  const ordered = arrange(
    visibleSpaces.map((id) => ({ id, name: uiText(pageNames[id]) })),
    order.spaces,
  );
  const projects = arrange(
    [
      ...(data.snapshot.revision > 0 ? [simProject(data.snapshot, prefs.simPin)] : []),
      ...entries.filter((e): e is Project => e.kind === "project"),
    ],
    order.projects,
  );
  const project =
    page === "projects" || page === "engineering"
      ? projects.find((p) => p.id === detail.split("~")[0])
      : undefined;
  const study = page === "learning" ? studyLocation(courses, cards, detail,effectiveGraph({courses,cards,labs,graph,projects})) : undefined;
  const tasks = projects
    .filter((p) => !p.archived || p === project)
    .flatMap((p) => p.todos.map((t) => ({ ...t, project: p.id })));
  const pinned = arrange(
    [...projects.filter((p) => !p.archived), ...courses, ...labs.topics, ...cards].filter((p) => p.pin),
    order.pins,
  );
  const open = (wanted: Modal | null) => {
    const m = wanted && withPrefill(wanted);
    menu.closeMenu();
    const entry = m?.type === "record" ? m.entry : undefined;
    if (m?.type === "record" && entry?.kind === "card" && entry.type === "note" &&
        study?.lesson && !m.study && !entry.lessonRef && !cards.some(c => c.id === entry.id)) {
      const courseId = study.course.id, lessonId = study.lesson.id;
      show({ ...m, entry: { ...entry, lessonRef: courseId + ":" + lessonId }, study: { courseId, lessonId } });
      return;
    }
    show(m);
  };
  const ctx: Context = {
    labs,
    go,
    cards,
    categories,
    folders,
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
    addTask: (pid = project && !project.archived ? project.id : projects.find(p=>!p.archived)?.id, fields = {}) =>
      !pid ? ctx.addProject() : open({ type: "task", entry: newTask(pid, fields) }),
    addProject: () => open({ type: "project", entry: newProject() }),
    addApp: () => open({ type: "app", entry: newApp() }),
    addCourse: () => open({ type: "course", entry: newCourse() }),
  };
  useShortcuts({
    closeMenu: menu.closeMenu,
    search: () => {
      menu.closeMenu();
      show({ type: "search" });
    },
    addTask: () => ctx.addTask(),
    addNote: () => add(ctx, "note"),
    busy: !!modal,
  });
  const labPage = page === "labs" && detail ? labLocation(labs, detail) : undefined;
  const current =
    project ||
    study?.note ||
    study?.course ||
    labPage?.current ||
    [...boards, ...cards, ...categories].find((e) => e.id === detail);
  return (
    <div
      key={language}
      lang={language}
      data-theme={theme}
      data-accent={prefs.accent}
      data-compact={prefs.compact === false ? undefined : true}
      className={"summit s-shell" + (menu.collapsed ? " folded" : "") + (menu.drawer ? " drawer" : "")}
    >
      {menu.drawer && (
        <button aria-label={uiText("Затвори менюто")} className="s-shade" onClick={menu.closeMenu} />
      )}
      <Sidebar
        ctx={ctx}
        page={page}
        currentId={study?.course.id ?? (current?.kind === "card" && page === "labs" ? labs.topicOf(current)?.id : current?.id)}
        ordered={ordered}
        pinned={pinned}
        close={menu.closeMenu}
      />
      <div className="s-content" inert={menu.drawer}>
        <Header
          ctx={ctx}
          page={page}
          current={current}
          labPage={labPage}
          study={study}
          language={language}
          dark={theme === "dark"}
          mac={mac}
          collapsed={menu.collapsed}
          toggleCollapsed={menu.toggleCollapsed}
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
              key={page === "labs" || (page === "knowledge" && !ctx.cards.some((c) => c.id === detail)) ? page : page + detail}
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
        <MobileNav ctx={ctx} page={page} drawer={menu.drawer} openMenu={menu.openMenu} />
      </div>
      {modal && <ModalHost ctx={ctx} modal={modal} />}
      {(prefs.tutorial?.status === "new" || prefs.tutorial?.status === "active") && (
        <Suspense>
          <Tutorial ctx={ctx} page={page} detail={detail} modal={modal} />
        </Suspense>
      )}
      {api.notice && !modal && (
        <div className="s-toast" role="status">
          <CheckCircle2 size={18} />
          {uiText(api.notice)}
        </div>
      )}
    </div>
  );
}
