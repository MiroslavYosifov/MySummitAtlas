"use client";
import { useState } from "react";
import { Crosshair, Ellipsis, X } from "lucide-react";
import type { Context } from "./context";
import { t } from "../i18n";
import { HomeAdd, HomeCard } from "./HomeCard";
import { Dialog } from "../ui/Dialog";
import { Menu } from "../ui/Menu";
import { Notice } from "../ui/Notice";
import { lessonTree } from "@/shared/workspace/lessonTree";
import { keyFor, studyPath } from "../learning/lessons";

function choices(ctx: Context) {
  return [
    ...ctx.projects.map((p) => ({
      id: p.id,
      name: p.name,
      type: t("Проект"),
      next:
        p.todos.find((x) => x.status === "In progress")?.title ??
        p.todos.find((x) => x.status !== "Done")?.title,
      run: () => ctx.visitProject(p),
    })),
    ...ctx.courses.flatMap((c) => {
      const next = lessonTree(c.lessons).ordered.find((l) => !l.done);
      return [
        {
          id: c.id,
          name: c.name,
          type: t("Учебна пътека"),
          next: next?.name ?? (c.lessons.length ? t("Завършена пътека") : undefined),
          run: () => (next ? ctx.go("learning", studyPath(c.id, next.id)) : ctx.visitCourse(c)),
        },
        // A finished topic no longer needs attention. It comes back if it is reopened.
        ...c.lessons
          .filter((l) => !l.done)
          .map((l) => ({
            id: keyFor(c, l),
            name: l.name,
            type: t("Учебна тема") + " · " + c.name,
            next: c.lessons.find((x) => x.parentId === l.id && !x.done)?.name,
            run: () => ctx.go("learning", studyPath(c.id, l.id)),
          })),
      ];
    }),
    ...ctx.labs.topics.map((x) => ({
      id: x.id,
      name: x.created ? x.name : t(x.name),
      type: t("Лаб"),
      next: ctx.labs
        .items(x.id)
        .flatMap((c) => c.steps)
        .find((step) => !step.done)?.name,
      run: () => ctx.go("labs", x.id),
    })),
    ...ctx.cards
      .filter((c) => c.type === "goal")
      .map((c) => ({
        id: c.id,
        name: c.name,
        type: t("Цел"),
        next: c.steps.find((s) => !s.done)?.name,
        run: () => ctx.go("personal", c.id),
      })),
  ];
}
export function selectedFocus(ctx: Context, items = ctx.prefs.focus?.length ? choices(ctx) : []) {
  return (ctx.prefs.focus || []).flatMap((id) => items.find((x) => x.id === id) ?? []).slice(0, 3);
}
async function toggle(ctx: Context, id: string, replace?: string) {
  const ids = selectedFocus(ctx).map((x) => x.id);
  if (!ctx.prefs.focus?.includes(id) && ids.length === 3 && !replace) {
    ctx.open({ type: "focus", candidate: id });
    return false;
  }
  const focus = ctx.prefs.focus?.includes(id)
    ? ids.filter((i) => i !== id)
    : replace
      ? ids.map((i) => (i === replace ? id : i))
      : [...ids, id];
  return ctx.api.store({ ...ctx.prefs, focus }, "");
}
export function FocusAction({ ctx, id, close }: { ctx: Context; id: string; close: () => void }) {
  return (
    <button
      type="button"
      disabled={ctx.api.saving}
      onClick={() => {
        close();
        void toggle(ctx, id);
      }}
    >
      <Crosshair />
      {t(ctx.prefs?.focus?.includes(id) ? "Махни от фокус" : "Сложи на фокус")}
    </button>
  );
}
export function FocusMenu({ ctx, id }: { ctx: Context; id: string }) {
  return (
    <Menu label={t("Опции")} button={<Ellipsis size={18} />}>
      {(close) => <FocusAction ctx={ctx} id={id} close={close} />}
    </Menu>
  );
}
export function FocusPicker({ ctx, candidate }: { ctx: Context; candidate?: string }) {
  const [query, search] = useState("");
  const items = choices(ctx),
    active = selectedFocus(ctx, items);
  const close = () => ctx.open(null);
  const list = candidate
    ? active
    : items.filter(
        (i) => !active.includes(i) && (i.type + " " + i.name).toLowerCase().includes(query.toLowerCase()),
      );
  return (
    <Dialog title={t(candidate ? "Кой запис да заменя?" : "Сложи на фокус")} close={close}>
      <div className="s-fields">
        {candidate ? (
          <b>{items.find((i) => i.id === candidate)?.name}</b>
        ) : (
          <input
            data-start
            aria-label={t("Търси връзки")}
            placeholder={t("Търси…")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        )}
        {list.map((i) => (
          <button
            type="button"
            key={i.id}
            disabled={ctx.api.saving}
            className="x-ref"
            onClick={async () => {
              if (await toggle(ctx, candidate ?? i.id, candidate ? i.id : undefined)) close();
            }}
          >
            <span>
              {i.name}
              <small>{i.type}</small>
            </span>
          </button>
        ))}
        {!list.length && <p>{t("Няма съвпадения.")}</p>}
        <Notice api={ctx.api} inline />
      </div>
    </Dialog>
  );
}
export function Focus({ ctx, active }: { ctx: Context; active: ReturnType<typeof selectedFocus> }) {
  return (
    <HomeCard icon={Crosshair} title={t("На фокус")}>
      <div className="focus-list">
        {active.map((i) => (
          <div key={i.id}>
            <button className="focus-open" onClick={i.run}>
              <small>{i.type}</small>
              <strong>{i.name}</strong>
              {i.next && <span>{i.next}</span>}
            </button>
            <button
              className="s-ib"
              title={t("Махни от фокус")}
              disabled={ctx.api.saving}
              onClick={() => void toggle(ctx, i.id)}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
      {active.length < 3 && (
        <HomeAdd click={() => ctx.open({ type: "focus" })}>{t("Избери до три теми")}</HomeAdd>
      )}
    </HomeCard>
  );
}
