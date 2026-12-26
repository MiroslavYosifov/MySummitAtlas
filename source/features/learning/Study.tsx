"use client";

import { FlaskConical, Link2, X, Plus, Search } from "lucide-react";
import { useState, useEffect } from "react";
import type { Context } from "../workspace/context";
import { type Course, type Lesson, idFor } from "@/domain/workspace/model";
import { t as uiText } from "@/i18n";
import { keyFor, lessonLinkIds, updateLessonLinks } from "@/domain/workspace/lessons";
import { visit } from "../workspace/navigation";
import { cardIcons } from "../shared/icons";
import { parent, labels, card } from "@/domain/workspace/catalog";
import { newTopic, newLab } from "@/domain/labs/labTree";
import { Dialog } from "../shared/Dialog";

function save(ctx: Context, c: Course, l: Lesson) {
  return ctx.api.store(
    { ...c, lessons: c.lessons.map((x) => (x.id === l.id ? l : x)) },
    uiText("Прогресът е запазен"),
  );
}

export function LessonLink({ ctx, id }: { ctx: Context; id?: string }) {
  const c = ctx.courses.find((x) => id?.startsWith(x.id + ":")),
    l = c?.lessons.find((x) => keyFor(c, x) === id);
  if (!c || !l) return null;
  return (
    <div className="u-line u-hint">
      <button type="button" className="s-link" onClick={() => ctx.visitCourse(c)}>
        {c.name} / {l.name}
      </button>
    </div>
  );
}

export function PickLesson({
  ctx,
  value,
  change,
}: {
  ctx: Context;
  value?: string;
  change: (s?: string) => void;
}) {
  return (
    <label className="u-stack">
      {uiText("Учебна тема")}
      <select value={value || ""} onChange={(e) => change(e.target.value || undefined)}>
        <option value="">{uiText("Без връзка с тема")}</option>
        {ctx.courses.map((c) => (
          <optgroup key={c.id} label={c.name}>
            {c.lessons.map((l) => (
              <option key={l.id} value={keyFor(c, l)}>
                {l.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function linkedTargets(ctx: Context, ref: string) {
  return [
    ...ctx.labs.labs.map((x) => ({
      id: x.id, name: x.name, label: uiText("Лаб"), icon: FlaskConical,
      automatic: false, run: () => visit(ctx, x),
    })),
    ...ctx.labs.topics.map((x) => ({
      id: x.id, name: x.name, label: uiText("Тема в Labs · ") + (ctx.labs.labOf(x)?.name || ""),
      icon: FlaskConical, automatic: x.lessonRef === ref, run: () => visit(ctx, x),
    })),
    ...ctx.cards.filter((x) => parent(x.type) === "knowledge" || x.lessonRef === ref).map((x) => ({
      id: x.id, name: x.name, label: uiText(labels[x.type][1]), icon: cardIcons[x.type],
      automatic: x.lessonRef === ref, run: () => visit(ctx, x),
    })),
  ];
}

const priorities = { Low: "Нисък", Medium: "Среден", High: "Висок" } as const;

function Topic({ ctx, c, l }: { ctx: Context; c: Course; l: Lesson }) {
  const ref = keyFor(c, l);
  const [description, setDescription] = useState(l.description || "");
  const [selected, setSelected] = useState<string[] | null>(null);
  const [query, setQuery] = useState("");
  useEffect(() => setDescription(l.description || ""), [l.description]);
  const all = linkedTargets(ctx, ref);
  const automatic = all.filter((x) => x.automatic).map((x) => x.id);
  const ids = lessonLinkIds(l, automatic);
  const visible = all.filter((x) => ids.includes(x.id));
  const ok = (v: Lesson) => save(ctx, c, v);
  const addNote = () =>
    ctx.open({
      type: "record",
      entry: { ...card(idFor("card"), "note", l.name.slice(0, 120)), lessonRef: ref },
    });
  const addLab = () => {
    const first = ctx.labs.labs[0];
    const topic = newTopic(first?.id || "", l.name, ref);
    if (first) ctx.open({ type: "labNode", entry: topic });
    else ctx.open({ type: "labNode", entry: { ...newLab(), name: c.name }, pendingTopic: topic });
  };
  return (
    <details className="u-topic">
      <summary>
        <span>{l.name}</span>
        <small>{l.done ? uiText("Готово") : uiText("Предстои")} · {uiText(priorities[l.priority || "Medium"])}</small>
      </summary>
      <div className="u-stack">
        <form className="study-description" onSubmit={(e) => {
          e.preventDefault();
          void ok({ ...l, description: description.trim() });
        }}>
          <textarea className="u-input" aria-label={uiText("Описание на темата")} placeholder={uiText("Описание на темата…")}
            rows={3} maxLength={8000} value={description} onChange={(e) => setDescription(e.target.value)} />
          {description !== (l.description || "") && <button className="s-btn accent" disabled={ctx.api.saving}>{uiText("Запази описание")}</button>}
        </form>
        <div className="u-line study-controls">
          <label className="u-pill">
            <input type="checkbox" checked={l.done} disabled={ctx.api.saving} onChange={(e) => {
              const done = e.target.checked;
              void ok({ ...l, done, progress: [done, done, done] });
            }} />{" "}{uiText("Изпълнено")}
          </label>
          <label className="u-line">
            {uiText("Приоритет")}
            <select value={l.priority || "Medium"} disabled={ctx.api.saving}
              onChange={(e) => void ok({ ...l, priority: e.target.value as Lesson["priority"] })}>
              {Object.entries(priorities).map(([v, name]) => <option key={v} value={v}>{uiText(name)}</option>)}
            </select>
          </label>
        </div>
        <div className="study-links">
          <div className="study-link-head">
            <b>{uiText("Връзки към темата")}</b>
            <button type="button" className="s-link" onClick={() => { setSelected(ids); setQuery(""); }}>
              <Link2 size={16}/>{" "}{uiText("Свържи")}
            </button>
          </div>
          {visible.length ? <div className="study-link-chips">{visible.map((x) => <div className="study-link-row" key={x.id}>
            <button className="study-link-target" onClick={x.run} title={x.name + " · " + x.label} aria-label={x.name + " · " + x.label}>
              <x.icon size={16}/><span>{x.name}</span>
            </button>
            <button type="button" className="s-ib" title={uiText("Премахни връзката")}
              aria-label={uiText("Премахни връзката към ") + x.name} disabled={ctx.api.saving}
              onClick={() => void ok(updateLessonLinks(l, ids.filter((id) => id !== x.id), automatic))}><X size={15}/></button>
          </div>)}</div> : <small className="u-hint">{uiText("Няма свързани записи.")}</small>}
        </div>
        <div className="u-line">
          <button className="s-btn" onClick={addNote}><Plus size={15}/>{" "}{uiText("Бележка")}</button>
          <button className="s-btn" onClick={addLab}><Plus size={15}/>{" "}{uiText("Лаб")}</button>
        </div>
      </div>
      {selected !== null && <Dialog title={uiText("Свържи с учебната тема")} close={() => setSelected(null)} compact>
        <div className="u-stack study-picker">
          <div className="s-inline-search"><Search size={17}/><input data-start aria-label={uiText("Търси връзки")} placeholder={uiText("Търси лаб, тема, бележка или ресурс…")} value={query} onChange={(e) => setQuery(e.target.value)}/></div>
          <div className="study-picker-list">
            {all.filter((x) => (x.name + " " + x.label).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map((x) => (
              <label className="study-link-row" key={x.id}>
                <input type="checkbox" checked={selected.includes(x.id)}
                  onChange={() => setSelected(selected.includes(x.id) ? selected.filter((id) => id !== x.id) : [...selected, x.id])}/>
                <x.icon size={17}/><span><b>{x.name}</b><small>{x.label}</small></span>
              </label>
            ))}
            {!all.some((x) => (x.name + " " + x.label).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) && <p className="u-hint">{uiText("Няма съвпадения.")}</p>}
          </div>
          <div className="study-link-head">
            <small>{selected.length}{" "}{uiText("избрани")}</small>
            <button className="s-btn accent" disabled={ctx.api.saving || selected.length > 250} onClick={async () => {
              if (await ok(updateLessonLinks(l, selected, automatic))) setSelected(null);
            }}>{uiText("Запази връзките")}</button>
          </div>
        </div>
      </Dialog>}
    </details>
  );
}

export function Study({ ctx, c }: { ctx: Context; c: Course }) {
  return <>{c.lessons.map((l) => <Topic key={l.id} l={l} ctx={ctx} c={c}/>)}</>;
}
