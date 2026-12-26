"use client";

import { lazy, useState, Suspense, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Trash2, Sparkles, Lightbulb, Plus } from "lucide-react";
import type { Topic } from "@/shared/labs/labTree";
import { useDraft } from "../recovery/useDraft";
import { t } from "../i18n";
import type { Context } from "../workspace/context";
import { card } from "@/shared/workspace/catalog";
import { idFor } from "@/shared/workspace/model";
import { blocks, heading, joinBlocks, quickCheck } from "./theoryBlocks";
import { move } from "@/shared/workspace/catalog";
import { useLessonAI } from "./LessonAI";
import { lessonTasks, type BlockTask } from "@/shared/labs/lesson";
import { TheoryPlan } from "./TheoryPlan";

const Writer = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Writer })));
const Body = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Body })));
function Block({ value, ctx }: { value: string; ctx: Context }) {
  const check = quickCheck(value);
  const [open, show] = useState(false);
  if (check)
    return (
      <div className="th-quick ex-stack">
        <b>{check.question}</b>
        <div>
          <button className="s-btn ex-soft" aria-expanded={open} onClick={() => show(!open)}>
            {t(open ? "Скрий решението" : "Покажи отговора")}
          </button>
        </div>
        {open && <Body ctx={ctx} text={check.answer} />}
      </div>
    );
  return <Body ctx={ctx} text={value} />;
}

export function Theory({
  ctx,
  topic,
  navigation,
}: {
  ctx: Context;
  topic: Topic;
  navigation: ReactNode;
}) {
  const original = topic.theory || "";
  const [mode, view] = useState<"edit" | "read" | "markdown">(original.trim() ? "read" : "edit");
  const [draft, setDraft] = useState<{ base: string; value: string; parts: string[] } | null>(null);
  const [at, select] = useState<number | null>(original.trim() ? null : 0),
    [plan, show] = useState(false),
    [error, warn] = useState("");
  const assistant = useLessonAI();
  const [proposal, suggest] = useState("");
  async function assist(task: BlockTask, source: string) {
    const result = await assistant.run({ task, source });
    if (result && "markdown" in result) suggest(result.markdown);
  }
  const text = draft?.value ?? original,
    parts = draft?.parts ?? blocks(original);
  const dirty = text !== original,
    changed = !!draft && draft.base !== original && dirty;
  const change = (value: string, list = blocks(value)) => {
    if (value.length > 32000) {
      warn(t("Теорията е прекалено дълга. Лимитът е 32 000 знака."));
      return false;
    }
    warn("");
    setDraft({ base: draft?.base ?? original, value, parts: list });
    return true;
  };
  const backup = useDraft(
    "theory-" + topic.id,
    original,
    text,
    (s) => {
      change(s);
      select(null);
      view("edit");
    },
    false,
    true,
  );
  function edit(i: number | null) {
    assistant.cancel();
    suggest("");
    select(i);
  }
  function update(list: string[], i: number | null) {
    if (change(joinBlocks(list), list)) edit(i);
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
    if (original.trim() && !text.trim() && !window.confirm(t("Да изтрия ли текста на теорията?")))
      return;
    if (await ctx.api.store({ ...topic, theory: text }, t("Теорията е запазена"))) {
      backup.clear();
      setDraft(null);
      edit(null);
      view(text.trim() ? "read" : "edit");
    }
  }
  function cancel() {
    if (dirty && !window.confirm(t("Да отхвърля ли незапазените промени в теорията?"))) return;
    backup.clear();
    setDraft(null);
    edit(original ? null : 0);
    view(original ? "read" : "edit");
    warn("");
  }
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
  return (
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
      {plan ? (
        <TheoryPlan
          name={topic.name}
          ctx={ctx}
          close={() => show(false)}
          append={(s) => {
            if (change([text, s].filter(Boolean).join("\n\n"))) {
              show(false);
              edit(null);
              view("edit");
            }
          }}
        />
      ) : (
        <>
          <div className="th-bar">
            {navigation}
            <div className="ex-flex">
              <div className="ex-switch">
                {(["edit", "read", "markdown"] as const).map((k, i) => (
                  <button
                    key={k}
                    aria-pressed={mode === k}
                    onClick={() => {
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
                  show(true);
                }}
              >
                <Sparkles size={16} />
                {t("Създай план")}
              </button>
              {draft && (
                <button className="s-btn" onClick={cancel} disabled={ctx.api.saving}>
                  {t("Отказ")}
                </button>
              )}
              <button
                className="s-btn accent"
                onClick={save}
                disabled={!dirty || changed || ctx.api.saving || assistant.busy}
              >
                {t(ctx.api.saving ? "Запазване…" : dirty || !original ? "Запази" : "Запазено")}
              </button>
            </div>
          </div>
          {backup.bar}
          {changed && (
            <p role="alert" className="s-error">
              {t("Теорията е променена в друг прозорец. Копирай текста си, преди да презаредиш.")}
            </p>
          )}
          <Suspense fallback={<p role="status">{t("Зареждане…")}</p>}>
            {mode === "markdown" ? (
              <fieldset className="ex-box th-markdown" disabled={ctx.api.saving}>
                <Writer ctx={ctx} theory value={text} change={(s) => change(s)} />
              </fieldset>
            ) : (
              <div className={"th-grid" + (editing ? "" : " read")}>
                <nav className="th-outline ex-stack" aria-label={t("Съдържание")}>
                  <b>{t("На тази страница")}</b>
                  {titles.map((title, i) =>
                    title ? (
                      <button
                        key={i}
                        onClick={() =>
                          document
                            .getElementById("th-part-" + i)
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
                    <div id={"th-part-" + i} key={i} className="th-part">
                      {editing && at === i ? (
                        <>
                          <div className="th-edit ex-stack">
                            <div className="ex-between">
                              <small>{t("Текст")}</small>
                              <div className="ex-flex">
                                {[-1, 1].map((d) => (
                                  <button
                                    key={d}
                                    className="s-ib"
                                    aria-label={t(d < 0 ? "Нагоре" : "Надолу")}
                                    disabled={parts[i + d] === undefined}
                                    onClick={() => update(move(parts, i, i + d), i + d)}
                                  >
                                    {d < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                                  </button>
                                ))}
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
                              aria-label={t("Текст на темата")}
                              rows={Math.min(16, Math.max(3, part.split("\n").length))}
                              placeholder={t("Започни да пишеш…")}
                              value={part}
                              onChange={(e) => {
                                const updated = parts.map((x, k) => (k === i ? e.target.value : x));
                                suggest("");
                                change(joinBlocks(updated), updated);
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
                                    {t(
                                      ["Опрости", "Добави пример", "Покажи като схема", "Бърз въпрос"][
                                        j
                                      ],
                                    )}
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
                                  onClick={() => suggest(part.trim().split(/(?<=[.!?])\s+/)[0])}
                                >
                                  {t("Съкрати")}
                                </button>
                                <button
                                  className="s-btn ex-soft"
                                  onClick={() => suggest("> " + part.trim())}
                                >
                                  {t("Ключова идея")}
                                </button>
                                <button
                                  className="s-btn ex-soft"
                                  onClick={() =>
                                    suggest(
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
                                  onClick={() => suggest("?? " + t("Въпрос") + "?\n" + part.trim())}
                                >
                                  {t("Бърз въпрос")}
                                </button>
                              </div>
                            )}
                            {proposal && !assistant.busy && (
                              <div className="ex-hint ex-stack">
                                <b>{t("Предложен вариант")}</b>
                                <textarea
                                  aria-label={t("Предложен вариант")}
                                  value={proposal}
                                  onChange={(e) => suggest(e.target.value)}
                                />
                                <div className="ex-flex">
                                  <button
                                    className="s-btn accent"
                                    onClick={() =>
                                      update(
                                        parts.map((v, k) => (k === i ? proposal : v)),
                                        i,
                                      )
                                    }
                                  >
                                    {t("Замени")}
                                  </button>
                                  <button className="s-btn" onClick={() => add(i + 1, proposal)}>
                                    {t("Добави отдолу")}
                                  </button>
                                  <button className="s-btn" onClick={() => suggest("")}>
                                    {t("Отхвърли")}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                          <button className="s-link" onClick={() => add(i + 1)}>
                            + {t("Добави блок тук")}
                          </button>
                        </>
                      ) : (
                        <div
                          className={editing ? "th-select" : ""}
                          role={editing ? "button" : undefined}
                          tabIndex={editing ? 0 : undefined}
                          onClick={(e) => {
                            if (editing && !(e.target as HTMLElement).closest("a,button")) edit(i);
                          }}
                          onKeyDown={(e) => {
                            if (
                              editing &&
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
                  {editing && (
                    <button className="s-btn ex-dashed" onClick={() => add(parts.length)}>
                      <Plus size={16} />
                      {t("Добави текст")}
                    </button>
                  )}
                </fieldset>
                {editing && (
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
                    <div className="ex-divider" />
                    <b>
                      <Lightbulb size={16} /> {t("Готов ли си за практика?")}
                    </b>
                    <p>{t("Превърни теорията във въпроси.")}</p>
                    <button
                      className="s-btn"
                      disabled={ctx.api.saving || dirty || !original.trim()}
                      onClick={() =>
                        ctx.open({
                          type: "record",
                          entry: {
                            ...card(idFor("card"), "exercise"),
                            topicId: topic.id,
                            lessonRef: topic.lessonRef,
                          },
                          generate: true,
                        })
                      }
                    >
                      {t("Генерирай въпроси")}
                    </button>
                    {dirty && <small>{t("Запази теорията, за да използваш последните промени.")}</small>}
                  </aside>
                )}
              </div>
            )}
          </Suspense>
        </>
      )}
    </div>
  );
}
