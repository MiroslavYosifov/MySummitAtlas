"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ChevronDown, Link2, Maximize2, Minimize2, X } from "lucide-react";
import {
  card,
  labels,
  parent,
  questionLimit,
  questionTextLimit,
  questionTextSize,
  statuses,
  type Question,
} from "@/shared/workspace/catalog";
import { idFor } from "@/shared/workspace/model";
import type { Context } from "../core/context";
import { visit } from "../core/navigation";
import { linkNew } from "../core/relations";
import { fileNew } from "../core/folders";
import { FolderField } from "../resources/Folders";
import { t } from "../i18n";
import { useDraft } from "../recovery/useDraft";
import { forgetMemory, saveDraft } from "../api/recovery";
import { Form } from "../core/RecordForm";
import { Notice } from "../ui/Notice";
import { ButtonIcon } from "../ui/ButtonIcon";
import { CheckField, Label, Shade } from "../ui/fields";
import { cardIcons } from "../ui/icons";
import { PickLesson } from "../learning/Study";
import { studyPath } from "@/shared/domain/lessons";
import { questionFields, questions } from "../learning/questionRules";
import { Builder } from "../labs/exercises/Builder";
import { CoverPicker } from "./BookCover";
import { NoteComposer } from "./NoteComposer";
import { noteText } from "./noteText";
import { RecordOptions } from "./RecordOptions";
import { TagEditor } from "./TagEditor";
import { availableTags, withTags } from "./tags";
import { useKeyboardSpace } from "./useKeyboardSpace";
import {
  carry,
  codeBlock,
  hasOwnText,
  linkName,
  quickTypes,
  recordLink,
  type QuickCard,
  type QuickCards,
  type QuickType,
} from "./quickRecord";

const BlockEditor = lazy(() => import("./BlockEditor").then((m) => ({ default: m.BlockEditor })));

const titles = {
  note: "Заглавие",
  book: "Заглавие на книгата",
  sheet: "Заглавие на справочника",
  resource: "Заглавие (по желание)",
  exercise: "Какво упражняваш?",
};
const hints = {
  note: "Първият ред става заглавие",
  book: "Задължително е само заглавието",
  sheet: "Задължително е само заглавието",
  resource: "Задължителна е само връзката",
  exercise: "Enter добавя следващ въпрос",
};
const codeLanguages = [
  ["", "Bash"],
  ["sql", "SQL"],
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["python", "Python"],
  ["java", "Java"],
  ["csharp", "C#"],
  ["css", "CSS"],
  ["xml", "HTML"],
  ["json", "JSON"],
  ["yaml", "YAML"],
];

const atLeastTwo = (rows: Question[]) =>
  rows.length < 2 ? [...rows, { question: "", answer: "" }] : rows;

function QuestionRows({ rows, change }: { rows: Question[]; change: (rows: Question[]) => void }) {
  const list = useRef<HTMLOListElement>(null);
  const shown = atLeastTwo(rows);
  const focus = (i: number) =>
    requestAnimationFrame(() => list.current?.querySelectorAll("textarea")[i]?.focus());
  function insert(at: number) {
    if (shown.length >= questionLimit) return;
    change([...shown.slice(0, at), { question: "", answer: "" }, ...shown.slice(at)]);
    focus(at);
  }
  return (
    <div className="quick-questions">
      <ol ref={list}>
        {shown.map((row, i) => (
          <li key={i}>
            <b aria-hidden="true">{i + 1}</b>
            <textarea
              rows={1}
              maxLength={32000}
              aria-label={t("Въпрос") + " " + (i + 1)}
              placeholder={t(i ? "Следващ въпрос" : "Първи въпрос")}
              value={row.question}
              onChange={(e) =>
                change(shown.map((x, j) => (i === j ? { ...x, question: e.target.value } : x)))
              }
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey) return;
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (shown[i + 1] && !shown[i + 1].question) focus(i + 1);
                  else insert(i + 1);
                } else if (e.key === "Backspace" && i > 0 && !row.question && !row.answer) {
                  e.preventDefault();
                  change(shown.filter((_, j) => i !== j));
                  focus(i - 1);
                }
              }}
            />
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="s-link"
        disabled={shown.length >= questionLimit}
        onClick={() => insert(shown.length)}
      >
        + {t("Добави въпрос")}
      </button>
    </div>
  );
}

/** One place to add any knowledge record: a short form, and a larger view of the same draft. */
export function QuickAdd({
  ctx,
  entry,
  link,
  study,
}: {
  ctx: Context;
  entry: QuickCard;
  /** A record the new one is linked to after saving. */
  link?: string;
  study?: { courseId: string; lessonId: string };
}) {
  const [initial] = useState(
    () =>
      Object.fromEntries(
        quickTypes.map((type) => [
          type,
          type === entry.type
            ? entry
            : {
                ...card(idFor("card"), type),
                lessonRef: entry.lessonRef,
                folder: entry.folder,
                ...(type === "exercise" ? { topicId: entry.topicId } : {}),
                ...(type === "resource" ? { review: "todo" } : {}),
              },
        ]),
      ) as QuickCards,
  );
  const [entries, setEntries] = useState(initial);
  const [type, setType] = useState<QuickType>(entry.type);
  const [expanded, expand] = useState(false);
  const [options, showOptions] = useState(false);
  const [links, showLinks] = useState(false);
  const [blocks, showBlocks] = useState(false);
  const [panel, setPanel] = useState<string | null>(null);
  const [pending, setPending] = useState("");
  const [language, setLanguage] = useState("");
  const [issue, warn] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const { api } = ctx;
  const v = entries[type];
  const draft = pending.trim() ? { ...v, tags: withTags(v.tags ?? [], pending) } : v;

  const put = (next: QuickCard) => setEntries({ ...entries, [next.type]: next });
  const patch = (change: object) => {
    put({ ...v, ...change });
    warn("");
  };
  const draftKey = (k: QuickType) =>
    "new-" +
    k +
    (initial[k].topicId ? "-" + initial[k].topicId : "") +
    (study ? `-${study.courseId}:${study.lessonId}` : "") +
    (link ? "-" + link : "");
  const changed = (k: QuickType, value = entries[k]) => JSON.stringify(value) !== JSON.stringify(initial[k]);
  const forget = (k: QuickType) => void forgetMemory("draft-" + draftKey(k)).catch(() => {});
  const backup = useDraft<QuickCard>(draftKey(type), initial[type], draft, (saved) => {
    setPending("");
    put({ ...saved, id: initial[type].id, type });
  });

  const quick = !expanded || type === "exercise";
  useKeyboardSpace(body, quick);
  useEffect(() => {
    body.current?.querySelector<HTMLElement>("[data-start]")?.focus({ preventScroll: true });
  }, [type, expanded]);

  function choose(next: QuickType) {
    if (next === type || api.saving) return;
    // The timer of the draft being left is cancelled, so store it now.
    if (changed(type, draft))
      void saveDraft("draft-" + draftKey(type), draft).catch(() => {});
    setEntries({ ...entries, [type]: draft, [next]: carry(draft, entries[next]) });
    setPending("");
    setType(next);
    if (next === "exercise") expand(false);
    warn("");
  }

  async function save() {
    if (api.saving) return;
    const url = recordLink(v);
    if (url === null || (!url && type === "resource")) {
      if (type === "book" || type === "sheet") showOptions(true);
      else if (type !== "resource") showLinks(true);
      return warn(t(type === "book" ? "Въведи валиден HTTPS адрес или ISBN." : "Въведи валиден HTTPS адрес."));
    }
    const note = type === "note" ? noteText(v.name, v.details) : null;
    const name = note?.name || v.name.trim() || (type === "resource" && url ? linkName(url) : "");
    if (!name) return warn(t("Въведи име."));
    const tags = draft.tags;
    if (tags && (tags.length > 16 || tags.some((tag) => tag.length > 40)))
      return warn(t("До 16 етикета с до 40 символа всеки."));
    let record: QuickCard = { ...draft, ...note, name, url };
    if (type === "sheet") record.extra = codeBlock(language, v.extra);
    if (type === "exercise") {
      const rows = questions(v).filter((q) => q.question.trim() || q.answer.trim());
      if (rows.some((q) => !q.question.trim()))
        return warn(t("Попълни всеки въпрос или премахни празните полета."));
      if (questionTextSize(rows.slice(1)) > questionTextLimit)
        return warn(t("Текстът е прекалено дълъг. Раздели въпросите в две упражнения."));
      record = { ...record, ...questionFields(rows) };
    }
    const filed = await fileNew(ctx, record, link);
    if (!filed) return;
    record = filed.item;
    if (!(await api.store(record, filed.folder ? t("Добавено в папка") + " „" + filed.folder + "“" : t("Добавено")))) return;
    // The record is already stored, so saving again only retries the link.
    if (link && !(await linkNew(ctx, link, record))) return;
    backup.clear();
    for (const other of quickTypes)
      if (other !== type && changed(other) && !hasOwnText(entries[other], name)) forget(other);
    if (study && record.lessonRef === study.courseId + ":" + study.lessonId)
      ctx.go(
        "learning",
        studyPath(study.courseId, study.lessonId, type === "note" || type === "exercise" ? record.id : undefined),
      );
    else visit(ctx, record);
  }
  function discard() {
    backup.clear();
    for (const k of quickTypes) if (k !== type && changed(k)) forget(k);
  }
  const dirty = quickTypes.some((k) => changed(k, k === type ? draft : entries[k]));

  const lesson = ctx.courses
    .find((c) => c.id === v.lessonRef?.split(":")[0])
    ?.lessons.find((l) => l.id === v.lessonRef?.split(":")[1]);
  const lessonField = (
    <PickLesson ctx={ctx} value={v.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
  );
  const folderField = (
    <FolderField
      ctx={ctx}
      item={v}
      isNew
      change={(item) => item.kind === "card" && patch({ folder: item.folder })}
    />
  );
  const urlField = (title: string, placeholder: string) => (
    <Label title={t(title)}>
      <input
        inputMode={type === "book" ? undefined : "url"}
        maxLength={2500}
        value={v.url}
        placeholder={placeholder}
        onChange={(e) => patch({ url: e.target.value })}
      />
    </Label>
  );
  const tagField = (
    <TagEditor
      compact
      tags={v.tags ?? []}
      options={availableTags(ctx.cards.filter((c) => parent(c.type) === "knowledge"))}
      pending={pending}
      type={setPending}
      change={(tags) => patch({ tags })}
    />
  );
  const pinField = (
    <div className="s-field">
      <span>{t("Закачи")}</span>
      <CheckField title={t("в страничното меню")} value={v.pin} toggle={() => patch({ pin: !v.pin })} />
    </div>
  );
  const tabs = (
    <div className="quick-tabs" role="group" aria-label={t("Вид запис")}>
      {quickTypes.map((k) => (
        <button
          key={k}
          type="button"
          className={"quick-" + k}
          aria-pressed={k === type}
          disabled={api.saving}
          onClick={(e) => {
            e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            choose(k);
          }}
        >
          {t(labels[k][1])}
        </button>
      ))}
    </div>
  );

  if (blocks)
    return (
      <Suspense fallback={<p>{t("Зареждане…")}</p>}>
        <BlockEditor
          ctx={ctx}
          original={v.details}
          name={v.name || t("Бележка")}
          draftKey={["blocks-details-new-note", study?.courseId, study?.lessonId].filter(Boolean).join("-")}
          close={() => showBlocks(false)}
          commit={async (details) => {
            patch({ details });
            showBlocks(false);
            return true;
          }}
        />
      </Suspense>
    );
  if (expanded && type === "exercise")
    return (
      <Builder
        ctx={ctx}
        card={v}
        patch={patch}
        extras={
          <>
            {tagField}
            <RecordOptions card={v} patch={patch} />
            {lessonField}
            {folderField}
            {urlField("Връзка (по избор)", "https://")}
            <Shade value={v.tone} choose={(tone) => patch({ tone })} />
            {pinField}
          </>
        }
        backup={backup.bar}
        issue={issue}
        existing={false}
        save={save}
        remove={async () => {}}
        discard={discard}
        dirty={dirty}
        collapse={() => expand(false)}
      />
    );

  const rows = questions(v);
  const canSave =
    !api.saving && !!(type === "resource" ? v.url.trim() : v.name.trim() || (type === "note" && v.details.trim()));
  const open = options || expanded;
  return (
    <Form
      icon={cardIcons[type]}
      ctx={ctx}
      title={t(labels[type][2])}
      existing={false}
      dirty={dirty}
      save={save}
      remove={async () => {}}
      info=""
      discard={discard}
    >
      {({ close }) =>
        expanded && type === "note" ? (
          <NoteComposer
            ctx={ctx}
            tabs={tabs}
            note={v}
            patch={patch}
            existing={false}
            expanded
            expand={expand}
            panel={panel}
            setPanel={setPanel}
            save={save}
            close={close}
            remove={() => {}}
            backup={backup.bar}
            issue={issue}
            pending={pending}
            typeTag={setPending}
            openBlocks={() => showBlocks(true)}
            linkField={urlField("Връзка (по избор)", "https://")}
          />
        ) : (
          <div
            ref={body}
            className={"note-compose quick-add " + (expanded ? "note-full" : "note-quick")}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                if (canSave) void save();
              }
            }}
          >
            <header className="quick-head">
              {tabs}
              <ButtonIcon
                label={t(expanded ? "Кратък вид" : "Разгърнат вид")}
                click={() => {
                  if (type === "exercise")
                    patch(questionFields(rows.filter((q) => q.question.trim() || q.answer.trim())));
                  expand(!expanded);
                }}
              >
                {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
              </ButtonIcon>
              <ButtonIcon label={t("Затвори")} click={close}>
                <X size={19} />
              </ButtonIcon>
            </header>
            <div key={type} className="note-main" inert={api.saving}>
              {backup.canRestore && <div className="note-draft">{backup.bar}</div>}
              {type === "resource" && (
                <input
                  data-start
                  className="quick-link"
                  inputMode="url"
                  maxLength={2500}
                  aria-label={t("Адрес на ресурса")}
                  placeholder={t("Постави връзка")}
                  value={v.url}
                  onChange={(e) => patch({ url: e.target.value })}
                />
              )}
              {(type !== "note" || v.name) && (
                <input
                  data-start={(type !== "resource" && type !== "note") || undefined}
                  className="note-title"
                  maxLength={120}
                  aria-label={t(titles[type])}
                  placeholder={t(titles[type])}
                  value={v.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              )}
              {type === "note" && (
                <textarea
                  data-start
                  className="note-body"
                  maxLength={32000}
                  aria-label={t("Съдържание")}
                  placeholder={t("Какво искаш да запомниш?")}
                  value={v.details}
                  onChange={(e) => patch({ details: e.target.value })}
                />
              )}
              {type === "book" && (
                <>
                  <input
                    className="quick-line"
                    maxLength={300}
                    aria-label={t("Автор")}
                    placeholder={t("Автор")}
                    value={v.details}
                    onChange={(e) => patch({ details: e.target.value })}
                  />
                  <div className="quick-status" role="group" aria-label={t("Статус")}>
                    {statuses.book!.map((name, status) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={v.status === status}
                        onClick={() => patch({ status })}
                      >
                        {t(name)}
                      </button>
                    ))}
                  </div>
                  {expanded && (
                    <textarea
                      className="note-body"
                      maxLength={32000}
                      aria-label={t("Бележки по книгата")}
                      placeholder={t("Бележки по книгата")}
                      value={v.extra}
                      onChange={(e) => patch({ extra: e.target.value })}
                    />
                  )}
                </>
              )}
              {type === "sheet" && (
                <textarea
                  className="quick-code"
                  maxLength={31900}
                  spellCheck={false}
                  aria-label={t("Команди и примери")}
                  placeholder={t("Постави команди или код")}
                  value={v.extra}
                  onChange={(e) => patch({ extra: e.target.value })}
                />
              )}
              {type === "resource" && (
                <textarea
                  className="note-body"
                  maxLength={32000}
                  aria-label={t("Описание")}
                  placeholder={t("За какво е полезен?")}
                  value={v.details}
                  onChange={(e) => patch({ details: e.target.value })}
                />
              )}
              {type === "exercise" && (
                <QuestionRows rows={rows} change={(next) => patch(questionFields(next))} />
              )}
              {links && (
                <div className="note-panel">
                  {lessonField}
                  {folderField}
                  {(type === "note" || type === "exercise") && urlField("Връзка (по избор)", "https://")}
                </div>
              )}
              <div className="quick-actions">
                <button
                  type="button"
                  className="note-chip"
                  aria-expanded={links}
                  data-linked={!!lesson}
                  title={lesson?.name || t("Свържи")}
                  onClick={() => showLinks(!links)}
                >
                  <Link2 size={15} aria-hidden="true" />
                  <span>{lesson?.name || t("Свържи")}</span>
                </button>
                {type === "sheet" && (
                  <select
                    className="note-chip"
                    aria-label={t("Език на кода")}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    {codeLanguages.map(([value, name]) => (
                      <option key={name} value={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
                {!expanded && (
                  <button
                    type="button"
                    className="quick-more"
                    aria-expanded={options}
                    onClick={() => showOptions(!options)}
                  >
                    {t(options ? "По-малко опции" : "Още опции")}
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
              {open && (
                <div className="quick-options">
                  {type === "book" && urlField("Връзка или ISBN", t("По избор"))}
                  {type === "sheet" && (
                    <>
                      <Label title={t("Описание")}>
                        <input
                          maxLength={2000}
                          value={v.details}
                          placeholder={t("Кога го ползваш?")}
                          onChange={(e) => patch({ details: e.target.value })}
                        />
                      </Label>
                      {urlField("Източник", t("Връзка към документацията"))}
                    </>
                  )}
                  {type === "exercise" &&
                    atLeastTwo(rows).map((row, i) => (
                      <Label key={i} title={t("Отговор") + " " + (i + 1)}>
                        <input
                          maxLength={32000}
                          value={row.answer}
                          placeholder={t("По избор")}
                          onChange={(e) =>
                            patch(
                              questionFields(
                                atLeastTwo(rows).map((x, j) => (i === j ? { ...x, answer: e.target.value } : x)),
                              ),
                            )
                          }
                        />
                      </Label>
                    ))}
                  <RecordOptions card={v} patch={patch} />
                  {type === "book" && <CoverPicker book={v} change={(cover) => patch({ cover })} />}
                  {tagField}
                  {type === "note" && (
                    <div className="s-field">
                      <span>{t("Цвят")}</span>
                      <Shade value={v.tone} choose={(tone) => patch({ tone })} />
                    </div>
                  )}
                  {(type === "note" || type === "sheet" || type === "resource") && pinField}
                </div>
              )}
              {issue && (
                <div className="s-error" role="alert">
                  {issue}
                </div>
              )}
              <Notice inline api={api} />
            </div>
            <footer className="note-bottom">
              <div className="quick-hint">
                <small>{t(type === "note" && v.name ? "Бърза бележка" : hints[type])}</small>
                {!backup.canRestore && backup.bar}
              </div>
              <button
                type="button"
                className="s-btn accent note-save"
                data-tutorial-id="form-save"
                disabled={!canSave}
                aria-keyshortcuts="Control+Enter Meta+Enter"
                onClick={() => void save()}
              >
                {t(api.saving ? "Запазване…" : "Запази")}
                <kbd>Ctrl ↵</kbd>
              </button>
            </footer>
          </div>
        )
      }
    </Form>
  );
}
