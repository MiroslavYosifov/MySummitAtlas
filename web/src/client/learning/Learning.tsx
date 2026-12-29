"use client";

import { CardTime } from "../ui/RecordTime";

import { useState } from "react";
import { Pencil, Plus, PinOff, Pin, ExternalLink } from "lucide-react";
import type { Context } from "../core/context";
import { type Course, idFor } from "@/shared/workspace/model";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { studyPath, type StudyLocation } from "@/shared/domain/lessons";
import { t as uiText } from "../i18n";
import { OrderButton } from "../core/ordering";
import { CourseRoute } from "./CourseRoute";
import { Study } from "./Study";
import { Dialog } from "../ui/Dialog";
import { Notice } from "../ui/Notice";
import { Connections } from "../core/Connections";
import { FocusAction } from "../core/focus";

export function Learning({ ctx, study }: { ctx: Context; study?: StudyLocation }) {
  const [creating, create] = useState(false);
  const [topic, add] = useState("");
  const [confirm, reset] = useState(false);
  if (!study) {
    const all = ctx.courses.flatMap((course) => course.lessons);
    const completed = all.filter((lesson) => lesson.done).length;
    return (
      <>
        <div className="s-head learning-head">
          <div>
            <h1>{uiText("Обучение")}</h1>
            <div className="course-summary">
              <span>
                {completed} {uiText("от")} {all.length}{" "}
                {uiText(all.length === 1 ? "тема е изкачена" : "теми са изкачени")}
              </span>
              <OrderButton ctx={ctx} scope="courses" title={uiText("Учебни пътеки")} list={ctx.courses} />
            </div>
          </div>
          <button className="s-btn accent" onClick={ctx.addCourse}>
            {uiText("Нова пътека")}
          </button>
        </div>
        <div className="course-grid">
          {ctx.courses.map((course) => (
            <CourseRoute
              key={course.id}
              course={course}
              open={(lesson) =>
                lesson ? ctx.go("learning", studyPath(course.id, lesson.id)) : ctx.visitCourse(course)
              }
              togglePin={() => void ctx.api.store({ ...course, pin: !course.pin })}
              focus={(close) => <FocusAction ctx={ctx} id={course.id} close={close} />}
              edit={() => ctx.open({ type: "course", entry: course })}
              remove={() => ctx.open({ type: "course", entry: course, confirmRemove: true })}
            />
          ))}
          <button className="s-add-project" onClick={ctx.addCourse}>
            {uiText("Нова учебна пътека")}
          </button>
        </div>
      </>
    );
  }
  const c = study.course;
  const hardwareLab =
    c.id === "course-hardware" ? ctx.apps.find((a) => a.id === "app-hardware-lab") : undefined;
  const { stats } = lessonTree(c.lessons);
  const change = (lessons: Course["lessons"]) => ctx.api.store({ ...c, lessons }, "");
  return (
    <>
      <Study
        key={c.id}
        ctx={ctx}
        study={study}
        header={
          <div className={"study-course-summary " + c.tone}>
            <div className="study-course-title">
              <h2>{c.name}</h2>
              <span className="course-count">
                {stats.done} {uiText("от")} {stats.total}{" "}
                <span>{uiText(stats.total === 1 ? "тема" : "теми")}</span>
              </span>
            </div>
            <svg
              className="course-map"
              aria-hidden="true"
              viewBox="-20 -20 40 40"
              fill="none"
              stroke="currentColor"
            >
              {[1, 0.72, 0.44].map((scale) => (
                <path
                  key={scale}
                  transform={`scale(${scale})`}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="1.25"
                  d="M0 -17 C18 -17 22 -11 14 4 S-2 23 -11 11 S-24 -16 0 -17Z"
                />
              ))}
              <circle cy="-2" r="2.8" fill="var(--sunset)" stroke="none" />
            </svg>
          </div>
        }
        addTopic={
          c.lessons.length < 500 ? (
            !creating ? (
              <button className="s-btn accent study-start-topic" onClick={() => create(true)}>
                <Plus size={18} />
                {uiText("Нова тема")}
              </button>
            ) : (
              <form
                onKeyDown={(e) => {
                  if (e.key === "Escape") create(false);
                }}
                className="study-add-topic"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const name = topic.trim();
                  if (!name) {
                    e.currentTarget.querySelector("input")?.focus();
                    return;
                  }
                  const lesson = { id: idFor("topic"), name, done: false };
                  if (await change([...c.lessons, lesson])) {
                    add("");
                    create(false);
                    ctx.go("learning", studyPath(c.id, lesson.id));
                  }
                }}
              >
                <input
                  autoFocus
                  value={topic}
                  aria-label={uiText("Нова тема")}
                  placeholder={uiText("Нова тема…")}
                  maxLength={250}
                  onChange={(e) => add(e.target.value)}
                />
                <button
                  className="s-btn accent"
                  aria-label={uiText("Нова тема")}
                  title={uiText("Добави")}
                  disabled={ctx.api.saving}
                >
                  <Plus size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="s-btn"
                  aria-label={uiText("Отказ")}
                  onClick={() => create(false)}
                >
                  ×
                </button>
              </form>
            )
          ) : (
            <p>{uiText("Пътеката съдържа максималните 500 теми. За още теми създай нова пътека.")}</p>
          )
        }
        footer={
          <>
            <details className="study-course-details">
              <summary>{uiText("За пътеката")}</summary>
              <CardTime createdAt={c.createdAt} updatedAt={c.updatedAt} />
              <button
                type="button"
                className="s-link"
                onClick={() => ctx.open({ type: "connect", id: c.id })}
              >
                {uiText("Връзки на пътеката")}
              </button>
              {c.details && <p>{c.details}</p>}
              <div className="study-course-actions">
                <button
                  type="button"
                  className="s-link"
                  onClick={() => ctx.open({ type: "course", entry: c })}
                >
                  <Pencil size={15} />
                  {uiText("Редактирай пътеката")}
                </button>
                <button
                  type="button"
                  className="s-link"
                  onClick={() => void ctx.api.store({ ...c, pin: !c.pin })}
                >
                  {c.pin ? <PinOff size={15} /> : <Pin size={15} />}
                  {uiText(c.pin ? "Откачи" : "Закачи")}
                </button>
                {hardwareLab && (
                  <a
                    href={hardwareLab.url}
                    target={ctx.prefs.external ? "_blank" : "_self"}
                    rel="noreferrer"
                    className="s-link"
                  >
                    <ExternalLink size={15} />
                    {hardwareLab.name}
                  </a>
                )}
                {c.url && c.url !== hardwareLab?.url && (
                  <a href={c.url} target="_blank" rel="noreferrer" className="s-link">
                    <ExternalLink size={15} />
                    {uiText("Учебен ресурс")}
                  </a>
                )}
                {!!stats.done && (
                  <button type="button" className="s-link" onClick={() => reset(true)}>
                    {uiText("Изчисти отметките")}
                  </button>
                )}
              </div>
            </details>
          </>
        }
      />
      {confirm && (
        <Dialog compact title={uiText("Изчистване на отметките")} close={() => reset(false)}>
          <div className="s-fields">
            <Notice inline api={ctx.api} />
            <p>
              {uiText("Всички теми в „")}
              {c.name}
              {uiText("“ ще останат в списъка и прогресът ще започне от 0%.")}
            </p>
          </div>
          <div className="s-modal-actions">
            <button className="s-btn" onClick={() => reset(false)}>
              {uiText("Отказ")}
            </button>
            <button
              className="s-btn accent"
              onClick={async () => {
                if (
                  await change(
                    c.lessons.map((l) => ({
                      ...l,
                      done: false,
                      progress: [false, false, false],
                      level: 0,
                      next: undefined,
                    })),
                  )
                )
                  reset(false);
              }}
            >
              {uiText("Изчисти")}
            </button>
          </div>
        </Dialog>
      )}
      {!study.lesson && <Connections ctx={ctx} id={c.id} />}
    </>
  );
}
