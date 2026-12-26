"use client";

import { lazy, useState, Suspense } from "react";
import { BookOpen, Save, Pencil } from "lucide-react";
import type { Topic } from "@/shared/labs/labTree";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

const Writer = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Writer })));

const Reader = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Reader })));

export function Theory({ ctx, topic }: Props & { topic: Topic }) {
  const original = topic.theory || "";
  const [draft, setDraft] = useState<{ base: string; value: string } | null>(null);
  const text = draft?.value ?? original;
  const dirty = text !== original;
  const editing = draft !== null || !original.trim();
  const changed = !!draft && draft.base !== original && dirty;
  const change = (value: string) => setDraft({ base: draft?.base ?? original, value });
  const backup = useDraft("theory-" + topic.id, original, text, change, false, true);
  async function save() {
    if (ctx.api.saving || !dirty || changed) return;
    if (original.trim() && !text.trim() && !window.confirm(uiText("Да изтрия ли текста на теорията?")))
      return;
    if (await ctx.api.store({ ...topic, theory: text }, uiText("Теорията е запазена"))) {
      backup.clear();
      setDraft(null);
    }
  }
  function cancel() {
    if (dirty && !window.confirm(uiText("Да отхвърля ли незапазените промени в теорията?"))) return;
    backup.clear();
    setDraft(null);
  }
  return (
    <div
      className="s-panel lb-theory"
      onKeyDown={(e) => {
        if (editing && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          void save();
        }
      }}
    >
      <div className="lb-theory-head">
        <strong>
          <BookOpen size={19} />
          {editing ? uiText("Текст на темата") : uiText("Теория")}
        </strong>
        {backup.bar}
        {editing ? (
          <div className="lb-controls">
            {(draft || original) && (
              <button className="s-btn" onClick={cancel} disabled={ctx.api.saving}>
                {uiText("Отказ")}
              </button>
            )}
            <button
              type="button"
              className="s-btn accent"
              onClick={save}
              disabled={!dirty || changed || ctx.api.saving}
            >
              <Save size={16} />
              {uiText("Запази")}
            </button>
          </div>
        ) : (
          <button className="s-btn" onClick={() => change(original)}>
            <Pencil size={15} />
            {uiText("Редактирай теорията")}
          </button>
        )}
      </div>
      {changed && (
        <p role="alert" className="s-error">
          {uiText("Теорията е променена в друг прозорец. Копирай текста си, преди да презаредиш.")}
        </p>
      )}
      <Suspense fallback={<p role="status">{uiText("Зареждане…")}</p>}>
        {editing ? (
          <fieldset disabled={ctx.api.saving}>
            <Writer ctx={ctx} theory value={text} change={change} />
          </fieldset>
        ) : (
          <Reader ctx={ctx} text={original} />
        )}
      </Suspense>
    </div>
  );
}
