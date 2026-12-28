"use client";

import { Ellipsis, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { lessonTree } from "@/shared/workspace/lessonTree";
import type { Course, Lesson } from "@/shared/workspace/model";
import { t } from "../i18n";
import { Contours } from "../ui/Contours";
import { Menu } from "../ui/Menu";
import { Sign } from "../ui/Sign";
import { CardTime } from "../ui/RecordTime";

const variants = { teal: 0, violet: 1, orange: 2, blue: 3, pink: 1, slate: 2 };

type Progress = { done: number; total: number; percent: number };

export function CourseMap({ course, stats }: { course: Course; stats: Progress }) {
  return (
    <span className="course-map" aria-hidden="true" data-started={stats.done > 0}>
      <Contours variant={variants[course.tone]} total={stats.total} done={stats.done} route />
    </span>
  );
}

export function CourseCount({ stats }: { stats: Progress }) {
  return (
    <span className="course-count">
      <b>{stats.percent}%</b>{" "}
      <span>
        {stats.done} {t("от")} {stats.total} {t(stats.total === 1 ? "тема" : "теми")}
      </span>
    </span>
  );
}

export function CourseRoute({
  course,
  open,
  edit,
  togglePin,
  focus,
  remove,
}: {
  course: Course;
  open: (lesson?: Lesson) => void;
  edit: () => void;
  togglePin: () => void;
  focus: (close: () => void) => ReactNode;
  remove: () => void;
}) {
  const { ordered, stats } = lessonTree(course.lessons);
  const next = ordered.find((lesson) => !lesson.done);
  const prompt = !stats.total
    ? t("Добави първата си тема")
    : !next
      ? t("Завършена пътека")
      : stats.done
        ? t("Продължи")
        : t("Започни");
  return (
    <article className={"course-card " + course.tone}>
      <button className="course-open" onClick={() => open(next)}>
        <span className="course-name">
          <Sign item={course} />
          <strong title={course.name}>{course.name}</strong>
        </span>
        <CourseCount stats={stats} />
        <CardTime createdAt={course.createdAt} updatedAt={course.updatedAt} />
        <CourseMap course={course} stats={stats} />
        <span className="course-step">
          <em>{prompt}</em>
          {!!stats.total && <b title={next?.name}>{next?.name ?? t("Отвори пътеката")}</b>}
        </span>
      </button>
      <Menu label={t("Опции") + " · " + course.name} button={<Ellipsis size={20} />}>
        {(close) => (
          <>
            <button
              onClick={() => {
                close();
                edit();
              }}
            >
              <Pencil />
              {t("Редактирай пътеката")}
            </button>
            <button
              onClick={() => {
                close();
                togglePin();
              }}
            >
              {course.pin ? <PinOff /> : <Pin />}
              {t(course.pin ? "Откачи" : "Закачи")}
            </button>
            {focus(close)}
            <button
              onClick={() => {
                close();
                remove();
              }}
            >
              <Trash2 />
              {t("Изтрий")}
            </button>
          </>
        )}
      </Menu>
    </article>
  );
}
