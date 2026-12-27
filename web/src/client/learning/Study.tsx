"use client";

import {
  Check,
  ChevronDown,
  Flag,
  FlaskConical,
  Link2,
  ListTree,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  TextAlignStart,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { lessonTree, type LessonTree } from "@/shared/workspace/lessonTree";
import { AddSubtopic, Subtopics, TopicHeading } from "./Subtopics";
import type { Context } from "../workspace/context";
import { displayDate } from "../workspace/dates";
import { idFor, type Course, type Lesson } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { keyFor, studyPath, type StudyLocation } from "./lessons";
import { targets as allTargets } from "../workspace/navigation";
import { effectiveGraph, saveLinks } from "../workspace/relations";
import { card, linked } from "@/shared/workspace/catalog";
import { newTopic, looseLab } from "@/shared/labs/labTree";
import { CardView } from "../knowledge/CardView";
import { Dialog } from "../ui/Dialog";

const Writer = lazy(() => import("../knowledge/Writing").then(({ Writer }) => ({ default: Writer })));
const Reader = lazy(() => import("../knowledge/Writing").then(({ Reader }) => ({ default: Reader })));
const BlockEditor = lazy(() =>
  import("../knowledge/BlockEditor").then(({ BlockEditor }) => ({ default: BlockEditor })),
);
const descriptionLimit = 8000;

export function LessonLink({ ctx, id }: { ctx: Context; id?: string }) {
  const c = ctx.courses.find((x) => id?.startsWith(x.id + ":"));
  const l = c?.lessons.find((x) => keyFor(c, x) === id);
  if (!c || !l) return null;
  return (
    <button
      type="button"
      className="s-link study-lesson-link"
      onClick={() => ctx.go("learning", studyPath(c.id, l.id))}
    >
      {c.name} / {l.name}
    </button>
  );
}

export function PickLesson({
  ctx,
  value,
  change,
}: {
  ctx: Context;
  value?: string;
  change: (s?: string) => void;
}) {
  return (
    <label className="u-stack">
      {uiText("Учебна тема")}
      <select value={value || ""} onChange={(e) => change(e.target.value || undefined)}>
        <option value="">{uiText("Без връзка с тема")}</option>
        {ctx.courses.map((c) => {
          const tree = lessonTree(c.lessons);
          return (
            <optgroup key={c.id} label={c.name}>
              {tree.ordered.map((l) => (
                <option key={l.id} value={keyFor(c, l)}>
                  {[...tree.ancestors(l), l].map((item) => item.name).join(" / ")}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </label>
  );
}

function studyTargets(ctx: Context) {
  const cards = new Map(ctx.cards.map((c) => [c.id, c]));
  return allTargets(ctx).map((item) => {
    const c = cards.get(item.id);
    return {
      ...item,
      kind:
        c?.type === "note"
          ? "note"
          : "kind" in item || (c && ctx.labs.activities.includes(c))
            ? "lab"
            : "record",
      date: c?.date,
    };
  });
}

type Target = ReturnType<typeof studyTargets>[number];

const priorities = { Low: "Нисък", Medium: "Среден", High: "Висок" } as const;

function Topic({
  ctx,
  course,
  lesson,
  tree,
  targets,
  records,
  description,
  changeDescription,
  clearDescription,
}: {
  tree: LessonTree;
  ctx: Context;
  course: Course;
  lesson: Lesson;
  targets: Target[];
  records: Target[];
  description?: string;
  changeDescription: (value: string) => void;
  clearDescription: () => void;
}) {
  const ref = keyFor(course, lesson);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [query, setQuery] = useState("");
  const [editingBlocks, showBlocks] = useState(false);
  const [addingChild, setAddingChild] = useState(false);
  const subtopicButton = useRef<HTMLButtonElement>(null);
  const canAdd = course.lessons.length < 500;
  const priority = lesson.priority || "Medium";
  const savedDescription = lesson.description ?? "";
  const ids = records.map((r) => r.id);
  const matches = targets.filter((item) =>
    (item.name + " " + item.label).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const save = (next: Lesson, message = uiText("Прогресът е запазен")) =>
    ctx.api.store(
      {
        ...course,
        lessons: lessonTree(course.lessons.map((item) => (item.id === lesson.id ? next : item))).ordered,
      },
      message,
    );
  const addNote = () =>
    ctx.open({
      type: "record",
      entry: {
        ...card(idFor("card"), "note", lesson.name.slice(0, 120)),
        lessonRef: ref,
      },
      study: { courseId: course.id, lessonId: lesson.id },
    });
  const addLab = () => ctx.open({ type: "labNode", entry: newTopic(looseLab, lesson.name, ref) });

  return (
    <article className="s-panel study-document">
      <TopicHeading ctx={ctx} course={course} lesson={lesson} tree={tree} />
      <div className="study-controls">
        <div className="study-properties">
          <label className="study-completion">
            <input
              type="checkbox"
              checked={lesson.done}
              disabled={ctx.api.saving}
              onChange={(event) => {
                const done = event.target.checked;
                void save({ ...lesson, done, progress: [done, done, done] });
              }}
            />
            {uiText("Изпълнено")}
          </label>
          <label className="study-priority" data-priority={priority} title={uiText("Приоритет")}>
            <Flag size={14} aria-hidden="true" />
            {uiText(priorities[priority])}
            <ChevronDown size={14} aria-hidden="true" />
            <select
              aria-label={uiText("Приоритет")}
              value={priority}
              disabled={ctx.api.saving}
              onChange={(event) =>
                void save({ ...lesson, priority: event.target.value as Lesson["priority"] })
              }
            >
              {Object.entries(priorities).map(([value, name]) => (
                <option key={value} value={value}>
                  {uiText(name)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="study-description-head">
        {(savedDescription.trim() || description !== undefined) && <span>{uiText("Описание")}</span>}
        {description === undefined && (
          <button
            type="button"
            className={savedDescription.trim() ? "s-ib" : "s-link"}
            title={uiText(savedDescription.trim() ? "Редактирай описанието" : "Добави описание")}
            aria-label={uiText(savedDescription.trim() ? "Редактирай описанието" : "Добави описание")}
            onClick={() => changeDescription(savedDescription)}
          >
            {savedDescription.trim() ? <Pencil size={15} /> : <TextAlignStart size={16} />}
            {!savedDescription.trim() && uiText("Добави описание")}
          </button>
        )}
      </div>
      {description !== undefined ? (
        <Suspense fallback={<p role="status">{uiText("Зареждане…")}</p>}>
          <fieldset
            className="study-description"
            disabled={ctx.api.saving}
            aria-label={uiText("Описание на темата")}
          >
            <Writer
              ctx={ctx}
              value={description}
              change={changeDescription}
              maxLength={descriptionLimit}
              autoFocus
              openBlocks={() => showBlocks(true)}
            />
            <div className="study-description-actions">
              <button type="button" className="s-btn" onClick={clearDescription}>
                {uiText("Отказ")}
              </button>
              <button
                type="button"
                className="s-btn accent"
                disabled={description === savedDescription || (!savedDescription && !description.trim())}
                onClick={async () => {
                  const text = description.trim() ? description : "";
                  if (
                    !text &&
                    savedDescription.trim() &&
                    !window.confirm(uiText("Да изтрия ли целия текст?"))
                  )
                    return;
                  if (await save({ ...lesson, description: text }, uiText("Описанието е запазено")))
                    clearDescription();
                }}
              >
                {uiText("Запази описание")}
              </button>
            </div>
          </fieldset>
          {editingBlocks && (
            <BlockEditor
              ctx={ctx}
              name={lesson.name}
              original={description}
              maxLength={descriptionLimit}
              draftKey={"description-" + ref}
              close={() => showBlocks(false)}
              commit={async (text) => {
                changeDescription(text);
                showBlocks(false);
                return true;
              }}
            />
          )}
        </Suspense>
      ) : savedDescription.trim() ? (
        <section className="study-description-read" aria-label={uiText("Описание на темата")}>
          <Suspense fallback={<p role="status">{uiText("Зареждане…")}</p>}>
            <Reader ctx={ctx} text={savedDescription} />
          </Suspense>
        </section>
      ) : null}
      <div className="study-sections">
        <div className="study-child-group">
          <Subtopics ctx={ctx} course={course} lesson={lesson} tree={tree} />
          <div className="study-tools">
            {" "}
            {canAdd && (
              <button
                type="button"
                className="study-add-child"
                hidden={addingChild}
                ref={subtopicButton}
                aria-expanded={addingChild}
                onClick={() => setAddingChild(!addingChild)}
              >
                <ListTree size={16} />
                {uiText("Добави подтема")}
              </button>
            )}
          </div>
          {canAdd && addingChild && (
            <AddSubtopic
              ctx={ctx}
              course={course}
              lesson={lesson}
              close={() => {
                setAddingChild(false);
                requestAnimationFrame(() => subtopicButton.current?.focus());
              }}
            />
          )}
        </div>
        <section className="study-records" aria-label={uiText("Свързани записи")}>
          <h2>{uiText("Свързани записи")}</h2>
          {records.length ? (
            <ul className="study-record-list">
              {records.map((item) => (
                <li className="study-record" key={item.id}>
                  <button
                    type="button"
                    className="study-record-target"
                    onClick={() => {
                      if (item.kind === "note") ctx.go("learning", studyPath(course.id, lesson.id, item.id));
                      else item.run();
                    }}
                  >
                    <span className={"study-record-icon study-" + item.kind}>
                      <item.icon size={17} aria-hidden="true" />
                    </span>
                    <span className="study-record-label">
                      <strong>{item.name}</strong>
                      <small>
                        {item.label}
                        {item.date ? " · " + displayDate(item.date) : ""}
                      </small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="s-ib"
                    title={uiText("Премахни връзката")}
                    aria-label={uiText("Премахни връзката към ") + item.name}
                    disabled={ctx.api.saving}
                    onClick={() =>
                      void saveLinks(
                        ctx,
                        ref,
                        ids.filter((id) => id !== item.id),
                      )
                    }
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="study-empty-records">
              {uiText(lesson.done ? "Завършена тема без свързани записи." : "Няма свързани записи.")}
            </p>
          )}
          <div className="study-record-actions">
            <button type="button" className="s-btn" onClick={addNote}>
              <span className="study-record-icon" aria-hidden="true">
                <NotebookPen size={16} />
              </span>
              {uiText("Бележка")}
              <Plus size={14} aria-hidden="true" />
            </button>
            <button type="button" className="s-btn" onClick={addLab}>
              <span className="study-record-icon study-lab" aria-hidden="true">
                <FlaskConical size={16} />
              </span>
              {uiText("Лаб")}
              <Plus size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="s-link"
              onClick={() => {
                setPicked(ids);
                setQuery("");
              }}
            >
              <Link2 size={16} />
              {uiText("Свържи съществуващ запис")}
            </button>
          </div>
        </section>
      </div>
      {picked !== null && (
        <Dialog title={uiText("Свържи с учебната тема")} close={() => setPicked(null)} compact>
          <div className="u-stack study-picker">
            <div className="s-inline-search">
              <Search size={17} />
              <input
                data-start
                aria-label={uiText("Търси връзки")}
                placeholder={uiText("Търси лаб, тема, бележка или ресурс…")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="study-picker-list">
              {matches.map((item) => (
                <label className="study-link-row" key={item.id}>
                  <input
                    type="checkbox"
                    checked={picked.includes(item.id)}
                    onChange={(e) =>
                      setPicked(
                        e.target.checked ? [...picked, item.id] : picked.filter((id) => id !== item.id),
                      )
                    }
                  />
                  <item.icon size={17} aria-hidden="true" />
                  <span>
                    <b>{item.name}</b>
                    <small>{item.label}</small>
                  </span>
                </label>
              ))}
              {!matches.length && <p className="u-hint">{uiText("Няма съвпадения.")}</p>}
            </div>
            <div className="study-link-head">
              <small>
                {picked.length} {uiText("избрани")}
              </small>
              <button
                type="button"
                className="s-btn accent"
                disabled={ctx.api.saving || picked.length > 250}
                onClick={async () => {
                  if (await saveLinks(ctx, ref, picked)) setPicked(null);
                }}
              >
                {uiText("Запази връзките")}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </article>
  );
}

function recordSummary(records: Target[]) {
  const notes = records.filter((item) => item.kind === "note").length;
  const labs = records.filter((item) => item.kind === "lab").length;
  const others = records.length - notes - labs;
  return (
    [
      notes && `${notes} ${uiText(notes === 1 ? "бележка" : "бележки")}`,
      labs && `${labs} ${uiText(labs === 1 ? "лаб" : "лаба")}`,
      others && `${others} ${uiText(others === 1 ? "запис" : "записа")}`,
    ]
      .filter(Boolean)
      .join(" · ") || uiText("Няма записи")
  );
}

export function Study({
  ctx,
  study,
  header,
  footer,
}: {
  ctx: Context;
  study: StudyLocation;
  header: ReactNode;
  footer: ReactNode;
}) {
  const { course, lesson, note } = study;
  const tree = useMemo(() => lessonTree(course.lessons), [course.lessons]);
  const [expanded, setExpanded] = useState(new Set<string>());
  const selected = useRef<HTMLButtonElement>(null);
  const ancestors = new Set(lesson ? tree.ancestors(lesson).map((x) => x.id) : []);
  const isClosed = (id: string) => !expanded.has(id) && !ancestors.has(id);
  const [showTopics, setShowTopics] = useState(!course.lessons.length);
  useEffect(() => {
    const button = selected.current;
    const list = button?.closest(".study-topic-list");
    if (!button || !list) return;
    const row = button.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    if (row.top < viewport.top || row.bottom > viewport.bottom)
      list.scrollTop += row.top - viewport.top - (viewport.height - row.height) / 2;
  }, [lesson?.id, lesson?.parentId, showTopics]);
  const [drafts, setDrafts] = useState(() => new Map<string, string>());
  const targets = studyTargets(ctx);
  const byId = new Map(targets.map((item) => [item.id, item]));
  const graph = effectiveGraph(ctx);
  const topics = tree.ordered.map((item) => {
    const ref = keyFor(course, item);
    const records = linked(graph, ref).flatMap((id) => byId.get(id) ?? []);
    return { lesson: item, ref, records };
  });
  const current = topics.find((item) => item.lesson.id === lesson?.id);
  const hidden = new Set<string>();
  const visible = topics.filter(({ lesson: item }) => {
    if (item.parentId && (isClosed(item.parentId) || hidden.has(item.parentId))) {
      hidden.add(item.id);
      return false;
    }
    return true;
  });

  return (
    <div className="study-layout">
      <aside className="study-sidebar" aria-label={uiText("Учебни теми")}>
        <div className="study-course-head">
          {header}
          <button
            type="button"
            className="s-btn study-mobile-toggle"
            aria-expanded={showTopics}
            aria-controls="study-topics"
            onClick={() => setShowTopics(!showTopics)}
          >
            {uiText("Всички теми")}
          </button>
        </div>
        <div id="study-topics" className="study-sidebar-body" data-open={showTopics}>
          {!!topics.length && (
            <nav aria-label={uiText("Учебни теми")} className="study-topic-list">
              {visible.map(({ lesson: item, records }) => {
                const children = tree.branches(item.id);
                const closed = isClosed(item.id);
                const completed = children.filter((x) => x.done).length;
                return (
                  <div
                    className="study-branch"
                    key={item.id}
                    style={{
                      paddingInlineStart: Math.min(tree.depth.get(item.id)! * 14, 84),
                    }}
                  >
                    {children.length > 0 && (
                      <button
                        className="study-fold"
                        type="button"
                        aria-expanded={!closed}
                        aria-label={
                          uiText(closed ? "Разгъни подтемите" : "Свий подтемите") + " · " + item.name
                        }
                        onClick={() => {
                          const next = new Set(expanded);
                          if (closed) next.add(item.id);
                          else {
                            next.delete(item.id);
                            if (ancestors.has(item.id)) ctx.go("learning", studyPath(course.id, item.id));
                          }
                          setExpanded(next);
                        }}
                      >
                        <span>
                          {completed}/{children.length}
                        </span>
                        <ChevronDown size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="study-topic-item"
                      title={item.name + (records.length ? " · " + recordSummary(records) : "")}
                      ref={lesson?.id === item.id ? selected : undefined}
                      aria-current={item.id === lesson?.id ? "true" : undefined}
                      onClick={() => {
                        setShowTopics(false);
                        ctx.go("learning", studyPath(course.id, item.id));
                      }}
                    >
                      <span
                        className="study-topic-status"
                        data-done={item.done}
                        title={uiText(item.done ? "Готово" : "Предстои")}
                      >
                        {item.done ? (
                          <Check size={13} aria-hidden="true" />
                        ) : (
                          completed > 0 && (
                            <svg viewBox="0 0 20 20" aria-hidden="true">
                              <circle
                                cx="10"
                                cy="10"
                                r="8.75"
                                pathLength="100"
                                strokeDasharray={(100 * completed) / children.length + " 100"}
                              />
                            </svg>
                          )
                        )}
                      </span>
                      <span className="study-topic-label">
                        <strong>{item.name}</strong>
                      </span>
                    </button>
                  </div>
                );
              })}
            </nav>
          )}
          {footer}
        </div>
      </aside>
      <div className="study-main">
        {note ? (
          <CardView key={note.id} ctx={ctx} c={note} study={study} />
        ) : current ? (
          <Topic
            key={current.lesson.id}
            ctx={ctx}
            course={course}
            lesson={current.lesson}
            tree={tree}
            targets={targets.filter((item) => item.id !== current.ref)}
            records={current.records}
            description={drafts.get(current.lesson.id)}
            changeDescription={(value) =>
              setDrafts((previous) => new Map(previous).set(current.lesson.id, value))
            }
            clearDescription={() =>
              setDrafts((previous) => {
                const next = new Map(previous);
                next.delete(current.lesson.id);
                return next;
              })
            }
          />
        ) : (
          <div className="s-panel study-document">
            <h1>{course.name}</h1>
            <p>{uiText("Добави първата си тема")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
