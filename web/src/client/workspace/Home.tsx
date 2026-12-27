"use client";

import { useState, useEffect } from "react";
import { CalendarDays, FolderKanban, ClipboardCheck, Plus, ArrowDownUp, Pin, X } from "lucide-react";
import type { Context } from "./context";
import { type Page } from "./pages";
import { projectStats, homeBlocks, homeLayoutFor, type HomeBlock } from "@/shared/workspace/model";
import { uiLocale, t as uiText } from "../i18n";
import { Agenda, deadlines } from "./Agenda";
import { LabSpotlight } from "./LabSpotlight";
import { MountainScene } from "./MountainScene";
import { Focus, selectedFocus } from "./Focus";
import { widget } from "@/shared/workspace/catalog";
import { useSort } from "../ui/ordering";
import { WidgetBody } from "../boards/Dashboard";
import { Sign } from "../ui/Sign";
import { SectionHeading } from "../ui/SectionHeading";
import { OrderButton } from "../ui/ordering";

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
      <MountainScene />
      <div className="s-date">
        <CalendarDays size={16} />
        {today}
      </div>
      <h1>
        {uiText("Здравей")}
        {ctx.prefs.name ? ", " + ctx.prefs.name : ""}!
      </h1>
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
  const { apps, open } = ctx;
  const favorites = apps.filter((a) => a.star);
  const manageFavorites = () => open({ type: "favorites" });
  const names: Record<HomeBlock, string> = {
    hero: "Поздрав",
    labs: "Лабове",
    focus: "На фокус",
    tasks: "Задачи в ход",
    progress: "Учебен прогрес",
    agenda: "Предстоящи срокове",
    favorites: "Любими приложения",
  };
  const layout = homeLayoutFor(ctx.prefs);
  const [draft, setDraft] = useState<HomeBlock[] | null>(null);
  const enabled = draft ?? layout;
  const pinned = enabled.includes("agenda");
  const sortable = enabled.filter((k) => k !== "agenda");
  const ordered: HomeBlock[] = pinned ? ["agenda", ...sortable] : sortable;
  const sort = useSort(sortable, (next) => setDraft(pinned ? ["agenda", ...next] : next));
  const upcoming = pinned && !draft ? deadlines(ctx) : [];
  const active = !draft && enabled.includes("focus") ? selectedFocus(ctx) : [];
  function block(k: HomeBlock) {
    if (k === "hero") return <Hero ctx={ctx} go={go} />;
    if (k === "labs") return <LabSpotlight ctx={ctx} />;
    if (k === "focus") return <Focus ctx={ctx} active={active} />;
    if (k === "favorites")
      return (
        <section className="s-favorites">
          <SectionHeading
            title={uiText("Любими приложения")}
            label={uiText("Всички приложения")}
            action={() => go("apps")}
          >
            <OrderButton ctx={ctx} scope="apps" list={favorites} title={uiText("Приложения")} />
          </SectionHeading>
          <div className="home-app-icons">
            {favorites.map((app) => (
              <a
                key={app.id}
                href={app.url}
                target={ctx.prefs.external ? "_blank" : "_self"}
                rel="noreferrer"
                title={app.name}
                aria-label={uiText("Отвори ") + app.name}
                onContextMenu={(e) => {
                  e.preventDefault();
                  open({ type: "app", entry: app });
                }}
              >
                <Sign item={app} />
              </a>
            ))}
            <button
              type="button"
              onClick={manageFavorites}
              title={uiText("Управлявай любимите приложения")}
              aria-label={uiText("Управлявай любимите приложения")}
            >
              <Plus size={20} />
            </button>
          </div>
        </section>
      );
    const w = widget("home-" + k, k);
    if (k === "tasks") w.filter = "In progress";
    return (
      <>
        <h2>{uiText(names[k])}</h2>
        {k === "agenda" ? (
          <Agenda ctx={ctx} items={upcoming} />
        ) : (
          <WidgetBody w={w} ctx={ctx} patch={() => {}} previewLimit={3} />
        )}
      </>
    );
  }
  return (
    <div className="home-layout">
      <div className="u-line home-layout-actions">
        {draft ? (
          <>
            <button className="s-link" disabled={ctx.api.saving} onClick={() => setDraft([...homeBlocks])}>
              {uiText("По подразбиране")}
            </button>
            <button className="s-btn" disabled={ctx.api.saving} onClick={() => setDraft(null)}>
              {uiText("Отказ")}
            </button>
            <button
              className="s-btn accent"
              disabled={ctx.api.saving}
              onClick={async () => {
                if (
                  await ctx.api.store(
                    { ...ctx.prefs, homeLayout: ordered, hideHero: !draft.includes("hero"), hideLabs: !draft.includes("labs") },
                    "",
                  )
                )
                  setDraft(null);
              }}
            >
              {uiText("Готово")}
            </button>
          </>
        ) : (
          <>
            {enabled.includes("focus") && !active.length && (
              <button className="s-link" onClick={() => open({ type: "focus" })}>
                <Plus size={16} />
                {uiText("Сложи на фокус")}
              </button>
            )}
            <button className="s-link" onClick={() => setDraft([...layout])}>
              <ArrowDownUp size={16} />
              {uiText("Подреди началния екран")}
            </button>
          </>
        )}
      </div>
      {draft ? (
        <div className="s-panel u-stack">
          {ordered.map((k, index) => {
            const i = pinned ? index - 1 : index;
            return (
              <div className="x-order" key={k} {...(k === "agenda" ? {} : sort.row(i))}>
                {k === "agenda" ? <Pin size={16} aria-label={uiText("Закачено")} /> : sort.grip(i)}
                <b>{uiText(names[k])}</b>
                {k !== "agenda" && sort.controls(i, uiText(names[k]))}
                <button
                  className="s-ib"
                  title={uiText("Скрий") + " · " + uiText(names[k])}
                  onClick={() => setDraft(draft.filter((v) => v !== k))}
                >
                  <X size={16} />
                </button>
              </div>
            );
          })}
          <div className="u-line">
            {homeBlocks
              .filter((k) => !draft.includes(k))
              .map((k) => (
                <button className="s-btn" key={k} onClick={() => setDraft([...draft, k])}>
                  <Plus size={15} />
                  {uiText(names[k])}
                </button>
              ))}
          </div>
        </div>
      ) : (
        <div className="home-blocks">
          {ordered.filter((k) => (k !== "agenda" || upcoming.length > 0) && (k !== "focus" || active.length > 0)).map((k) => (
            <div key={k} className={"home-" + k + (k === "hero" ? "" : " s-panel")}>
              {block(k)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
