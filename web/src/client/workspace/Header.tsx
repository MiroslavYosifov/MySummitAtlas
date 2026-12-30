"use client";

import { Wordmark } from "@/client/ui/Wordmark";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  CirclePlay,
  CloudUpload,
  FlaskConical,
  MoonStar,
  NotebookPen,
  PanelLeft,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import type { Extra } from "@/shared/workspace/catalog";
import { looseLab, newTopic, type LabNode } from "@/shared/labs/labTree";
import type { labLocation } from "../core/labPaths";
import { studyPath, type StudyLocation } from "@/shared/domain/lessons";
import { pageNames, type Page } from "../core/pages";
import { type Course, type Project } from "@/shared/workspace/model";
import { AppearanceOptions } from "../ui/Appearance";
import { t as uiText, type Language } from "../i18n";
import { ButtonIcon } from "../ui/ButtonIcon";
import { Menu } from "../ui/Menu";
import type { Context } from "../core/context";
import { add } from "../core/navigation";

export function Header({
  ctx,
  page,
  current,
  labPage,
  study,
  language,
  dark,
  mac,
  collapsed,
  toggleCollapsed,
}: {
  ctx: Context;
  page: Page;
  current?: Project | Course | Extra | LabNode;
  labPage?: ReturnType<typeof labLocation>;
  study?: StudyLocation;
  language: Language;
  dark: boolean;
  mac: boolean;
  collapsed: boolean;
  toggleCollapsed: () => void;
}) {
  const { api, go, open, prefs } = ctx;
  const { saving } = api;
  const lesson = study?.lesson;
  const folder = current?.kind === "card" && ctx.folders.find((f) => f.id === current.folder);
  return (
    <header className="s-top">
      <div className="s-topline">
        <div className={"s-crumbs" + (lesson ? " study-crumbs" : "")}>
          <ButtonIcon
            extra="s-desktop"
            label={collapsed ? uiText("Разгъни менюто") : uiText("Свий менюто")}
            click={toggleCollapsed}
          >
            <PanelLeft size={20} />
          </ButtonIcon>
          <button type="button" className={"s-mobile mobile-logo" + (page === "home" ? " s-brand" : "")} aria-label="MySummitAtlas" onClick={() => go("home")}>
            <span aria-hidden="true" className="mobile-mark" />
            {page === "home" && <Wordmark />}
          </button>
          {current && page !== "labs" && !lesson && (
            <>
              <button className="s-desktop" onClick={() => go("home")}>
                {uiText("Начало")}
              </button>
              <ChevronRight className="s-desktop" size={14} />
            </>
          )}
          {labPage?.current?.kind === "lab" ? (
            <button
              type="button"
              className="s-btn lb-back"
              aria-label={uiText("Назад")}
              title={uiText("Назад към папките")}
              onClick={() => go("labs", "folders")}
            >
              <ArrowLeft size={18} aria-hidden="true" />
              <span>{uiText("Назад")}</span>
            </button>
          ) : study && lesson ? (
            <nav className="study-trail" aria-label={uiText("Учебна тема")}>
              <button type="button" className="s-desktop" onClick={() => go("learning")}>
                {uiText("Обучение")}
              </button>
              <ChevronRight className="s-desktop" size={14} aria-hidden="true" />
              <button type="button" className="s-desktop" title={study.course.name} onClick={() => go("learning", study.course.id)}>
                {study.course.name}
              </button>
              <ChevronRight className="s-desktop" size={14} aria-hidden="true" />
              {study.note ? (
                <>
                  <button type="button" className="s-desktop" title={lesson.name} onClick={() => go("learning", studyPath(study.course.id, lesson.id))}>
                    {lesson.name}
                  </button>
                  <ChevronRight className="s-desktop" size={14} aria-hidden="true" />
                  <b aria-current="page" title={study.note.name}>{study.note.name}</b>
                </>
              ) : <b aria-current="page" title={lesson.name}>{lesson.name}</b>}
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
              {folder && (
                <>
                  <button type="button" className="s-desktop" onClick={() => go("knowledge", "all~" + folder.id)}>
                    {folder.name}
                  </button>
                  <ChevronRight className="s-desktop" size={14} />
                </>
              )}
              <b>{current.name}</b>
            </>
          ) : page === "home" ? (
            <>
              <b className="s-desktop">{uiText("Начало")}</b>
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
          <button type="button" className="s-btn accent quick-create s-desktop" title={uiText("Туториал")} aria-label={uiText("Туториал")} onClick={() => open({ type: "film" })}>
            <CirclePlay className="header-tutorial-icon" size={18} aria-hidden="true" />
            <span>{uiText("Туториал")}</span>
          </button>
          <div className="note-split" role="group" aria-label={uiText("Бележки")}>
            <button
              type="button"
              className="s-btn accent quick-create"
              aria-label={uiText("Бележки")}
              title={uiText("Бележки")}
              onClick={() => go("knowledge", "note")}
            >
              <NotebookPen className="header-note-icon" size={18} aria-hidden="true" />
              <span>{uiText("Бележки")}</span>
            </button>
            <button
              type="button"
              className="s-btn accent quick-create"
              aria-label={uiText("Нова бележка")}
              title={uiText("Нова бележка") + " · Alt+N"}
              aria-keyshortcuts="Alt+N"
              onClick={() => add(ctx, "note")}
            >
              <Plus className="header-note-icon" size={18} aria-hidden="true" />
            </button>
          </div>
          {/* The lab library has its own button, which files into the open folder. */}
          {(page !== "labs" || (labPage?.current && labPage.current.kind !== "lab")) && (
            <button
              type="button"
              className="s-btn accent quick-create"
              aria-label={uiText("Нов лаб")}
              title={uiText("Нов лаб")}
              onClick={() => open({ type: "labNode", entry: newTopic(looseLab) })}
            >
              <FlaskConical className="header-lab-icon" size={18} aria-hidden="true" />
              <span>{uiText("Нов лаб")}</span>
            </button>
          )}
          <Menu
            className="appearance-trigger"
            label={uiText("Тема и език")}
            button={<>
              {dark ? <MoonStar size={17} /> : <Sun size={17} />}
              {language.toUpperCase()}
              <ChevronDown size={14} />
            </>}
          >
            {() => (
              <AppearanceOptions
                value={prefs}
                disabled={saving}
                change={(patch) => {
                  if ((patch.theme && patch.theme !== (prefs.theme ?? "auto")) ||
                      (patch.language && patch.language !== language))
                    void api.store({ ...prefs, ...patch }, "");
                }}
              />
            )}
          </Menu>
        </div>
      </div>
    </header>
  );
}
