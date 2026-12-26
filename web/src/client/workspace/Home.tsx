"use client";

import { readPreference, useBrowser } from "../useBrowser";
import { useState, useEffect, useMemo } from "react";
import { CalendarDays, FolderKanban, ClipboardCheck, Plus, GraduationCap } from "lucide-react";
import type { Context } from "./context";
import { type Page } from "./pages";
import { projectStats, simID } from "@/shared/workspace/model";
import { uiLocale, t as uiText } from "../i18n";
import { Jump } from "./Jump";
import { visit } from "./navigation";
import { Sign } from "../ui/Sign";
import { SectionHeading } from "../ui/SectionHeading";
import { OrderButton } from "../ui/ordering";
import { ButtonIcon } from "../ui/ButtonIcon";
import { AppCard } from "./AppCard";
import { ProjectTop } from "../projects/ProjectTop";
import { TaskRow } from "../projects/TaskRow";
import { Empty } from "../ui/Empty";
import { CourseRow } from "../learning/CourseRow";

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
  const browser = useBrowser();
  const account = ctx.api.data.account;
  const recent = useMemo<string[]>(() => {
    if (!browser) return [];
    try {
      const ids = JSON.parse(readPreference("summit-recent-" + account) || "[]");
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  }, [account, browser]);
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
