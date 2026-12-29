"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { CanvasAction, ChatAction } from "@/shared/contracts/labs";
import type { Card } from "@/shared/workspace/catalog";
import { type LabState, type Mode, MAX_SOURCE, activeVersion, size } from "@/shared/labs/types";
import { changeCanvas, labMessage, loadCanvas, sendChat } from "../../api/labs";
import { studioPath } from "../../core/labPaths";
import { t as uiText } from "../../i18n";
import { useDraft } from "../../recovery/useDraft";
import { captureCover } from "../cover";
import { useOptions } from "./ModelPicker";
import { useLeaveGuard } from "./useLeaveGuard";

export type Panel = "preview" | "code" | "versions";
export type StudioModal = "create" | "rename" | "remove" | null;

const sourceOf = (s: LabState | null) => activeVersion(s?.active)?.source || "";

const firstTitle = (card: Card) => card.name.slice(0, 64);

/** The first canvas is named after its lab. Until it gets its own name, it follows the lab. */
export function withLabName(state: LabState, card: Card, labName?: string): LabState {
  const named = <T extends { title: string }>(canvas: T): T =>
    labName && canvas.title === firstTitle(card) ? { ...canvas, title: labName.slice(0, 64) } : canvas;
  return { ...state, items: state.items.map(named), active: state.active && named(state.active) };
}

/** Pick the fields of one action. The card, canvas and revision are added from the open canvas. */
type Fields<A> = A extends { op: string } ? Omit<A, "card" | "canvas" | "revision"> : never;

/**
 * The open canvas of a lab: its code, versions, chat and unsaved changes, and every action on them.
 * `onChat` opens or closes the chat, which belongs to the page.
 */
export function useStudio({
  card,
  labName,
  initialCanvas,
  onChat,
}: {
  card: Card;
  labName?: string;
  initialCanvas?: string;
  onChat: (open: boolean, focus?: boolean) => void;
}) {
  const [saved, set] = useState<LabState | null>(null),
    [busy, lock] = useState(true),
    [error, warn] = useState("");
  const [panel, show] = useState<Panel>("preview"),
    [serial, reset] = useState(0);
  const [modal, open] = useState<StudioModal>(null),
    [name, rename] = useState("");
  const [draft, edit] = useState(""),
    [mode, pick] = useState<Mode>("edit"),
    [linked, markLinked] = useState(""),
    [pictured, markPictured] = useState(""),
    [prompt, type] = useState(""),
    [pending, thinking] = useState(""),
    [partial, stream] = useState(""),
    [copied, mark] = useState(false);
  const pendingAction = useRef(false),
    controller = useRef<AbortController | null>(null);
  const state = saved && withLabName(saved, card, labName);
  const active = state?.active,
    src = sourceOf(state),
    dirty = draft !== src,
    version = activeVersion(active),
    oversized = size(draft) > MAX_SOURCE;
  const opts = useOptions();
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
  useLeaveGuard(dirty || !!pending);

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
    onChat(!sourceOf(data));
  });
  useEffect(() => {
    const abort = new AbortController();
    loadCanvas(card.id, initialCanvas, abort.signal)
      .then((data) => {
        if (!abort.signal.aborted) loadInitial(data);
      })
      .catch((e) => {
        if (!abort.signal.aborted) warn(labMessage(e));
      })
      .finally(() => {
        if (!abort.signal.aborted) lock(false);
      });
    return () => abort.abort();
  }, [card.id, initialCanvas]);
  // Only keep the selected task and canvas IDs in the fragment. No conversation or code goes into a link.
  const destination = state ? "#labs/" + studioPath(card, active?.canvas) : "";
  useEffect(() => {
    if (destination && location.hash !== destination) history.replaceState(history.state, "", destination);
  }, [destination]);

  function discard() {
    if (!dirty) return true;
    if (!window.confirm(uiText("Да отхвърля ли незапазения код?"))) return false;
    backup.clear();
    return true;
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
          : labMessage(err),
      );
      if (state) {
        // Refresh costs even after an incomplete paid response; never discard a local draft.
        try {
          const fresh = await loadCanvas(card.id, active?.canvas);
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
  function target(data: LabState | null) {
    if (!data?.active) throw Error(uiText("Първо създай платно."));
    return { card: card.id, canvas: data.active.canvas, revision: data.active.revision };
  }
  const change = async (fields: Fields<CanvasAction>, data = state) =>
    changeCanvas({ ...target(data), ...fields } as CanvasAction);
  const ask = async (fields: Fields<ChatAction>, data: LabState | null) =>
    sendChat({ ...target(data), ...fields }, controller.current?.signal, stream);
  const create = (title: string) =>
    changeCanvas({ op: "create", card: card.id, canvas: crypto.randomUUID(), revision: 0, title });
  /** The first message or save in an empty lab creates its canvas. */
  const ensure = async () => (active ? state : create(firstTitle(card)));

  function load(canvas?: string) {
    if (!discard()) return;
    void operation(async () => {
      adopt(await loadCanvas(card.id, canvas));
      type("");
    });
  }
  function settings(kind: StudioModal) {
    if (!discard()) return;
    rename(kind === "create" ? uiText("Визуализация") + " " + ((state?.items.length || 0) + 1) : active?.title || "");
    warn("");
    open(kind);
  }
  function closeModal() {
    open(null);
    warn("");
  }
  function submit() {
    if (!modal) return;
    const title = name.trim();
    void operation(async () => {
      const updated = await (modal === "create"
        ? create(title)
        : change(modal === "rename" ? { op: "rename", title } : { op: "remove" }));
      adopt(updated, modal === "rename" ? panel : "preview");
      open(null);
      type("");
      if (modal === "create") onChat(true, true);
    });
  }
  function send(mode: Mode, again?: string) {
    const promptText = (again || prompt).trim();
    if (!promptText || state?.access !== "ready" || dirty || busy) return;
    void operation(async () => {
      controller.current = new AbortController();
      thinking(promptText);
      const canvas = await ensure();
      if (!active && canvas) adopt(canvas);
      const updated = await ask(
        {
          op: "send",
          ...opts.opt,
          prompt: promptText,
          mode,
          patch: true,
          stream: true,
          request: crypto.randomUUID(),
        },
        canvas,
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
      adopt(await change({ op: "save", source: draft }, await ensure()), "code");
      backup.clear();
    });
  }
  function duplicate() {
    if (!active || !discard()) return;
    const suffix = " · " + uiText("копие");
    void operation(async () => {
      const copy = await create(active.title.slice(0, 64 - suffix.length) + suffix);
      adopt(copy);
      if (src) adopt(await change({ op: "save", source: src }, copy));
      type("");
    });
  }
  function picture() {
    if (!active) return;
    void operation(async () => {
      const image = await captureCover(src);
      if (!image) throw Error(uiText("Не успях да направя снимка на тази визуализация."));
      await change({ op: "cover", image });
      markLinked("");
      markPictured(active.canvas);
      setTimeout(() => markPictured(""), 2500);
    });
  }
  function selectVersion(n: number, tab: Panel) {
    if (!discard()) return;
    void operation(async () => adopt(await change({ op: "selectVersion", n }), tab));
  }
  function deleteVersion(n: number) {
    if (
      busy ||
      n === version?.n ||
      !window.confirm(uiText("Да изтрия ли окончателно v") + n + uiText("? Текущият код няма да се промени."))
    )
      return;
    void operation(async () => set(await change({ op: "deleteVersion", n })));
  }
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
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      mark(true);
      setTimeout(() => mark(false), 1800);
    } catch {
      show("code");
      warn(uiText("Избери кода и го копирай с Ctrl+C."));
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([draft], { type: "text/html;charset=utf-8" }));
    a.download = (active?.title || "summit-canvas").replace(/[^\p{L}\d._-]+/gu, "-") + ".html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
  }
  function editCode(source: string) {
    edit(source);
    if (opts.opt.selection) opts.change({ selection: undefined });
  }
  function revert() {
    if (!discard()) return;
    backup.clear();
    edit(src);
  }
  return {
    state, active, version, busy, error, panel, serial, modal, name, draft, src, dirty, oversized,
    mode, linked, pictured, prompt, pending, partial, copied, opts, backupBar: backup.bar,
    warn, show, rename, pick, type,
    restart: () => reset((i) => i + 1),
    cancel: () => controller.current?.abort(),
    load, settings, closeModal, submit, send, save, duplicate, picture, selectVersion, deleteVersion,
    copyAddress, copy, download, editCode, revert,
  };
}
