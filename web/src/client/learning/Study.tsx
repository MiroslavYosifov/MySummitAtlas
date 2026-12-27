"use client";

import { Check, ChevronDown, Link2, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { lessonTree, type LessonTree } from "@/shared/workspace/lessonTree";
import { Subtopics, TopicHeading } from "./Subtopics";
import type { Context } from "../workspace/context";
import { displayDate } from "../workspace/dates";
import { idFor, type Course, type Lesson } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import {
  assignedLinks,
  keyFor,
  lessonLinkIds,
  studyPath,
  updateLessonLinks,
  type StudyLocation,
} from "./lessons";
import { labTargets, recordLabel } from "../labs/linkTargets";
import { visit } from "../workspace/navigation";
import { cardIcons } from "../ui/icons";
import { parent, card } from "@/shared/workspace/catalog";
import { newTopic, newLab } from "@/shared/labs/labTree";
import { CardView } from "../knowledge/CardView";
import { Dialog } from "../ui/Dialog";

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
      <select
        value={value || ""}
        onChange={(e) => change(e.target.value || undefined)}
      >
        <option value="">{uiText("Без връзка с тема")}</option>
        {ctx.courses.map((c) => {
          const tree = lessonTree(c.lessons);
          return (
            <optgroup key={c.id} label={c.name}>
              {tree.ordered.map((l) => (
                <option key={l.id} value={keyFor(c, l)}>
                  {[...tree.ancestors(l), l]
                    .map((item) => item.name)
                    .join(" / ")}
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
  return [
    ...labTargets(ctx),
    ...ctx.cards.map((x) => ({
      id: x.id,
      name: x.name,
      label: recordLabel(ctx, x),
      icon: cardIcons[x.type],
      kind:
        x.type === "note"
          ? "note"
          : parent(x.type) === "labs"
            ? "lab"
            : "record",
      selectable: parent(x.type) === "knowledge" || parent(x.type) === "labs",
      lessonRef: x.lessonRef,
      date: x.date,
      run: () => visit(ctx, x),
    })),
  ];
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
  automatic,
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
  automatic: string[];
  description: string;
  changeDescription: (value: string) => void;
  clearDescription: () => void;
}) {
  const ref = keyFor(course, lesson);
  const children = tree.branches(lesson.id);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [query, setQuery] = useState("");
  const [showDescription, toggleDescription] = useState(
    !!(lesson.description || description.trim()),
  );
  const ids = lessonLinkIds(lesson, automatic);
  const matches = targets.filter((item) =>
    (item.name + " " + item.label)
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  const save = (next: Lesson) =>
    ctx.api.store(
      {
        ...course,
        lessons: lessonTree(
          course.lessons.map((item) => (item.id === lesson.id ? next : item)),
        ).ordered,
      },
      uiText("Прогресът е запазен"),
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
  const addLab = () => {
    const first = ctx.labs.labs[0];
    const topic = newTopic(first?.id || "", lesson.name, ref);
    if (first) ctx.open({ type: "labNode", entry: topic });
    else
      ctx.open({
        type: "labNode",
        entry: { ...newLab(), name: course.name },
        pendingTopic: topic,
      });
  };

  return (
    <article className="s-panel study-document">
      <TopicHeading ctx={ctx} course={course} lesson={lesson} tree={tree} />
      <div className="study-controls">
        {children.length ? (
          <div className="study-auto">
            <strong>
              {children.filter((x) => x.done).length}/{children.length}{" "}
              {uiText("Подтеми")}
            </strong>
            <small>{uiText("Завършва се автоматично с всички подтеми.")}</small>
          </div>
        ) : (
          <label>
            <input
              type="checkbox"
              checked={lesson.done}
              disabled={ctx.api.saving}
              onChange={(e) => {
                const done = e.target.checked;
                void save({ ...lesson, done, progress: [done, done, done] });
              }}
            />
            {uiText("Изпълнено")}
          </label>
        )}
        <label>
          {uiText("Приоритет")}
          <select
            value={lesson.priority || "Medium"}
            disabled={ctx.api.saving}
            onChange={(e) =>
              void save({
                ...lesson,
                priority: e.target.value as Lesson["priority"],
              })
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
      {!showDescription ? (
        <button
          type="button"
          className="s-link study-description-toggle"
          onClick={() => toggleDescription(true)}
        >
          + {uiText("Добави описание")}
        </button>
      ) : (
        <form
          className="study-description"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await save({ ...lesson, description: description.trim() }))
              clearDescription();
          }}
        >
          <textarea
            className="u-input"
            aria-label={uiText("Описание на темата")}
            placeholder={uiText("Описание на темата…")}
            rows={3}
            maxLength={8000}
            value={description}
            disabled={ctx.api.saving}
            onChange={(e) => changeDescription(e.target.value)}
          />
          {description !== (lesson.description || "") && (
            <button className="s-btn accent" disabled={ctx.api.saving}>
              {uiText("Запази описание")}
            </button>
          )}
        </form>
      )}
      <Subtopics ctx={ctx} course={course} lesson={lesson} tree={tree} />
      <section
        className="study-records"
        aria-label={uiText("Бележки и лабове")}
      >
        <h2>{uiText("Бележки и лабове")}</h2>
        {records.length ? (
          <ul className="study-record-list">
            {records.map((item) => (
              <li className="study-record" key={item.id}>
                <button
                  type="button"
                  className="study-record-target"
                  onClick={() => {
                    if (item.kind === "note")
                      ctx.go(
                        "learning",
                        studyPath(course.id, lesson.id, item.id),
                      );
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
                    void save(
                      updateLessonLinks(
                        lesson,
                        ids.filter((id) => id !== item.id),
                        automatic,
                      ),
                    )
                  }
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="u-hint">{uiText("Няма свързани записи.")}</p>
        )}
        <div className="study-record-actions">
          <button type="button" className="s-btn" onClick={addNote}>
            <Plus size={16} />
            {uiText("Бележка")}
          </button>
          <button type="button" className="s-btn" onClick={addLab}>
            <Plus size={16} />
            {uiText("Лаб")}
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
      {picked !== null && (
        <Dialog
          title={uiText("Свържи с учебната тема")}
          close={() => setPicked(null)}
          compact
        >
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
                        e.target.checked
                          ? [...picked, item.id]
                          : picked.filter((id) => id !== item.id),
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
              {!matches.length && (
                <p className="u-hint">{uiText("Няма съвпадения.")}</p>
              )}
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
                  if (await save(updateLessonLinks(lesson, picked, automatic)))
                    setPicked(null);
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
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const selected = useRef<HTMLButtonElement>(null);
  const ancestors = new Set(
    lesson ? tree.ancestors(lesson).map((x) => x.id) : [],
  );
  const isClosed = (id: string) => collapsed.has(id) && !ancestors.has(id);
  const [showTopics, setShowTopics] = useState(!course.lessons.length);
  useEffect(() => {
    const button = selected.current;
    const list = button?.closest(".study-topic-list");
    if (!button || !list) return;
    const row = button.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    if (row.top < viewport.top || row.bottom > viewport.bottom)
      list.scrollTop +=
        row.top - viewport.top - (viewport.height - row.height) / 2;
  }, [lesson?.id, lesson?.parentId, showTopics]);
  const [drafts, setDrafts] = useState(() => new Map<string, string>());
  const targets = studyTargets(ctx);
  const byId = new Map(targets.map((item) => [item.id, item]));
  const owners = new Map(
    ctx.labs.activities.flatMap((c) =>
      c.topicId && ctx.labs.byTopic.has(c.topicId)
        ? [[c.id, c.topicId] as const]
        : [],
    ),
  );
  const automatic = new Map<string, string[]>();
  for (const item of targets) {
    if (!item.lessonRef) continue;
    const assigned = automatic.get(item.lessonRef);
    if (assigned) assigned.push(item.id);
    else automatic.set(item.lessonRef, [item.id]);
  }
  const topics = tree.ordered.map((item) => {
    const ref = keyFor(course, item);
    const assigned = assignedLinks(item, automatic.get(ref) ?? [], owners);
    const records = lessonLinkIds(item, assigned).flatMap((id) => {
      const target = byId.get(id);
      return target && (target.selectable || target.lessonRef === ref)
        ? [target]
        : [];
    });
    return { lesson: item, ref, records, assigned };
  });
  const current = topics.find((item) => item.lesson.id === lesson?.id);
  const hidden = new Set<string>();
  const visible = topics.filter(({ lesson: item }) => {
    if (
      item.parentId &&
      (isClosed(item.parentId) || hidden.has(item.parentId))
    ) {
      hidden.add(item.id);
      return false;
    }
    return true;
  });

  return (
    <div className="study-layout">
      <aside className="study-sidebar" aria-label={uiText("Учебни теми")}>
        <button
          type="button"
          className="s-btn study-mobile-toggle"
          aria-expanded={showTopics}
          aria-controls="study-topics"
          onClick={() => setShowTopics(!showTopics)}
        >
          <span>{course.name}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div
          id="study-topics"
          className="study-sidebar-body"
          data-open={showTopics}
        >
          {header}
          {!!topics.length && (
            <nav
              aria-label={uiText("Учебни теми")}
              className="study-topic-list"
            >
              {visible.map(({ lesson: item, records }) => {
                const children = tree.branches(item.id);
                const closed = isClosed(item.id);
                return (
                  <div
                    className="study-branch"
                    key={item.id}
                    style={{
                      paddingInlineStart: Math.min(
                        tree.depth.get(item.id)! * 14,
                        84,
                      ),
                    }}
                  >
                    {children.length > 0 && (
                      <button
                        className="study-fold"
                        type="button"
                        aria-expanded={!closed}
                        aria-label={
                          uiText(
                            closed ? "Разгъни подтемите" : "Свий подтемите",
                          ) +
                          " · " +
                          item.name
                        }
                        onClick={() => {
                          const next = new Set(collapsed);
                          if (closed) next.delete(item.id);
                          else {
                            next.add(item.id);
                            if (ancestors.has(item.id))
                              ctx.go("learning", studyPath(course.id, item.id));
                          }
                          setCollapsed(next);
                        }}
                      >
                        <ChevronDown size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="study-topic-item"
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
                        {item.done && <Check size={11} aria-hidden="true" />}
                      </span>
                      <span className="study-topic-label">
                        <strong>{item.name}</strong>
                        <small>
                          {!!children.length && (
                            <>
                              {children.filter((x) => x.done).length}/
                              {children.length} {uiText("подтеми")}
                              {!!records.length && " · "}
                            </>
                          )}
                          {(!children.length || !!records.length) &&
                            recordSummary(records)}
                        </small>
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
            targets={targets.filter(
              (item) => item.selectable || item.lessonRef === current.ref,
            )}
            automatic={current.assigned}
            records={current.records}
            description={
              drafts.get(current.lesson.id) ?? current.lesson.description ?? ""
            }
            changeDescription={(value) =>
              setDrafts((previous) =>
                new Map(previous).set(current.lesson.id, value),
              )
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
