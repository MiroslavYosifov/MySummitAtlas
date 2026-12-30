"use client";

import { Fragment, useState } from "react";
import { CirclePlay, Plus, ArrowDownUp, Pin, SlidersHorizontal, X } from "lucide-react";
import { Menu } from "../ui/Menu";
import type { Context } from "../core/context";
import { type Page } from "../core/pages";
import { homeBlocks, homeLayoutFor, type HomeBlock } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { Agenda, deadlines } from "../core/Agenda";
import { LabSpotlight } from "./LabSpotlight";
import { AtlasHero } from "./AtlasHero";
import { Expedition, firstExpedition } from "./Expedition";
import { Focus } from "./Focus";
import { selectedFocus } from "../core/focus";
import { useSort } from "../core/ordering";
import { HomeTasks } from "./HomeTasks";
import { Sign } from "../ui/Sign";
import { SectionHeading } from "../ui/SectionHeading";
import { OrderButton } from "../core/ordering";

export function Home({ ctx, go }: { ctx: Context; go: (p: Page, id?: string) => void }) {
  const { apps, open } = ctx;
  const favorites = apps.filter((a) => a.star);
  const manageFavorites = () => open({ type: "favorites" });
  const names: Record<HomeBlock, string> = {
    hero: "Карта на обучението",
    labs: "Лабове",
    focus: "На фокус",
    tasks: "Задачи в ход",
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
  const expedition = draft ? undefined : firstExpedition(ctx);
  const upcoming = pinned && !draft ? deadlines(ctx) : [];
  const active = draft ? [] : selectedFocus(ctx);
  const customize = (
    <div className="home-customize">
      <Menu label={uiText("Настройки на началния екран")} button={<SlidersHorizontal size={17} />}>
        {(close) => (
          <button
            onClick={() => {
              close();
              setDraft([...layout]);
              window.scrollTo(0, 0);
            }}
          >
            <ArrowDownUp size={16} />
            {uiText("Подреди началния екран")}
          </button>
        )}
      </Menu>
    </div>
  );
  function block(k: HomeBlock) {
    if (k === "hero") return <AtlasHero ctx={ctx} />;
    if (k === "labs") return <LabSpotlight ctx={ctx} />;
    if (k === "tasks") return <HomeTasks ctx={ctx} />;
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
    return (
      <>
        <h2>{uiText(names[k])}</h2>
        <Agenda ctx={ctx} items={upcoming} />
      </>
    );
  }
  return (
    <div className="home-layout">
      {/* On a wide screen the same button is in the header. */}
      {!draft && (
        <button type="button" className="s-btn s-mobile home-tutorial" onClick={() => open({ type: "film" })}>
          <CirclePlay size={24} aria-hidden="true" />
          {uiText("Туториал")}
        </button>
      )}
      {draft && (
        <div className="u-line home-layout-actions">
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
                  {
                    ...ctx.prefs,
                    homeLayout: ordered,
                    hideHero: !draft.includes("hero"),
                    hideLabs: !draft.includes("labs"),
                  },
                  "",
                )
              )
                setDraft(null);
            }}
          >
            {uiText("Готово")}
          </button>
        </div>
      )}
      {draft ? (
        <div className="s-panel u-stack">
          {ordered.map((k, index) => {
            const i = pinned ? index - 1 : index;
            return (
              <div className="x-order" key={k} {...(k === "agenda" ? {} : sort.row(i))}>
                {k === "agenda" ? <Pin size={16} aria-label={uiText("Закачено")} /> : sort.grip(i)}
                <b>{uiText(names[k])}</b>
                {k !== "agenda" && sort.controls(i, uiText(names[k]))}
                {k !== "focus" && (
                  <button
                    className="s-ib"
                    title={uiText("Скрий") + " · " + uiText(names[k])}
                    onClick={() => setDraft(draft.filter((v) => v !== k))}
                  >
                    <X size={16} />
                  </button>
                )}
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
          {ordered
            .filter((k) => k !== "agenda" || upcoming.length > 0)
            .filter((k) => !expedition || ["agenda", "hero", "labs"].includes(k))
            .map((k) => (
              <Fragment key={k}>
                {k === "labs" && expedition && (
                  <div className="home-expedition s-panel">
                    <Expedition ctx={ctx} course={expedition} />
                  </div>
                )}
                <div className={"home-" + k + (k === "hero" || k === "favorites" ? "" : " s-panel")}>
                  {block(k)}
                  {k === "hero" && customize}
                </div>
              </Fragment>
            ))}
          {!enabled.includes("hero") && customize}
        </div>
      )}
    </div>
  );
}
