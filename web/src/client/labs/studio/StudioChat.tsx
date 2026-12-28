"use client";
import { t as uiText } from "../../i18n";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  CircleHelp,
  X,
  Copy,
  Sparkles,
  Check,
  LoaderCircle,
  LockKeyhole,
  WandSparkles,
  MessageCircle,
  Eye,
  CodeXml,
  RefreshCw,
  Info,
} from "lucide-react";
import {
  MAX_PROMPT,
  activeVersion,
  money,
  type Mode,
  type LabState,
  type ModelCheck,
} from "@/shared/labs/types";
import type { Card } from "@/shared/workspace/catalog";
import { ButtonIcon } from "../../ui/ButtonIcon";
import { Dialog } from "../../ui/Dialog";

type CheckState = ModelCheck | "checking";
const checks: Record<CheckState, string> = {
  checking: "Проверка на връзката…",
  available: "Моделът е достъпен",
  rejected: "Ключът е отхвърлен",
  denied: "Без достъп до списъка с модели",
  limited: "Лимит на заявките",
  missing: "Моделът не е открит",
  unreachable: "Непотвърдена връзка",
};
import { ModelPicker, type Picking } from "./ModelPicker";
import { models, rates, type Model } from "@/shared/labs/models";
function ModelStatus({ open, model }: { open: () => void; model: Model }) {
  const [status, report] = useState<CheckState>("checking");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function check() {
      try {
        const res = await fetch("/api/labs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({ op: "check", model }),
          signal,
        });
        const status = ((await res.json()) as { status?: ModelCheck } | null)?.status;
        if (!signal.aborted)
          report(res.ok && status && Object.hasOwn(checks, status) ? status : "unreachable");
      } catch {
        if (!signal.aborted) report("unreachable");
      }
    }
    void check();
    return () => controller.abort();
  }, [attempt, model]);
  return (
    <div className="ls-model">
      <button
        type="button"
        className={"ls-check " + status}
        aria-live="polite"
        disabled={status === "checking"}
        title={uiText("Провери отново достъпа до модела без генериране")}
        aria-label={uiText(checks[status]) + uiText(" · Провери връзката")}
        onClick={() => {
          report("checking");
          retry((n) => n + 1);
        }}
      >
        {status === "checking" ? (
          <LoaderCircle className="ls-spin" size={14} />
        ) : status === "available" ? (
          <Check size={15} />
        ) : (
          <RefreshCw size={14} />
        )}
        {uiText(checks[status])}
      </button>
      {status !== "checking" && status !== "available" && (
        <button type="button" className="s-link" onClick={open}>
          {uiText("Настройки")}
        </button>
      )}
    </div>
  );
}

export function StudioChat({
  visible,
  close,
  prefs,
  partial,
  cancel,
  card,
  field,
  mode,
  pick,
  viewResult,
  data,
  send,
  busy,
  pending,
  dirty,
  prompt,
  setPrompt,
}: {
  visible: boolean;
  close: () => void;
  prefs: Picking;
  partial: string;
  cancel: () => void;
  card: Card;
  mode: Mode;
  field: RefObject<HTMLTextAreaElement | null>;
  pick: (mode: Mode) => void;
  viewResult: (tab: "preview" | "code") => void;
  data: LabState;
  send: (mode: Mode, again?: string) => void;
  busy: boolean;
  pending: string;
  dirty: boolean;
  prompt: string;
  setPrompt: (v: string) => void;
}) {
  const [help, details] = useState(false),
    [setup, configure] = useState(false),
    [copied, mark] = useState(false);
  const thread = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const chat = panel.current;
    if (!visible || !viewport || !chat) return;
    const fit = () => {
      chat.style.setProperty("--chat-height", viewport.height + "px");
      chat.style.setProperty(
        "--chat-bottom",
        Math.max(0, window.innerHeight - viewport.offsetTop - viewport.height) + "px",
      );
      chat.style.setProperty("--chat-top", viewport.offsetTop + "px");
      // Little height left (an open keyboard, a phone on its side): keep only the essentials.
      const room = viewport.height * viewport.scale;
      if (room < 560) chat.dataset.compact = room < 270 ? "tight" : "";
      else delete chat.dataset.compact;
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, [visible]);
  const { active, access, usage } = data;
  const latest = activeVersion(active);
  const history = active?.turns || [],
    source = latest?.source;
  const connected = access === "ready",
    enabled = connected && !busy && !dirty && !!prompt.trim();
  useEffect(() => {
    const list = thread.current;
    if (list) list.scrollTop = pending || history.length ? list.scrollHeight : 0;
  }, [visible, partial, pending, history.length, active?.revision, active?.canvas]);
  async function copy() {
    const value = [
      "Labs · " + card.name,
      card.details,
      uiText("Платно · ") + (active?.title || uiText("Ново платно")),
      mode === "ask"
        ? uiText("Обясни без промени.")
        : uiText("Върни цял HTML документ с вграден CSS и JavaScript без външни връзки."),
      prompt,
      source,
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(value);
      mark(true);
      setTimeout(() => mark(false), 1800);
    } catch {
      field.current?.focus();
      field.current?.select();
    }
  }
  return (
    <aside
      id="canvas-chat"
      ref={panel}
      hidden={!visible}
      className="ls-chat ls-box"
      aria-label={uiText("Чат за платното")}
    >
      <header className="ls-row ls-bar">
        <h2>{uiText("Промени с AI")}</h2>
        <span className="ls-gem">
          <Sparkles size={18} />
        </span>
        <div className="ls-model-name">
          <select
            className="u-model"
            disabled={busy}
            aria-label={uiText("Модел")}
            value={prefs.opt.model}
            onChange={(e) => prefs.change({ model: e.target.value as Model })}
          >
            {models.map((m) => (
              <option key={m} value={m}>
                {rates[m].label}
              </option>
            ))}
          </select>
          {visible && connected ? (
            <ModelStatus model={prefs.opt.model} key={prefs.opt.model} open={() => configure(true)} />
          ) : (
            <p>{uiText("Изчаква настройка")}</p>
          )}
        </div>
        <ButtonIcon label={uiText("Как работи чатът")} extra="ls-push" click={() => details(!help)}>
          <CircleHelp size={19} />
        </ButtonIcon>
        <ButtonIcon label={uiText("Скрий AI чата")} click={close}>
          <X size={18} />
        </ButtonIcon>
      </header>
      {help && (
        <div className="ls-help">
          {uiText(
            "При изпращане OpenAI получава името и описанието на задачата, прикачения файл, маркирания или целия записан код, заявката и части от последните 4 въпроса и отговора. Не включвай пароли или лични данни. Тук се пазят последните 24 двойки въпроси и отговори.",
          )}
          {connected && (
            <p>
              {uiText(
                "Проверката чете информация за модела. Права за генериране и наличен баланс се проверяват при изпращане.",
              )}{" "}
              <button className="s-link" type="button" onClick={() => configure(true)}>
                {uiText("Настройки на API")}
              </button>
            </p>
          )}
        </div>
      )}
      <div className="ls-thread" ref={thread} role="log" aria-live="polite">
        {!history.length && latest && (
          <div className="lab-version">
            <b>
              {uiText("Версия")} {latest.n}
            </b>
            <small>{uiText("Сегашна")}</small>
            <p>{card.details || latest.label}</p>
          </div>
        )}
        {history.map((t, i) => (
          <div key={i + "-" + t.time} className="ls-turn">
            <p className="ls-question">{t.prompt}</p>
            <b className="ls-row">
              <Sparkles size={15} /> {t.model || "Sol"}{" "}
              {t.version && <span className="ls-tag">v{t.version}</span>}
            </b>
            <p>{t.reply}</p>
            {t.version && t.version === latest?.n && !dirty && (
              <div className="ls-row ls-answer-actions">
                <button type="button" className="s-btn" onClick={() => viewResult("preview")} disabled={busy}>
                  <Eye size={15} /> {uiText("Преглед")}
                </button>
                <button type="button" className="s-btn" onClick={() => viewResult("code")} disabled={busy}>
                  <CodeXml size={15} /> {uiText("Код")}
                </button>
              </div>
            )}
            {connected && t === history.at(-1) && (
              <button
                type="button"
                className="s-link"
                disabled={dirty || busy}
                title={uiText("Нова платена заявка с последния текст и текущия режим")}
                onClick={() => send(mode, t.prompt)}
              >
                {uiText("Повтори с")} {rates[prefs.opt.model].label}
              </button>
            )}
            <p className="ls-cost">
              {t.cost >= 0 ? "≈ " + money(t.cost, 4) : uiText("Разходът не е потвърден")}
            </p>
          </div>
        ))}
        {pending && (
          <div className="ls-turn">
            <p className="ls-question">{pending}</p>
            <span className="ls-row">
              <LoaderCircle className="ls-spin" size={18} />{" "}
              {partial || (mode === "ask" ? uiText("Подготвям отговор…") : uiText("Подготвям нова версия…"))}
            </span>
          </div>
        )}
      </div>
      <div className="ls-compose">
        {!connected && (
          <div className="ls-alert">
            <LockKeyhole size={15} />
            <span>
              {access === "no-key" ? uiText("Липсва API ключ за MySummitAtlas.") : uiText("AI не е свързан.")}{" "}
              {access === "no-key" ? (
                <button className="ls-setup-link" type="button" onClick={() => configure(true)}>
                  {uiText("Настройка през браузъра")}
                </button>
              ) : (
                uiText("Можеш да копираш заявката и да редактираш кода ръчно.")
              )}
            </span>
          </div>
        )}
        {dirty && (
          <div className="ls-alert">
            <Info size={15} />
            {uiText("Запази кода преди изпращане.")}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (enabled) send(mode);
          }}
        >
          <details className="lab-chat-tools">
            <summary>{mode === "ask" ? uiText("Попитай") : uiText("Създай / промени")}</summary>{" "}
            <div className="ls-modes">
              <button
                type="button"
                disabled={busy}
                onClick={() => pick("edit")}
                aria-pressed={mode === "edit"}
              >
                <WandSparkles size={15} />
                {uiText("Създай / промени")}
              </button>
              <button type="button" disabled={busy} onClick={() => pick("ask")} aria-pressed={mode === "ask"}>
                <MessageCircle size={15} />
                {uiText("Попитай")}
              </button>
            </div>
            <ModelPicker prefs={prefs} disabled={busy} mode={mode} prompt={prompt} source={source || ""} />
          </details>
          <textarea
            ref={field}
            rows={3}
            disabled={busy}
            aria-label={uiText("Съобщение за платното")}
            placeholder={
              mode === "ask"
                ? uiText("Попитай за задачата или кода…")
                : source
                  ? uiText("Какво да се промени?")
                  : uiText("Опиши какво искаш да визуализираш…")
            }
            maxLength={MAX_PROMPT}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              mark(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && enabled) {
                e.preventDefault();
                send(mode);
              }
            }}
          />
          <div className="ls-row ls-send">
            <ButtonIcon
              label={copied ? uiText("Копирано") : uiText("Копирай заявката с текущия код")}
              disabled={!prompt.trim()}
              click={copy}
            >
              {copied ? <Check size={17} /> : <Copy size={17} />}
            </ButtonIcon>
            {copied ? (
              <span>{uiText("Копирано")}</span>
            ) : (
              <small>
                {prompt.length} / {MAX_PROMPT}
              </small>
            )}
            {busy && pending ? (
              <button className="s-btn ls-push" type="button" onClick={cancel}>
                {uiText("Спри")}
              </button>
            ) : (
              <button className="s-btn accent ls-push" title="Ctrl + Enter" disabled={!enabled} type="submit">
                {uiText("Изпрати")}
              </button>
            )}
          </div>
        </form>
        {usage && (
          <div className="ls-total">
            <div className="ls-row">
              <span>{uiText("Labs · този месец")}</span>
              <strong className="ls-push">
                ≈ {money(usage.spent, 3)} / {money(usage.limit)}
              </strong>
            </div>
            <progress
              value={Math.min(usage.limit, usage.spent + usage.held)}
              max={usage.limit}
              aria-label={uiText("Разход и заделени суми за Labs")}
            />
            {usage.held > 0 && (
              <p>
                {uiText("Заделени")} {money(usage.held, 3)} {uiText("за заявки без потвърден разход.")}
              </p>
            )}
            {help && (
              <p>
                {uiText(
                  "Прогноза за този сайт по стандартната цена на модела. Месецът се отчита по UTC. Общият баланс е в OpenAI Platform.",
                )}
              </p>
            )}
          </div>
        )}
      </div>
      {setup && (access === "no-key" || connected) && (
        <Dialog
          title={connected ? uiText("Достъп до OpenAI") : uiText("Свържи MySummitAtlas с OpenAI")}
          close={() => configure(false)}
        >
          <div className="s-fields ls-setup">
            <p>
              {connected
                ? uiText(
                    "Ако ключът е изтекъл или оттеглен, създай нов и замени стойността му в сайта. Ключ само с право за генериране може да работи дори когато проверката не може да прочете информацията за модела.",
                  )
                : uiText("Не е необходимо настолно приложение. Достъпът до чата е ограничен до твоя профил.")}
            </p>
            <ol>
              <li>
                {uiText("В")}{" "}
                <a
                  href="https://platform.openai.com/settings/organization/projects"
                  target="_blank"
                  rel="noreferrer"
                >
                  OpenAI Platform
                </a>{" "}
                {uiText("избери или създай проект за MySummitAtlas.")}
              </li>
              <li>
                {uiText("В")}{" "}
                <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">
                  API Keys
                </a>{" "}
                {uiText("създай ключ за проекта с право да изпраща заявки до Responses API.")}
              </li>
              <li>
                {uiText("В")}{" "}
                <a href="https://vercel.com/docs/environment-variables" target="_blank" rel="noreferrer">
                  Vercel
                </a>{" "}
                {uiText("отвори настройките за променливи на средата на MySummitAtlas.")}{" "}
                {connected ? uiText("Обнови") : uiText("Добави")} <code>OPENAI_API_KEY</code> {uiText("като")}{" "}
                <b>Secret</b>
                {uiText(". Постави ключа единствено там.")}
              </li>
              <li>
                {uiText(
                  "Приложи промяната с ново внедряване на MySummitAtlas, след което презареди страницата.",
                )}
              </li>
            </ol>
            <p>
              {uiText("Провери общия баланс в")}{" "}
              <a
                href="https://platform.openai.com/settings/organization/billing/overview"
                target="_blank"
                rel="noreferrer"
              >
                Billing
              </a>
              {uiText(". При еднократно зареждане изключи")} <b>Use auto-reload</b>.
            </p>
            <p>
              {uiText(
                "Месечният лимит се изчислява по прогнозния разход и се споделя между всички AI действия.",
              )}
            </p>
          </div>
          <div className="s-modal-actions">
            <button type="button" className="s-btn accent" onClick={() => configure(false)}>
              {uiText("Затвори")}
            </button>
          </div>
        </Dialog>
      )}
    </aside>
  );
}
