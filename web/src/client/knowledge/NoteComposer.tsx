"use client";

import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Link2, Maximize2, Minimize2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { normalizeLink } from "@/shared/workspace/model";
import { parent, type Card } from "@/shared/workspace/catalog";
import { tones } from "@/shared/workspace/model";
import type { Context } from "../workspace/context";
import { t } from "../i18n";
import { PickLesson } from "../learning/Study";
import { useLessonAI } from "../labs/LessonAI";
import { Notice } from "../ui/Notice";
import { ButtonIcon } from "../ui/ButtonIcon";
import { toneNames, Shade } from "../ui/fields";
import { MarkdownTools } from "./MarkdownTools";
import { TagEditor } from "./TagEditor";
import { availableTags } from "./tags";

const Reader = lazy(() => import("./Writing").then((m) => ({ default: m.Reader })));
const templates = [
  ["Наблюдение", "Какво опитах и какво видях", "Какво опитах", "Какво видях", "Извод"],
  ["Грешка и решение", "За да не я търся втори път", "Грешка", "Причина", "Решение"],
  ["Понятие", "Обяснено с мои думи", "Определение", "Пример", "Въпрос"],
];

function Arrange({
  text,
  apply,
  cancel,
}: {
  text: string;
  apply: (value: string) => void;
  cancel: () => void;
}) {
  const ai = useLessonAI();
  const [proposal, setProposal] = useState("");
  async function run() {
    const result = await ai.run({
      task: "revise",
      source: text,
      request: t("Подреди бележката с кратки заглавия и списъци. Запази фактите и смисъла."),
    });
    if (result && "markdown" in result) setProposal(result.markdown);
  }
  return (
    <div className="lesson note-assist ex-stack">
      {proposal ? (
        <>
          <b>{t("Предложен вариант")}</b>
          <textarea
            aria-label={t("Предложен вариант")}
            value={proposal}
            maxLength={32000}
            rows={7}
            onChange={(e) => setProposal(e.target.value)}
          />
        </>
      ) : (
        ai.controls
      )}
      {ai.status}
      <div className="ex-flex">
        {proposal ? (
          <button className="s-btn accent" onClick={() => apply(proposal)}>
            {t("Приеми")}
          </button>
        ) : (
          <button className="s-btn accent" disabled={!ai.ai || ai.busy} onClick={run}>
            {t("Подреди с AI")}
          </button>
        )}
        <button className="s-btn" onClick={cancel}>
          {t("Отказ")}
        </button>
      </div>
    </div>
  );
}

type Props = {
  ctx: Context;
  note: Card;
  patch: (p: Partial<Card>) => void;
  expanded: boolean;
  expand: (value: boolean) => void;
  existing: boolean;
  close: () => void;
  remove: () => void;
  save: () => Promise<void>;
  backup: ReactNode;
  issue: string;
  pending: string;
  typeTag: (tag: string) => void;
  openBlocks: () => void;
  linkField: ReactNode;
};

export function NoteComposer({
  ctx,
  note,
  patch,
  expanded,
  expand,
  existing,
  close,
  remove,
  save,
  backup,
  issue,
  pending,
  typeTag,
  openBlocks,
  linkField,
}: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    const dialog = field.current?.closest("dialog");
    if (expanded || !viewport || !dialog) return;
    // Mobile keyboards can shrink and pan the visual viewport without resizing the page.
    const update = () => {
      dialog.style.setProperty("--note-height", viewport.height + "px");
      dialog.style.setProperty("--note-offset", viewport.offsetTop + "px");
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [expanded]);
  const [preview, show] = useState(false);
  const [panel, setPanel] = useState<"links" | "color" | "tools" | "ai" | null>(null);
  const [courseId, lessonId] = note.lessonRef?.split(":") ?? [];
  const submit = () => {
    if (normalizeLink(note.url) === null) setPanel("links");
    void save();
  };
  const course = ctx.courses.find((c) => c.id === courseId);
  const lesson = course?.lessons.find((l) => l.id === lessonId);
  const hasText = !!note.details.trim();
  const canSave = !ctx.api.saving && !!(note.name.trim() || hasText) && panel !== "ai";
  const tools = {
    value: note.details,
    change: (details: string) => patch({ details }),
    disabled: preview || panel === "ai" || ctx.api.saving,
  };
  const focus = () => requestAnimationFrame(() => field.current?.focus());
  function toggle(next: NonNullable<typeof panel>) {
    setPanel(panel === next ? null : next);
  }
  const status = backup || t(existing ? "Редактирай" : "Нова бележка");
  return (
    <div
      className={"note-compose " + (expanded ? "note-full" : "note-quick")}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          if (canSave) submit();
        }
        if (e.key === "Escape" && (panel || preview)) {
          e.preventDefault();
          if (panel) setPanel(null);
          else show(false);
          focus();
        }
      }}
    >
      <header className="note-top">
        <div role="status">{expanded ? status : note.name.trim() || t("Бърза бележка")}</div>
        {expanded && (
          <button
            className="s-link"
            disabled={panel === "ai"}
            onClick={() => {
              show(!preview);
              setPanel(null);
              if (preview) focus();
            }}
          >
            {t(preview ? "Редакция" : "Преглед")}
          </button>
        )}
        <ButtonIcon
          label={t(expanded ? "Свий бележката" : "Разгъни бележката")}
          disabled={panel === "ai"}
          click={() => {
            show(false);
            setPanel(null);
            expand(!expanded);
            focus();
          }}
        >
          {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </ButtonIcon>
        <ButtonIcon label={t("Затвори")} click={close}>
          <X size={18} />
        </ButtonIcon>
      </header>
      <div className="note-main">
        {!expanded && backup && <div className="note-draft">{backup}</div>}
        {expanded && (
          <input
            className="note-title"
            aria-label={t("Заглавие")}
            maxLength={120}
            placeholder={t("Заглавие (по желание)")}
            value={note.name}
            readOnly={preview || ctx.api.saving}
            onChange={(e) => patch({ name: e.target.value })}
          />
        )}
        {preview ? (
          <div className="note-preview">
            <Suspense fallback={t("Зареждане…")}>
              {hasText ? <Reader ctx={ctx} text={note.details} /> : t("Няма съдържание за преглед.")}
            </Suspense>
          </div>
        ) : (
          <textarea
            key="body"
            data-start
            ref={field}
            className="note-body"
            aria-label={t("Съдържание")}
            maxLength={32000}
            readOnly={ctx.api.saving || panel === "ai"}
            value={note.details}
            placeholder={t(expanded ? "Започни да пишеш…" : "Какво искаш да запомниш?")}
            onChange={(e) => tools.change(e.target.value)}
          />
        )}
        {expanded && !hasText && !preview && (
          <div className="note-templates">
            <span>{t("Или започни от шаблон")}</span>
            {templates.map(([name, description, ...sections]) => (
              <button
                key={name}
                onClick={() => {
                  const details = sections.map((section) => "## " + t(section) + "\n").join("\n\n");
                  tools.change(details);
                  requestAnimationFrame(() => {
                    field.current?.focus();
                    const pos = details.indexOf("\n") + 1;
                    field.current?.setSelectionRange(pos, pos);
                  });
                }}
              >
                <b>{t(name)}</b>
                <small>{t(description)}</small>
              </button>
            ))}
          </div>
        )}
        {panel === "ai" && (
          <Arrange
            text={note.details}
            apply={(details) => {
              tools.change(details);
              setPanel(null);
              focus();
            }}
            cancel={() => {
              setPanel(null);
              focus();
            }}
          />
        )}
        {panel === "links" && (
          <div className="note-panel">
            {!existing && (
              <PickLesson ctx={ctx} value={note.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
            )}
            {existing && lesson && (
              <span>
                {course?.name} · {lesson.name}
              </span>
            )}
            {linkField}
          </div>
        )}
        {panel === "color" && (
          <div className="note-panel">
            <Shade
              value={note.tone}
              choose={(tone) => {
                patch({ tone });
                setPanel(null);
              }}
            />
          </div>
        )}
        {panel === "tools" && (
          <div className="note-panel note-tools">
            <MarkdownTools field={field} {...tools} group="extra" />
            <button className="s-link" onClick={openBlocks}>
              {t("Блокове, шаблони и AI")}
            </button>
            {existing && (
              <ButtonIcon label={t("Изтрий")} click={remove}>
                <Trash2 size={16} />
              </ButtonIcon>
            )}
          </div>
        )}
        <div className="note-meta">
          {expanded && (
            <TagEditor
              compact
              tags={note.tags ?? []}
              options={availableTags(ctx.cards.filter((c) => parent(c.type) === "knowledge"))}
              pending={pending}
              type={typeTag}
              change={(tags) => patch({ tags })}
            />
          )}
          <button
            className="note-chip"
            aria-expanded={panel === "links"}
            data-linked={!!(lesson || note.url)}
            title={lesson?.name || note.url || t("Връзки")}
            onClick={() => toggle("links")}
          >
            <Link2 size={15} />
            <span>{lesson ? course?.name : note.url || t("Свържи")}</span>
          </button>
          {expanded && (
            <>
              <button className="note-chip" aria-expanded={panel === "color"} onClick={() => toggle("color")}>
                <i className={note.tone} />
                {t(toneNames[tones.indexOf(note.tone)])}
              </button>
              <button className="note-chip" aria-pressed={note.pin} onClick={() => patch({ pin: !note.pin })}>
                {t(note.pin ? "Закачено" : "Закачи")}
              </button>
            </>
          )}
        </div>
        {issue && (
          <div className="s-error" role="alert">
            {issue}
          </div>
        )}
        <Notice inline api={ctx.api} />
      </div>
      <footer className="note-bottom">
        {expanded ? (
          <div className="note-tools" role="group" aria-label={t("Форматиране")}>
            <ButtonIcon label={t("Още")} disabled={tools.disabled} click={() => toggle("tools")}>
              <Plus size={18} />
            </ButtonIcon>
            <MarkdownTools field={field} {...tools} group="main" />
          </div>
        ) : (
          <small>{note.name.trim() ? t("Бърза бележка") : t("Първият ред става заглавие")}</small>
        )}
        {expanded && hasText && !preview && (
          <button className="s-link note-ai" aria-expanded={panel === "ai"} onClick={() => toggle("ai")}>
            <Sparkles size={16} />
            {t("Подреди с AI")}
          </button>
        )}
        <button
          className="s-btn accent note-save"
          disabled={!canSave}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          onClick={submit}
        >
          {t(ctx.api.saving ? "Запазване…" : "Запази")}
          <kbd>Ctrl ↵</kbd>
        </button>
      </footer>
    </div>
  );
}
