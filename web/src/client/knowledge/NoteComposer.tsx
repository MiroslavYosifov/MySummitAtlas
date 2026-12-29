"use client";

import { useRef, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { parent, type Card } from "@/shared/workspace/catalog";
import type { Context } from "../core/context";
import { t } from "../i18n";
import { PickLesson } from "../learning/Study";
import { useLessonAI } from "../labs/LessonAI";
import { colorPanel, linkPanel, PinChip, ResourceEditor } from "../resources/ResourceEditor";
import { folderPanel } from "../resources/Folders";
import { useKeyboardSpace } from "./useKeyboardSpace";
import { TagEditor } from "./TagEditor";
import { availableTags } from "./tags";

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
  panel: string | null;
  setPanel: (id: string | null) => void;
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
  /** Record type switcher, shown while adding. */
  tabs?: ReactNode;
};

export function NoteComposer({
  ctx,
  note,
  patch,
  expanded,
  expand,
  panel,
  setPanel,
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
  tabs,
}: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  useKeyboardSpace(field, !expanded);
  const [courseId, lessonId] = note.lessonRef?.split(":") ?? [];
  const course = ctx.courses.find((c) => c.id === courseId);
  const lesson = course?.lessons.find((l) => l.id === lessonId);
  const hasText = !!note.details.trim();
  const arranging = panel === "ai";
  const change = (details: string) => patch({ details });
  const leaveAI = () => {
    setPanel(null);
    requestAnimationFrame(() => field.current?.focus());
  };
  const links = linkPanel(
    note.url,
    <>
      {!existing && (
        <PickLesson ctx={ctx} value={note.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
      )}
      {existing && lesson && (
        <span>
          {course?.name} · {lesson.name}
        </span>
      )}
      {linkField}
    </>,
    lesson && course?.name,
  );
  const folder = folderPanel({
    ctx,
    item: note,
    isNew: !existing,
    change: (item) => item.kind === "card" && patch({ folder: item.folder }),
  });
  const color = colorPanel(note.tone, (tone) => {
    patch({ tone });
    setPanel(null);
  });
  return (
    <ResourceEditor
      ctx={ctx}
      tabs={tabs}
      title={t(!expanded ? "Бърза бележка" : existing ? "Редактирай" : "Нова бележка")}
      backup={backup}
      field={field}
      start="text"
      markdown
      openBlocks={openBlocks}
      name={{
        label: t("Заглавие"),
        placeholder: t("Заглавие (по желание)"),
        maxLength: 120,
        value: note.name,
        change: (name) => patch({ name }),
      }}
      text={{
        label: t("Съдържание"),
        placeholder: t(expanded ? "Започни да пишеш…" : "Какво искаш да запомниш?"),
        maxLength: 32000,
        value: note.details,
        change,
      }}
      panel={panel}
      setPanel={setPanel}
      panels={expanded ? [{ ...links, title: lesson?.name ?? links.title }, folder, color] : [links, folder]}
      tags={
        <TagEditor
          compact
          tags={note.tags ?? []}
          options={availableTags(ctx.cards.filter((c) => parent(c.type) === "knowledge"))}
          pending={pending}
          type={typeTag}
          change={(tags) => patch({ tags })}
        />
      }
      chips={<PinChip on={note.pin} toggle={() => patch({ pin: !note.pin })} />}
      assist={
        arranging && (
          <Arrange
            text={note.details}
            apply={(details) => {
              change(details);
              leaveAI();
            }}
            cancel={leaveAI}
          />
        )
      }
      footer={
        hasText && (
          <button
            type="button"
            className="s-link note-ai"
            aria-expanded={arranging}
            onClick={() => setPanel(arranging ? null : "ai")}
          >
            <Sparkles size={16} />
            {t("Подреди с AI")}
          </button>
        )
      }
      size={{
        quick: !expanded,
        toggle: () => expand(!expanded),
        hint: note.name.trim() ? t("Бърза бележка") : t("Първият ред става заглавие"),
      }}
      issue={issue}
      existing={existing}
      canSave={!!(note.name.trim() || hasText)}
      save={() => void save()}
      close={close}
      remove={remove}
    >
      {expanded && !hasText && (
        <div className="note-templates">
          <span>{t("Или започни от шаблон")}</span>
          {templates.map(([name, description, ...sections]) => (
            <button
              type="button"
              key={name}
              onClick={() => {
                const details = sections.map((section) => "## " + t(section) + "\n").join("\n\n");
                change(details);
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
    </ResourceEditor>
  );
}
