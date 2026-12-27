"use client";
import { useState, useRef } from "react";
import { ArrowUp, ArrowDown, X, Lightbulb, ListOrdered, Columns2, BookText, AlignLeft } from "lucide-react";
import { useLessonAI } from "./LessonAI";
import { t } from "../i18n";
import { move } from "@/shared/workspace/catalog";
import { normalizeLink } from "@/shared/workspace/model";
import type { Context } from "../workspace/context";

const shapes = [
  ["Обясни понятие", "Какво е и защо е важно", Lightbulb],
  ["Опиши процес", "Стъпка по стъпка", ListOrdered],
  ["Сравнение", "Разлики и приложения", Columns2],
  ["Кратък справочник", "За бърза справка", BookText],
] as const;
const templates = [
  ["Основна идея", "Как работи", "Пример", "Приложения", "Провери се"],
  ["Цел", "Основни стъпки", "Резултат", "Чести грешки", "Провери се"],
  ["Какво сравняваме", "Прилики", "Разлики", "Кога да използваме", "Провери се"],
  ["Основни понятия", "Правила", "Примери", "Изключения", "Провери се"],
];
const includes = ["Схеми", "Таблици", "Примери с код", "Бързи въпроси"];
export function TheoryPlan({
  compact = false,
  name,
  ctx,
  close,
  append,
}: {
  compact?: boolean;
  name: string;
  ctx: Context;
  close: () => void;
  append: (s: string) => void;
}) {
  const assistant = useLessonAI();
  const [draft, preview] = useState("");
  const review = useRef<HTMLDivElement>(null);
  const [tab, mode] = useState(0),
    [topic, set] = useState(name),
    [notes, note] = useState(""),
    [url, link] = useState("");
  const [shape, pick] = useState(0),
    [length, size] = useState(1),
    [enabled, toggle] = useState(includes.map(() => true));
  const [sections, update] = useState(templates[0].map(t));
  const [error, warn] = useState("");
  const href = normalizeLink(url);
  function reset(next: number, l: number) {
    pick(next);
    size(l);
    const titles = templates[next].map(t);
    if (l === 0) titles.splice(2, 2);
    if (l === 2) titles.splice(4, 0, t("Допълнителни примери"), t("Обобщение"));
    update(titles);
  }
  const blocks = [
    "```flow\nA → B → C\n```",
    "| " + t("Име") + " | " + t("Стойност") + " |\n| --- | --- |\n| A | B |",
    "```js\n// " + t("Пример") + "\n```",
    "?? " + t("Въпрос") + "?\n" + t("Отговор"),
  ];
  const slot = (j: number) =>
    j === 3 ? sections.length - 1 : Math.min(j + 1, Math.max(0, sections.length - 2));
  async function generate() {
    const source = tab === 0 ? topic.trim() : notes.trim();
    if (!source || tab === 2) return warn(t("Провери източника."));
    warn("");
    const result = await assistant.run({
      task: "page",
      source,
      sections,
      shape: t(shapes[shape][0]),
      include: includes.filter((_, k) => enabled[k]).map(t),
      length: t(["Кратка", "Средна", "Подробна"][length]),
    });
    if (result && "markdown" in result) {
      preview(result.markdown);
      requestAnimationFrame(() => review.current?.scrollIntoView({ block: "start" }));
    }
  }
  function write() {
    const source = tab === 0 ? topic.trim() : tab === 1 ? notes.trim() : href;
    if (!source) return warn(t("Провери източника."));
    const result = sections
      .map((s, i) =>
        ["## " + s.trim(), i === 0 ? source : "", ...blocks.filter((_, k) => enabled[k] && slot(k) === i)]
          .filter(Boolean)
          .join("\n\n"),
      )
      .join("\n\n");
    append(result);
  }
  return (
    <div className="lesson">
      <div className="ex-between ex-header">
        <h1>{t(compact ? "Структура с AI" : "План на текста")}</h1>
        <button className="s-btn" onClick={close}>
          {compact ? <X size={16} aria-label={t("Към редактора")} /> : t("Към редактора")}
        </button>
      </div>
      <div className="ex-generate">
        <aside className="ex-box ex-stack">
          {assistant.controls}
          <fieldset className="ex-config ex-stack" disabled={assistant.busy || !!draft}>
            <div className="ex-stack">
              <b>{t("Структура")}</b>
              <div className="ex-pair">
                {shapes.map(([title, desc, Icon], i) => (
                  <button
                    key={title}
                    aria-pressed={shape === i}
                    className="ex-tile th-shape"
                    onClick={() => reset(i, length)}
                  >
                    <Icon />
                    <span>
                      {t(title)}
                      <small>{t(desc)}</small>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="ex-stack">
              <b>{t("Включи")}</b>
              <div className="ex-pair">
                {includes.map((x, i) => (
                  <label className="ex-flex" key={x}>
                    <input
                      type="checkbox"
                      checked={enabled[i]}
                      onChange={() => toggle(enabled.map((v, j) => (j === i ? !v : v)))}
                    />
                    {t(x)}
                  </label>
                ))}
              </div>
            </div>
            <details open={!compact}>
              <summary>{t("Източник и дължина")}</summary>{" "}
              <div className="ex-stack">
                <b>{t("Източник")}</b>
                <div className="ex-switch">
                  {["Заглавие", "Бележки", "Връзка"].map((x, i) => (
                    <button
                      key={x}
                      disabled={i === 2 && assistant.ai}
                      aria-pressed={tab === i}
                      onClick={() => mode(i)}
                    >
                      {t(x)}
                    </button>
                  ))}
                </div>
                {tab === 0 ? (
                  <input aria-label={t("Заглавие")} value={topic} onChange={(e) => set(e.target.value)} />
                ) : tab === 1 ? (
                  <>
                    <select
                      aria-label={t("Бележки")}
                      defaultValue=""
                      onChange={(e) => note(ctx.cards.find((c) => c.id === e.target.value)?.details || "")}
                    >
                      <option value="">{t("Бележки")}</option>
                      {ctx.cards
                        .filter((c) => c.type === "note")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                    <textarea
                      rows={4}
                      aria-label={t("Текст")}
                      value={notes}
                      onChange={(e) => note(e.target.value)}
                    />
                  </>
                ) : (
                  <input
                    aria-label={t("Връзка")}
                    placeholder="https://"
                    value={url}
                    onChange={(e) => link(e.target.value)}
                  />
                )}
              </div>
              {assistant.ai && tab === 2 && (
                <small>{t("За AI избери заглавие или бележки. Връзките не се отварят.")}</small>
              )}
              <div className="ex-stack">
                <b>{t("Дължина")}</b>
                <div className="ex-types">
                  {["Кратка", "Средна", "Подробна"].map((label, i) => (
                    <button
                      key={i}
                      className="ex-tile"
                      aria-pressed={length === i}
                      onClick={() => reset(shape, i)}
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
              </div>
            </details>{" "}
          </fieldset>
        </aside>
        <section className="ex-stack">
          {draft ? (
            <div ref={review} className="ex-box ex-stack th-ai-review">
              <h2>{t("Предложен вариант")}</h2>
              <textarea
                rows={18}
                aria-label={t("Предложен вариант")}
                maxLength={20000}
                value={draft}
                onChange={(e) => preview(e.target.value)}
              />
              <div className="ex-between">
                <button className="s-btn" onClick={() => preview("")}>
                  {t("Отхвърли")}
                </button>
                <button className="s-btn accent" disabled={!draft.trim()} onClick={() => append(draft)}>
                  {t("Добави към текста")}
                </button>
              </div>
            </div>
          ) : (
            <>
              <h2>{t(compact ? "Раздели" : "Прегледай плана")}</h2>
              <p>{t("Преименувай и подреди разделите. Шаблонът ще се добави след текущия текст.")}</p>
              <fieldset className="ex-config ex-stack" disabled={assistant.busy}>
                {sections.map((section, i) => (
                  <div key={i} className="ex-box th-section">
                    <b>{i + 1}</b>
                    <div className="ex-stack">
                      <input
                        maxLength={200}
                        aria-label={t("Раздел") + " " + (i + 1)}
                        value={section}
                        onChange={(e) => update(sections.map((s, k) => (k === i ? e.target.value : s)))}
                      />
                      <div className="ex-flex">
                        <small>
                          <AlignLeft size={14} /> {t("Текст")}
                        </small>
                        {includes.map((k, j) =>
                          enabled[j] && slot(j) === i ? <small key={k}>{t(k)}</small> : null,
                        )}
                      </div>
                    </div>
                    <div className="ex-flex">
                      {[-1, 1].map((d) => (
                        <button
                          key={d}
                          className="s-ib"
                          disabled={sections[i + d] === undefined}
                          aria-label={t(d < 0 ? "Нагоре" : "Надолу")}
                          onClick={() => update(move(sections, i, i + d))}
                        >
                          {d < 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                        </button>
                      ))}
                      <button
                        className="s-ib"
                        disabled={sections.length === 1}
                        aria-label={t("Премахни")}
                        onClick={() => update(sections.filter((_, k) => i !== k))}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </fieldset>
              {assistant.status}
              {error && <p role="alert">{error}</p>}
              <div className="ex-between">
                <button
                  className="s-btn ex-dashed"
                  disabled={assistant.busy || (assistant.ai && sections.length >= 20)}
                  onClick={() => update([...sections, t("Нов раздел")])}
                >
                  + {t("Добави раздел")}
                </button>
                <button
                  className="s-btn accent"
                  disabled={
                    assistant.busy ||
                    sections.some((x) => !x.trim()) ||
                    (assistant.ai && (tab === 2 || sections.length > 20))
                  }
                  onClick={assistant.ai ? generate : write}
                >
                  {assistant.ai ? t("Създай чернова с AI") : t("Добави към текста")}
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
