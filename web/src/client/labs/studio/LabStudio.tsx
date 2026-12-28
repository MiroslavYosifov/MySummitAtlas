"use client";

import { lazy, useState, useRef, useEffect, useEffectEvent, Suspense } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  MessageCircle,
  LoaderCircle,
  Plus,
  AlertCircle,
  X,
  Check,
  Copy,
  Download,
  Undo2,
  Save,
} from "lucide-react";
import { type LabState, activeVersion, type Mode, size, MAX_SOURCE, preview } from "@/shared/labs/types";
import { t as uiText } from "../../i18n";
import type { Card } from "@/shared/workspace/catalog";
import { useOptions } from "./ModelPicker";
import { useDraft } from "../../recovery/useDraft";
import { request, message } from "./client";
import { studioPath } from "../paths";
import { captureCover } from "../cover";
import { ButtonIcon } from "../../ui/ButtonIcon";
import { StudioChat } from "./StudioChat";
import { CanvasDialog } from "./CanvasDialog";
import { CanvasDock } from "./CanvasDock";
import { VersionsPanel } from "./VersionsPanel";

const CodeTools = lazy(() => import("./CodeTools"));

type Panel = "preview" | "code" | "versions";

type Modal = "create" | "rename" | "remove" | null;

const sourceOf = (s: LabState | null) => activeVersion(s?.active)?.source || "";

export default function LabStudio({
  card,
  initialCanvas,
  newSlot,
}: {
  card: Card;
  initialCanvas?: string;
  newSlot: HTMLElement | null;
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
    [pictured, markPictured] = useState(""),
    [prompt, type] = useState(""),
    [pending, thinking] = useState(""),
    [copied, mark] = useState(false);
  const pendingAction = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [chatOpen, setChatOpen] = useState(true);
  const chatToggle = useRef<HTMLButtonElement>(null);
  function closeChat() {
    setChatOpen(false);
    requestAnimationFrame(() => chatToggle.current?.focus({ preventScroll: true }));
  }
  function openChat() {
    setChatOpen(true);
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }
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
  const firstUrl = url + (initialCanvas ? "&canvas=" + encodeURIComponent(initialCanvas) : "");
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
  const loadInitial = useEffectEvent((data: LabState) => {
    adopt(data);
    setChatOpen(!sourceOf(data));
  });
  useEffect(() => {
    const abort = new AbortController();
    request(firstUrl, undefined, abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) loadInitial(data);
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
    if (destination && location.hash !== destination) history.replaceState(history.state, "", destination);
  }, [destination]);
  async function copyAddress() {
    if (!active) return;
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname + destination);
      markPictured("");
      markLinked(active.canvas);
      setTimeout(() => markLinked(""), 2000);
    } catch {
      warn(uiText("Копирай връзката към платното от адресната лента на браузъра."));
    }
  }
  useEffect(() => {
    if (!chatOpen && !full) return;
    function close(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (chatOpen) closeChat();
      else expand(false);
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [chatOpen, full]);
  useEffect(() => {
    if (!full) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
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
      if (target instanceof Element && target.closest("a,button") && !target.closest(".ls-studio, dialog, .lab-new, .lab-menu")) {
        if (!window.confirm(uiText("Има незавършени промени. Да напуснеш ли студиото?"))) {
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
    closeChat();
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
          ? uiText(
              "Заявката е спряна. Вече обработените токени може да се таксуват. Обнови платното за актуалния разход.",
            )
          : message(err),
      );
      if (state) {
        // Refresh costs even after an incomplete paid response; never discard a local draft.
        try {
          const fresh = await request(url + (active ? "&canvas=" + active.canvas : ""));
          set((s) => (s ? { ...s, usage: fresh.usage, access: fresh.access } : s));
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
    rename(kind === "create" ? uiText("Визуализация") + " " + ((state?.items.length || 0) + 1) : active?.title || "");
    warn("");
    open(kind);
  }
  async function submit() {
    if (!modal) return;
    await operation(async () => {
      const updated =
        modal === "create"
          ? await create(name.trim())
          : await change(modal, modal === "rename" ? { title: name.trim() } : {});
      adopt(updated, modal === "rename" ? panel : "preview");
      open(null);
      type("");
      if (modal === "create") openChat();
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
  function duplicate() {
    if (!active || !discard()) return;
    const suffix = " · " + uiText("копие");
    void operation(async () => {
      const target = await create(active.title.slice(0, 64 - suffix.length) + suffix);
      adopt(target);
      if (src) adopt(await change("save", { source: src }, target));
      type("");
    });
  }
  function picture() {
    if (!active) return;
    void operation(async () => {
      const image = await captureCover(src);
      if (!image) throw Error(uiText("Не успях да направя снимка на тази визуализация."));
      await change("cover", { image });
      markLinked("");
      markPictured(active.canvas);
      setTimeout(() => markPictured(""), 2500);
    });
  }
  function selectVersion(n: number, tab: Panel) {
    if (!discard()) return;
    void operation(async () => adopt(await change("selectVersion", { n }), tab));
  }
  function deleteVersion(n: number) {
    if (
      busy ||
      n === version?.n ||
      !window.confirm(uiText("Да изтрия ли окончателно v") + n + uiText("? Текущият код няма да се промени."))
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
    a.href = URL.createObjectURL(new Blob([live], { type: "text/html;charset=utf-8" }));
    a.download = (active?.title || "summit-canvas").replace(/[^\p{L}\d._-]+/gu, "-") + ".html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
  }
  const notice = error ? (
    <div className="ls-error" role="alert">
      <AlertCircle size={17} />
      <span>{error}</span>
      {!modal && (
        <button className="s-link" disabled={busy} onClick={() => load(active?.canvas)}>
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
      {newSlot &&
        createPortal(
          <button
            type="button"
            className="lab-new"
            aria-label={uiText("Нова визуализация")}
            disabled={!state || busy || state.items.length >= 12}
            title={uiText("До 12 визуализации в лаб")}
            onClick={() => settings("create")}
          >
            <Plus size={18} />
            <span>{uiText("Нова визуализация")}</span>
          </button>,
          newSlot,
        )}
      {!modal && notice}
      {!state && busy && <p role="status">{uiText("Зареждане на платната…")}</p>}
      {state && (
        <>
          <div className="ls-workspace" data-full={full}>
            <section
              ref={stage}
              className={"ls-box ls-view" + (full ? " ls-full" : "")}
              aria-label={uiText("Работно платно")}
            >
              {panel !== "preview" && (
                <header className="ls-row ls-toolbar">
                  <button type="button" className="s-link" onClick={() => show("preview")}>
                    <ArrowLeft size={16} />
                    {uiText("Към визуализацията")}
                  </button>
                  {panel === "code" && (
                    <>
                      <span className="ls-push">HTML · CSS · JS</span>
                      <ButtonIcon
                        label={copied ? uiText("Копирано") : uiText("Копирай кода")}
                        disabled={!live}
                        click={copy}
                      >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                      </ButtonIcon>
                      <ButtonIcon label={uiText("Изтегли HTML")} disabled={!live} click={download}>
                        <Download size={16} />
                      </ButtonIcon>
                    </>
                  )}
                </header>
              )}
              {panel === "preview" ? (
                <div className="ls-stage">
                  {live.trim() && !oversized ? (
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
                  )}
                  <CanvasDock
                    state={state}
                    version={version}
                    busy={busy}
                    full={full}
                    linked={linked}
                    pictured={pictured}
                    picture={src && !dirty ? picture : undefined}
                    load={load}
                    selectVersion={(n) => selectVersion(n, "preview")}
                    restart={live.trim() && !oversized ? () => reset((i) => i + 1) : undefined}
                    expand={() => expand(!full)}
                    show={show}
                    copyAddress={copyAddress}
                    duplicate={duplicate}
                    settings={settings}
                  />
                </div>
              ) : panel === "code" ? (
                <>
                  <Suspense fallback={<p className="u-muted">{uiText("Зареждане на редактора…")}</p>}>
                    <CodeTools
                      key={active?.canvas || "empty"}
                      value={live}
                      change={(s) => {
                        edit(s);
                        if (opts.opt.selection) opts.change({ selection: undefined });
                      }}
                      disabled={busy}
                      save={save}
                      select={(s) => {
                        opts.change({ selection: s });
                        openChat();
                      }}
                      dirty={dirty}
                    />
                  </Suspense>
                </>
              ) : (
                <VersionsPanel
                  active={active}
                  version={version}
                  busy={busy}
                  selectVersion={(n) => selectVersion(n, "versions")}
                  deleteVersion={deleteVersion}
                />
              )}
              {backup.bar}
              {(dirty || oversized || panel === "code") && (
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
                </footer>
              )}
            </section>
            <button
              type="button"
              ref={chatToggle}
              className="ls-chat-toggle"
              aria-expanded={chatOpen}
              aria-controls="canvas-chat"
              aria-label={uiText(chatOpen ? "Скрий AI чата" : "Покажи AI чата")}
              title={uiText(chatOpen ? "Скрий AI чата" : "Покажи AI чата")}
              onClick={chatOpen ? closeChat : openChat}
            >
              {chatOpen ? (
                <X size={23} />
              ) : pending ? (
                <LoaderCircle className="ls-spin" size={23} />
              ) : (
                <MessageCircle size={23} />
              )}
            </button>
            <StudioChat
              visible={chatOpen}
              close={closeChat}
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
        <CanvasDialog
          modal={modal}
          title={active?.title}
          name={name}
          rename={rename}
          busy={busy}
          notice={notice}
          submit={() => void submit()}
          close={() => {
            open(null);
            warn("");
          }}
        />
      )}
    </section>
  );
}
