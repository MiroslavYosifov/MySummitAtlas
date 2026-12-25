"use client";
import { t as uiText } from "./i18n";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { questionLimit, questionTextLimit, type Card, type Question } from "./catalog";
import { useDraft } from "./Recovery";
import { Notice, type Context } from "./parts";

// The first pair stays in the original fields for old exercises, links and exports.
export function questions(c: Card): Question[] {
  return [{ question: c.details, answer: c.extra }, ...(c.moreQuestions || [])];
}
export function questionFields(rows: Question[]) {
  const [first = { question: "", answer: "" }, ...moreQuestions] = rows;
  return { details: first.question, extra: first.answer, moreQuestions };
}

export function savedQuestions(card: Card) {
  const rows = questions(card);
  return rows.length === 1 && !card.details.trim() && !card.extra.trim() ? [] : rows;
}

const blank: Question = { question: "", answer: "" };
export function QuestionActions({ card, ctx }: { card: Card; ctx: Context }) {
  const rows = savedQuestions(card);
  const [mode, setMode] = useState<"add" | "remove" | null>(null);
  const [draft, setDraft] = useState(blank);
  const [target, select] = useState<{ index: number; row: Question } | null>(null);
  const [error, warn] = useState("");
  const { api } = ctx;
  const backup = useDraft(
    "question-" + card.id,
    blank,
    draft,
    (q) => {
      setDraft(q);
      setMode("add");
    },
    false,
    true,
  );
  function close() {
    if (mode === "add") {
      backup.clear();
      setDraft(blank);
    }
    select(null);
    setMode(null);
    warn("");
  }
  function choose(index: number) {
    select(rows[index] ? { index, row: rows[index] } : null);
  }
  async function save() {
    if (api.saving) return;
    if (mode === "add" && (!draft.question.trim() || rows.length >= questionLimit)) return;
    if (
      mode === "remove" &&
      (!target || JSON.stringify(target.row) !== JSON.stringify(rows[target.index]))
    ) {
      warn(uiText("Списъкът е променен. Избери въпроса отново."));
      select(null);
      return;
    }
    const next =
      mode === "add"
        ? [...rows, { question: draft.question.trim(), answer: draft.answer.trim() }]
        : rows.filter((_, i) => i !== target?.index);
    if (next.length > 1 && next.some((q) => !q.question.trim()))
      return warn(uiText("Първо попълни празния въпрос чрез „Редактирай“."));
    const fields = questionFields(next);
    if (
      fields.moreQuestions.reduce((n, q) => n + q.question.length + q.answer.length, 0) >
      questionTextLimit
    )
      return warn(uiText("Раздели въпросите в две упражнения. Текстът е прекалено дълъг."));
    if (
      await api.store(
        { ...card, ...fields },
        mode === "add" ? uiText("Въпросът е добавен") : uiText("Въпросът е премахнат"),
      )
    )
      close();
  }
  return (
    <div className="lb-question-actions">
      {backup.bar}
      {!mode ? (
        <div className="lb-question-buttons">
          <button
            className="s-btn"
            type="button"
            disabled={api.saving || rows.length >= questionLimit}
            onClick={() => setMode("add")}
          >
            <Plus size={16} />
            {uiText("Добави въпрос")}
          </button>
          {!!rows.length && (
            <button
              className="s-btn lb-remove-question"
              type="button"
              disabled={api.saving}
              onClick={() => {
                if (rows.length === 1) choose(0);
                setMode("remove");
              }}
            >
              <Trash2 size={16} />
              {uiText("Премахни въпрос")}
            </button>
          )}
          {rows.length >= questionLimit && (
            <small>{uiText("Достигнат е лимитът от")}{" "}{questionLimit}{" "}{uiText("въпроса.")}</small>
          )}
        </div>
      ) : (
        <form
          className="lb-pair"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {mode === "add" ? (
            <>
              <label htmlFor="lb-new-question">{uiText("Въпрос")}{" "}{rows.length + 1}</label>
              <textarea
                id="lb-new-question"
                rows={3}
                maxLength={32000}
                autoFocus
                required
                value={draft.question}
                placeholder={uiText("Условие или въпрос")}
                onChange={(e) => {
                  setDraft({ ...draft, question: e.target.value });
                  warn("");
                }}
                disabled={api.saving}
              />
              <label htmlFor="lb-new-answer">{uiText("Отговор (по избор)")}</label>
              <textarea
                id="lb-new-answer"
                rows={2}
                maxLength={32000}
                value={draft.answer}
                placeholder={uiText("Верен отговор за проверка")}
                onChange={(e) => {
                  setDraft({ ...draft, answer: e.target.value });
                  warn("");
                }}
                disabled={api.saving}
              />
            </>
          ) : (
            <>
              <label htmlFor="lb-remove-question">{uiText("Кой въпрос да премахна?")}</label>
              <select
                id="lb-remove-question"
                autoFocus
                required
                disabled={api.saving}
                value={target?.index ?? ""}
                onChange={(e) => {
                  choose(e.target.value === "" ? -1 : Number(e.target.value));
                  warn("");
                }}
              >
                <option value="">{uiText("Избери въпрос")}</option>
                {rows.map((row, i) => (
                  <option key={i} value={i}>
                    {i + 1}. {row.question.slice(0, 100) || uiText("Без условие")}
                  </option>
                ))}
              </select>
              {target && <p className="lb-removal-preview">{target.row.question || uiText("Без условие")}</p>}
              <small className="u-muted">
                {uiText("Ще премахнеш въпроса заедно с отговора му. Упражнението ще остане.")}
              </small>
            </>
          )}
          {error && (
            <p className="s-error" role="alert">
              {error}
            </p>
          )}
          <Notice api={api} inline />
          <div className="lb-question-buttons">
            <button type="button" className="s-btn" disabled={api.saving} onClick={close}>
              {uiText("Отказ")}
            </button>
            <button
              type="submit"
              className={mode === "add" ? "s-btn accent" : "s-btn lb-confirm-remove"}
              disabled={
                api.saving ||
                (mode === "add" ? !draft.question.trim() || rows.length >= questionLimit : !target)
              }
            >
              {mode === "add" ? uiText("Запази въпроса") : uiText("Премахни избрания въпрос")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function QuestionEditor({ card, patch }: { card: Card; patch: (p: Partial<Card>) => void }) {
  const rows = questions(card);
  function change(i: number, field: keyof Question, value: string) {
    const updated = rows.map((r, j) => (i === j ? { ...r, [field]: value } : r));
    patch(questionFields(updated));
  }
  function focus(index: number) {
    requestAnimationFrame(() => document.getElementById("lb-question-" + index)?.focus());
  }
  return (
    <div className="lb-questions">
      {rows.map((q, i) => (
        <div className="lb-pair" key={i}>
          <div className="lb-row">
            <label htmlFor={"lb-question-" + i}>{uiText("Въпрос")}{" "}{i + 1}</label>
            {rows.length > 1 && (
              <button
                type="button"
                className="s-ib"
                aria-label={uiText("Премахни въпрос ") + (i + 1)}
                onClick={() => {
                  patch(questionFields(rows.filter((_, j) => i !== j)));
                  focus(Math.min(i, rows.length - 2));
                }}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
          <textarea
            id={"lb-question-" + i}
            value={q.question}
            rows={3}
            maxLength={32000}
            placeholder={uiText("Условие или въпрос")}
            required={rows.length > 1}
            onChange={(e) => change(i, "question", e.target.value)}
          />
          <label htmlFor={"lb-answer-" + i}>
            {uiText("Отговор")}{" "}{i + 1} <span className="u-muted">{uiText("(по избор)")}</span>
          </label>
          <textarea
            id={"lb-answer-" + i}
            aria-label={uiText("Отговор ") + (i + 1)}
            rows={2}
            placeholder={uiText("Верен отговор за проверка")}
            maxLength={32000}
            value={q.answer}
            onChange={(e) => change(i, "answer", e.target.value)}
          />
        </div>
      ))}
      {rows.length < questionLimit ? (
        <button
          className="s-btn"
          type="button"
          onClick={() => {
            patch(questionFields([...rows, { question: "", answer: "" }]));
            focus(rows.length);
          }}
        >
          <Plus size={16} />
          {uiText("Добави въпрос")}
        </button>
      ) : (
        <small>{uiText("Достигнат е лимитът от")}{" "}{questionLimit}{" "}{uiText("въпроса.")}</small>
      )}
    </div>
  );
}

export function correctAnswer(expected: string, input: string) {
  const normalize = (text: string) =>
    text.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("bg");
  return !!expected.trim() && normalize(expected) === normalize(input);
}
function Answer({ row, n, xor }: { row: Question; n: number; xor: boolean }) {
  const [value, set] = useState(""),
    [checked, check] = useState(false),
    [shown, reveal] = useState(false);
  const solution = !!row.answer.trim();
  const correct = correctAnswer(row.answer, value);
  return (
    <section className="x-lab lb-answer" aria-label={uiText("Въпрос ") + n}>
      <strong>{uiText("Въпрос")}{" "}{n}</strong>
      {row.question && <p>{row.question}</p>}
      <form
        className="lb-check"
        onSubmit={(e) => {
          e.preventDefault();
          if (solution && value.trim()) check(true);
        }}
      >
        <textarea
          aria-label={uiText("Твоят отговор ") + n}
          placeholder={uiText("Твоят отговор")}
          rows={2}
          value={value}
          onChange={(e) => {
            set(e.target.value);
            check(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && solution && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (value.trim()) check(true);
            }
          }}
        />
        {solution && (
          <button className="s-btn accent" disabled={!value.trim()}>
            {uiText("Провери")}
          </button>
        )}
      </form>
      {checked && (
        <p className={correct ? "lb-right" : "lb-retry"} role="status">
          {correct ? uiText("Верен отговор!") : uiText("Опитай отново.")}
        </p>
      )}
      {solution ? (
        <button type="button" className="s-link" aria-expanded={shown} onClick={() => reveal(!shown)}>
          {shown ? uiText("Скрий решението") : uiText("Покажи решението")}
        </button>
      ) : (
        <small className="u-muted">{uiText("Свободен отговор без автоматична проверка")}</small>
      )}
      {solution && shown && (
        <p>
          {row.answer}
          {xor &&
            row.answer === "6" &&
            uiText(" · Еднаквите числа се анулират по двойки при XOR. Остава 0 XOR 6 = 6.")}
        </p>
      )}
    </section>
  );
}
export function Practice({ card }: { card: Card }) {
  const rows = savedQuestions(card);
  if (!rows.length) return null;
  const counts = new Map<string, number>();
  const keys = rows.map((row) => {
    const key = JSON.stringify(row);
    const n = counts.get(key) || 0;
    counts.set(key, n + 1);
    return card.id + "-" + n + "-" + key;
  });
  return (
    <div className="lb-questions">
      {rows.map((row, i) => (
        <Answer key={keys[i]} row={row} n={i + 1} xor={card.id === "card-xor" && i === 0} />
      ))}
    </div>
  );
}
