"use client";

import type { Context } from "./context";
import { parent, taskId } from "@/shared/workspace/catalog";
import { simID } from "@/shared/workspace/model";
import { targets } from "./navigation";
import { uiLocale, t as uiText } from "../i18n";

export function deadlines(ctx: Context) {
  return [
    ...ctx.cards.filter(
      (c) =>
        parent(c.type) === "personal" &&
        (c.type === "application"
          ? c.status < 2
          : c.steps.length
            ? c.steps.some((s) => !s.done)
            : c.status < 2),
    ),
    ...ctx.projects.filter(
      (p) =>
        p.id !== simID && !p.archived && (!p.todos.length || p.todos.some((t) => t.status !== "Done")),
    ),
    ...ctx.tasks
      .filter((t) => t.status !== "Done")
      .map((t) => ({ id: taskId(t), date: t.date, name: t.title })),
  ]
    .filter((e) => e.date)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function Agenda({ ctx, items = deadlines(ctx) }: { ctx: Context; items?: ReturnType<typeof deadlines> }) {
  const data = targets(ctx);
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return items.length ? (
    <div className="x-list">
      {items.map((e) => (
        <button
          type="button"
          className="x-ref"
          key={e.id}
          onClick={data.find((t) => t.id === e.id)?.run}
        >
          <time className={e.date < today ? "past" : ""}>
            {new Date(e.date + "T12:00:00").toLocaleDateString(uiLocale(), {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </time>
          <span>
            {e.name}
            <small>{data.find((t) => t.id === e.id)?.label}</small>
          </span>
        </button>
      ))}
    </div>
  ) : (
    <p className="x-muted">
      {uiText("Няма предстоящи срокове. Добави дата към цел, план, кандидатура, проект или задача.")}
    </p>
  );
}
