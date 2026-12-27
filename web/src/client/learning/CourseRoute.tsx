"use client";

import { CardTime } from "../ui/RecordTime";

import { ProgressCard } from "../ui/ProgressCard";
import { Pencil } from "lucide-react";
import { lessonTree } from "@/shared/workspace/lessonTree";
import type { Course, Lesson } from "@/shared/workspace/model";
import { t } from "../i18n";
import { ButtonIcon } from "../ui/ButtonIcon";

export function CourseRoute({
  course,
  open,
  edit,
}: {
  course: Course;
  open: (lesson?: Lesson) => void;
  edit: () => void;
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
    <ProgressCard
      name={course.name}
      tone={course.tone}
      stats={stats}
      unit={stats.total === 1 ? t("тема") : t("теми")}
      open={() => open(next)}
      actions={
        <ButtonIcon label={t("Редактирай · ") + course.name} click={edit}>
          <Pencil size={15} />
        </ButtonIcon>
      }
    >
      <CardTime createdAt={course.createdAt} updatedAt={course.updatedAt} />
      <span className="course-prompt">{prompt}</span>
      {!!stats.total && (
        <span className="course-next" title={next?.name}>
          {next?.name ?? t("Отвори пътеката")}
        </span>
      )}
    </ProgressCard>
  );
}
