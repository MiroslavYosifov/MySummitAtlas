"use client";
import { lazy, useState } from "react";
import { ArrowDown, ArrowUp, Trash2, Sparkles, Pencil, Check } from "lucide-react";
import { t } from "../i18n";
import type { Context } from "../workspace/context";
import { Sketch, blankSketch, sketch } from "./Sketch";
import type { useLessonAI } from "./LessonAI";
const Block = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Block })));

export function LabBlock({
  part,
  ctx,
  assistant,
  first,
  last,
  add,
  move,
  remove,
  change,
  done,
}: {
  part: string;
  ctx: Context;
  assistant: ReturnType<typeof useLessonAI>;
  first: boolean;
  last: boolean;
  add: (value: string) => void;
  move: (d: number) => void;
  remove: () => void;
  change: (value: string) => void;
  done: () => void;
}) {
  const drawing = sketch(part);
  const [open, toggle] = useState(false),
    [request, type] = useState(""),
    [draft, preview] = useState("");
  async function run(edit: string) {
    if (!edit.trim()) return;
    const result = await assistant.run({ task: "revise", source: part, request: edit });
    if (result && "markdown" in result) preview(result.markdown);
  }
  return (
    <div className="lab-block">
      {drawing ? (
        <Sketch items={drawing} change={change} />
      ) : (
        <textarea
          aria-label={t("Текст")}
          readOnly={assistant.busy || !!draft}
          placeholder={t("Започни да пишеш…")}
          rows={Math.min(16, Math.max(3, part.trimEnd().split("\n").length))}
          value={part}
          onChange={(e) => change(e.target.value)}
        />
      )}
      <div className="ex-flex">
        {!drawing && (
          <button
            className="s-btn ex-soft"
            disabled={!part.trim()}
            aria-expanded={open}
            onClick={() => {
              assistant.cancel();
              toggle(!open);
            }}
          >
            <Sparkles size={14} />
            {t("Попитай AI")}
          </button>
        )}
        <button onClick={() => add("")}>{t("Добави блок")}</button>
        {!drawing && (
          <button onClick={() => add(blankSketch)}>
            <Pencil size={14} />
            {t("Начертай схема")}
          </button>
        )}
        <button
          className="s-ib"
          style={{ marginLeft: "auto" }}
          aria-label={t("Нагоре")}
          disabled={first}
          onClick={() => move(-1)}
        >
          <ArrowUp size={15} />
        </button>
        <button className="s-ib" aria-label={t("Надолу")} disabled={last} onClick={() => move(1)}>
          <ArrowDown size={15} />
        </button>
        <button className="s-ib" aria-label={t("Премахни блок")} onClick={remove}>
          <Trash2 size={15} />
        </button>
        <button className="s-ib" aria-label={t("Готово")} onClick={done}>
          <Check size={16} />
        </button>
      </div>
      {open && (
        <div className="ex-stack lab-assist">
          {assistant.controls}
          {assistant.ai && (
            <>
              <div className="ex-flex">
                <input
                  maxLength={500}
                  placeholder={t("Кажи какво да направи с този текст")}
                  value={request}
                  onChange={(e) => type(e.target.value)}
                />
                <button
                  className="s-btn ex-soft"
                  disabled={assistant.busy || !request.trim() || !part.trim()}
                  onClick={() => run(request)}
                >
                  {t("Изпрати")}
                </button>
              </div>
              <div className="ex-flex">
                {["Оформи", "Подобри текста", "Съкрати", "Добави схема", "Направи таблица"].map((action) => (
                  <button
                    className="s-btn"
                    key={action}
                    disabled={assistant.busy}
                    onClick={() => run(t(action))}
                  >
                    {t(action)}
                  </button>
                ))}
              </div>
            </>
          )}
          {assistant.status}
          {!assistant.ai && (
            <div className="ex-flex">
              <button className="s-btn" onClick={() => preview(part.trim().split(/(?<=[.!?])\s+/)[0])}>
                {t("Съкрати")}
              </button>
              <button className="s-btn" onClick={() => preview("> " + part.trim())}>
                {t("Ключова идея")}
              </button>
              <button
                className="s-btn"
                onClick={() =>
                  preview(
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
              <button className="s-btn" onClick={() => preview("?? " + t("Въпрос") + "?\n" + part.trim())}>
                {t("Бърз въпрос")}
              </button>
            </div>
          )}
          {draft && (
            <div className="lab-proposal">
              <b>{t("Ще замени текста")}</b>
              <Block ctx={ctx} value={draft} />
              <div className="ex-flex">
                <button
                  className="s-btn accent"
                  onClick={() => {
                    change(draft);
                    preview("");
                    toggle(false);
                  }}
                >
                  {t("Приеми")}
                </button>
                <button className="s-btn" onClick={() => preview("")}>
                  {t("Отказ")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
