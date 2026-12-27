"use client";

import { Wordmark } from "@/client/ui/Wordmark";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  FolderKanban,
  Globe2,
  GraduationCap,
  LayoutGrid,
  ListChecks,
  Menu as MenuIcon,
  MoonStar,
  NotebookPen,
  PanelLeft,
  Plus,
  Search,
  Sun,
} from "lucide-react";
import type { Extra } from "@/shared/workspace/catalog";
import type { LabNode } from "@/shared/labs/labTree";
import type { labLocation } from "../labs/paths";
import { studyPath, type StudyLocation } from "../learning/lessons";
import { pageNames, type Page } from "./pages";
import { type Course, type Project } from "@/shared/workspace/model";
import { languageNames, languages, t as uiText, type Language } from "../i18n";
import { ButtonIcon } from "../ui/ButtonIcon";
import { Menu } from "../ui/Menu";
import type { Context } from "./context";
import { add } from "./navigation";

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
  openMenu,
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
  openMenu: () => void;
}) {
  const { api, go, open, prefs } = ctx;
  const { saving } = api;
  const themeLabel = dark ? uiText("Превключи към светла тема") : uiText("Превключи към тъмна тема");
  const lesson = study?.lesson;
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
          <ButtonIcon extra="s-mobile" label={uiText("Отвори менюто")} click={() => openMenu()}>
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
              <b>{current.name}</b>
            </>
          ) : page === "home" ? (
            <>
              <b className="s-desktop">{uiText("Начало")}</b>
              <span className="s-mobile s-brand">
                <img src="/favicon.svg" alt="" width="24" height="24" />
                <Wordmark />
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
                  {ctx.projects.some(p=>!p.archived) && (                  <button
                    onClick={() => {
                      close();
                      ctx.addTask();
                    }}
                  >
                    <ListChecks />
                    {uiText("Задача")}
                  </button>)}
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
                </>
              )}
            </Menu>
          )}
          <button
            type="button"
            className="s-theme-toggle"
            title={themeLabel}
            aria-label={themeLabel}
            disabled={saving}
            onClick={() => void api.store({ ...prefs, theme: dark ? "light" : "dark" }, "")}
          >
            <MoonStar size={20} aria-hidden="true" />
            <Sun size={21} aria-hidden="true" />
          </button>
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
  );
}
