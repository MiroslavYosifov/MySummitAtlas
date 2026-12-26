"use client";

import { useState } from "react";
import { Pencil, Plus, PinOff, Pin, ExternalLink } from "lucide-react";
import type { Context } from "../workspace/context";
import { type Course, totals, idFor } from "@/domain/workspace/model";
import { Head } from "../shared/PageHead";
import { t as uiText } from "@/i18n";
import { OrderButton } from "../shared/ordering";
import { CourseRow } from "./CourseRow";
import { ButtonIcon } from "../shared/ButtonIcon";
import { Sign } from "../shared/Sign";
import { Meter } from "../shared/Meter";
import { Study } from "./Study";
import { Dialog } from "../shared/Dialog";
import { Notice } from "../shared/Notice";
import { Connections } from "../shared/Connections";

export function Learning({ ctx, course: c }: { ctx: Context; course?: Course }) {
  const [topic, add] = useState("");
  const [confirm, reset] = useState(false);
  if (!c)
    return (
      <>
        <Head name="Learning" button={uiText("Нова пътека")} action={ctx.addCourse} />
        <div className="x-tools">
          <b>{uiText("Учебни пътеки")}</b>
          <OrderButton ctx={ctx} scope="courses" title={uiText("Учебни пътеки")} list={ctx.courses} />
        </div>
        <p className="s-learning-note">
          {uiText("Прогресът показва каква част от темите си разгледал. Началните отметки са примерни. Можеш да ги променяш и да добавяш свои теми.")}
        </p>
        <div className="s-catalog">
          {ctx.courses.map((course) => {
            const next = course.lessons.find((t) => !t.done);
            return (
              <div className="s-panel s-course-tile" key={course.id}>
                <CourseRow ctx={ctx} course={course} />
                <p>
                  {!course.lessons.length
                    ? uiText("Добави първата си тема")
                    : next
                      ? uiText("Следваща тема · ") + next.name
                      : uiText("Всички теми са разгледани.")}
                </p>
                <div className="s-row-foot">
                  <button className="s-link" onClick={() => ctx.visitCourse(course)}>
                    {uiText("Отвори пътеката")}
                  </button>
                  <ButtonIcon
                    label={uiText("Редактирай · ") + course.name}
                    click={() => ctx.open({ type: "course", entry: course })}
                  >
                    <Pencil size={16} />
                  </ButtonIcon>
                </div>
              </div>
            );
          })}
          <button className="s-add-project" onClick={ctx.addCourse}>
            <Plus size={22} />
            {uiText("Нова учебна пътека")}
          </button>
        </div>
      </>
    );
  const hardwareLab =
    c.id === "course-hardware" ? ctx.apps.find((a) => a.id === "app-hardware-lab") : undefined;
  const stats = totals(c.lessons);
  const change = (lessons: Course["lessons"]) => ctx.api.store({ ...c, lessons }, "");
  return (
    <>
      <div className="s-panel s-open-path">
        <div className="s-project-head">
          <div className="s-ident">
            <Sign item={c} />
            <span>
              <b>{c.name}</b>
              <small>
                {stats.done}{" "}{uiText("от")}{" "}{stats.total} {stats.total === 1 ? uiText("тема") : uiText("теми")}
              </small>
            </span>
          </div>
          <div className="s-actions">
            <ButtonIcon
              label={uiText("Редактирай пътеката")}
              click={() => ctx.open({ type: "course", entry: c })}
            >
              <Pencil size={17} />
            </ButtonIcon>
            <ButtonIcon
              label={c.pin ? uiText("Откачи") : uiText("Закачи")}
              click={() => {
                void ctx.api.store({ ...c, pin: !c.pin });
              }}
            >
              {c.pin ? <PinOff size={17} /> : <Pin size={17} />}
            </ButtonIcon>
          </div>
        </div>
        <div className="s-progress-line">
          <Meter value={stats.percent} tone={c.tone} />
          <strong>{stats.percent}%</strong>
        </div>
        {c.details && <p>{c.details}</p>}
        <div className="s-inline-actions">
          {hardwareLab && (
            <a
              href={hardwareLab.url}
              target={ctx.prefs.external ? "_blank" : "_self"}
              rel="noreferrer"
              className="s-link"
            >
              <ExternalLink size={16} />
              {hardwareLab.name}
            </a>
          )}
          {c.url && c.url !== hardwareLab?.url && (
            <a href={c.url} target="_blank" rel="noreferrer" className="s-link">
              <ExternalLink size={16} />
              {uiText("Учебен ресурс")}
            </a>
          )}
          {!!stats.done && (
            <button className="s-link" onClick={() => reset(true)}>
              {uiText("Изчисти отметките")}
            </button>
          )}
        </div>
        <div className="s-divider" />
        <Study ctx={ctx} c={c} />
        {c.lessons.length < 500 ? (
          <form
            className="s-topic-add"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                topic.trim() &&
                (await change([...c.lessons, { id: idFor("topic"), name: topic.trim(), done: false }]))
              )
                add("");
            }}
          >
            <input
              value={topic}
              aria-label={uiText("Нова тема")}
              placeholder={uiText("Нова тема…")}
              maxLength={250}
              required
              onChange={(e) => add(e.target.value)}
            />
            <button className="s-btn" disabled={!topic.trim() || ctx.api.saving}>
              <Plus size={16} />
              {uiText("Добави")}
            </button>
          </form>
        ) : (
          <p>{uiText("Пътеката съдържа максималните 500 теми. За още теми създай нова пътека.")}</p>
        )}
        {confirm && (
          <Dialog compact title={uiText("Изчистване на отметките")} close={() => reset(false)}>
            <div className="s-fields">
              <Notice inline api={ctx.api} />
              <p>{uiText("Всички теми в „")}{c.name}{uiText("“ ще останат в списъка и прогресът ще започне от 0%.")}</p>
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
      </div>
      <Connections ctx={ctx} id={c.id} />
    </>
  );
}
