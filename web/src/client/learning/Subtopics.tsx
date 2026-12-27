"use client";

import { ChevronLeft, ChevronRight, Ellipsis, FolderInput, Plus, X } from "lucide-react";
import { useState } from "react";
import { lessonTree, toggleLesson, type LessonTree } from "@/shared/workspace/lessonTree";
import { idFor, type Course, type Lesson } from "@/shared/workspace/model";
import type { Context } from "../workspace/context";
import { t } from "../i18n";
import { Menu } from "../ui/Menu";
import { FocusAction } from "../workspace/Focus";
import { keyFor, studyPath } from "./lessons";

type Props = { ctx: Context; course: Course; lesson: Lesson; tree: LessonTree };

export function TopicHeading({ ctx, course, lesson, tree }: Props) {
  const [moving, setMoving] = useState(false);
  const [destination, setDestination] = useState(lesson.parentId ?? "");
  const parents = tree.ancestors(lesson);
  const position = tree.ordered.findIndex((item) => item.id === lesson.id);
  const previous = tree.ordered[position - 1];
  const next = tree.ordered[position + 1];
  return (
    <div className="study-heading">
      {parents.length > 0 && (
        <nav className="study-parents" aria-label={t("Път до темата")}>
          {parents.map((parent) => (
            <button
              type="button"
              className="s-link"
              key={parent.id}
              onClick={() => ctx.go("learning", studyPath(course.id, parent.id))}
            >
              {parent.name}
              <ChevronRight size={14} />
            </button>
          ))}
        </nav>
      )}
      <div className="study-heading-row">
        <h1>{lesson.name}</h1>
        <div className="study-navigation">
          <button
            type="button"
            className="s-btn"
            disabled={!previous}
            aria-label={t("Предишна тема")}
            title={previous?.name || t("Предишна тема")}
            onClick={() => ctx.go("learning", studyPath(course.id, previous.id))}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="s-btn"
            disabled={!next}
            aria-label={t("Следваща тема")}
            title={next?.name || t("Следваща тема")}
            onClick={() => ctx.go("learning", studyPath(course.id, next.id))}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <Menu label={t("Опции")} button={<Ellipsis size={19} />}>
          {(close) => (
            <>
              {course.lessons.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    setDestination(lesson.parentId ?? "");
                    setMoving(true);
                  }}
                >
                  <FolderInput />
                  {t("Премести темата")}
                </button>
              )}
              <FocusAction ctx={ctx} id={keyFor(course, lesson)} close={close} />
            </>
          )}
        </Menu>
      </div>
      {moving && (
        <form
          className="study-move"
          onSubmit={async (event) => {
            event.preventDefault();
            const next = lessonTree(
              course.lessons.map((item) =>
                item.id === lesson.id ? { ...item, parentId: destination || undefined } : item,
              ),
            );
            if (next.valid && (await ctx.api.store({ ...course, lessons: next.ordered }))) setMoving(false);
          }}
        >
          <select
            autoFocus
            aria-label={t("Родителска тема")}
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
          >
            <option value="">{t("Основно ниво")}</option>
            {tree.ordered.map((item) => {
              const path = tree.ancestors(item);
              if (item.id === lesson.id || path.some((parent) => parent.id === lesson.id)) return null;
              return (
                <option key={item.id} value={item.id}>
                  {[...path, item].map((x) => x.name).join(" / ")}
                </option>
              );
            })}
          </select>
          <button
            className="s-btn accent"
            disabled={ctx.api.saving || destination === (lesson.parentId ?? "")}
          >
            {t("Премести")}
          </button>
          <button type="button" className="s-link" onClick={() => setMoving(false)}>
            {t("Отказ")}
          </button>
        </form>
      )}
    </div>
  );
}

export function AddSubtopic({ ctx, course, lesson, close }: Omit<Props, "tree"> & { close: () => void }) {
  const [name, setName] = useState("");
  return (
    <form
      className="study-new-child"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing && !ctx.api.saving) close();
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        if (!name.trim() || ctx.api.saving || course.lessons.length >= 500) return;
        const item = { id: idFor("topic"), name: name.trim(), parentId: lesson.id, done: false };
        const { ordered } = lessonTree([...course.lessons, item]);
        if (await ctx.api.store({ ...course, lessons: ordered }, "")) close();
      }}
    >
      <input
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={250}
        readOnly={ctx.api.saving}
        placeholder={t("Нова подтема…")}
        aria-label={t("Нова подтема")}
      />
      <button className="s-btn accent" disabled={!name.trim() || ctx.api.saving}>
        <Plus size={16} aria-hidden="true" />
        {t("Добави")}
      </button>
      <button
        type="button"
        className="s-ib"
        disabled={ctx.api.saving}
        onClick={close}
        title={t("Отказ")}
        aria-label={t("Отказ")}
      >
        <X size={17} />
      </button>
    </form>
  );
}

export function Subtopics({ ctx, course, lesson, tree }: Props) {
  const children = tree.branches(lesson.id);

  return (
    <section className="study-records study-subtopics" aria-label={t("Подтеми")}>
      <h2>
        {t("Подтеми")}{" "}
        {!!children.length && (
          <small>
            {children.filter((child) => child.done).length}/{children.length}
          </small>
        )}
      </h2>
      {!!children.length && (
        <ul className="study-record-list">
          {children.map((child) => {
            const nested = tree.branches(child.id);
            return (
              <li key={child.id} className="study-child" data-done={child.done}>
                <input
                  type="checkbox"
                  checked={child.done}
                  aria-label={child.name}
                  disabled={ctx.api.saving}
                  title={child.name}
                  onChange={() =>
                    void ctx.api.store({ ...course, lessons: toggleLesson(course.lessons, child.id) }, "")
                  }
                />
                <button type="button" onClick={() => ctx.go("learning", studyPath(course.id, child.id))}>
                  <span>{child.name}</span>
                  {!!nested.length && (
                    <small>
                      {nested.filter((x) => x.done).length}/{nested.length}
                    </small>
                  )}
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
