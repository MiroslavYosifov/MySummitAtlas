"use client";

import { Wordmark } from "@/client/ui/Wordmark";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  CheckCircle2,
  Circle,
  FlaskConical,
  FolderKanban,
  Globe2,
  Play,
  RotateCcw,
  Sparkles,
  SquareCheck,
  ChartNoAxesCombined,
} from "lucide-react";
import { type SharedItem } from "@/shared/sharing";
import { priorityBG, stageBG } from "@/shared/workspace/model";
import { card } from "@/shared/workspace/catalog";
import { MAX_PROMPT, preview, money, type Usage } from "@/shared/labs/types";
import { currentLanguage, languages, languageNames, subscribeLanguage, setUiLanguage, t } from "../i18n";
import { Reader } from "../knowledge/Writing";
import { Player } from "../labs/exercises/Player";
import { savedQuestions } from "../learning/questionRules";
import { displayDate } from "../workspace/dates";
import { Meter } from "../ui/Meter";

export default function SharedView() {
  const language = useSyncExternalStore(subscribeLanguage, currentLanguage, currentLanguage);
  const [token, select] = useState<string>();
  const [item, show] = useState<SharedItem | null>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("summit-language");
    } catch {}
    setUiLanguage(
      languages.find((l) => l === saved) ?? languages.find((l) => navigator.language.startsWith(l)) ?? "bg",
    );
    const read = () => {
      const token = location.hash.slice(1);
      fail(false);
      show(/^[a-f0-9-]{36}$/i.test(token) ? undefined : null);
      select(token);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    if (!token || !/^[a-f0-9-]{36}$/i.test(token)) return;
    const ctrl = new AbortController();
    fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op: "view", token }),
      signal: ctrl.signal,
      cache: "no-store",
    })
      .then(async (r) => {
        const data = r.ok ? await r.json() : null;
        if (ctrl.signal.aborted) return;
        if (r.status >= 500) fail(true);
        show(data);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          fail(true);
          show(null);
        }
      });
    return () => ctrl.abort();
  }, [token]);
  return (
    <div className="summit shared-page" lang={language}>
      <header>
        <Link href="/" prefetch={false}>
          <span aria-hidden="true" className="shared-brand" />
          <Wordmark />
        </Link>
        <label className="share-row">
          <Globe2 size={16} />
          <select
            aria-label={t("Език")}
            value={language}
            onChange={(e) => setUiLanguage(languages.find((l) => l === e.target.value) ?? "bg")}
          >
            {languages.map((l) => (
              <option key={l} value={l}>
                {languageNames[l]}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main className="shared-main">
        {item && token ? (
          <Content key={token} item={item} token={token} />
        ) : (
          <div className="s-panel" role="status">
            {t(
              item === undefined
                ? "Зареждане…"
                : failed
                  ? "Споделянето е недостъпно. Опитай отново."
                  : "Линкът не е активен.",
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Content({ item, token }: { item: SharedItem; token: string }) {
  const [tab, setTab] = useState<"theory" | "simulation" | "exercise">("theory");
  const [playing, play] = useState<number | null>(null);
  const [selected, choose] = useState(0);
  const [copies, save] = useState<Record<string, string>>({});
  const lab = item.kind === "lab";
  const Icon = lab ? FlaskConical : FolderKanban;
  const simulations = lab
    ? item.simulations.flatMap<{
        name: string;
        details: string;
        source: string;
        canvas?: { simulation: number; index: number };
      }>((s, simulation) =>
        s.canvases.length
          ? s.canvases.map((c, index) => ({
              name: s.name + " · " + c.title,
              details: s.details,
              source: c.source,
              canvas: { simulation, index },
            }))
          : [{ name: s.name, details: s.details, source: "", canvas: undefined }],
      )
    : [];
  const sim = lab && tab === "simulation" ? simulations[selected] : undefined;
  const key = sim ? "sim-" + selected : "document";
  const source = copies[key] ?? sim?.source ?? (lab ? item.theory : item.details);
  const ready = !lab || tab === "theory" || !!sim?.canvas;
  const done = lab ? 0 : item.tasks.filter((x) => x.status === "Done").length;
  const percent = lab || !item.tasks.length ? 0 : Math.round((done * 100) / item.tasks.length);
  const exercises = lab
    ? item.exercises.map((e, i) => ({ ...card("card-public-" + i, "exercise"), ...e }))
    : [];
  const controls = [
    ["theory", "Теория", BookOpen],
    ["simulation", "AI визуализация", ChartNoAxesCombined],
    ["exercise", "Упражнение", SquareCheck],
  ] as const;
  return (
    <>
      <div className="shared-heading">
        <span className="share-row">
          <Icon size={18} />
          {t(lab ? "Споделен лаб" : "Споделен проект")}
        </span>
        <h1>{item.name}</h1>
        {lab && item.details && <p>{item.details}</p>}
        {!lab && item.date && (
          <small>
            {t("Срок")} · {displayDate(item.date)}
          </small>
        )}
      </div>
      {lab && (
        <nav className="x-tabs">
          {controls.map(([id, label, TabIcon]) => (
            <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
              <TabIcon size={16} />
              {t(label)}
            </button>
          ))}
        </nav>
      )}
      <div className={"shared-grid" + (ready ? " with-ai" : "")}>
        <div className="shared-stack">
          {copies[key] !== undefined && ready && (
            <div className="share-row shared-draft">
              <strong>{t("Временно копие")}</strong>
              <button
                className="s-link"
                onClick={() =>
                  save((old) => {
                    const next = { ...old };
                    delete next[key];
                    return next;
                  })
                }
              >
                <RotateCcw size={15} />
                {t("Върни оригинала")}
              </button>
            </div>
          )}
          {!lab && (
            <>
              <section className="s-panel shared-stack">
                {source && <Reader text={source} />}
                <div className="share-row">
                  <strong>
                    {t("Задачи")} · {done} / {item.tasks.length}
                  </strong>
                  <b>{percent}%</b>
                </div>
                <Meter tone="violet" value={percent} />
                {item.tasks.map((task, i) => (
                  <div className="shared-task" key={i}>
                    {task.status === "Done" ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                    <div>
                      <strong>{task.title}</strong>
                      <small>
                        {[
                          t(stageBG[task.status]),
                          t(priorityBG[task.priority]),
                          task.date && displayDate(task.date),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                      {task.summary && <p>{task.summary}</p>}
                      {task.steps?.map((step, j) => (
                        <p key={j}>
                          {step.done ? "✓" : "○"} {step.text}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
              {!!item.milestones.length && (
                <section className="s-panel shared-stack">
                  <h2>{t("Етапи")}</h2>
                  {item.milestones.map((m) => (
                    <div key={m.id}>
                      <strong>{m.title}</strong> {m.date && displayDate(m.date)}
                      <p>{m.summary}</p>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
          {lab && tab === "theory" && (
            <section className="s-panel">
              {source ? <Reader text={source} /> : <p>{t("Няма съдържание за преглед.")}</p>}
            </section>
          )}
          {lab && tab === "simulation" && (
            <section className="s-panel shared-stack">
              {sim ? (
                <>
                  <select
                    className="u-input"
                    aria-label={t("AI визуализация")}
                    value={selected}
                    onChange={(e) => choose(Number(e.target.value))}
                  >
                    {simulations.map((s, i) => (
                      <option key={i} value={i}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {sim.details && <p>{sim.details}</p>}
                  {source && (
                    <iframe
                      sandbox="allow-scripts"
                      referrerPolicy="no-referrer"
                      allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'"
                      title={sim.name}
                      srcDoc={preview(source)}
                    />
                  )}
                </>
              ) : (
                <p>{t("Няма записи.")}</p>
              )}
            </section>
          )}
          {lab && tab === "exercise" && (
            <>
              {exercises.map((exercise, i) => (
                <section className="s-panel share-row" key={i}>
                  <strong>
                    {exercise.name} · {savedQuestions(exercise).length}
                  </strong>
                  <button
                    className="s-btn accent"
                    disabled={!savedQuestions(exercise).length}
                    onClick={() => play(i)}
                  >
                    <Play size={16} />
                    {t("Започни")}
                  </button>
                </section>
              ))}
              {!exercises.length && <p>{t("Няма записи.")}</p>}
              {playing !== null && <Player card={exercises[playing]} preview close={() => play(null)} />}
            </>
          )}
        </div>
        {ready && (
          <Assistant
            key={key}
            token={token}
            draft={copies[key]}
            canvas={sim?.canvas}
            change={(value) => save((old) => ({ ...old, [key]: value }))}
          />
        )}
      </div>
    </>
  );
}

function Assistant({
  token,
  canvas,
  draft,
  change,
}: {
  token: string;
  canvas?: { simulation: number; index: number };
  draft?: string;
  change: (value: string) => void;
}) {
  const [usage, setUsage] = useState<Usage | null>();
  const [guest, setGuest] = useState(false);
  const [prompt, write] = useState(""),
    [reply, answer] = useState(""),
    [error, warn] = useState("");
  const [mode, pick] = useState<"ask" | "edit">("ask"),
    [busy, wait] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch("/api/labs?lesson=access", { cache: "no-store", signal: ctrl.signal });
        const data = response.ok ? await response.json() : null;
        if (!ctrl.signal.aborted) {
          setGuest(response.status === 401);
          setUsage(data?.access === "ready" ? data.usage : null);
        }
      } catch {
        if (!ctrl.signal.aborted) setUsage(null);
      }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    return () => {
      ctrl.abort();
      window.removeEventListener("focus", refresh);
    };
  }, []);
  async function send() {
    if (!prompt.trim() || busy) return;
    wait(true);
    warn("");
    answer("");
    try {
      const res = await fetch("/api/labs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          op: "shared",
          token,
          mode,
          prompt,
          draft,
          canvas,
          language: currentLanguage(),
          request: crypto.randomUUID(),
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setGuest(true);
        setUsage(null);
        return;
      }
      if (!res.ok) {
        warn(t(data.error || "Заявката е отказана."));
        return;
      }
      if (data.source) change(data.source);
      answer(data.reply);
      write("");
      setUsage(data.usage);
    } catch {
      warn(t("Заявката е отказана."));
    } finally {
      wait(false);
    }
  }
  return (
    <aside className="s-panel shared-stack">
      <h2 className="share-row">
        <Sparkles size={18} /> MySummitAtlas AI
      </h2>
      {guest ? (
        <>
          <p>{t("Влез, за да задаваш въпроси и да пробваш промени в свое временно копие.")}</p>
          <a className="s-btn" href="/" target="_blank" rel="noreferrer">
            {t("Вход")}
          </a>
        </>
      ) : !usage ? (
        <p>{t(usage === undefined ? "Зареждане…" : "AI не е свързан.")}</p>
      ) : (
        <>
          <div className="share-row">
            {(["ask", "edit"] as const).map((m) => (
              <button
                key={m}
                className={"s-btn" + (mode === m ? " accent" : "")}
                disabled={busy}
                aria-pressed={mode === m}
                onClick={() => pick(m)}
              >
                {t(m === "ask" ? "Попитай" : "Промени копието")}
              </button>
            ))}
          </div>
          <textarea
            className="u-input"
            rows={4}
            disabled={busy}
            aria-label={t("Заявка към AI")}
            maxLength={MAX_PROMPT}
            value={prompt}
            onChange={(e) => write(e.target.value)}
            placeholder={t(
              mode === "ask"
                ? "Какво искаш да разбереш?"
                : canvas
                  ? "Как да променя визуализацията?"
                  : "Как да променя текста?",
            )}
          />
          <small>
            {t("Текстът или кодът и заявката се изпращат на OpenAI. Промените изчезват при презареждане.")}
          </small>
          <button type="button" className="s-btn accent" onClick={send} disabled={busy || !prompt.trim()}>
            {t(busy ? "Генериране…" : "Изпрати")}
          </button>
          <small>
            {t("Остават")} {money(Math.max(0, usage.limit - usage.spent - usage.held))} / {money(usage.limit)}{" "}
            · {t("Labs · този месец")}
          </small>
          {error && <p role="alert">{error}</p>}
          {reply && <p role="status">{reply}</p>}
        </>
      )}
    </aside>
  );
}
