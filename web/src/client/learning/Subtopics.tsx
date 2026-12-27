"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { lessonTree, toggleLesson, type LessonTree } from "@/shared/workspace/lessonTree";
import { idFor, type Course, type Lesson } from "@/shared/workspace/model";
import type { Context } from "../workspace/context";
import { t } from "../i18n";
import { studyPath } from "./lessons";

type Props = { ctx: Context; course: Course; lesson: Lesson; tree: LessonTree };

export function TopicHeading({ ctx, course, lesson, tree }: Props) {
  const [moving, setMoving] = useState(false);
  const [destination, setDestination] = useState(lesson.parentId ?? "");
  const parents = tree.ancestors(lesson);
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
        {course.lessons.length > 1 && (
          <button
            type="button"
            className="s-link"
            aria-expanded={moving}
            onClick={() => {
              setDestination(lesson.parentId ?? "");
              setMoving(!moving);
            }}
          >
            {t("Премести темата")}
          </button>
        )}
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

export function Subtopics({ ctx, course, lesson, tree }: Props) {
  const [name, setName] = useState("");
  const children = tree.branches(lesson.id);
  const canAdd = course.lessons.length < 500;
  if (!children.length && !canAdd) return null;
  return (
    <section className="study-records study-subtopics" aria-label={t("Подтеми")}>
      <h2>{t("Подтеми")}</h2>
      {children.length > 0 && (
        <ul className="study-record-list">
          {children.map((child) => {
            const nested = tree.branches(child.id);
            return (
              <li key={child.id} className="study-child">
                <input
                  type="checkbox"
                  checked={child.done}
                  aria-label={child.name}
                  disabled={ctx.api.saving || !!nested.length}
                  title={nested.length ? t("Завършва се автоматично с всички подтеми.") : child.name}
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
      {canAdd && (
        <form
          className="study-add-topic"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!name.trim() || ctx.api.saving) return;
            const item = { id: idFor("topic"), name: name.trim(), parentId: lesson.id, done: false };
            const { ordered } = lessonTree([...course.lessons, item]);
            if (await ctx.api.store({ ...course, lessons: ordered }, "")) setName("");
          }}
        >
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={250}
            readOnly={ctx.api.saving}
            placeholder={t("Нова подтема…")}
            aria-label={t("Нова подтема")}
          />
          <button
            className="s-btn"
            disabled={!name.trim() || ctx.api.saving}
            title={t("Добави подтема")}
            aria-label={t("Добави подтема")}
          >
            <Plus size={16} />
          </button>
        </form>
      )}
    </section>
  );
}
