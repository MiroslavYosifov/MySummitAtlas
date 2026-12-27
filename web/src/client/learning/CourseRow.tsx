"use client";

import type { Course } from "@/shared/workspace/model";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { studyPath } from "./lessons";
import type { Context } from "../workspace/context";
import { Sign } from "../ui/Sign";
import { Meter } from "../ui/Meter";
import { t as uiText } from "../i18n";

export function CourseRow({
  course: c,
  ctx,
  showMeter = true,
}: {
  course: Course;
  ctx: Context;
  showMeter?: boolean;
}) {
  const { stats, ordered } = lessonTree(c.lessons);
  const next = ordered.find((lesson) => !lesson.done);
  return (
    <button
      className="s-course-row"
      onClick={() => (next ? ctx.go("learning", studyPath(c.id, next.id)) : ctx.visitCourse(c))}
    >
      <Sign item={c} />
      <span className="s-course-main">
        <span className="s-course-title">
          <b>{c.name}</b>
          <strong>{stats.percent}%</strong>
        </span>
        {showMeter && <Meter tone={c.tone} value={stats.percent} />}
        <small>
          {stats.done} {uiText("от")} {stats.total} {stats.total === 1 ? uiText("тема") : uiText("теми")}
        </small>
      </span>
    </button>
  );
}
