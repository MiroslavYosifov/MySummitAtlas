"use client";

import { Check, ChevronRight, ListTree, Plus, RotateCcw, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { lessonTree, removeLesson, toggleLesson, type LessonTree } from "@/shared/workspace/lessonTree";
import { idFor, type Course, type Lesson } from "@/shared/workspace/model";
import type { Context } from "../core/context";
import { t } from "../i18n";
import { ResourceActionMenu } from "../resources/ResourceActions";
import { focusHandlers, type Handlers } from "../resources/handlers";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { keyFor, studyPath } from "@/shared/domain/lessons";

type Props = { ctx: Context; course: Course; lesson: Lesson; tree: LessonTree };

function toggle(ctx: Context, course: Course, lesson: Lesson) {
  void ctx.api.store(
    { ...course, lessons: toggleLesson(course.lessons, lesson.id) },
    t("Прогресът е запазен"),
  );
}

/** Finishes the topic from the end of the page. Once done it turns into a quiet mark that can be undone. */
export function CompleteTopic({ ctx, course, lesson }: Omit<Props, "tree">) {
  const { done } = lesson;
  // Right after a click the pointer is still here. Show the result before offering to undo it.
  const [clicked, setClicked] = useState(false);
  return (
    <button
      type="button"
      className="study-complete"
      data-tutorial-id="learning-done"
      data-done={done}
      title={done ? t("Отбележи като незавършена") : undefined}
      aria-label={done ? t("Завършена") + ". " + t("Отбележи като незавършена") : undefined}
      disabled={ctx.api.saving}
      onPointerLeave={() => setClicked(false)}
      onClick={() => {
        setClicked(true);
        toggle(ctx, course, lesson);
      }}
    >
      <span aria-hidden="true">
        <Check size={15} strokeWidth={3} />
        {done && !clicked && <RotateCcw size={14} strokeWidth={2.5} />}
      </span>
      {t(done ? "Завършена" : "Завърши темата")}
    </button>
  );
}

export function TopicHeading({
  ctx,
  course,
  lesson,
  tree,
  priority,
  handlers,
}: Props & {
  priority: ReactNode;
  handlers: Handlers;
}) {
  const [moving, setMoving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [destination, setDestination] = useState(lesson.parentId ?? "");
  const parents = tree.ancestors(lesson);
  return (
    <div className="study-heading">
      <div className="study-meta">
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
        <div className="study-desktop-priority">{priority}</div>
        <ResourceActionMenu
          ctx={ctx}
          name={lesson.name}
          labels={{ edit: "Редактирай описанието", move: "Премести темата" }}
          handlers={{
            ...handlers,
            ...(!lesson.done && focusHandlers(ctx, keyFor(course, lesson))),
            link: () => ctx.open({ type: "connect", id: keyFor(course, lesson) }),
            move:
              course.lessons.length > 1 &&
              (() => {
                setDestination(lesson.parentId ?? "");
                setMoving(true);
              }),
            delete: () => setRemoving(true),
          }}
        >
          <div className="study-mobile-priority">{priority}</div>
        </ResourceActionMenu>
      </div>
      <div className="study-heading-row">
        <button
          type="button"
          className="study-completion"
          role="checkbox"
          aria-checked={lesson.done}
          aria-label={t("Изпълнено")}
          disabled={ctx.api.saving}
          onClick={() => toggle(ctx, course, lesson)}
        >
          <span>{lesson.done && <Check size={17} />}</span>
        </button>
        <h1>{lesson.name}</h1>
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
      {removing && (
        <Dialog compact title={t("Потвърди изтриването")} close={() => setRemoving(false)}>
          <div className="s-fields">
            <p>
              {t("Да изтрия ли „") + lesson.name + "“?"}
              {tree.branches(lesson.id).length > 0 && " " + t("Подтемите ще останат в пътеката.")}
            </p>
            <Notice inline api={ctx.api} />
          </div>
          <div className="s-modal-actions">
            <button type="button" className="s-btn" onClick={() => setRemoving(false)}>
              {t("Отказ")}
            </button>
            <button
              type="button"
              className="s-btn danger"
              disabled={ctx.api.saving}
              onClick={async () => {
                const lessons = removeLesson(course.lessons, lesson);
                if (await ctx.api.store({ ...course, lessons }))
                  ctx.go("learning", lesson.parentId ? studyPath(course.id, lesson.parentId) : course.id);
              }}
            >
              {t("Изтрий")}
            </button>
          </div>
        </Dialog>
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
  return tree.branches(lesson.id).map((child) => (
    <li key={child.id} className="study-record">
      <button
        className="study-record-target"
        onClick={() => ctx.go("learning", studyPath(course.id, child.id))}
      >
        <ListTree size={20} className="study-subtopic" />
        <span className="study-record-label">
          <strong>{child.name}</strong>
          <small>{t("Подтема")}</small>
        </span>
      </button>
      <button
        className="study-row-check"
        role="checkbox"
        aria-checked={child.done}
        aria-label={child.name}
        disabled={ctx.api.saving}
        onClick={() => void ctx.api.store({ ...course, lessons: toggleLesson(course.lessons, child.id) }, "")}
      >
        <span>{child.done && <Check size={13} />}</span>
      </button>
    </li>
  ));
}
