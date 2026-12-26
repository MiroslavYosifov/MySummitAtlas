"use client";
import { t as uiText, uiLocale } from "@/i18n";

import { useDraft } from "../../recovery/useDraft";
import { useOptions } from "./ModelPicker";
import { lazy, Suspense } from "react";
const CodeTools = lazy(() => import("./CodeTools"));
const Compare = lazy(() => import("./Compare"));
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Check,
  CodeXml,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Pencil,
  Trash2,
  History as HistoryIcon,
  Maximize2,
  Minimize2,
  Copy,
  Link2,
  X,
  Undo2,
  Download,
  AlertCircle,
  PanelsTopLeft,
} from "lucide-react";
import { ButtonIcon, Dialog } from "../../shared/parts";
import type { Card } from "@/domain/workspace/catalog";

import { studioPath } from "@/domain/labs/paths";
import {
  type LabState,
  type Mode,
  MAX_SOURCE,
  MAX_VERSIONS,
  activeVersion,
  preview,
  size,
} from "@/domain/labs/types";
import { StudioChat } from "./StudioChat";

type Panel = "preview" | "code" | "versions";
type Modal = "create" | "rename" | "remove" | null;
const tabs: [Panel, string, ReactNode][] = [
  ["preview", "Преглед", <Eye key="eye" size={16} />],
  ["code", "Код", <CodeXml key="code" size={16} />],
  ["versions", "Версии", <HistoryIcon key="versions" size={16} />],
];
const sourceOf = (s: LabState | null) => activeVersion(s?.active)?.source || "";
const date = (t: number) =>
  new Date(t).toLocaleString(uiLocale(), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const message = (e: unknown) =>
  e instanceof Error ? uiText(e.message) : uiText("Неуспешна връзка с Labs.");
async function request(
  url: string,
  body?: object,
  signal?: AbortSignal,
  stream?: (text: string) => void,
): Promise<LabState> {
  const resp = await fetch(url, {
    cache: "no-store",
    signal,
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (
    resp.body &&
    resp.headers.get("content-type")?.includes("text/event-stream")
  ) {
    const reader = resp.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (rest + value).split("\n");
      rest = lines.pop() || "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const d = JSON.parse(line.slice(5));
        if (d.text) stream?.(d.text);
        if (d.result?.card) return d.result;
        if (d.result?.error) throw Error(d.result.error);
      }
    }
    throw Error(uiText("Непълен отговор. Обнови платното."));
  }
  const data = (await resp.json().catch(() => null)) as
    | (LabState & { error?: string })
    | null;
  if (!resp.ok || !data?.card)
    throw Error(data?.error || uiText("Няма връзка с Labs. Обнови платното."));
  return data;
}

export default function LabStudio({
  card,
  initialCanvas,
}: {
  card: Card;
  initialCanvas?: string;
}) {
  const [state, set] = useState<LabState | null>(null),
    [busy, lock] = useState(true),
    [error, warn] = useState("");
  const [panel, show] = useState<Panel>("preview"),
    [serial, reset] = useState(0);
  const [modal, open] = useState<Modal>(null),
    [name, rename] = useState(""),
    [full, expand] = useState(false);
  const [draft, edit] = useState(""),
    [mode, pick] = useState<Mode>("edit"),
    [linked, markLinked] = useState(""),
    [prompt, type] = useState(""),
    [pending, thinking] = useState(""),
    [copied, mark] = useState(false);
  const pendingAction = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const stage = useRef<HTMLElement>(null);
  const active = state?.active,
    src = sourceOf(state),
    dirty = draft !== src,
    version = activeVersion(active);
  const live = draft,
    oversized = size(live) > MAX_SOURCE;

  const opts = useOptions(),
    controller = useRef<AbortController | null>(null);
  const [partial, stream] = useState("");
  const backup = useDraft(
    "canvas-" + active?.canvas,
    src,
    draft,
    (v) => {
      edit(v);
      show("code");
    },
    !active,
  );
  const url = "/api/labs?card=" + encodeURIComponent(card.id);
  const firstUrl =
    url + (initialCanvas ? "&canvas=" + encodeURIComponent(initialCanvas) : "");
  function adopt(data: LabState, tab: Panel = "preview") {
    opts.change({
      selection: undefined,
      image: undefined,
      attachment: undefined,
    });
    set(data);
    edit(sourceOf(data));
    show(tab);
    reset((x) => x + 1);
    mark(false);
  }
  useEffect(() => {
    const abort = new AbortController();
    request(firstUrl, undefined, abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) adopt(data);
      })
      .catch((e) => {
        if (!abort.signal.aborted) warn(message(e));
      })
      .finally(() => {
        if (!abort.signal.aborted) lock(false);
      });
    return () => abort.abort();
  }, [firstUrl]);
  // Only keep the selected task and canvas IDs in the fragment. No conversation or code goes into a link.
  const destination = state ? "#labs/" + studioPath(card, active?.canvas) : "";
  useEffect(() => {
    if (destination && location.hash !== destination)
      history.replaceState(history.state, "", destination);
  }, [destination]);
  async function copyAddress() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(
        location.origin + location.pathname + destination,
      );
      markLinked(active.canvas);
      setTimeout(() => markLinked(""), 2000);
    } catch {
      warn(uiText("Копирай връзката към платното от адресната лента на браузъра."));
    }
  }
  useEffect(() => {
    if (!full) return;
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
    }
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      document.body.style.overflow = before;
    };
  }, [full]);
  useEffect(() => {
    if (!dirty && !pending) return;
    function leave(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function guard(event: MouseEvent) {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("a,button") &&
        !target.closest(".ls-studio, dialog")
      ) {
        if (
          !window.confirm(uiText("Има незавършени промени. Да напуснеш ли студиото?"))
        ) {
          event.preventDefault();
          event.stopPropagation();
        }
      }
    }
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty, pending]);
  function discard() {
    if (!dirty) return true;
    if (!window.confirm(uiText("Да отхвърля ли незапазения код?"))) return false;
    backup.clear();
    return true;
  }
  function viewResult(tab: "preview" | "code") {
    show(tab);
    stage.current?.scrollIntoView({ block: "start" });
  }
  async function operation(fn: () => Promise<void>) {
    if (pendingAction.current) return;
    pendingAction.current = true;
    lock(true);
    warn("");
    try {
      await fn();
    } catch (err) {
      warn(
        controller.current?.signal.aborted
          ? uiText("Заявката е спряна. Вече обработените токени може да се таксуват. Обнови платното за актуалния разход.")
          : message(err),
      );
      if (state) {
        // Refresh costs even after an incomplete paid response; never discard a local draft.
        try {
          const fresh = await request(
            url + (active ? "&canvas=" + active.canvas : ""),
          );
          set((s) =>
            s ? { ...s, usage: fresh.usage, access: fresh.access } : s,
          );
        } catch {}
      }
    } finally {
      lock(false);
      pendingAction.current = false;
      thinking("");
      stream("");
      controller.current = null;
    }
  }
  function load(canvas?: string) {
    if (!discard()) return;
    void operation(async () => {
      adopt(await request(url + (canvas ? "&canvas=" + canvas : "")));
      type("");
    });
  }
  function change(op: string, fields: object = {}, data = state) {
    if (!data?.active) throw Error(uiText("Първо създай платно."));
    return request(
      "/api/labs",
      {
        op,
        card: card.id,
        canvas: data.active.canvas,
        revision: data.active.revision,
        ...fields,
      },
      op === "send" ? controller.current?.signal : undefined,
      stream,
    );
  }
  function create(title: string) {
    return request("/api/labs", {
      op: "create",
      card: card.id,
      canvas: crypto.randomUUID(),
      revision: 0,
      title,
    });
  }
  function settings(kind: Modal) {
    if (!discard()) return;
    rename(
      kind === "create"
        ? uiText("Платно ") + ((state?.items.length || 0) + 1)
        : active?.title || "",
    );
    warn("");
    open(kind);
  }
  async function submit() {
    if (!modal) return;
    await operation(async () => {
      const updated =
        modal === "create"
          ? await create(name.trim())
          : await change(
              modal,
              modal === "rename" ? { title: name.trim() } : {},
            );
      adopt(updated, modal === "rename" ? panel : "preview");
      open(null);
      type("");
    });
  }
  function send(mode: Mode, again?: string) {
    const promptText = (again || prompt).trim();
    if (!promptText || state?.access !== "ready" || dirty || busy) return;
    void operation(async () => {
      controller.current = new AbortController();
      thinking(promptText);
      const target = active ? state : await create(card.name.slice(0, 64));
      if (!active) adopt(target);
      const updated = await change(
        "send",
        {
          ...opts.opt,
          prompt: promptText,
          mode,
          patch: true,
          stream: true,
          request: crypto.randomUUID(),
        },
        target,
      );
      if (sourceOf(updated) !== src) adopt(updated);
      else set(updated);
      opts.change({
        image: undefined,
        attachment: undefined,
        selection: undefined,
      });
      if (!again) type("");
    });
  }
  function save() {
    void operation(async () => {
      const target = active ? state : await create(card.name.slice(0, 64));
      adopt(await change("save", { source: draft }, target), "code");
      backup.clear();
    });
  }
  function selectVersion(n: number) {
    if (!discard()) return;
    void operation(async () =>
      adopt(await change("selectVersion", { n }), "versions"),
    );
  }
  function deleteVersion(n: number) {
    if (
      busy ||
      n === version?.n ||
      !window.confirm(
        uiText("Да изтрия ли окончателно v") + n + uiText("? Текущият код няма да се промени."),
      )
    )
      return;
    void operation(async () => set(await change("deleteVersion", { n })));
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(live);
      mark(true);
      setTimeout(() => mark(false), 1800);
    } catch {
      show("code");
      warn(uiText("Избери кода и го копирай с Ctrl+C."));
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([live], { type: "text/html;charset=utf-8" }),
    );
    a.download =
      (active?.title || "summit-canvas").replace(/[^\p{L}\d._-]+/gu, "-") +
      ".html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
  }
  const notice = error ? (
    <div className="ls-error" role="alert">
      <AlertCircle size={17} />
      <span>{error}</span>
      {!modal && (
        <button
          className="s-link"
          disabled={busy}
          onClick={() => load(active?.canvas)}
        >
          {!state && initialCanvas ? uiText("Отвори задачата") : uiText("Обнови")}
        </button>
      )}
      <ButtonIcon label={uiText("Затвори известието")} click={() => warn("")}>
        <X size={15} />
      </ButtonIcon>
    </div>
  ) : null;
  return (
    <section className="ls-studio">
      {!modal && notice}
      {!state && busy && <p role="status">{uiText("Зареждане на платната…")}</p>}
      {state && (
        <>
          <div className="ls-row ls-chooser">
            {active && (
              <>
                <div className="ls-canvases" role="group" aria-label={uiText("Платна")}>
                  {state.items.map((item) => (
                    <button
                      key={item.canvas}
                      aria-pressed={item.canvas === active.canvas}
                      disabled={busy}
                      onClick={() => {
                        if (item.canvas !== active.canvas) load(item.canvas);
                      }}
                    >
                      <PanelsTopLeft size={16} />
                      {item.title}
                    </button>
                  ))}
                </div>
                <ButtonIcon
                  label={
                    linked === active.canvas
                      ? uiText("Връзката е копирана")
                      : uiText("Копирай връзка към моето платно")
                  }
                  disabled={busy}
                  click={copyAddress}
                >
                  {linked === active.canvas ? (
                    <Check size={16} />
                  ) : (
                    <Link2 size={16} />
                  )}
                </ButtonIcon>
                <ButtonIcon
                  label={uiText("Преименувай платното")}
                  disabled={busy}
                  click={() => settings("rename")}
                >
                  <Pencil size={16} />
                </ButtonIcon>
                <ButtonIcon
                  label={uiText("Изтрий платното")}
                  disabled={busy}
                  click={() => settings("remove")}
                >
                  <Trash2 size={16} />
                </ButtonIcon>
              </>
            )}
            <button
              type="button"
              className="s-btn accent ls-new-canvas"
              disabled={busy || state.items.length >= 12}
              title={uiText("До 12 платна на задача")}
              onClick={() => settings("create")}
            >
              <Plus size={17} />
              {uiText("Ново платно")}
            </button>
          </div>
          <div className="ls-grid">
            <section
              ref={stage}
              className={"ls-box ls-view" + (full ? " ls-full" : "")}
              aria-label={uiText("Работно платно")}
            >
              <header className="ls-row ls-bar">
                <div className="ls-modes ls-tabs">
                  {tabs.map(([id, label, icon]) => (
                    <button
                      key={id}
                      disabled={id === "versions" && !active}
                      aria-pressed={panel === id}
                      onClick={() => show(id)}
                    >
                      {icon}
                      {uiText(label)}
                    </button>
                  ))}
                </div>
                <div className="ls-row ls-push">
                  {live.trim() && !oversized && panel === "preview" && (
                    <ButtonIcon
                      label={uiText("Отначало")}
                      click={() => reset((i) => i + 1)}
                    >
                      <RotateCcw size={16} />
                    </ButtonIcon>
                  )}
                  <ButtonIcon
                    label={full ? uiText("Нормален размер") : uiText("Разгъни платното")}
                    click={() => expand(!full)}
                  >
                    {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
                  </ButtonIcon>
                </div>
              </header>
              {panel === "preview" ? (
                live.trim() && !oversized ? (
                  <iframe
                    key={serial}
                    className="ls-preview"
                    title={uiText("Интерактивен преглед")}
                    sandbox="allow-scripts"
                    referrerPolicy="no-referrer"
                    allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'"
                    srcDoc={preview(live)}
                  />
                ) : (
                  <div className="ls-empty" aria-label={uiText("Празно платно")}>
                    {oversized && <p>{uiText("Кодът надхвърля 72 KB.")}</p>}
                  </div>
                )
              ) : panel === "code" ? (
                <>
                  <div className="ls-row ls-toolbar">
                    <span>HTML · CSS · JS</span>
                    <ButtonIcon
                      extra="ls-push"
                      label={copied ? uiText("Копирано") : uiText("Копирай кода")}
                      disabled={!live}
                      click={copy}
                    >
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                    </ButtonIcon>
                    <ButtonIcon
                      label={uiText("Изтегли HTML")}
                      disabled={!live}
                      click={download}
                    >
                      <Download size={16} />
                    </ButtonIcon>
                  </div>
                  <Suspense
                    fallback={
                      <p className="u-muted">{uiText("Зареждане на редактора…")}</p>
                    }
                  >
                    <CodeTools
                      key={active?.canvas || "empty"}
                      value={live}
                      change={(s) => {
                        edit(s);
                        if (opts.opt.selection)
                          opts.change({ selection: undefined });
                      }}
                      disabled={busy}
                      save={save}
                      select={(s) => {
                        opts.change({ selection: s });
                        field.current?.focus();
                      }}
                      dirty={dirty}
                    />
                  </Suspense>
                </>
              ) : (
                <div className="ls-history">
                  <h3>
                    {uiText("Версии")}{" "}{active?.versions.length || 0}/{MAX_VERSIONS}
                  </h3>
                  <p>
                    {uiText("Избирай текущата версия без създаване на копие. Нови версии се добавят само при промяна на кода.")}
                  </p>
                  {!version && (
                    <p>{uiText("Запази първата си промяна, за да се появи тук.")}</p>
                  )}
                  {active?.versions
                    .slice()
                    .reverse()
                    .map((v) => (
                      <div key={v.n} className="ls-row">
                        <b className="ls-tag">v{v.n}</b>
                        <div>
                          <strong>{v.label}</strong>
                          <p>{date(v.time)}</p>
                          {version && version.n !== v.n && (
                            <Suspense>
                              <Compare
                                before={v.source}
                                after={version.source}
                              />
                            </Suspense>
                          )}
                        </div>
                        {version?.n === v.n ? (
                          <span className="ls-push ls-current">
                            <Check size={15} />{" "}{uiText("Текуща")}
                          </span>
                        ) : (
                          <div className="ls-version-actions ls-push">
                            <button
                              className="s-btn"
                              disabled={busy}
                              onClick={() => selectVersion(v.n)}
                            >
                              {uiText("Избери")}
                            </button>
                            <ButtonIcon
                              label={uiText("Изтрий версия v") + v.n}
                              disabled={busy}
                              click={() => deleteVersion(v.n)}
                            >
                              <Trash2 size={16} />
                            </ButtonIcon>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
              {backup.bar}
              <footer className="ls-row ls-foot">
                <span className={oversized ? "ls-danger" : ""}>
                  {oversized
                    ? uiText("Кодът надхвърля 72 KB")
                    : dirty
                      ? uiText("Незапазени промени")
                      : version
                        ? uiText("Запазено · v") + version.n
                        : uiText("Без записан код")}
                </span>
                {dirty && (
                  <ButtonIcon
                    label={uiText("Отхвърли промените")}
                    disabled={busy}
                    click={() => {
                      if (discard()) {
                        backup.clear();
                        edit(src);
                      }
                    }}
                  >
                    <Undo2 size={17} />
                  </ButtonIcon>
                )}
                {(panel === "code" || dirty) && (
                  <button
                    className="s-btn accent ls-push"
                    disabled={!dirty || busy || oversized || !live.trim()}
                    onClick={save}
                  >
                    <Save size={16} />
                    {uiText("Запази")}
                  </button>
                )}
                {!dirty && panel !== "code" && version && (
                  <span className="ls-push">{date(version.time)}</span>
                )}
              </footer>
            </section>
            <StudioChat
              prefs={opts}
              partial={partial}
              cancel={() => controller.current?.abort()}
              card={card}
              mode={mode}
              pick={pick}
              field={field}
              viewResult={viewResult}
              data={state}
              busy={busy}
              dirty={dirty}
              prompt={prompt}
              setPrompt={type}
              pending={pending}
              send={send}
            />
          </div>
        </>
      )}
      {modal && (
        <Dialog
          compact
          title={
            modal === "create"
              ? uiText("Ново платно")
              : modal === "rename"
                ? uiText("Преименувай платното")
                : uiText("Изтриване на платно")
          }
          close={() => {
            if (!busy) {
              open(null);
              warn("");
            }
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void submit();
            }}
          >
            <div className="s-fields">
              {modal === "remove" ? (
                <p>
                  {uiText("Да изтрия ли „")}{active?.title}{uiText("“ заедно с разговора и версиите? Задачата ще остане. Можеш да върнеш платното от Настройки → Кошче.")}
                </p>
              ) : (
                <label className="s-field">
                  {uiText("Име на платното")}
                  <input
                    data-start
                    required
                    value={name}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => rename(e.target.value)}
                    maxLength={64}
                  />
                </label>
              )}
              {notice}
            </div>
            <div className="s-modal-actions">
              <button
                className="s-btn"
                type="button"
                disabled={busy}
                onClick={() => {
                  open(null);
                  warn("");
                }}
              >
                {uiText("Отказ")}
              </button>
              <button
                className={
                  "s-btn " + (modal === "remove" ? "danger" : "accent")
                }
                type="submit"
                disabled={busy || (!name.trim() && modal !== "remove")}
              >
                {modal === "create"
                  ? uiText("Създай")
                  : modal === "remove"
                    ? uiText("Изтрий")
                    : uiText("Запази")}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
