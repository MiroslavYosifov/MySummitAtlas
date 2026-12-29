"use client";

import { ArrowRight, Check } from "lucide-react";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { starterCourseId, starterProjectId, starterTopicId } from "@/shared/workspace/starter";
import { simID } from "@/shared/workspace/model";
import { studyPath } from "@/shared/domain/lessons";
import { t } from "../i18n";
import type { Context } from "../core/context";

/** The starter path, while it is unfinished and the person has nothing of their own yet. */
export function firstExpedition(ctx: Context) {
  const course = ctx.courses.find((c) => c.id === starterCourseId);
  if (!course || ctx.courses.length > 1 || ctx.prefs.homeLayout || ctx.prefs.hideLabs) return;
  const { stats } = lessonTree(course.lessons);
  if (!stats.total || stats.done === stats.total) return;
  const own =
    ctx.projects.some((p) => p.id !== starterProjectId && p.id !== simID) ||
    ctx.tasks.some((task) => task.project !== starterProjectId && task.status === "In progress") ||
    ctx.labs.topics.some((topic) => topic.created && topic.id !== starterTopicId);
  return own ? undefined : course;
}

export function Expedition({ ctx, course }: { ctx: Context; course: Context["courses"][number] }) {
  const { leaves, stats } = lessonTree(course.lessons);
  const next = leaves.find((l) => !l.done);
  return (
    <>
      <div className="x-line">
        <h2>{t("Първата ти експедиция")}</h2>
        <small>
          {stats.done} {t("от")} {stats.total}
        </small>
      </div>
      <ol>
        {leaves.map((lesson, i) => (
          <li key={lesson.id}>
            <button
              type="button"
              data-done={lesson.done}
              aria-current={lesson === next ? "step" : undefined}
              onClick={() => ctx.go("learning", studyPath(course.id, lesson.id))}
            >
              <i>{lesson.done ? <Check size={16} aria-label={t("Изпълнено")} /> : i + 1}</i>
              <span>{lesson.name}</span>
              {lesson === next && (
                <em>
                  {t(stats.done ? "Продължи" : "Започни")}
                  <ArrowRight size={16} aria-hidden="true" />
                </em>
              )}
            </button>
          </li>
        ))}
      </ol>
      <p>{t("След върха създаваш своя собствена пътека.")}</p>
    </>
  );
}
