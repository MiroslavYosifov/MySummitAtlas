"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  type Question,
  type Card,
  questionLimit,
  questionTextSize,
  questionTextLimit,
} from "@/shared/workspace/catalog";
import type { Context } from "../workspace/context";
import { savedQuestions, correctAnswer, questionFields } from "./questionRules";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import { mistakes } from "../labs/exercises/rules";
import { Player } from "../labs/exercises/Player";
import { Notice } from "../ui/Notice";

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
    if (questionTextSize(fields.moreQuestions) > questionTextLimit)
      return warn(uiText("Раздели въпросите в две упражнения. Текстът е прекалено дълъг."));
    if (
      await api.store(
        { ...card, ...fields, status: card.results && !card.steps.length ? 0 : card.status },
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
            <small>
              {uiText("Достигнат е лимитът от")} {questionLimit} {uiText("въпроса.")}
            </small>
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
              <label htmlFor="lb-new-question">
                {uiText("Въпрос")} {rows.length + 1}
              </label>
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
              {target && (
                <p className="lb-removal-preview">{target.row.question || uiText("Без условие")}</p>
              )}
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

function Answer({ row, n, xor }: { row: Question; n: number; xor: boolean }) {
  const [value, set] = useState(""),
    [checked, check] = useState(false),
    [shown, reveal] = useState(false);
  const solution = !!row.answer.trim();
  const correct = correctAnswer(row.answer, value);
  return (
    <section className="x-lab lb-answer" aria-label={uiText("Въпрос ") + n}>
      <strong>
        {uiText("Въпрос")} {n}
      </strong>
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

function QuickPractice({ card }: { card: Card }) {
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

export function Practice({ card, ctx }: { card: Card; ctx: Context }) {
  const [active, play] = useState<"all" | "retry" | null>(null);
  const rows = savedQuestions(card);
  const complete = !!card.results?.length && card.results.every(Boolean);
  const errors = complete ? mistakes([card]).length : 0;
  if (!rows.length) return null;
  return (
    <>
      <div className="ex-flex">
        <button className="s-btn accent" onClick={() => play("all")}>
          {uiText(complete ? "Повтори всички" : card.results?.some(Boolean) ? "Продължи" : "Започни")} · {rows.length}
        </button>
        {errors > 0 && (
          <button className="s-btn" onClick={() => play("retry")}>
            {uiText(errors === 1 ? "Повтори сгрешения въпрос" : "Повтори грешките")}
          </button>
        )}
        {active && <Player card={card} ctx={ctx} retry={active === "retry"} close={() => play(null)} />}
      </div>
      {(!card.exerciseMode || card.exerciseMode === "practice") &&
        rows.every((q) => !q.format || q.format === "open") && <QuickPractice card={card} />}
    </>
  );
}
