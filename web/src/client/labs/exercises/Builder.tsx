"use client";
import { useState, useRef, useLayoutEffect, type ReactNode } from "react";
import { ArrowUp, ArrowDown, Copy, Minimize2, Trash2, Sparkles, X } from "lucide-react";
import {
  move,
  exerciseModes,
  questionTypes,
  questionLimit,
  questionTextSize,
  questionTextLimit,
  statuses,
  type Card,
  type Question,
} from "@/shared/workspace/catalog";
import { t } from "../../i18n";
import type { Context } from "../../workspace/context";
import { Notice } from "../../ui/Notice";
import { Dialog } from "../../ui/Dialog";
import { questions, questionFields } from "../../learning/questionRules";
import { blank, choice, formats, formatName, lines, modes, pasted, validate } from "./rules";
import { Player } from "./Player";
import { Generator } from "./Generator";

type Props = {
  ctx: Context;
  card: Card;
  patch: (p: Partial<Card>) => void;
  extras: ReactNode;
  backup: ReactNode;
  issue: string;
  existing: boolean;
  generate?: boolean;
  save: () => Promise<void>;
  remove: () => Promise<void>;
  discard: () => void;
  dirty: boolean;
  /** Returns to the short form. Offered only while it can show every question. */
  collapse?: () => void;
};
export function Builder({
  ctx,
  card,
  patch,
  extras,
  backup,
  issue,
  existing,
  generate,
  save,
  remove,
  discard,
  dirty,
  collapse,
}: Props) {
  const rows = questions(card);
  const [selected, select] = useState(0),
    [picker, pick] = useState(!existing && !generate && rows.length === 1 && !rows[0].question),
    [creating, generateMore] = useState(!!generate),
    [preview, tryIt] = useState(false),
    [error, warn] = useState("");
  const screen = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dialog = screen.current?.closest("dialog");
    if (dialog) dialog.scrollTop = 0;
  }, [creating, picker, selected]);
  const at = Math.min(selected, rows.length - 1),
    q = rows[at];
  const empty = rows.length === 1 && !q.question && !q.answer && !q.format && !q.hint && !q.explanation;
  const capacity = questionLimit - rows.length + Number(empty);
  function close() {
    if (ctx.api.saving) return;
    if (creating) return generateMore(false);
    if (picker && !empty) return pick(false);
    if (!dirty || window.confirm(t("Да отхвърля ли незапазените промени?"))) {
      discard();
      ctx.open(null);
    }
  }
  function update(list: Question[], index = at) {
    patch({ ...questionFields(list), ...(card.results && !card.steps.length ? { status: 0 } : {}) });
    select(index);
    pick(false);
    warn("");
  }
  function add(items: Question[]) {
    if (!items.length || items.length > capacity) return warn(t("Провери броя и формата на въпросите."));
    const base = empty ? [] : rows;
    update([...base, ...items], base.length);
    generateMore(false);
  }
  function check(test = false) {
    if (!test && !card.name.trim()) return warn(t("Въведи име."));
    const i = rows.findIndex((row) => validate(row));
    if (
      i >= 0 &&
      !(empty && !test) &&
      !(existing && !test && !q.format && rows.length === 1 && q.answer && !q.question)
    ) {
      select(i);
      pick(false);
      return warn(validate(rows[i]));
    }
    if (questionTextSize(rows.slice(1)) > questionTextLimit)
      return warn(t("Раздели въпросите в две упражнения. Текстът е прекалено дълъг."));
    if (test) tryIt(true);
    else void save();
  }
  const setQ = (next: Question) => update(rows.map((x, i) => (i === at ? next : x)));
  return (
    <Dialog fullscreen title={card.name || t("Ново упражнение")} close={close}>
      <div
        ref={screen}
        className="lesson ex-builder"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (!creating && !preview && !ctx.api.saving) check();
          }
        }}
      >
        <div className="ex-between">
          <div className="lb-trail">
            {t("База знания")} › <b>{t("Упражнения")}</b>
          </div>
          <div className="ex-flex">
            {collapse && !creating && rows.every((row) => !row.format || row.format === "open") && (
              <button className="s-ib" onClick={collapse} aria-label={t("Кратък вид")} title={t("Кратък вид")}>
                <Minimize2 size={18} />
              </button>
            )}
            <button className="s-ib" onClick={close} aria-label={t("Затвори")}>
              <X size={20} />
            </button>
          </div>
        </div>
        {creating ? (
          <Generator
            ctx={ctx}
            back={() => generateMore(false)}
            capacity={capacity}
            add={add}
          />
        ) : (
          <>
            <div className="ex-between ex-header">
              <input
                className="ex-name"
                data-start={!existing || undefined}
                aria-label={t("Име")}
                maxLength={120}
                value={card.name}
                placeholder={t("Име на упражнението")}
                onChange={(e) => {
                  patch({ name: e.target.value });
                  warn("");
                }}
              />
              <div className="ex-flex">
                {backup}
                <button className="s-btn" onClick={() => check(true)}>
                  {t("Пробвай")}
                </button>
                <button className="s-btn accent" disabled={ctx.api.saving} onClick={() => check()}>
                  {t("Запази упражнението")}
                </button>
              </div>
            </div>
            {(error || issue) && (
              <p role="alert" className="s-error">
                {error || issue}
              </p>
            )}
            <Notice api={ctx.api} inline />
            <div className="ex-grid">
              <aside className="ex-stack ex-sidebar">
                <div className="ex-between">
                  <b>{t("Въпроси")}</b>
                  <small>{empty ? 0 : rows.length}</small>
                </div>
                <div className="ex-index">
                  {!empty &&
                    rows.map((row, i) => {
                      const Icon = formats[row.format || "open"][2];
                      return (
                        <button
                          key={i}
                          className="ex-tile"
                          aria-pressed={!picker && at === i}
                          onClick={() => {
                            select(i);
                            pick(false);
                            warn("");
                          }}
                        >
                          <Icon />
                          <span>
                            <span>
                              {i + 1}. {row.question || t("Без условие")}
                            </span>
                            <small>{formatName(row)}</small>
                          </span>
                        </button>
                      );
                    })}
                </div>
                <button className="s-btn ex-dashed" disabled={!capacity} onClick={() => pick(true)}>
                  + {t("Добави въпрос")}
                </button>
                <button
                  className="s-btn ex-soft"
                  disabled={!capacity}
                  onClick={() => generateMore(true)}
                >
                  <Sparkles size={16} />
                  {t("Генерирай въпроси")}
                </button>
              </aside>
              <section className="ex-box ex-main ex-stack">
                {picker ? (
                  <Picker add={add} cancel={() => pick(false)} capacity={capacity} />
                ) : (
                  <>
                    <div className="ex-between">
                      <div className="ex-flex">
                        <h2>
                          {t("Въпрос")} {at + 1}
                        </h2>
                        <select
                          aria-label={t("Тип на въпроса")}
                          value={q.format || "open"}
                          onChange={(e) => {
                            const type = questionTypes.find((k) => k === e.target.value)!;
                            const next = blank(type);
                            setQ({
                              ...next,
                              question: q.question,
                              hint: q.hint,
                              explanation: q.explanation,
                              ...(type === "boolean"
                                ? {}
                                : choice(type)
                                  ? choice(q.format)
                                    ? {
                                        options: q.options,
                                        answer: type === "single" ? lines(q.answer)[0] || "" : q.answer,
                                      }
                                    : {
                                        options: [q.answer.slice(0, 500).replaceAll("\n", " "), "", ""],
                                        answer: "",
                                      }
                                  : { answer: q.answer }),
                            });
                          }}
                        >
                          {questionTypes.map((k) => (
                            <option key={k} value={k}>
                              {t(formats[k][0])}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="ex-flex">
                        {[-1, 1].map((d) => (
                          <button
                            key={d}
                            className="s-ib"
                            aria-label={t(d < 0 ? "Нагоре" : "Надолу")}
                            disabled={!rows[at + d]}
                            onClick={() => update(move(rows, at, at + d), at + d)}
                          >
                            {d < 0 ? <ArrowUp size={17} /> : <ArrowDown size={17} />}
                          </button>
                        ))}
                        <button
                          className="s-ib"
                          aria-label={t("Дублирай")}
                          disabled={!capacity || empty}
                          onClick={() =>
                            update([...rows.slice(0, at + 1), q, ...rows.slice(at + 1)], at + 1)
                          }
                        >
                          <Copy size={16} />
                        </button>
                        <button
                          className="s-ib ex-wrong"
                          aria-label={t("Премахни въпрос")}
                          onClick={() => {
                            if (q.question && !window.confirm(t("Премахни въпрос") + "?")) return;
                            update(
                              rows.filter((_, i) => at !== i),
                              Math.max(0, at - 1),
                            );
                            if (rows.length === 1) pick(true);
                          }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <Fields
                      q={q}
                      change={(p) => setQ({ ...q, ...p })}
                      others={rows.filter((_, i) => i !== at)}
                    />
                  </>
                )}
              </section>
              <aside className="ex-stack ex-settings">
                <div className="ex-stack">
                  <b>{t("Начин на решаване")}</b>
                  {exerciseModes.map((k) => (
                    <button
                      key={k}
                      className="ex-tile"
                      aria-pressed={(card.exerciseMode || "practice") === k}
                      onClick={() => patch({ exerciseMode: k })}
                    >
                      <span>
                        {t(modes[k][0])}
                        <small>{t(modes[k][1])}</small>
                      </span>
                    </button>
                  ))}
                </div>
                <label className="ex-flex">
                  <input
                    type="checkbox"
                    checked={!!card.shuffle}
                    onChange={() => patch({ shuffle: !card.shuffle })}
                  />
                  {t("Разбъркай въпросите")}
                </label>
                <div className="ex-divider" />
                {!card.steps.length && (
                  <label>
                    {t("Статус")}
                    <select
                      value={card.status}
                      onChange={(e) => patch({ status: Number(e.target.value) })}
                    >
                      {statuses.exercise!.map((s, i) => (
                        <option value={i} key={s}>
                          {t(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {extras}
                {existing && (
                  <button
                    className="s-link ex-wrong"
                    disabled={ctx.api.saving}
                    onClick={() => {
                      if (window.confirm(t("Да изтрия ли „") + card.name + "“?")) void remove();
                    }}
                  >
                    {t("Изтрий")}
                  </button>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
      {preview && <Player card={card} ctx={ctx} preview close={() => tryIt(false)} />}
    </Dialog>
  );
}

function Picker({
  add,
  cancel,
  capacity,
}: {
  add: (rows: Question[]) => void;
  cancel: () => void;
  capacity: number;
}) {
  const [raw, set] = useState("");
  const list = pasted(raw);
  return (
    <>
      <div className="ex-between">
        <h2>{t("Избери тип въпрос")}</h2>
        <button className="s-btn" onClick={cancel}>
          {t("Отказ")}
        </button>
      </div>
      {["Избор", "Писане", "Подреждане и запомняне"].map((label, i) => (
        <div className="ex-stack" key={label}>
          <small>{t(label)}</small>
          <div className="ex-types">
            {questionTypes.slice([0, 3, 7][i], [3, 7, 10][i]).map((k) => {
              const [name, desc, Icon] = formats[k];
              return (
                <button key={k} className="ex-tile" onClick={() => add([blank(k)])}>
                  <Icon />
                  <span>
                    {t(name)}
                    <small>{t(desc)}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="ex-divider" />
      <label>
        {t("Или постави няколко наведнъж")}
        <textarea
          rows={3}
          maxLength={questionTextLimit}
          placeholder={t("По един на ред, въпрос | отговор")}
          value={raw}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div>
        <button
          className="s-btn"
          disabled={
            !list.length ||
            list.length > capacity ||
            list.length !== lines(raw).length ||
            list.some((r) => r.question.length > 32000 || r.answer.length > 32000)
          }
          onClick={() => add(list)}
        >
          {t("Добави въпросите")} · {list.length}
        </button>
      </div>
    </>
  );
}

function Fields({
  q,
  change,
  others,
}: {
  q: Question;
  change: (p: Partial<Question>) => void;
  others: Question[];
}) {
  const opts = q.options || [],
    correct = lines(q.answer);
  const suggestions = Array.from(
    new Set(
      others
        .map((r) => r.answer.trim())
        .filter((x) => x && x.length <= 500 && !x.includes("\n") && !opts.includes(x)),
    ),
  ).slice(0, 3);
  function apply(options: string[], selected: number[]) {
    change({
      options,
      answer: options
        .filter((_, i) => selected.includes(i))
        .map((v) => v.trim())
        .filter(Boolean)
        .join("\n"),
    });
  }
  const selected = opts.flatMap((x, i) => (correct.includes(x.trim()) ? [i] : []));
  const label =
    q.format === "pairs"
      ? "По една двойка на ред, понятие | значение"
      : q.format === "order"
        ? "Стъпки в правилния ред, по една на ред"
        : q.format === "gaps"
          ? "Липсващи думи в правилния ред"
          : "Отговор";
  return (
    <>
      <label>
        {t("Въпрос")}
        <textarea
          rows={3}
          maxLength={32000}
          value={q.question}
          placeholder={t("Условие или въпрос")}
          onChange={(e) => change({ question: e.target.value })}
        />
      </label>
      {choice(q.format) ? (
        <div className="ex-stack">
          <b>{t("Маркирай верния отговор.")}</b>
          {opts.map((x, i) => (
            <div className={"ex-option" + (selected.includes(i) ? " right" : "")} key={i}>
              <input
                type={q.format === "single" ? "radio" : "checkbox"}
                name="correct"
                checked={selected.includes(i)}
                aria-label={t("Верен") + " " + (i + 1)}
                disabled={!x.trim()}
                onChange={(e) =>
                  apply(
                    opts,
                    q.format === "single"
                      ? [i]
                      : e.target.checked
                        ? [...selected, i]
                        : selected.filter((j) => j !== i),
                  )
                }
              />
              <input
                aria-label={t("Вариант") + " " + (i + 1)}
                maxLength={500}
                value={x}
                onChange={(e) =>
                  apply(
                    opts.map((v, j) => (i === j ? e.target.value : v)),
                    selected,
                  )
                }
              />
              {selected.includes(i) && <small>{t("Верен")}</small>}
              <button
                className="s-ib"
                disabled={opts.length <= 2}
                aria-label={t("Премахни") + " " + (i + 1)}
                onClick={() =>
                  apply(
                    opts.filter((_, j) => i !== j),
                    selected.filter((j) => j !== i).map((j) => (j > i ? j - 1 : j)),
                  )
                }
              >
                <X size={15} />
              </button>
            </div>
          ))}
          <div className="ex-flex">
            <button
              className="s-btn"
              disabled={opts.length >= 12}
              onClick={() => change({ options: [...opts, ""] })}
            >
              + {t("Вариант")}
            </button>
            {suggestions.length > 0 && (
              <button
                className="s-btn ex-soft"
                disabled={opts.length >= 12}
                onClick={() =>
                  change({ options: [...opts.filter((x) => x.trim()), ...suggestions].slice(0, 12) })
                }
              >
                {t("Предложи грешни отговори")}
              </button>
            )}
          </div>
        </div>
      ) : q.format === "boolean" ? (
        <div className="ex-pair">
          {["true", "false"].map((v) => (
            <button
              key={v}
              className="ex-tile"
              aria-pressed={q.answer === v}
              onClick={() => change({ answer: v })}
            >
              {t(v === "true" ? "Вярно" : "Грешно")}
            </button>
          ))}
        </div>
      ) : (
        <label>
          {t(label)}
          <textarea
            className={q.format === "code" ? "ex-code" : ""}
            rows={3}
            maxLength={32000}
            value={q.answer}
            onChange={(e) => change({ answer: e.target.value })}
          />
        </label>
      )}
      {q.format === "number" && (
        <div className="ex-pair">
          <label>
            {t("Допустима грешка")}
            <input
              type="number"
              min="0"
              step="any"
              value={q.tolerance ?? ""}
              onChange={(e) => change({ tolerance: Math.max(0, Number(e.target.value)) })}
            />
          </label>
          <label>
            {t("Мерна единица")}
            <input
              maxLength={50}
              value={q.unit || ""}
              onChange={(e) => change({ unit: e.target.value })}
            />
          </label>
        </div>
      )}
      <div className="ex-divider" />
      <div className="ex-pair">
        {(["hint", "explanation"] as const).map((k) => (
          <label key={k}>
            <span>
              {t(k === "hint" ? "Подсказка" : "Обяснение")} <small>{t("(по избор)")}</small>
            </span>
            <textarea
              rows={3}
              maxLength={2000}
              value={q[k] || ""}
              onChange={(e) => change({ [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
    </>
  );
}
