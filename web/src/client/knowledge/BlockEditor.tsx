"use client";

import { lazy, useId, useState, Suspense, type ReactNode } from "react";
import { Pencil, ArrowDownUp, ArrowDown, ArrowUp, Trash2, Sparkles, GripVertical, Plus } from "lucide-react";
import { Dialog } from "../ui/Dialog";
import { useDraft } from "../recovery/useDraft";
import { t, uiLocale } from "../i18n";
import type { Context } from "../workspace/context";
import { blocks, heading, joinBlocks } from "../labs/theoryBlocks";
import { move } from "@/shared/workspace/catalog";
import { useLessonAI } from "../labs/LessonAI";
import { lessonTasks, type BlockTask } from "@/shared/labs/lesson";
import { blankSketch } from "../labs/Sketch";
import { LabBlock } from "../labs/LabBlock";
import { TheoryPlan } from "../labs/TheoryPlan";

const Writer = lazy(() => import("./Writing").then((m) => ({ default: m.Writer })));
const Block = lazy(() => import("./Writing").then((m) => ({ default: m.Block })));

export function BlockEditor({
  ctx,
  original,
  name,
  draftKey,
  maxLength = 32000,
  navigation,
  sidebar,
  commit,
  close,
}: {
  ctx: Context;
  original: string;
  name: string;
  draftKey: string;
  maxLength?: number;
  navigation?: ReactNode;
  sidebar?: (dirty: boolean) => ReactNode;
  commit: (text: string) => Promise<boolean>;
  close?: () => void;
}) {
  const prefix = useId();
  const [sorting, setSorting] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [mode, view] = useState<"edit" | "read" | "markdown">(!close && original.trim() ? "read" : "edit");
  const [draft, setDraft] = useState<{ base: string; value: string; parts: string[] } | null>(null);
  const [at, select] = useState<number | null>(original.trim() ? null : 0),
    [plan, show] = useState(false),
    [error, warn] = useState("");
  const assistant = useLessonAI();
  const [history, remember] = useState<{ value: string; parts: string[]; at: number | null }[]>([]);
  function undo() {
    const last = history.at(-1);
    if (!last) return;
    assistant.cancel();
    change(last.value, last.parts);
    select(last.at);
    remember(history.slice(0, -1));
  }
  function transform(value: string) {
    if (at === null || !value.trim() || value === parts[at]) return;
    update(
      parts.map((part, index) => (index === at ? value : part)),
      at,
    );
  }
  function reorder(from: number, to: number) {
    if (from === to) return;
    const order = move(
      parts.map((_, i) => i),
      from,
      to,
    );
    update(
      order.map((i) => parts[i]),
      at === null ? null : order.indexOf(at),
    );
  }

  async function assist(task: BlockTask, source: string) {
    const result = await assistant.run({ task, source });
    if (result && "markdown" in result) transform(result.markdown);
  }
  const text = draft?.value ?? original,
    parts = draft?.parts ?? blocks(original);
  const dirty = text !== original,
    changed = !!draft && draft.base !== original && dirty;
  const change = (value: string, list = blocks(value)) => {
    if (value.length > maxLength) {
      warn(
        t("Текстът е прекалено дълъг. Лимитът е {limit} знака.").replace(
          "{limit}",
          maxLength.toLocaleString(uiLocale()),
        ),
      );
      return false;
    }
    warn("");
    setDraft({ base: draft?.base ?? original, value, parts: list });
    return true;
  };
  const backup = useDraft(
    draftKey,
    original,
    text,
    (s) => {
      change(s);
      remember([]);
      edit(null);
      view("edit");
    },
    false,
    true,
  );
  function edit(i: number | null) {
    assistant.cancel();
    select(i);
  }
  function update(list: string[], i: number | null) {
    if (change(joinBlocks(list), list)) {
      remember([...history.slice(-19), { value: text, parts, at }]);
      edit(i);
    }
  }
  function add(i: number, block = "") {
    const list = parts.slice();
    if (parts.length === 1 && !text.trim()) {
      update([block], 0);
      return;
    }
    list.splice(i, 0, block);
    update(list, i);
  }
  async function save() {
    if (ctx.api.saving || !dirty || changed || assistant.busy) return;
    if (original.trim() && !text.trim() && !window.confirm(t("Да изтрия ли целия текст?"))) return;
    if (await commit(text)) {
      show(false);
      backup.clear();
      remember([]);
      setDraft(null);
      edit(null);
      setSorting(false);
      view(text.trim() ? "read" : "edit");
    }
  }
  function cancel() {
    show(false);
    if (dirty && !window.confirm(t("Да отхвърля ли незапазените промени?"))) return;
    backup.clear();
    remember([]);
    setDraft(null);
    if (close) {
      assistant.cancel();
      close();
      return;
    }
    edit(original ? null : 0);
    setSorting(false);
    view(original ? "read" : "edit");
    warn("");
  }
  const arranging = sorting && mode === "edit" && parts.length > 1;
  const canEdit = mode === "edit" && !arranging;
  const titles = parts.map(heading),
    editing = mode === "edit";
  const tools = [
    ["Заглавие", "## " + t("Заглавие")],
    ["Схема", "```flow\nA → B → C\n```"],
    ["Таблица", "| A | B |\n| --- | --- |\n| 1 | 2 |"],
    ["Ключова идея", "> " + t("Ключова идея")],
    ["Код", "```js\n\n```"],
    ["Бърз въпрос", "?? " + t("Въпрос") + "?\n" + t("Отговор")],
  ];
  const lab = !!navigation;
  const planner = (
    <TheoryPlan
      compact={lab}
      name={name}
      ctx={ctx}
      close={() => show(false)}
      append={(s) => {
        if (change([text, s].filter(Boolean).join("\n\n"))) {
          remember([...history.slice(-19), { value: text, parts, at }]);
          show(false);
          edit(null);
          view("edit");
        }
      }}
    />
  );
  const editor = (
    <div
      className="lesson th-view"
      onKeyDown={(e) => {
        if (!plan && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          void save();
        }
      }}
    >
      {error && (
        <p role="alert" className="s-error">
          {error}
        </p>
      )}
      {plan && !lab ? (
        planner
      ) : (
        <div className={lab && plan ? "lab-planning" : ""}>
          <div>
            {lab && mode !== "markdown" ? null : (
              <div className="th-bar">
                {navigation ?? <strong>{name || t("Бележка")}</strong>}
                <div className="ex-flex">
                  <div className="ex-switch">
                    {(["edit", "read", "markdown"] as const).map((k, i) => (
                      <button
                        key={k}
                        aria-pressed={mode === k}
                        onClick={() => {
                          setSorting(false);
                          view(k);
                          edit(k === "edit" && !text ? 0 : null);
                        }}
                      >
                        {t(["Редакция", "Четене", "Markdown"][i])}
                      </button>
                    ))}
                  </div>
                  <button
                    className="s-btn ex-soft"
                    disabled={ctx.api.saving}
                    onClick={() => {
                      assistant.cancel();
                      setSorting(false);
                      show(true);
                    }}
                  >
                    <Sparkles size={16} />
                    {t("Създай план")}
                  </button>
                  {editing && parts.length > 1 && (
                    <button
                      type="button"
                      className="s-btn"
                      aria-pressed={arranging}
                      onClick={() => {
                        edit(null);
                        setSorting(!arranging);
                      }}
                    >
                      <ArrowDownUp size={15} />
                      {t(arranging ? "Готово" : "Пренареди")}
                    </button>
                  )}
                  {editing && at === null && history.length > 0 && (
                    <button className="s-btn" disabled={ctx.api.saving} onClick={undo}>
                      {t("Отмени действие")}
                    </button>
                  )}
                  {(draft || close) && (
                    <button className="s-btn" onClick={cancel} disabled={ctx.api.saving}>
                      {t("Отказ")}
                    </button>
                  )}
                  <button
                    className="s-btn accent"
                    onClick={save}
                    disabled={!dirty || changed || ctx.api.saving || assistant.busy}
                  >
                    {close
                      ? t("Приложи промените")
                      : t(
                          ctx.api.saving
                            ? "Запазване…"
                            : dirty || !original || backup.hasDraft
                              ? "Запази"
                              : "Запазено",
                        )}
                  </button>
                </div>
              </div>
            )}
            {backup.bar}
            {changed && (
              <p role="alert" className="s-error">
                {t("Текстът е променен в друг прозорец. Копирай текста си, преди да презаредиш.")}
              </p>
            )}
            <Suspense fallback={<p role="status">{t("Зареждане…")}</p>}>
              {mode === "markdown" ? (
                <fieldset className="ex-box th-markdown" disabled={ctx.api.saving}>
                  <Writer
                    maxLength={maxLength}
                    ctx={ctx}
                    value={text}
                    change={(s) => {
                      if (change(s)) remember([]);
                    }}
                  />
                </fieldset>
              ) : (
                <div className={"th-grid" + (editing ? "" : " read")}>
                  <nav className="th-outline ex-stack" aria-label={t("Съдържание")}>
                    <b>{t(lab ? "Съдържание" : "На тази страница")}</b>
                    {titles.map((title, i) =>
                      title ? (
                        <button
                          key={i}
                          onClick={() =>
                            document
                              .getElementById(prefix + "-part-" + i)
                              ?.scrollIntoView({ block: "start", behavior: "smooth" })
                          }
                        >
                          {title}
                        </button>
                      ) : null,
                    )}
                    {!titles.some(Boolean) && <small>{t("Добави заглавия за съдържание.")}</small>}
                  </nav>
                  <fieldset disabled={ctx.api.saving} className="ex-box th-paper u-md">
                    {lab && (
                      <div className="lab-edit-tools">
                        {editing ? (
                          <>
                            <small>✓ {t(dirty ? "Чернова" : "Запазено")}</small>
                            {dirty && (
                              <button className="s-link" onClick={cancel}>
                                {t("Отказ")}
                              </button>
                            )}
                            <button
                              className="s-btn"
                              onClick={() => {
                                show(false);
                                edit(null);
                                view("markdown");
                              }}
                            >
                              Markdown
                            </button>
                            <button className="s-btn" aria-pressed={plan} onClick={() => show(!plan)}>
                              {t("Структура с AI")}
                            </button>
                            <button
                              className="s-btn accent"
                              disabled={changed || assistant.busy}
                              onClick={() => {
                                show(false);
                                if (dirty) void save();
                                else view("read");
                              }}
                            >
                              {t("Готово")}
                            </button>
                          </>
                        ) : (
                          <button className="s-btn" onClick={() => view("edit")}>
                            <Pencil size={15} />
                            {t("Редактирай")}
                          </button>
                        )}
                      </div>
                    )}
                    {!editing && !text.trim() && (
                      <button
                        className="s-btn"
                        onClick={() => {
                          view("edit");
                          edit(0);
                        }}
                      >
                        {t("Добави текст")}
                      </button>
                    )}
                    {parts.map((part, i) => (
                      <div
                        id={prefix + "-part-" + i}
                        key={i}
                        className={
                          "th-part" +
                          (arranging ? " th-sortable" : "") +
                          (over === i && drag !== null && drag !== i
                            ? drag < i
                              ? " th-after"
                              : " th-before"
                            : "")
                        }
                        onDragOver={(e) => {
                          if (drag !== null) {
                            e.preventDefault();
                            setOver(i);
                          }
                        }}
                        onDrop={(e) => {
                          if (drag !== null) {
                            e.preventDefault();
                            reorder(drag, i);
                            setDrag(null);
                            setOver(null);
                          }
                        }}
                      >
                        {arranging && (
                          <div className="th-move">
                            <span
                              draggable={!ctx.api.saving}
                              title={t("Премести блок")}
                              onDragStart={(e) => {
                                e.dataTransfer.effectAllowed = "move";
                                e.dataTransfer.setData("application/x-summit-block", String(i));
                                setDrag(i);
                              }}
                              onDragEnd={() => {
                                setDrag(null);
                                setOver(null);
                              }}
                            >
                              <GripVertical size={17} />
                            </span>
                            {[-1, 1].map((d) => (
                              <button
                                type="button"
                                className="s-ib"
                                key={d}
                                aria-label={t(d < 0 ? "Нагоре" : "Надолу") + " · " + (i + 1)}
                                disabled={parts[i + d] === undefined}
                                onClick={() => reorder(i, i + d)}
                              >
                                {d < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                              </button>
                            ))}
                          </div>
                        )}
                        {canEdit && at === i && lab ? (
                          <LabBlock
                            part={part}
                            ctx={ctx}
                            change={(value) => {
                              const updated = parts.map((x, k) => (k === i ? value : x));
                              if (change(joinBlocks(updated), updated)) remember([]);
                            }}
                            add={(block) => add(i + 1, block)}
                            move={(d) => reorder(i, i + d)}
                            first={!i}
                            last={i === parts.length - 1}
                            remove={() => {
                              if (!part.trim() || window.confirm(t("Да премахна ли блока?")))
                                update(parts.length === 1 ? [""] : parts.filter((_, k) => k !== i), null);
                            }}
                            assistant={assistant}
                            done={() => {
                              change(text);
                              edit(null);
                            }}
                          />
                        ) : canEdit && at === i ? (
                          <>
                            <div className="th-edit ex-stack">
                              <div className="ex-between">
                                {history.length ? (
                                  <button type="button" className="s-link" onClick={undo}>
                                    {t("Отмени действие")}
                                  </button>
                                ) : (
                                  <small>{t("Текст")}</small>
                                )}
                                <div className="ex-flex">
                                  <button
                                    className="s-ib ex-wrong"
                                    aria-label={t("Премахни")}
                                    onClick={() => {
                                      if (!part.trim() || window.confirm(t("Да премахна ли блока?")))
                                        update(
                                          parts.length === 1 ? [""] : parts.filter((_, k) => i !== k),
                                          parts.length === 1 ? 0 : null,
                                        );
                                    }}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                  <button
                                    className="s-link"
                                    onClick={() => {
                                      change(text);
                                      edit(null);
                                    }}
                                  >
                                    {t("Готово")}
                                  </button>
                                </div>
                              </div>
                              <textarea
                                readOnly={assistant.busy}
                                aria-label={t("Текст")}
                                rows={Math.min(16, Math.max(3, part.split("\n").length))}
                                placeholder={t("Започни да пишеш…")}
                                value={part}
                                onChange={(e) => {
                                  const updated = parts.map((x, k) => (k === i ? e.target.value : x));
                                  if (change(joinBlocks(updated), updated)) remember([]);
                                }}
                              />
                              {part.trim() && assistant.controls}
                              {part.trim() && assistant.ai && (
                                <div className="ex-flex">
                                  {lessonTasks.map((task, j) => (
                                    <button
                                      disabled={assistant.busy}
                                      className="s-btn ex-soft"
                                      key={task}
                                      onClick={() => assist(task, part)}
                                    >
                                      <Sparkles size={14} />
                                      {t(["Опрости", "Добави пример", "Покажи като схема", "Бърз въпрос"][j])}
                                    </button>
                                  ))}
                                </div>
                              )}
                              {assistant.status}
                              {part.trim() && !assistant.ai && (
                                <div className="ex-flex">
                                  <Sparkles size={16} />
                                  <button
                                    className="s-btn ex-soft"
                                    onClick={() => transform(part.trim().split(/(?<=[.!?])\s+/)[0])}
                                  >
                                    {t("Съкрати")}
                                  </button>
                                  <button
                                    className="s-btn ex-soft"
                                    onClick={() => transform("> " + part.trim())}
                                  >
                                    {t("Ключова идея")}
                                  </button>
                                  <button
                                    className="s-btn ex-soft"
                                    onClick={() =>
                                      transform(
                                        "```flow\n" +
                                          part
                                            .trim()
                                            .split(/\s*(?:,|→|->|\n)\s*/)
                                            .join(" → ") +
                                          "\n```",
                                      )
                                    }
                                  >
                                    {t("Покажи като схема")}
                                  </button>
                                  <button
                                    className="s-btn ex-soft"
                                    onClick={() => transform("?? " + t("Въпрос") + "?\n" + part.trim())}
                                  >
                                    {t("Бърз въпрос")}
                                  </button>
                                </div>
                              )}
                            </div>
                            <button className="s-link" onClick={() => add(i + 1)}>
                              + {t("Добави блок тук")}
                            </button>
                          </>
                        ) : (
                          <div
                            className={canEdit ? "th-select" : ""}
                            role={canEdit ? "button" : undefined}
                            tabIndex={canEdit ? 0 : undefined}
                            onClick={(e) => {
                              if (canEdit && !(e.target as HTMLElement).closest("a,button")) edit(i);
                            }}
                            onKeyDown={(e) => {
                              if (
                                canEdit &&
                                e.currentTarget === e.target &&
                                (e.key === "Enter" || e.key === " ")
                              ) {
                                e.preventDefault();
                                edit(i);
                              }
                            }}
                          >
                            {part.trim() ? (
                              <Block ctx={ctx} value={part} />
                            ) : (
                              editing && <small>{t("Добави текст")}</small>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                    {lab && !editing && navigation}
                    {lab && canEdit && (
                      <div className="ex-flex lab-add">
                        <button className="s-btn" onClick={() => add(parts.length)}>
                          {t("Добави текст")}
                        </button>
                        <button className="s-btn" onClick={() => add(parts.length, blankSketch)}>
                          <Pencil size={15} />
                          {t("Начертай схема")}
                        </button>
                        {history.length > 0 && (
                          <button className="s-link" onClick={undo}>
                            {t("Отмени действие")}
                          </button>
                        )}
                      </div>
                    )}
                    {!lab && canEdit && (
                      <button className="s-btn ex-dashed" onClick={() => add(parts.length)}>
                        <Plus size={16} />
                        {t("Добави текст")}
                      </button>
                    )}
                  </fieldset>
                  {!lab && canEdit && (
                    <aside className="ex-stack th-aside">
                      <b>{t("Добави блок")}</b>
                      <div className="ex-flex">
                        {tools.map(([label, raw]) => (
                          <button
                            key={label}
                            className="s-btn ex-soft"
                            onClick={() => add(at === null ? parts.length : at + 1, raw)}
                          >
                            {t(label)}
                          </button>
                        ))}
                      </div>
                      {sidebar?.(dirty)}
                    </aside>
                  )}
                </div>
              )}
            </Suspense>
            {lab && editing && (
              <details className="lab-related">
                <summary>{t("Добави блок")}</summary>
                <div className="ex-flex">
                  {tools.map(([label, raw]) => (
                    <button
                      className="s-btn"
                      key={label}
                      onClick={() => add(at === null ? parts.length : at + 1, raw)}
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
                {sidebar?.(dirty)}
              </details>
            )}
          </div>
          {lab && plan && planner}
        </div>
      )}
    </div>
  );
  return close ? (
    <Dialog fullscreen title={name || t("Бележка")} close={cancel}>
      <div className="th-modal">{editor}</div>
    </Dialog>
  ) : (
    editor
  );
}
