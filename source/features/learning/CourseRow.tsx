"use client";

import { type Course, totals } from "@/domain/workspace/model";
import type { Context } from "../workspace/context";
import { Sign } from "../shared/Sign";
import { Meter } from "../shared/Meter";
import { t as uiText } from "@/i18n";

export function CourseRow({ course: c, ctx }: { course: Course; ctx: Context }) {
  const stats = totals(c.lessons);
  return (
    <button className="s-course-row" onClick={() => ctx.visitCourse(c)}>
      <Sign item={c} />
      <span className="s-course-main">
        <span className="s-course-title">
          <b>{c.name}</b>
          <strong>{stats.percent}%</strong>
        </span>
        <Meter tone={c.tone} value={stats.percent} />
        <small>
          {stats.done}{" "}{uiText("от")}{" "}{stats.total} {stats.total === 1 ? uiText("тема") : uiText("теми")}
        </small>
      </span>
    </button>
  );
}
