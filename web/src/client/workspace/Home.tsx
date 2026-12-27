"use client";

import { readPreference, useBrowser } from "../useBrowser";
import { useState, useEffect, useMemo } from "react";
import { CalendarDays, FolderKanban, ClipboardCheck, Plus, ArrowDownUp, X } from "lucide-react";
import type { Context } from "./context";
import { type Page } from "./pages";
import { projectStats, homeBlocks, type HomeBlock } from "@/shared/workspace/model";
import { uiLocale, t as uiText } from "../i18n";
import { Focus } from "./Focus";
import { widget } from "@/shared/workspace/catalog";
import { useSort } from "../ui/ordering";
import { WidgetBody } from "../boards/Dashboard";
import { visit } from "./navigation";
import { Sign } from "../ui/Sign";
import { SectionHeading } from "../ui/SectionHeading";
import { OrderButton } from "../ui/ordering";
import { ButtonIcon } from "../ui/ButtonIcon";
import { AppCard } from "./AppCard";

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
  const { apps, projects, courses, open } = ctx;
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
      [...projects, ...courses, ...ctx.cards, ...ctx.labs.labs, ...ctx.labs.topics].filter(
        (x) => x.id === id,
      ),
    )
    .slice(0, 3);
  const fullRow = favorites.length > 0 && favorites.length % 6 === 0;
  const manageFavorites = () => open({ type: "favorites" });
  const names: Record<HomeBlock, string> = {
    hero: "Поздрав",
    focus: "На фокус",
    recent: "Продължи",
    tasks: "Задачи в ход",
    progress: "Учебен прогрес",
    agenda: "Предстоящи срокове",
    favorites: "Любими приложения",
  };
  const layout = ctx.prefs.homeLayout ?? homeBlocks.filter((k) => k !== "hero" || !ctx.prefs.hideHero);
  const [draft, setDraft] = useState<HomeBlock[] | null>(null);
  const sort = useSort(draft ?? layout, setDraft);
  function block(k: HomeBlock) {
    if (k === "hero") return <Hero ctx={ctx} go={go} />;
    if (k === "focus") return <Focus ctx={ctx} />;
    if (k === "recent")
      return (
        <>
          <h2>{uiText(names[k])}</h2>
          <div className="u-line">
            {last.map((x) => (
              <button key={x.id} className="s-btn" onClick={() => visit(ctx, x)}>
                <Sign item={x} />
                {x.name}
              </button>
            ))}
            {!last.length && (
              <p className="x-muted">{uiText("Тук ще се показват последно отворените записи.")}</p>
            )}
          </div>
        </>
      );
    if (k === "favorites")
      return (
        <section className="s-favorites">
          <SectionHeading
            title={uiText("Любими приложения")}
            label={uiText("Всички приложения")}
            action={() => go("apps")}
          >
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
      );
    const w = widget("home-" + k, k);
    if (k === "tasks") w.filter = "In progress";
    return (
      <>
        <h2>{uiText(names[k])}</h2>
        <WidgetBody w={w} ctx={ctx} patch={() => {}} />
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
                    { ...ctx.prefs, homeLayout: draft, hideHero: !draft.includes("hero") },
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
          <button className="s-link" onClick={() => setDraft([...layout])}>
            <ArrowDownUp size={16} />
            {uiText("Подреди началния екран")}
          </button>
        )}
      </div>
      {draft ? (
        <div className="s-panel u-stack">
          {draft.map((k, i) => (
            <div className="x-order" key={k} {...sort.row(i)}>
              {sort.grip(i)}
              <b>{uiText(names[k])}</b>
              {sort.controls(i, uiText(names[k]))}
              <button
                className="s-ib"
                title={uiText("Скрий") + " · " + uiText(names[k])}
                onClick={() => setDraft(draft.filter((v) => v !== k))}
              >
                <X size={16} />
              </button>
            </div>
          ))}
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
          {layout.map((k) => (
            <div key={k} className={"home-" + k + (k === "hero" ? "" : " s-panel")}>
              {block(k)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
