"use client";

import { score } from "../LabStatus";
import { useState } from "react";
import { Sparkles, Pencil, History, Search, Trash2 } from "lucide-react";
import { card, type Card, statuses } from "@/shared/workspace/catalog";
import { idFor } from "@/shared/workspace/model";
import type { Topic } from "@/shared/labs/labTree";
import { t } from "../../i18n";
import type { Context } from "../../workspace/context";
import { savedQuestions, questionFields } from "../../learning/questionRules";
import { OrderButton } from "../../ui/ordering";
import { mistakes, modes } from "./rules";
import { Progress, Player } from "./Player";

export function Exercises({ ctx, topic }: { ctx: Context; topic: Topic }) {
  const all = ctx.labs.items(topic.id).filter((c) => c.type === "exercise");
  const [status, filter] = useState(-1),
    [query, search] = useState(""),
    [max, show] = useState(36);
  const [active, play] = useState<Card | null>(null);
  const [retry, repeat] = useState(false);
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
      {(all.length > 1 || query || status >= 0) && (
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
      )}
      <div className="lab-tests">
        {visible.slice(0, max).map((c) => {
          const rows = savedQuestions(c),
            results = c.results || rows.map(() => null),
            completed = results.filter(Boolean).length;
          const errors = completed === rows.length ? mistakes([c]).length : 0;
          const edit = () => ctx.open({ type: "record", entry: c });
          return (
            <article className="ex-box lab-test" key={c.id}>
              <div className="ex-between">
                <button className="ex-title" onClick={() => ctx.go("labs", c.id)}>
                  <b>{c.name}</b>
                  <small>
                    {t("Въпроси")} {rows.length} · {t(modes[c.exerciseMode || "practice"][0])}
                  </small>
                </button>
                <strong
                  className={
                    completed === rows.length && results.every((r) => r === "correct") ? "done" : "partial"
                  }
                >
                  {score(
                    c.exerciseMode === "test" && completed < rows.length
                      ? completed
                      : results.filter((r) => r === "correct").length,
                    rows.length,
                  )}
                </strong>
              </div>
              <Progress
                results={
                  c.exerciseMode === "test" && completed < rows.length
                    ? results.map((r) => (r ? "answered" : null))
                    : results
                }
              />
              <div className="ex-flex">
                {errors > 0 && (
                  <button
                    className="s-btn accent"
                    onClick={() => {
                      repeat(true);
                      play(c);
                    }}
                  >
                    {t(errors === 1 ? "Повтори сгрешения въпрос" : "Повтори грешките")}
                  </button>
                )}
                <button
                  className={"s-btn" + (errors ? "" : " accent")}
                  onClick={() => (rows.length ? play(c) : edit())}
                >
                  {t(
                    !rows.length
                      ? "Добави въпрос"
                      : completed === rows.length
                        ? "Повтори всички"
                        : completed
                          ? "Продължи"
                          : "Започни",
                  )}
                </button>
                <button
                  className="s-ib"
                  style={{ marginLeft: "auto" }}
                  aria-label={t("Редактирай") + " · " + c.name}
                  onClick={edit}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="s-ib"
                  aria-label={t("Изтрий") + " · " + c.name}
                  onClick={() => ctx.open({ type: "record", entry: c, confirmRemove: true })}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          );
        })}
        {!visible.length && <p>{t(all.length ? "Няма съвпадащи дейности." : "Все още няма упражнения")}</p>}
      </div>
      {visible.length > max && (
        <button className="s-btn" onClick={() => show(max + 36)}>
          {t("Още дейности")}
        </button>
      )}
      <details open={!all.length}>
        <summary className="s-btn">{t("Ново упражнение")}</summary>
        <div className="ex-flex">
          <button className="s-btn" onClick={() => create(true)}>
            <Sparkles size={16} />
            {t("Генерирай от теорията")}
          </button>
          <button className="s-btn" onClick={() => create()}>
            <Pencil size={16} />
            {t("Напиши сам")}
          </button>
          {all.length > 1 && !!missed.length && (
            <button
              className="s-btn"
              onClick={() =>
                play({ ...card("review", "exercise", t("Повтори грешките")), ...questionFields(missed) })
              }
            >
              <History size={16} />
              {t("Повтори грешките")}
            </button>
          )}
        </div>
      </details>
      {active && (
        <Player
          ctx={ctx}
          card={active}
          preview={active.id === "review"}
          retry={retry}
          close={() => {
            play(null);
            repeat(false);
          }}
        />
      )}
    </div>
  );
}
