"use client";

import { Ellipsis, Plus, Settings, UserRound, X } from "lucide-react";
import type { Space } from "@/domain/workspace/catalog";
import { pageNames, type Page } from "@/domain/workspace/model";
import { t as uiText } from "@/i18n";
import { ButtonIcon } from "../shared/ButtonIcon";
import { OrderButton } from "../shared/ordering";
import { Sign } from "../shared/Sign";
import type { Context } from "./context";
import { visit } from "./navigation";
import { pageIcons } from "./pages";

const generalPages: Page[] = ["home", "apps", "boards"];

export function Sidebar({
  ctx,
  page,
  currentId,
  ordered,
  pinned,
  close,
}: {
  ctx: Context;
  page: Page;
  currentId?: string;
  ordered: { id: Space; name: string }[];
  pinned: (Context["projects"] | Context["courses"] | Context["boards"] | Context["cards"])[number][];
  close: () => void;
}) {
  const { go, open, prefs } = ctx;
  const count = ctx.tasks.filter((t) => t.status === "In progress").length;
  const settings = () => open({ type: "settings" });
  return (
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
        <ButtonIcon label={uiText("Затвори навигацията")} extra="s-mobile" click={() => close()}>
          <X size={20} />
        </ButtonIcon>
      </div>
      <div className="s-rail-content">
        <nav className="s-nav" aria-label={uiText("Навигация")}>
          {[...generalPages, ...ordered.map((o) => o.id)].map((k, index) => {
            const Icon = pageIcons[k];
            return (
              <div key={k} className="x-nav-item">
                {index === generalPages.length && (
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
              className={"s-pin" + (item.id === currentId ? " selected" : "")}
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
  );
}
