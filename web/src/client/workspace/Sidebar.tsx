"use client";

import { Wordmark } from "@/client/ui/Wordmark";
import { CirclePlay, Ellipsis, Menu, Plus, Settings, UserRound, X } from "lucide-react";
import type { Space } from "@/shared/workspace/catalog";
import { pageNames, type Page, pageIcons } from "../core/pages";
import { t as uiText } from "../i18n";
import { ButtonIcon } from "../ui/ButtonIcon";
import { OrderButton } from "../core/ordering";
import { Sign } from "../ui/Sign";
import { Contours } from "../ui/Contours";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { projectStats } from "@/shared/workspace/model";
import type { Context } from "../core/context";
import { visit } from "../core/navigation";
import type { Topic } from "@/shared/labs/labTree";

const generalPages: (keyof typeof pageIcons)[] = ["home"];
const mobilePages = ["home", "learning", "labs", "knowledge", "engineering"] as const;

export function MobileNav({
  ctx,
  page,
  drawer,
  openMenu,
}: {
  ctx: Context;
  page: Page;
  drawer: boolean;
  openMenu: () => void;
}) {
  const active = page === "projects" ? "engineering" : page;
  return (
    <nav className="mobile-nav" aria-label={uiText("Навигация")}>
      {mobilePages.map((key) => {
        const Icon = pageIcons[key];
        const label = uiText(key === "knowledge" ? "Ресурси" : pageNames[key]);
        return (
          <a
            key={key}
            data-tutorial-id={"nav-" + key}
            aria-label={label}
            title={label}
            href={"#" + key}
            aria-current={active === key ? "page" : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              ctx.go(key);
            }}
          >
            {key === "learning" ? (
              <span className="nav-contour">
                <Contours total={2} variant={1} dot />
              </span>
            ) : (
              <Icon size={21} aria-hidden="true" />
            )}
            {label}
          </a>
        );
      })}
      <button
        type="button"
        aria-controls="workspace-sidebar"
        aria-expanded={drawer}
        title={uiText("Отвори менюто")}
        onClick={openMenu}
      >
        <Menu size={21} aria-hidden="true" />
        {uiText("Още")}
      </button>
    </nav>
  );
}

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
  pinned: (Context["projects"] | Context["courses"] | Context["boards"] | Context["cards"] | Topic[])[number][];
  close: () => void;
}) {
  const { go, open, prefs } = ctx;
  const count = ctx.tasks.filter((t) => t.status === "In progress").length;
  const settings = () => open({ type: "settings" });
  return (
    <aside id="workspace-sidebar" className="s-rail">
      <div className="s-brandline">
        <a
          href="#home"
          className="s-brand"
          onClick={(e) => {
            e.preventDefault();
            go("home");
          }}
          aria-label="MySummitAtlas"
        >
          <img src="/favicon.svg" alt="" width="32" height="32" />
          <Wordmark />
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
                  data-tutorial-id={"nav-" + k}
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
                  {k === "learning" ? (
                    <span className="nav-contour">
                      <Contours total={2} variant={1} dot />
                    </span>
                  ) : (
                    <Icon size={20} />
                  )}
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
          <div className="s-pin-list">
            {pinned.map((item) => (
              <button
                key={item.id}
                className={"s-pin" + (item.id === currentId ? " selected" : "")}
                onClick={() => visit(ctx, item)}
                title={item.name}
                aria-label={item.name}
              >
                {item.kind === "course" || item.kind === "project" ? (
                  <span className={"pin-contour " + item.tone}>
                    <Contours total={3} variant={1} />
                  </span>
                ) : (
                  <Sign item={item} />
                )}
                <span className="s-pin-title">{item.name}</span>
                {(item.kind === "course" || item.kind === "project") && (
                  <em className="pin-percent">
                    {item.kind === "course"
                      ? lessonTree(item.lessons).stats.percent
                      : projectStats(item.todos).percent}
                    %
                  </em>
                )}
              </button>
            ))}
            {!pinned.length && (
              <button className="s-link" onClick={() => open({ type: "pins" })}>
                {uiText("Закачи проект или пътека")}
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="s-bottom">
        <button
          type="button"
          className="s-config"
          title={uiText("Туториал")}
          aria-label={uiText("Туториал")}
          onClick={() => open({ type: "film" })}
        >
          <CirclePlay size={19} />
          <span>{uiText("Туториал")}</span>
        </button>
        <button
          className="s-config"
          title={uiText("Настройки")}
          aria-label={uiText("Настройки")}
          onClick={settings}
        >
          <Settings size={19} />
          <span>{uiText("Настройки")}</span>
        </button>
        <button
          className="s-user"
          title={uiText("Личен профил")}
          aria-label={uiText("Личен профил")}
          onClick={settings}
        >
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
