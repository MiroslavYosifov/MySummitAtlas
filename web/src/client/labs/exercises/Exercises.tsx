"use client";

import { CardTime } from "../../ui/RecordTime";
import { useState } from "react";
import { Sparkles, Pencil, History, Search, Trash2 } from "lucide-react";
import { card, type Card, statuses } from "@/shared/workspace/catalog";
import { idFor } from "@/shared/workspace/model";
import type { Topic } from "@/shared/labs/labTree";
import { t } from "../../i18n";
import type { Context } from "../../workspace/context";
import { savedQuestions, questionFields } from "../../learning/questionRules";
import { OrderButton } from "../../ui/ordering";
import { mistakes, modes, formatName } from "./rules";
import { Progress, Player } from "./Player";

export function Exercises({ ctx, topic }: { ctx: Context; topic: Topic }) {
  const all = ctx.labs.items(topic.id).filter((c) => c.type === "exercise");
  const [status, filter] = useState(-1),
    [query, search] = useState(""),
    [max, show] = useState(36);
  const [active, play] = useState<Card | null>(null);
  const missed = mistakes(all);
  function create(generate = false) {
    ctx.open({
      type: "record",
      entry: { ...card(idFor("card"), "exercise"), topicId: topic.id, lessonRef: topic.lessonRef },
      generate,
    });
  }
  const visible = all.filter(
    (c) =>
      (status < 0 || c.status === status) &&
      [
        c.name,
        t("Упражнение"),
        ...savedQuestions(c).map((q) => q.question),
        ...c.steps.map((s) => s.name),
        ctx.categories?.find((x) => x.id === c.group)?.name,
        ...(c.tags || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="lesson ex-library">
      <h2>{t("Ново упражнение")}</h2>
      <div className="ex-create">
        <button className="ex-tile accent" onClick={() => create(true)}>
          <Sparkles />
          <span>
            {t("Генерирай от теорията")}
            <small>{t("Избери типовете и запази подходящите въпроси")}</small>
          </span>
        </button>
        <button className="ex-tile" onClick={() => create()}>
          <Pencil />
          <span>
            {t("Напиши сам")}
            <small>{t("Десет типа въпроси или готов списък")}</small>
          </span>
        </button>
        <button
          className="ex-tile"
          disabled={!missed.length}
          onClick={() =>
            play({ ...card("review", "exercise", t("Повтори грешките")), ...questionFields(missed) })
          }
        >
          <History />
          <span>
            {t("Повтори грешките")}
            <small>{t("Само сгрешените въпроси по лаба")}</small>
          </span>
        </button>
      </div>
      <div className="ex-between">
        <div className="ex-flex">
          <h2>{t("Твоите упражнения")}</h2>
          {all.length > 1 && <OrderButton ctx={ctx} list={all} scope="cards" title={topic.name} />}
          {(all.length > 3 || query) && (
            <label className="ex-flex">
              <Search size={16} />
              <input
                type="search"
                aria-label={t("Търси в лаба")}
                placeholder={t("Търси в лаба…")}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
        </div>
        <div className="ex-filter">
          {["Всички", ...statuses.exercise!].map((s, i) => (
            <button key={s} aria-pressed={status === i - 1} onClick={() => filter(i - 1)}>
              {t(s)}
            </button>
          ))}
        </div>
      </div>
      <div className="ex-box ex-list">
        {visible.slice(0, max).map((c) => {
          const rows = savedQuestions(c),
            results = c.results || rows.map(() => null),
            completed = results.filter(Boolean).length;
          const edit = () => ctx.open({ type: "record", entry: c });
          return (
            <div className="ex-row" key={c.id}>
              <button className="ex-title" onClick={() => ctx.go("labs", c.id)}>
                <b>{c.name}</b>
                <small>
                  {t(modes[c.exerciseMode || "practice"][0])} · {t("Въпроси")} {rows.length}
                  {rows.length > 0 && " · " + [...new Set(rows.map(formatName))].join(", ")}
                </small>
                <CardTime createdAt={c.createdAt} updatedAt={c.updatedAt} />
              </button>
              <div>
                <small>
                  {t(statuses.exercise![c.status])}
                  {completed > 0 &&
                    " · " +
                      (completed === rows.length
                        ? t("Верни") + " " + results.filter((r) => r === "correct").length
                        : t("Отговорени") + " " + completed) +
                      " / " +
                      rows.length}
                </small>
                <Progress
                  results={
                    c.exerciseMode === "test" && completed < rows.length
                      ? results.map((r) => (r ? "answered" : null))
                      : results
                  }
                />
              </div>
              <div className="ex-flex">
                <button
                  className="ex-plain"
                  aria-label={t("Редактирай") + " · " + c.name}
                  onClick={edit}
                >
                  {t("Редактирай")}
                </button>
                <button
                  className="s-ib"
                  aria-label={t("Изтрий") + " · " + c.name}
                  onClick={() => ctx.open({ type: "record", entry: c, confirmRemove: true })}
                >
                  <Trash2 size={16} />
                </button>
                <button className="s-btn" onClick={() => (rows.length ? play(c) : edit())}>
                  {t(
                    !rows.length
                      ? "Добави въпрос"
                      : completed === rows.length
                        ? "Повтори"
                        : completed
                          ? "Продължи"
                          : "Започни",
                  )}
                </button>
              </div>
            </div>
          );
        })}
        {!visible.length && (
          <p>{t(all.length ? "Няма съвпадащи дейности." : "Все още няма упражнения")}</p>
        )}
      </div>
      {visible.length > max && (
        <button className="s-btn" onClick={() => show(max + 36)}>
          {t("Още дейности")}
        </button>
      )}
      {visible.length > 0 && (
        <div className="ex-legend">
          <small>
            <i className="correct" />
            {t("Верни")}
          </small>
          <small>
            <i className="wrong" />
            {t("Грешни")}
          </small>
          <small>
            <i />
            {t("Без отговор")}
          </small>
        </div>
      )}
      {active && (
        <Player ctx={ctx} card={active} preview={active.id === "review"} close={() => play(null)} />
      )}
    </div>
  );
}
