"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Flag } from "lucide-react";
import type { Lesson } from "@/shared/workspace/model";
import { t } from "../i18n";

const heights = [98, 86, 91, 72, 60, 65, 48, 36];
const pageSize = heights.length;
const trail = heights.map((y, i) => ({ x: 34 + (i * 426) / (pageSize - 1), y }));
const trailLine = "0,110 " + trail.map(({ x, y }) => x + "," + y).join(" ");

export function CourseRoute({ lessons, open }: { lessons: Lesson[]; open: (lesson: Lesson) => void }) {
  const next = lessons.findIndex((l) => !l.done);
  const last = Math.ceil(lessons.length / pageSize) - 1;
  const [page, setPage] = useState<number>();
  const [preview, setPreview] = useState<string>();
  if (!lessons.length) return null;
  const current = Math.min(page ?? (next < 0 ? last : Math.floor(next / pageSize)), last);
  const start = current * pageSize;
  const steps = lessons.slice(start, start + pageSize);
  const points = steps.map((lesson, i) => {
    const fraction = steps.length === 1 ? 1 : i / (steps.length - 1);
    return { lesson, ...trail[Math.round(fraction * (pageSize - 1))] };
  });
  const selected =
    steps.find((l) => l.id === preview) ?? steps.find((l) => !l.done) ?? steps[steps.length - 1];
  return (
    <div className="course-route">
      <div className="route-sky">
        <svg viewBox="0 0 500 124" preserveAspectRatio="none" aria-hidden="true">
          <path
            fill="var(--far)"
            d="M0 64 58 26 86 43 112 31 189 74 245 44 259 48 295 22 309 30 330 15 423 75 500 36V124H0Z"
          />
          <path
            fill="var(--middle)"
            d="M0 80 75 58 105 63 158 38 212 70 239 62 281 79 349 47 369 53 395 35 500 83V124H0Z"
          />
          <path
            fill="var(--near)"
            d="M0 98 68 82 110 92 152 77 174 81 246 55 304 69 319 64 357 72 404 52 423 54 460 28 500 61V124H0Z"
          />
          <path fill="#fff" opacity=".32" d="M404 52 423 54 460 28 500 61 461 43 443 58 448 48 423 60Z" />
          <path fill="#142e49" opacity=".42" d="M0 112 138 100 203 112 324 81 368 88 500 62V124H0Z" />
          <polyline
            points={trailLine}
            fill="none"
            stroke="#ffe0b4"
            strokeWidth="2"
            strokeDasharray="4 5"
            strokeLinecap="round"
          />
        </svg>
        {points.map(({ lesson, x, y }, i) => (
          <button
            key={lesson.id}
            type="button"
            style={{ left: x / 5 + "%", top: (y / 124) * 100 + "%" }}
            className={lesson.done ? "done" : start + i === next ? "next" : ""}
            aria-label={[start + i + 1, lesson.name, lesson.done ? t("Изпълнено") : ""]
              .filter(Boolean)
              .join(" · ")}
            onMouseEnter={() => setPreview(lesson.id)}
            onMouseLeave={() => setPreview(undefined)}
            onFocus={() => setPreview(lesson.id)}
            onBlur={() => setPreview(undefined)}
            onClick={() => open(lesson)}
          >
            {start + i === lessons.length - 1 && (
              <Flag className="route-flag" size={18} fill="currentColor" />
            )}
            <span>{lesson.done ? <Check size={15} strokeWidth={3} /> : start + i + 1}</span>
          </button>
        ))}
      </div>
      <div className="route-caption">
        {last > 0 && (
          <button
            className="s-ib"
            disabled={!current}
            aria-label={t("Предишни теми")}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={18} />
          </button>
        )}
        <button type="button" className="route-target" onClick={() => open(selected)}>
          <small>
            {!preview && selected === lessons[next]
              ? t("Следваща тема")
              : t("Тема") + " " + (lessons.indexOf(selected) + 1)}
          </small>
          <b>{selected.name}</b>
        </button>
        {last > 0 && (
          <button
            className="s-ib"
            disabled={current === last}
            aria-label={t("Следващи теми")}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
