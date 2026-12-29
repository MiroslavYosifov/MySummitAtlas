"use client";

import { lazy, Suspense, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link2, Maximize2, Minimize2, Plus, Trash2, X } from "lucide-react";
import { type Tone, tones } from "@/shared/workspace/model";
import type { Context } from "../core/context";
import { t } from "../i18n";
import { ButtonIcon } from "../ui/ButtonIcon";
import { Notice } from "../ui/Notice";
import { Shade, toneNames } from "../ui/fields";
import { MarkdownTools } from "../knowledge/MarkdownTools";

const Reader = lazy(() => import("../knowledge/Writing").then((m) => ({ default: m.Reader })));

type Field = {
  label: string;
  value: string;
  change: (value: string) => void;
  maxLength: number;
  placeholder?: string;
};

// Secondary fields stay behind a chip that shows the current value.
export type Panel = {
  id: string;
  label: string;
  icon?: ReactNode;
  title?: string;
  active?: boolean;
  body: ReactNode;
};

export function colorPanel(tone: Tone, change: (tone: Tone) => void): Panel {
  return {
    id: "color",
    icon: <i className={tone} />,
    label: t(toneNames[tones.indexOf(tone)]),
    title: t("Цвят"),
    body: <Shade value={tone} choose={change} />,
  };
}

export function linkPanel(url: string, body: ReactNode, name?: string): Panel {
  return {
    id: "links",
    icon: <Link2 size={15} />,
    label: name || url || t("Свържи"),
    title: name || url || t("Връзки"),
    active: !!(name || url),
    body,
  };
}

export function ToggleChip({
  on,
  toggle,
  children,
}: {
  on: boolean;
  toggle: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="note-chip" aria-pressed={on} onClick={toggle}>
      {children}
    </button>
  );
}

export function PinChip({ on, toggle }: { on: boolean; toggle: () => void }) {
  return (
    <ToggleChip on={on} toggle={toggle}>
      {t(on ? "Закачено" : "Закачи")}
    </ToggleChip>
  );
}

export function ResourceEditor({
  ctx,
  tabs,
  title,
  backup,
  name,
  text,
  markdown = false,
  openBlocks,
  start,
  field,
  lead,
  children,
  panels,
  panel,
  setPanel,
  tags,
  chips,
  assist,
  footer,
  size,
  issue,
  existing,
  canSave = !!name.value.trim(),
  save,
  close,
  remove,
}: {
  ctx: Context;
  // Switches the type of a record that is being added.
  tabs?: ReactNode;
  title: string;
  backup: ReactNode;
  name: Field;
  text: Field;
  // Formatting is offered only where the saved text is displayed as Markdown.
  markdown?: boolean;
  openBlocks?: () => void;
  start?: "name" | "text";
  field?: RefObject<HTMLTextAreaElement | null>;
  // Fields specific to the record, above and below the main text.
  lead?: ReactNode;
  children?: ReactNode;
  panels: Panel[];
  panel: string | null;
  setPanel: (id: string | null) => void;
  tags?: ReactNode;
  chips?: ReactNode;
  // An open assistant replaces the text until it is accepted or cancelled.
  assist?: ReactNode;
  footer?: ReactNode;
  // Notes can be reduced to a quick form.
  size?: { quick: boolean; toggle: () => void; hint: string };
  issue: string;
  existing: boolean;
  canSave?: boolean;
  save: () => void;
  close: () => void;
  // Omitted for records that cannot be deleted.
  remove?: () => void;
}) {
  const local = useRef<HTMLTextAreaElement>(null);
  const area = field ?? local;
  const [previewing, show] = useState(false);
  const quick = !!size?.quick;
  const { saving } = ctx.api;
  const locked = !!assist;
  const preview = markdown && !quick && previewing;
  const ready = canSave && !saving && !locked;
  const tools = {
    value: text.value,
    change: text.change,
    maxLength: text.maxLength,
    disabled: preview || locked || saving,
  };
  const focus = () => requestAnimationFrame(() => area.current?.focus());
  const toggle = (id: string) => setPanel(panel === id ? null : id);
  const opened = panels.find((item) => item.id === panel);
  return (
    <div
      className={"note-compose " + (quick ? "note-quick" : "note-full")}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          if (ready) save();
        }
        if (e.key === "Escape" && (panel || preview)) {
          e.preventDefault();
          if (panel) setPanel(null);
          else show(false);
          focus();
        }
      }}
    >
      {tabs}
      <header className="note-top">
        <div role="status">{quick ? name.value.trim() || title : backup || title}</div>
        {markdown && !quick && (
          <button
            type="button"
            className="s-link"
            disabled={locked}
            onClick={() => {
              show(!preview);
              setPanel(null);
              if (preview) focus();
            }}
          >
            {t(preview ? "Редакция" : "Преглед")}
          </button>
        )}
        {size && (
          <ButtonIcon
            label={t(quick ? "Разгъни бележката" : "Свий бележката")}
            disabled={locked}
            click={() => {
              show(false);
              setPanel(null);
              size.toggle();
              focus();
            }}
          >
            {quick ? <Maximize2 size={16} /> : <Minimize2 size={16} />}
          </ButtonIcon>
        )}
        <ButtonIcon label={t("Затвори")} click={close}>
          <X size={18} />
        </ButtonIcon>
      </header>
      <div className="note-main">
        {quick && backup && <div className="note-draft">{backup}</div>}
        {!quick && (
          <input
            className="note-title"
            aria-label={name.label}
            data-start={start === "name" || undefined}
            maxLength={name.maxLength}
            placeholder={name.placeholder ?? name.label}
            value={name.value}
            readOnly={preview || saving}
            onChange={(e) => name.change(e.target.value)}
          />
        )}
        {lead && <div className="editor-fields">{lead}</div>}
        {preview ? (
          <div className="note-preview">
            <Suspense fallback={t("Зареждане…")}>
              {text.value.trim() ? <Reader ctx={ctx} text={text.value} /> : t("Няма съдържание за преглед.")}
            </Suspense>
          </div>
        ) : (
          <textarea
            key="body"
            data-start={start === "text" || undefined}
            ref={area}
            className="note-body"
            aria-label={text.label}
            maxLength={text.maxLength}
            readOnly={saving || locked}
            value={text.value}
            placeholder={text.placeholder ?? text.label}
            onChange={(e) => text.change(e.target.value)}
          />
        )}
        {!preview && children}
        {assist}
        <div className="note-dock">
          {opened && <div className="note-panel">{opened.body}</div>}
          {markdown && panel === "tools" && (
            <div className="note-panel note-tools">
              <MarkdownTools field={area} {...tools} group="extra" />
              {openBlocks && (
                <button type="button" className="s-link" onClick={openBlocks}>
                  {t("Блокове, шаблони и AI")}
                </button>
              )}
            </div>
          )}
          <div className="note-meta">
            {!quick && tags}
            {panels.map((item) => (
              <button
                type="button"
                key={item.id}
                className="note-chip"
                aria-expanded={panel === item.id}
                data-linked={item.active}
                title={item.title ?? item.label}
                onClick={() => toggle(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            {!quick && chips}
          </div>
        </div>
        {issue && (
          <div className="s-error" role="alert">
            {issue}
          </div>
        )}
        <Notice inline api={ctx.api} />
      </div>
      <footer className="note-bottom">
        {quick ? (
          <small>{size?.hint}</small>
        ) : (
          <>
            {markdown && (
              <div className="note-tools" role="group" aria-label={t("Форматиране")}>
                <ButtonIcon
                  extra="note-more"
                  label={t("Още")}
                  disabled={tools.disabled}
                  click={() => toggle("tools")}
                >
                  <Plus size={18} />
                </ButtonIcon>
                <MarkdownTools field={area} {...tools} group="main" />
              </div>
            )}
            {existing && remove && (
              <ButtonIcon extra="note-delete" label={t("Изтрий")} disabled={saving} click={remove}>
                <Trash2 size={16} />
              </ButtonIcon>
            )}
            {!preview && footer}
          </>
        )}
        <button
          type="button"
          className="s-btn accent note-save"
          data-tutorial-id="form-save"
          disabled={!ready}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          onClick={save}
        >
          {t(saving ? "Запазване…" : "Запази")}
          <kbd>Ctrl ↵</kbd>
        </button>
      </footer>
    </div>
  );
}
