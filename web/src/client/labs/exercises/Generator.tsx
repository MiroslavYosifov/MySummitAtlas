"use client";
import { useState } from "react";
import { RefreshCw, Minus, Plus } from "lucide-react";
import type { Context } from "../../workspace/context";
import type { Topic } from "@/shared/labs/labTree";
import type { Question } from "@/shared/workspace/catalog";
import { t } from "../../i18n";
import { formats, formatName, lines, mistakes, shuffled, solution } from "./rules";

const kinds = ["single", "boolean", "gaps", "pairs", "order", "open"] as const;
type Kind = (typeof kinds)[number];
type Item = { row: Question; selected: boolean };

function material(text: string) {
  return lines(
    text
      .replace(/^\s*\x60\x60\x60[^\n]*\n[\s\S]*?^\s*\x60\x60\x60\s*$/gm, "\n")
      .replace(/^\s*(?:\||#{1,6} |\?\? ).*$/gm, "")
      .replace(/^\s*\x60\x60\x60.*$/gm, "")
      .replace(/[*#_\x60>|]/g, " ")
      .replace(/([.!?])\s+/g, "$1\n"),
  )
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter((x) => x.length > 5 && x.length <= 500 && /\p{L}/u.test(x) && x.includes(" "));
}
// Derive prompts from the selected excerpts only. No account data leaves the browser.
function make(kind: Kind, source: string[], i: number, level: number): Question {
  const sentence = source[i % source.length];
  const words = sentence.split(" ");
  const keywords = Array.from(new Set(source.flatMap((s) => s.match(/[\p{L}\d-]{3,}/gu) || [])));
  const terms = words
    .filter((w) => w.length >= 3 && !sentence.includes(w, sentence.indexOf(w) + w.length))
    .sort((a, b) => b.length - a.length);
  const target = terms[(i + level) % Math.max(1, terms.length)] || words[0],
    answer = target.match(/[\p{L}\d-]+/u)?.[0] || words.find((w) => /\p{L}/u.test(w))!;
  const question = sentence.replace(answer, "____");
  if (kind === "single") {
    const alternatives = shuffled(
      keywords.filter((x) => x.toLowerCase() !== answer.toLowerCase()),
    ).slice(0, 3);
    if (alternatives.length)
      return {
        question,
        answer,
        format: kind,
        options: shuffled([answer, ...alternatives]),
        explanation: sentence,
      };
  }
  if (kind === "boolean") {
    const alt = shuffled(keywords.filter((x) => !sentence.includes(x)))[0];
    const wrong = !!alt && i % 2 === 1;
    return {
      question: wrong ? sentence.replace(answer, alt) : sentence,
      answer: wrong ? "false" : "true",
      format: kind,
      explanation: sentence,
    };
  }
  if (kind === "pairs" && source.length > 1) {
    const matches = shuffled(source.filter((s) => s.includes(" ")))
      .slice(0, 4)
      .map((s) => {
        const words = s.split(" ");
        const cut = Math.ceil(words.length / 2);
        return words.slice(0, cut).join(" ") + " | " + words.slice(cut).join(" ");
      });
    if (matches.length > 1)
      return {
        format: kind,
        question: t("Свържи всяко начало с края на изречението."),
        answer: matches.join("\n"),
      };
  }
  if (kind === "order" && words.length > 1)
    return { format: kind, question: t("Подреди думите според текста."), answer: words.join("\n") };
  if (kind === "open")
    return {
      question:
        t("Как завършва изречението?") +
        " " +
        words.slice(0, Math.floor(words.length / 2)).join(" ") +
        " …",
      answer: words.slice(Math.floor(words.length / 2)).join(" "),
      format: kind,
    };
  return { question, answer, format: "gaps", explanation: sentence };
}

export function Generator({
  ctx,
  topic,
  capacity,
  add,
  back,
}: {
  ctx: Context;
  topic?: Topic;
  capacity: number;
  add: (rows: Question[]) => void;
  back: () => void;
}) {
  const sections = (topic?.theory || "").split(/(?=^#{1,3}\s)/m).filter((s) => s.trim());
  const missed = topic ? mistakes(ctx.labs.items(topic.id)) : [];
  const [tab, switchTo] = useState(sections.length ? 0 : 1),
    [text, set] = useState(""),
    [selected, toggle] = useState(sections.map(() => true));
  const [counts, count] = useState(capacity >= 6 ? [2, 1, 1, 1, 0, 1] : [0, 0, capacity, 0, 0, 0]),
    [level, choose] = useState(1),
    [focus, focusOn] = useState("");
  const [items, update] = useState<Item[]>([]);
  const source = material(tab === 1 ? text : sections.filter((_, i) => selected[i]).join("\n")).filter(
    (s) => s.toLowerCase().includes(focus.trim().toLowerCase()),
  );
  const total = tab === 2 ? Math.min(missed.length, capacity) : counts.reduce((a, b) => a + b, 0);
  const insufficient =
    tab !== 2 &&
    ((counts[3] > 0 && source.length < 2) ||
      (counts[0] > 0 &&
        new Set(source.flatMap((s) => s.toLowerCase().match(/[\p{L}\d]{3,}/gu) || [])).size < 2));
  const checked = items.filter((x) => x.selected);
  function generate() {
    const content =
      level === 0
        ? source
        : level === 1
          ? shuffled(source)
          : source.slice().sort((a, b) => b.length - a.length);
    const rows =
      tab === 2
        ? missed.slice(0, capacity)
        : kinds
            .flatMap((k, i) => Array<Kind>(counts[i]).fill(k))
            .map((k, i) => make(k, content, i, level));
    update(rows.map((row) => ({ row, selected: true })));
  }
  return (
    <>
      <div className="ex-between ex-header">
        <h1>{t("Генерирай въпроси")}</h1>
        <button className="s-btn" onClick={back}>
          {t("Към редактора")}
        </button>
      </div>
      <div className="ex-generate">
        <aside className="ex-stack ex-box">
          <div className="ex-stack">
            <b>{t("Източник")}</b>
            <div className="ex-switch">
              {["Теория", "Текст", "Грешки"].map((x, i) => (
                <button
                  key={x}
                  aria-pressed={tab === i}
                  onClick={() => {
                    switchTo(i);
                    update([]);
                  }}
                >
                  {t(x)}
                </button>
              ))}
            </div>
            {tab === 0 ? (
              sections.length ? (
                sections.map((s, i) => (
                  <label className="ex-flex" key={i}>
                    <input
                      type="checkbox"
                      checked={selected[i]}
                      onChange={() => toggle(selected.map((v, j) => (i === j ? !v : v)))}
                    />
                    {s
                      .trim()
                      .split("\n")[0]
                      .replace(/^#+\s*/, "")
                      .slice(0, 80)}
                  </label>
                ))
              ) : (
                <p>{t("Първо добави теория или постави текст.")}</p>
              )
            ) : tab === 1 ? (
              <textarea
                aria-label={t("Текст")}
                rows={5}
                maxLength={32000}
                placeholder={t("Постави текст или бележки")}
                value={text}
                onChange={(e) => set(e.target.value)}
              />
            ) : (
              <p>
                {t("Грешки")} · {missed.length}
              </p>
            )}
          </div>
          {tab !== 2 && (
            <>
              <div>
                <b>{t("Брой въпроси от всеки тип")}</b>
                {kinds.map((k, i) => {
                  const [label, , Icon] = formats[k];
                  return (
                    <div className="ex-counter" key={k}>
                      <Icon size={16} />
                      <span>{t(label)}</span>
                      {[-1, 1].map((d) => (
                        <span className="ex-flex" key={d}>
                          {d > 0 && <b>{counts[i]}</b>}
                          <button
                            className="s-ib"
                            aria-label={(d < 0 ? "− " : "+ ") + t(label)}
                            disabled={d < 0 ? !counts[i] : total >= capacity}
                            onClick={() => count(counts.map((v, j) => (j === i ? v + d : v)))}
                          >
                            {d < 0 ? <Minus size={15} /> : <Plus size={15} />}
                          </button>
                        </span>
                      ))}
                    </div>
                  );
                })}
              </div>
              <div className="ex-stack">
                <b>{t("Подбор на текста")}</b>
                <div className="ex-types">
                  {["По ред", "Смесено", "По дължина"].map((s, i) => (
                    <button
                      className="ex-tile"
                      key={s}
                      aria-pressed={level === i}
                      onClick={() => choose(i)}
                    >
                      {t(s)}
                    </button>
                  ))}
                </div>
              </div>
              <label>
                {t("Ключова дума")}{" "}
                <input
                  value={focus}
                  placeholder={t("(по избор)")}
                  onChange={(e) => focusOn(e.target.value)}
                />
              </label>
            </>
          )}
          {insufficient && (
            <small role="status">{t("Добави още текст или намали броя на типовете въпроси.")}</small>
          )}
          <button
            className="s-btn accent"
            disabled={insufficient || !total || total > capacity || (!source.length && tab !== 2)}
            onClick={generate}
          >
            {t("Генерирай въпроси")} · {total}
          </button>
        </aside>
        <section className="ex-stack">
          <div className="ex-between">
            <h2>{t("Избери подходящите въпроси")}</h2>
            {!!items.length && (
              <button
                className="s-link"
                onClick={() => update(items.map((x) => ({ ...x, selected: !checked.length })))}
              >
                {t(checked.length ? "Изчисти избора" : "Избери всички")}
              </button>
            )}
          </div>
          {!items.length && (
            <p>{t("Въпросите се създават локално от откъси от текста. Провери ги преди добавяне.")}</p>
          )}
          {items.map(({ row, selected }, i) => (
            <div className="ex-box ex-preview" key={i}>
              <input
                aria-label={t("Въпрос") + " " + (i + 1)}
                type="checkbox"
                checked={selected}
                onChange={() =>
                  update(items.map((x, j) => (i === j ? { ...x, selected: !selected } : x)))
                }
              />
              <div>
                <small>{formatName(row)}</small>
                <b>{row.question}</b>
                <p>
                  <strong className="ex-correct">{t("Отговор")} · </strong>
                  {solution(row)}
                </p>
              </div>
              {tab !== 2 && (
                <button
                  className="s-ib"
                  disabled={
                    !source.length || insufficient || (row.format === "pairs" && source.length < 2)
                  }
                  aria-label={t("Друг вариант")}
                  onClick={() =>
                    update(
                      items.map((x, j) =>
                        i === j
                          ? { ...x, row: make(row.format as Kind, shuffled(source), i + 1, level) }
                          : x,
                      ),
                    )
                  }
                >
                  <RefreshCw size={16} />
                </button>
              )}
            </div>
          ))}
          {!!items.length && (
            <div className="ex-between">
              <p>
                {t("Избрани")} · {checked.length} / {items.length}
              </p>
              <button
                className="s-btn accent"
                disabled={!checked.length}
                onClick={() => add(checked.map((x) => x.row))}
              >
                {t("Добави в упражнението")}
              </button>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
