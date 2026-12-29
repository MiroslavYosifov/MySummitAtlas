"use client";

import {
  Check,
  ChevronDown,
  Flag,
  FlaskConical,
  Link2,
  ChevronLeft,
  ChevronRight,
  ListTree,
  SquareCheck,
  NotebookPen,
  Pencil,
  Search,
  X,
} from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { lessonTree, type LessonTree } from "@/shared/workspace/lessonTree";
import { AddSubtopic, CompleteTopic, Subtopics, TopicHeading } from "./Subtopics";
import type { Context } from "../core/context";

import { idFor, type Course, type Lesson } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { topicNeighbors, keyFor, studyPath, type StudyLocation } from "@/shared/domain/lessons";
import { targets as allTargets } from "../core/navigation";
import { effectiveGraph, saveLinks } from "../core/relations";
import { card, linked } from "@/shared/workspace/catalog";
import { newTopic, looseLab } from "@/shared/labs/labTree";
import { CardView } from "../knowledge/CardView";
import { Dialog } from "../ui/Dialog";
import { useBrowser } from "../useBrowser";
import { byCreation, localDay } from "../core/dates";
import { displayDate } from "../i18n/format";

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
  const created = new Map(
    [...ctx.cards, ...ctx.projects, ...ctx.courses, ...ctx.labs.topics].map((x) => [
      x.id,
      "created" in x ? x.created : x.createdAt,
    ]),
  );
  return allTargets(ctx).map((item) => {
    const c = cards.get(item.id);
    return {
      ...item,
      createdAt: created.get(item.id),
      kind:
        c?.type === "note" || c?.type === "exercise"
          ? c.type
          : "kind" in item || (c && ctx.labs.activities.includes(c))
            ? "lab"
            : "record",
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
  const browser = useBrowser();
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
        ...card(idFor("card"), "note"),
        lessonRef: ref,
      },
      study: { courseId: course.id, lessonId: lesson.id },
    });
  const addExercise = () => ctx.open({
    type: "record",
    entry: { ...card(idFor("card"), "exercise"), lessonRef: ref },
    study: { courseId: course.id, lessonId: lesson.id },
  });
  const addLab = () => ctx.open({ type: "labNode", entry: newTopic(looseLab, lesson.name, ref) });

  const { previous, next } = topicNeighbors(tree, lesson);
  const connect = () => {
    setPicked(ids);
    setQuery("");
  };
  const edit = () => changeDescription(description ?? savedDescription);
  const hasRows = tree.branches(lesson.id).length > 0 || records.length > 0;
  const priorityField = (
    <label className="study-priority" data-priority={priority} title={uiText("Приоритет")}>
      <Flag size={14} aria-hidden="true" />
      {uiText(priorities[priority])}

      <select
        aria-label={uiText("Приоритет")}
        value={priority}
        disabled={ctx.api.saving}
        onChange={(event) => void save({ ...lesson, priority: event.target.value as Lesson["priority"] })}
      >
        {Object.entries(priorities).map(([value, name]) => (
          <option key={value} value={value}>
            {uiText(name)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <article className="s-panel study-document">
      <TopicHeading
        ctx={ctx}
        course={course}
        lesson={lesson}
        tree={tree}
        priority={priorityField}
        connect={connect}
        edit={edit}
      />
      <div className="study-copy">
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
            <button
              className="s-ib study-edit-copy"
              onClick={edit}
              aria-label={uiText("Редактирай описанието")}
            >
              <Pencil size={15} />
            </button>
            <Suspense fallback={<p role="status">{uiText("Зареждане…")}</p>}>
              <Reader ctx={ctx} text={savedDescription} />
            </Suspense>
          </section>
        ) : (
          <button className="study-placeholder" aria-label={uiText("Добави описание")} onClick={edit}>
            {uiText("Обясни темата с твои думи…")}
          </button>
        )}
      </div>
      <section className="study-resources" aria-label={uiText("Свързани записи")}>
        {hasRows && (
          <ul className="study-record-list">
            <Subtopics ctx={ctx} course={course} lesson={lesson} tree={tree} />
            {[...records].sort(byCreation("oldest")).map((item) => (
              <li className="study-record" key={item.id}>
                <button
                  className="study-record-target"
                  onClick={() => {
                    if (item.kind === "note" || item.kind === "exercise") ctx.go("learning", studyPath(course.id, lesson.id, item.id));
                    else item.run();
                  }}
                >
                  {item.kind === "note" ? (
                    <NotebookPen className="study-note" size={20} />
                  ) : item.kind === "lab" ? (
                    <FlaskConical className="study-lab" size={20} />
                  ) : (
                    <item.icon size={20} />
                  )}
                  <span className="study-record-label">
                    <strong>{item.name}</strong>
                    <small>
                      {item.kind === "note"
                        ? uiText("Бележка")
                        : item.kind === "lab"
                          ? uiText("Лаб")
                          : item.label}{" "}
                      <time
                        dateTime={item.createdAt ? new Date(item.createdAt).toISOString() : undefined}
                        title={uiText(item.createdAt ? "Добавен на" : "Няма дата на добавяне")}
                      >
                        {item.createdAt ? browser && displayDate(localDay(item.createdAt)) : uiText("Без дата")}
                      </time>
                    </small>
                  </span>
                </button>
                <button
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
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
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
        <div className="study-record-actions">
          {canAdd && (
            <button
              className="s-btn"
              ref={subtopicButton}
              aria-expanded={addingChild}
              onClick={() => setAddingChild(!addingChild)}
            >
              <ListTree className="study-subtopic" size={20} />
              <span>+ {uiText("Подтема")}</span>
            </button>
          )}
          <button className="s-btn" onClick={addNote}>
            <NotebookPen className="study-note" size={20} />
            <span>+ {uiText("Бележка")}</span>
          </button>
          <button className="s-btn" onClick={addExercise}>
            <SquareCheck size={20} />
            <span>+ {uiText("Упражнение")}</span>
          </button>
          <button className="s-btn" onClick={addLab}>
            <FlaskConical className="study-lab" size={20} />
            <span>+ {uiText("Лаб")}</span>
          </button>
          <button className="s-link" onClick={connect}>
            <Link2 size={20} aria-hidden="true" />
            {uiText("Свържи съществуващ запис")}
          </button>
        </div>
      </section>
      <div className="study-foot">
        {(previous || next) && (
          <nav className="study-navigation" aria-label={uiText("Учебни теми")}>
            {previous && (
              <button onClick={() => ctx.go("learning", studyPath(course.id, previous.id))}>
                <span>← {previous.name}</span>
              </button>
            )}
            {next && (
              <button
                className="study-forward"
                onClick={() => ctx.go("learning", studyPath(course.id, next.id))}
              >
                <span>
                  <small>{uiText("Следваща тема")}</small>
                  {next.name}
                </span>
                <ChevronRight size={19} />
              </button>
            )}
          </nav>
        )}
        <CompleteTopic ctx={ctx} course={course} lesson={lesson} />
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
  addTopic,
  footer,
}: {
  ctx: Context;
  study: StudyLocation;
  header: ReactNode;
  addTopic: ReactNode;
  footer: ReactNode;
}) {
  const { course, lesson, note } = study;
  const tree = useMemo(() => lessonTree(course.lessons), [course.lessons]);
  const [expanded, setExpanded] = useState(
    () => new Set(lesson ? tree.ancestors(lesson).map((item) => item.id) : []),
  );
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
    if (row.top < viewport.top || row.bottom > viewport.bottom) {
      // Start on a full row, keeping a little context above the active topic.
      const branch = button.closest(".study-branch");
      const preceding = branch?.previousElementSibling?.previousElementSibling;
      const top = preceding?.getBoundingClientRect().top ?? row.top;
      list.scrollTop += (row.bottom - top <= viewport.height ? top : row.top) - viewport.top;
    }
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
    <div className="study-layout" data-topic={!!lesson && !note}>
      <aside className="study-sidebar" aria-label={uiText("Учебни теми")}>
        <div className="study-course-head">
          <button className="study-back" aria-label={uiText("Обучение")} onClick={() => ctx.go("learning")}>
            <ChevronLeft size={22} />
          </button>
          <div className="study-course-info">{header}</div>
        </div>
        <div className="study-topic-actions">
          <button
            className="study-mobile-toggle"
            aria-label={uiText("Всички теми")}
            aria-expanded={showTopics}
            aria-controls="study-topics"
            onClick={() => setShowTopics(!showTopics)}
          >
            {uiText("Всички теми")} <ChevronDown size={17} />
          </button>
          {addTopic}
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
