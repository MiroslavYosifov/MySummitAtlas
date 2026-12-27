"use client";
import { useState, useRef } from "react";
import { ArrowUp, ArrowDown } from "lucide-react";
import { move, type Card, type Question } from "@/shared/workspace/catalog";
import type { Context } from "../../workspace/context";
import { Dialog } from "../../ui/Dialog";
import { Notice } from "../../ui/Notice";
import { t } from "../../i18n";
import { savedQuestions } from "../../learning/questionRules";
import { choice, isCorrect, lines, pairs, shuffled, solution } from "./rules";

type Results = NonNullable<Card["results"]>;
export function Progress({ results, current = -1 }: { results: Results; current?: number }) {
  return (
    <div className="ex-progress" aria-hidden>
      {results.map((r, i) => (
        <i key={i} className={i === current ? "current" : r || ""} />
      ))}
    </div>
  );
}

export function Player({
  card,
  ctx,
  close,
  preview = false,
  retry = false,
}: {
  card: Card;
  retry?: boolean;
  close: () => void;
} & ({ ctx: Context; preview?: boolean } | { ctx?: never; preview: true })) {
  const baseline = useRef(JSON.stringify(card.results));
  const rows = savedQuestions(card);
  const mode = card.exerciseMode || "practice";
  const [results, set] = useState<Results>(() =>
    retry && card.results?.includes("wrong")
      ? card.results.map((r) => (r === "wrong" ? null : r))
      : !preview && card.results?.includes(null)
        ? card.results
        : rows.map(() => null),
  );
  const [history, record] = useState(() => rows.map((_, i) => i).filter((i) => results[i]));
  const [order, reorder] = useState(() => {
    const list = rows.map((_, i) => i).filter((i) => !results[i]);
    return card.shuffle ? shuffled(list) : list;
  });
  const [at, next] = useState(0);
  const index = order[at],
    q = rows[index];
  const [dirty, mark] = useState(false);
  const [failed, fail] = useState(false);
  async function persist(values: Results) {
    if (preview || !ctx) return true;
    const current = ctx.cards.find((x) => x.id === card.id);
    if (
      !current ||
      JSON.stringify(current.results) !== baseline.current ||
      JSON.stringify(savedQuestions(current)) !== JSON.stringify(rows)
    ) {
      fail(true);
      return false;
    }
    const ok = await ctx.api.store(
      {
        ...current,
        results: values,
        status: current.steps.length ? current.status : values.includes(null) ? 1 : 2,
      },
      t("Резултатът е запазен"),
    );
    fail(!ok);
    if (ok) {
      baseline.current = JSON.stringify(values);
      mark(false);
    }
    return ok;
  }
  async function exit() {
    if (ctx?.api.saving) return;
    if (!dirty || (await persist(results))) close();
  }
  function grade(verdict: Results[number]) {
    record([...history, index]);
    const updated = results.slice();
    updated[index] = verdict;
    set(updated);
    mark(true);
    if (mode === "test" || mode === "cards" || q.format === "flash") advance(updated);
  }
  function advance(updated = results) {
    next(at + 1);
    if (at + 1 === order.length) void persist(updated);
  }
  const test = mode === "test",
    done = results.filter(Boolean).length;
  return (
    <Dialog fullscreen title={card.name} close={() => void exit()}>
      <div className="lesson ex-player">
        <div className="ex-between">
          <b>{card.name || t("Проба")}</b>
          <button className="ex-plain" onClick={() => void exit()}>
            {t("Изход")}
          </button>
        </div>
        <Progress
          results={rows.map((_, i) => (i < done ? (test && q ? "answered" : results[history[i]]) : null))}
          current={q ? done - (results[index] ? 1 : 0) : -1}
        />
        {q ? (
          <Round
            key={index}
            q={q}
            number={done + (results[index] ? 0 : 1)}
            total={rows.length}
            mode={mode}
            verdict={results[index]}
            grade={grade}
            advance={() => advance()}
            xor={card.id === "card-xor" && index === 0}
          />
        ) : (
          <div className="ex-stack">
            <h1>{t("Резултати")}</h1>

            <b>
              {t("Верни")} · {results.filter((r) => r === "correct").length} / {rows.length}
            </b>
            {rows.map((row, i) => (
              <div className="ex-box ex-summary" key={i}>
                <strong>
                  {i + 1}. {row.question}
                </strong>
                <span className={"ex-" + results[i]}>
                  {results[i] === "correct"
                    ? t("Верен отговор!")
                    : results[i] === "wrong"
                      ? t("Грешен отговор")
                      : t("Без оценка")}
                </span>
                {row.answer && <p>{solution(row)}</p>}
                {row.explanation && <p>{row.explanation}</p>}
              </div>
            ))}
            <div className="ex-between">
              {results.includes("wrong") && (
                <button
                  className="s-btn"
                  disabled={ctx?.api.saving}
                  onClick={() => {
                    record(history.filter((i) => results[i] !== "wrong"));
                    reorder(rows.map((_, i) => i).filter((i) => results[i] === "wrong"));
                    set(results.map((r) => (r === "wrong" ? null : r)));
                    next(0);
                    mark(true);
                  }}
                >
                  {t("Повтори грешките")}
                </button>
              )}
              <button className="s-btn accent" disabled={ctx?.api.saving} onClick={() => void exit()}>
                {t("Готово")}
              </button>
            </div>
          </div>
        )}
        {failed && ctx && (
          <>
            {!ctx.api.error && (
              <p role="alert">{t("Има промяна в друг раздел. Обнови данните и повтори редакцията.")}</p>
            )}
            <Notice api={ctx.api} inline />
            <button className="s-link" onClick={close}>
              {t("Изход без запазване")}
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}

function Round({
  q,
  number,
  total,
  mode,
  verdict,
  grade,
  advance,
  xor,
}: {
  q: Question;
  number: number;
  total: number;
  mode: Card["exerciseMode"];
  verdict: Results[number];
  grade: (r: Results[number]) => void;
  advance: () => void;
  xor: boolean;
}) {
  const [value, set] = useState(""),
    [hint, reveal] = useState(false),
    [flipped, flip] = useState(false);
  const [steps, sort] = useState(() => (q.format === "order" ? shuffled(lines(q.answer)) : []));
  const [matches, match] = useState<string[]>(() =>
    q.format === "pairs" ? pairs(q.answer).map(() => "") : [],
  );
  const [rights] = useState(() => (q.format === "pairs" ? shuffled(pairs(q.answer).map((x) => x[1])) : []));
  const test = mode === "test",
    flash = mode === "cards" || (q.format === "flash" && !test);
  const response =
    q.format === "order" ? steps.join("\n") : q.format === "pairs" ? matches.join("\n") : value;
  const valid = q.format === "pairs" ? matches.every(Boolean) : !!response.trim();
  const options = q.format === "boolean" ? ["true", "false"] : q.options || [];
  return (
    <section className="ex-stack">
      <div>
        <p>
          {t("Въпрос")} {number} / {total}
        </p>
        <h1>{q.question}</h1>
      </div>
      {flash ? (
        flipped ? (
          <div className="ex-box ex-summary">
            {solution(q) || t("Без оценка")}
            {q.explanation && <p>{q.explanation}</p>}
          </div>
        ) : (
          <button className="s-btn accent" onClick={() => flip(true)}>
            {t("Покажи отговора")}
          </button>
        )
      ) : (
        <fieldset disabled={!!verdict} className="ex-stack">
          {choice(q.format) || q.format === "boolean" ? (
            options.map((opt, i) => {
              const active = lines(value).includes(opt.trim());
              return (
                <button
                  key={i}
                  className="ex-answer"
                  aria-pressed={active}
                  onClick={() =>
                    set(
                      q.format === "multiple"
                        ? (active
                            ? lines(value).filter((x) => x !== opt.trim())
                            : [...lines(value), opt.trim()]
                          ).join("\n")
                        : opt.trim(),
                    )
                  }
                >
                  {q.format === "boolean" ? t(opt === "true" ? "Вярно" : "Грешно") : opt}
                </button>
              );
            })
          ) : q.format === "order" ? (
            steps.map((step, i) => (
              <div key={i} className="ex-between ex-answer">
                <span>{step}</span>
                <div className="ex-flex">
                  {[-1, 1].map((d) => (
                    <button
                      className="s-ib"
                      key={d}
                      disabled={!steps[i + d]}
                      aria-label={t(d < 0 ? "Нагоре" : "Надолу")}
                      onClick={() => sort(move(steps, i, i + d))}
                    >
                      {d < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                    </button>
                  ))}
                </div>
              </div>
            ))
          ) : q.format === "pairs" ? (
            pairs(q.answer).map(([term], i) => (
              <label className="ex-pair" key={i}>
                {term}
                <select
                  value={matches[i]}
                  onChange={(e) => match(matches.map((v, j) => (i === j ? e.target.value : v)))}
                >
                  <option value="">{t("Избери")}</option>
                  {rights.map((x, k) => (
                    <option key={k}>{x}</option>
                  ))}
                </select>
              </label>
            ))
          ) : q.format === "number" ? (
            <label className="ex-flex">
              <input
                aria-label={t("Твоят отговор")}
                inputMode="decimal"
                value={value}
                onChange={(e) => set(e.target.value)}
              />
              {q.unit}
            </label>
          ) : (
            <textarea
              rows={q.format === "code" ? 8 : 4}
              className={q.format === "code" ? "ex-code" : ""}
              aria-label={t("Твоят отговор")}
              placeholder={t("Твоят отговор")}
              value={value}
              onChange={(e) => set(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  q.format !== "code" &&
                  valid &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  grade(!q.answer.trim() ? "answered" : isCorrect(q, response) ? "correct" : "wrong");
                }
              }}
            />
          )}
        </fieldset>
      )}
      {hint && <aside className="ex-hint">{q.hint}</aside>}
      {verdict && !test && (
        <div role="status" className="ex-box ex-summary">
          <strong className={"ex-" + verdict}>
            {verdict === "correct"
              ? t("Верен отговор!")
              : verdict === "wrong"
                ? t("Грешен отговор")
                : t("Без оценка")}
          </strong>
          {q.answer && (
            <p>
              {solution(q)}{" "}
              {xor &&
                q.answer === "6" &&
                t(" · Еднаквите числа се анулират по двойки при XOR. Остава 0 XOR 6 = 6.")}
            </p>
          )}
          {q.explanation && <p>{q.explanation}</p>}
        </div>
      )}
      <div className="ex-between">
        {q.hint && !test && !verdict ? (
          <button className="s-btn" onClick={() => reveal(!hint)}>
            {t(hint ? "Скрий подсказката" : "Покажи подсказка")}
          </button>
        ) : (
          <span />
        )}
        {flash ? (
          flipped && (
            <div className="ex-flex">
              <button className="s-btn" onClick={() => grade("wrong")}>
                {t("Не знам")}
              </button>
              <button className="s-btn accent" onClick={() => grade("correct")}>
                {t("Знам")}
              </button>
            </div>
          )
        ) : verdict ? (
          <button className="s-btn accent" onClick={advance}>
            {t(number === total ? "Резултати" : "Напред")}
          </button>
        ) : (
          <button
            className="s-btn accent"
            disabled={!valid}
            onClick={() =>
              grade(!q.answer.trim() ? "answered" : isCorrect(q, response) ? "correct" : "wrong")
            }
          >
            {t(test || !q.answer.trim() ? "Напред" : "Провери")}
          </button>
        )}
      </div>
    </section>
  );
}
