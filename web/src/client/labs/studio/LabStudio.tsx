"use client";

import { lazy, useState, useRef, useEffect, Suspense } from "react";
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
import { preview } from "@/shared/labs/types";
import type { Card } from "@/shared/workspace/catalog";
import { t as uiText } from "../../i18n";
import { ButtonIcon } from "../../ui/ButtonIcon";
import { StudioChat } from "./StudioChat";
import { CanvasDialog } from "./CanvasDialog";
import { CanvasDock } from "./CanvasDock";
import { VersionsPanel } from "./VersionsPanel";
import { useStudio } from "./useStudio";

const CodeTools = lazy(() => import("./CodeTools"));

export default function LabStudio({
  card,
  labName,
  initialCanvas,
  newSlot,
}: {
  card: Card;
  labName?: string;
  initialCanvas?: string;
  newSlot: HTMLElement | null;
}) {
  const [chatOpen, setChatOpen] = useState(true),
    [full, expand] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const chatToggle = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLElement>(null);
  function closeChat() {
    setChatOpen(false);
    requestAnimationFrame(() => chatToggle.current?.focus({ preventScroll: true }));
  }
  function openChat() {
    setChatOpen(true);
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }
  const studio = useStudio({
    card,
    labName,
    initialCanvas,
    onChat: (open, focus) => (open && focus ? openChat() : setChatOpen(open)),
  });
  const { state, active, version, busy, error, panel, modal, draft, src, dirty, oversized, pending, opts, show } = studio;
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
  function viewResult(tab: "preview" | "code") {
    closeChat();
    show(tab);
    stage.current?.scrollIntoView({ block: "start" });
  }
  const notice = error ? (
    <div className="ls-error" role="alert">
      <AlertCircle size={17} />
      <span>{error}</span>
      {!modal && (
        <button className="s-link" disabled={busy} onClick={() => studio.load(active?.canvas)}>
          {!state && initialCanvas ? uiText("Отвори задачата") : uiText("Обнови")}
        </button>
      )}
      <ButtonIcon label={uiText("Затвори известието")} click={() => studio.warn("")}>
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
            onClick={() => studio.settings("create")}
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
                        label={studio.copied ? uiText("Копирано") : uiText("Копирай кода")}
                        disabled={!draft}
                        click={studio.copy}
                      >
                        {studio.copied ? <Check size={16} /> : <Copy size={16} />}
                      </ButtonIcon>
                      <ButtonIcon label={uiText("Изтегли HTML")} disabled={!draft} click={studio.download}>
                        <Download size={16} />
                      </ButtonIcon>
                    </>
                  )}
                </header>
              )}
              {panel === "preview" ? (
                <div className="ls-stage">
                  {draft.trim() && !oversized ? (
                    <iframe
                      key={studio.serial}
                      className="ls-preview"
                      data-tutorial-id="lab-simulation"
                      title={uiText("Интерактивен преглед")}
                      sandbox="allow-scripts"
                      referrerPolicy="no-referrer"
                      allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'"
                      srcDoc={preview(draft)}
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
                    linked={studio.linked}
                    pictured={studio.pictured}
                    picture={src && !dirty ? studio.picture : undefined}
                    load={studio.load}
                    selectVersion={(n) => studio.selectVersion(n, "preview")}
                    restart={draft.trim() && !oversized ? studio.restart : undefined}
                    expand={() => expand(!full)}
                    show={show}
                    copyAddress={studio.copyAddress}
                    duplicate={studio.duplicate}
                    settings={studio.settings}
                  />
                </div>
              ) : panel === "code" ? (
                <>
                  <Suspense fallback={<p className="u-muted">{uiText("Зареждане на редактора…")}</p>}>
                    <CodeTools
                      key={active?.canvas || "empty"}
                      value={draft}
                      change={studio.editCode}
                      disabled={busy}
                      save={studio.save}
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
                  selectVersion={(n) => studio.selectVersion(n, "versions")}
                  deleteVersion={studio.deleteVersion}
                />
              )}
              {studio.backupBar}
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
                      click={studio.revert}
                    >
                      <Undo2 size={17} />
                    </ButtonIcon>
                  )}
                  {(panel === "code" || dirty) && (
                    <button
                      className="s-btn accent ls-push"
                      disabled={!dirty || busy || oversized || !draft.trim()}
                      onClick={studio.save}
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
              data-tutorial-id="lab-ai"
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
              partial={studio.partial}
              cancel={studio.cancel}
              card={card}
              mode={studio.mode}
              pick={studio.pick}
              field={field}
              viewResult={viewResult}
              data={state}
              busy={busy}
              dirty={dirty}
              prompt={studio.prompt}
              setPrompt={studio.type}
              pending={pending}
              send={studio.send}
            />
          </div>
        </>
      )}
      {modal && (
        <CanvasDialog
          modal={modal}
          title={active?.title}
          name={studio.name}
          rename={studio.rename}
          busy={busy}
          notice={notice}
          submit={studio.submit}
          close={studio.closeModal}
        />
      )}
    </section>
  );
}
