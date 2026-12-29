"use client";

import { LayoutDashboard, Tags } from "lucide-react";
import { cardIcons } from "../ui/icons";
import { Fragment, lazy, useState, Suspense, useRef } from "react";
import type { Context, Removing } from "../core/context";
import { linkNew } from "../core/relations";
import { defaultFolder, fileNew, type Filed } from "../core/folders";
import { FolderField, folderPanel } from "../resources/Folders";
import {
  type Extra,
  labels,
  questionTextSize,
  questionTextLimit,
  parent,
  statuses,
  hasChecklist,
} from "@/shared/workspace/catalog";
import { useDraft } from "../recovery/useDraft";
import { NoteComposer } from "./NoteComposer";
import { noteText } from "./noteText";
import { TagEditor } from "./TagEditor";
import { CoverPicker, coverColors } from "./BookCover";
import { RecordOptions } from "./RecordOptions";
import { recordLink } from "./quickRecord";
import { availableTags, withTags } from "./tags";
import { t as uiText } from "../i18n";
import { groupNames } from "@/shared/workspace/model";
import { clean, StepFields } from "../ui/StepFields";
import { projectRecordOwner, projectRecordPath } from "@/shared/domain/recordLinks";
import { visit } from "../core/navigation";
import { looseTopic } from "@/shared/labs/labTree";
import { topicPath, activityTab } from "../core/labPaths";
import { Form } from "../core/RecordForm";
import { Label, Shade, CheckField } from "../ui/fields";
import { colorPanel, linkPanel, PinChip, ResourceEditor, type Panel } from "../resources/ResourceEditor";
import { Builder } from "../labs/exercises/Builder";
import { PickLesson } from "../learning/Study";
import { studyPath } from "@/shared/domain/lessons";

const BlockEditor = lazy(() => import("./BlockEditor").then((m) => ({ default: m.BlockEditor })));

export function RecordEditor({
  ctx,
  entry,
  link,
  removing,
  generate,
  study,
}: {
  ctx: Context;
  entry: Extra;
  // A record this new one is linked to after saving.
  link?: string;
  removing?: Removing;
  generate?: boolean;
  study?: { courseId: string; lessonId: string };
}) {
  const urlInput = useRef<HTMLInputElement>(null);
  const [blockField, showBlocks] = useState<"details" | "extra" | null>(null);
  const [v, set] = useState(entry),
    [issue, warn] = useState("");
  const [pendingTag, setPendingTag] = useState("");
  const knowledge = v.kind === "card" && parent(v.type) === "knowledge";
  const draft =
    v.kind === "card" && knowledge && pendingTag.trim()
      ? { ...v, tags: withTags(v.tags ?? [], pendingTag) }
      : v;
  const patch = (p: object) => {
    set({ ...v, ...p } as Extra);
    warn("");
  };
  const existing = ctx.api.data.library.items.some((e) => e.id === entry.id);
  // New notes start as a quick note.
  const [expanded, expand] = useState(existing);
  const [panel, setPanel] = useState<string | null>(null);
  const backup = useDraft(
    existing
      ? entry.id
      : "new-" +
          (entry.kind === "card"
            ? entry.type +
              (entry.topicId ? "-" + entry.topicId : "") +
              (entry.projectId ? "-" + entry.projectId : "") +
              (study ? `-${study.courseId}:${study.lessonId}` : "") +
              (link ? "-" + link : "")
            : entry.kind),
    entry,
    draft,
    (x) => {
      setPendingTag("");
      set({ ...x, id: entry.id });
    },
  );
  const title = existing
    ? uiText("Редактирай · ") + entry.name
    : v.kind === "category"
      ? uiText("Нова категория")
      : v.kind === "board"
        ? uiText("Ново табло")
        : uiText(labels[v.type][2]);
  async function save() {
    const note = v.kind === "card" && v.type === "note" ? noteText(v.name, v.details) : null;
    const name = note?.name ?? v.name.trim();
    if (!name) {
      warn(uiText("Въведи име."));
      return;
    }
    if (
      v.kind === "category" &&
      [
        ...groupNames,
        "Всички",
        "Любими",
        ...groupNames.map(uiText),
        uiText("Всички"),
        uiText("Любими"),
        ...ctx.categories.filter((e) => e.id !== v.id).map((e) => e.name),
      ].some((x) => x.toLowerCase() === name.toLowerCase())
    ) {
      warn(uiText("Вече има категория с това име."));
      return;
    }
    let record: Extra = { ...v, name };
    if (v.kind === "card") {
      const url = recordLink(v);
      if (url === null || (!url && v.type === "resource")) {
        if (v.type !== "resource") setPanel("links");
        requestAnimationFrame(() => urlInput.current?.focus());
        warn(uiText(v.type === "book" ? "Въведи валиден HTTPS адрес или ISBN." : "Въведи валиден HTTPS адрес."));
        return;
      }
      if (v.type === "exercise" && v.moreQuestions?.length) {
        if (!v.details.trim() || v.moreQuestions.some((q) => !q.question.trim()))
          return warn(uiText("Попълни всеки въпрос или премахни празните полета."));
        if (questionTextSize(v.moreQuestions) > questionTextLimit)
          return warn(uiText("Текстът е прекалено дълъг. Раздели въпросите в две упражнения."));
      }
      const steps = clean(v.steps);
      record = { ...v, ...note, name, url, steps };
      if (knowledge && draft.kind === "card" && draft.tags) {
        if (draft.tags.length > 16 || draft.tags.some((tag) => tag.length > 40))
          return warn(uiText("До 16 етикета с до 40 символа всеки."));
        record.tags = draft.tags;
      }
      if (v.type === "decision" || v.type === "doc") {
        const project = projectRecordOwner(v, ctx.projects, ctx.graph);
        if (!project) return warn(uiText("Избери проект."));
        record.projectId = project.id;
      }
      if (parent(v.type) === "labs") {
        const topic = ctx.labs.topicOf(v);
        if (!topic) {
          warn(uiText("Избери лаб."));
          return;
        }
        record.topicId = topic.id;
      }
      if (steps.length && hasChecklist(v.type))
        record.status = steps.every((x) => x.done) ? 2 : steps.some((x) => x.done) ? 1 : 0;
    }
    let folder = "";
    if (!existing && record.kind === "card") {
      const filed = await fileNew(ctx, record, link);
      if (!filed) return;
      record = filed.item;
      folder = filed.folder ?? "";
    }
    const added = folder ? uiText("Добавено в папка") + " „" + folder + "“" : uiText("Добавено");
    if (await ctx.api.store(record, existing ? uiText("Промените са запазени") : added)) {
      // The record is already stored, so saving again only retries the link.
      if (link && record.kind === "card" && !(await linkNew(ctx, link, record))) return;
      backup.clear();
      if (study && record.kind === "card" && record.lessonRef === study.courseId + ":" + study.lessonId)
        ctx.go("learning", studyPath(study.courseId, study.lessonId, record.id));
      else if (!existing && record.kind === "card" && parent(record.type) === "personal") ctx.go("personal");
      else visit(ctx, record);
    }
  }
  const remove = async () => {
    if (await ctx.api.remove(entry.id)) {
      backup.clear();
      if (study) return ctx.go("learning", studyPath(study.courseId, study.lessonId));
      if (entry.kind === "card" && parent(entry.type) === "labs") {
        const t = ctx.labs.topicOf(entry);
        if (
          t?.id === looseTopic &&
          ctx.labs.items(t.id).length === 1 &&
          !ctx.api.data.library.items.some((e) => e.id === t.id)
        ) {
          const lab = ctx.labs.labOf(t);
          return ctx.go(
            "labs",
            lab &&
              (ctx.labs.children(lab.id).length > 1 ||
                ctx.api.data.library.items.some((e) => e.id === lab.id))
              ? lab.id
              : "",
          );
        }
        if (removing === "stay") return ctx.open(null);
        return ctx.go("labs", t ? topicPath(t.id, activityTab(entry)) : "");
      }
      if (removing === "stay") return ctx.open(null);
      if (entry.kind === "card" && (entry.type === "decision" || entry.type === "doc")) {
        const project = projectRecordOwner(entry, ctx.projects, ctx.graph);
        return ctx.go("engineering", project ? projectRecordPath(project.id, entry.type) : "");
      }
      ctx.go(
        entry.kind === "category" ? "categories" : entry.kind === "board" ? "boards" : parent(entry.type),
        entry.kind === "card" ? entry.type : "",
      );
    }
  };
  const c = v.kind === "card" ? v : null;
  const state = c ? statuses[c.type] : undefined;
  const second =
    c &&
    (
      {
        decision: uiText("Решение и последствия"),
        doc: uiText("Съдържание"),
        book: uiText("Бележки"),
        sheet: uiText("Команди и примери"),

        application: uiText("Програма и изисквания"),
        plan: uiText("Бележки"),
        goal: uiText("Критерий за успех"),
      } as Partial<Record<string, string>>
    )[c.type];
  const topicPicker = c && parent(c.type) === "labs" && (
    <Label title={uiText("Лаб")}>
      <select
        required
        value={ctx.labs.topicOf(c)?.id || ""}
        onChange={(e) => {
          const t = ctx.labs.byTopic.get(e.target.value);
          patch({ topicId: e.target.value, lessonRef: t?.lessonRef || c.lessonRef });
        }}
      >
        {!ctx.labs.topicOf(c) && <option value="">{uiText("Избери лаб")}</option>}
        {ctx.labs.labs.map((l) =>
          ctx.labs.children(l.id).length ? (
            <optgroup key={l.id} label={l.created ? l.name : defaultFolder.name}>
              {ctx.labs.children(l.id).map((t) => (
                <option key={t.id} value={t.id}>
                  {l.created ? l.name + " / " : ""}
                  {t.created ? t.name : uiText(t.name)}
                </option>
              ))}
            </optgroup>
          ) : null,
        )}
      </select>
    </Label>
  );
  const tagField = c && (
    <Label title={uiText("Етикети · раздели със запетая")}>
      <input
        defaultValue={c.tags?.join(", ")}
        maxLength={600}
        onChange={(e) =>
          patch({
            tags: Array.from(
              new Set(
                e.target.value
                  .split(",")
                  .map((x) => x.trim().slice(0, 40))
                  .filter(Boolean),
              ),
            ).slice(0, 16),
          })
        }
      />
    </Label>
  );
  const linkField = c && (
    <Label
      title={uiText(
        c.type === "resource" ? "Адрес на ресурса" : c.type === "book" ? "Връзка или ISBN" : "Връзка (по избор)",
      )}
    >
      <input
        ref={urlInput}
        inputMode="url"
        required={c.type === "resource"}
        maxLength={2500}
        value={c.url}
        placeholder="https://"
        onChange={(e) => patch({ url: e.target.value })}
      />
    </Label>
  );
  const extras = c && (
    <>
      {!existing && ["labs", "knowledge"].includes(parent(c.type)) && (
        <PickLesson ctx={ctx} value={c.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
      )}
      {parent(c.type) === "personal" && (
        <Label title={uiText("Предходна цел или етап")}>
          <select value={c.requires || ""} onChange={(e) => patch({ requires: e.target.value || undefined })}>
            <option value="">{uiText("Без зависимост")}</option>
            {ctx.cards
              .filter((x) => x.id !== c.id && parent(x.type) === "personal" && x.requires !== c.id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        </Label>
      )}
      {c.type !== "resource" && linkField}
    </>
  );
  const folderProps = c && {
    ctx,
    item: c,
    isNew: !existing,
    change: (item: Filed) => item.kind === "card" && patch({ folder: item.folder }),
  };
  const stepFields = c && (
    <>
      {c.steps.length > 0 && hasChecklist(c.type) && (
        <p className="x-muted">{uiText("Статусът се определя от отметките по стъпките.")}</p>
      )}
      {(parent(c.type) === "personal" || c.type === "exercise" || c.type === "book") && (
        <StepFields items={c.steps} update={(steps) => patch({ steps })} />
      )}
    </>
  );
  const appearance = (
    <>
      <Shade value={v.tone} choose={(tone) => patch({ tone })} />
      {v.kind !== "category" && (
        <CheckField
          title={uiText("Закачи в страничното меню")}
          value={v.pin}
          toggle={() => patch({ pin: !v.pin })}
        />
      )}
    </>
  );
  if (blockField && c)
    return (
      <Suspense fallback={<p>{uiText("Зареждане…")}</p>}>
        <BlockEditor
          ctx={ctx}
          original={c[blockField]}
          name={c.name || second || uiText("Бележка")}
          draftKey={[
            "blocks",
            blockField,
            existing ? c.id : "new-" + c.type,
            study?.courseId,
            study?.lessonId,
          ]
            .filter(Boolean)
            .join("-")}
          close={() => showBlocks(null)}
          commit={async (text) => {
            patch({ [blockField]: text });
            showBlocks(null);
            return true;
          }}
        />
      </Suspense>
    );
  if (c?.type === "note") {
    return (
      <Form
        icon={cardIcons.note}
        ctx={ctx}
        title={expanded || existing ? title : uiText("Бърза бележка")}
        existing={existing}
        confirmRemove={!!removing}
        discard={backup.clear}
        dirty={JSON.stringify(draft) !== JSON.stringify(entry)}
        save={save}
        remove={remove}
        info={uiText("Да изтрия ли „") + entry.name + "“?"}
      >
        {({ close, requestRemove }) => (
          <NoteComposer
            ctx={ctx}
            note={c}
            patch={patch}
            existing={existing}
            expanded={expanded}
            expand={expand}
            panel={panel}
            setPanel={setPanel}
            save={save}
            close={close}
            remove={requestRemove}
            backup={backup.bar}
            issue={issue}
            pending={pendingTag}
            typeTag={setPendingTag}
            openBlocks={() => showBlocks("details")}
            linkField={linkField}
          />
        )}
      </Form>
    );
  }
  if (c?.type === "exercise" && !removing)
    return (
      <Builder
        ctx={ctx}
        card={c}
        patch={patch}
        generate={generate}
        extras={
          <>
            {tagField}
            <RecordOptions card={c} patch={patch} />
            <details>
              <summary>{uiText("Настройки")}</summary>
              <div className="ex-stack">
                {extras}
                {folderProps && <FolderField {...folderProps} />}
                {stepFields}
                {appearance}
              </div>
            </details>
          </>
        }
        backup={backup.bar}
        issue={issue}
        existing={existing}
        save={save}
        remove={remove}
        discard={backup.clear}
        dirty={JSON.stringify(v) !== JSON.stringify(entry)}
      />
    );
  if (c) {
    const type = c.type;
    // Longer records keep their main text in "extra" and a short summary in "details".
    const main = ["doc", "decision", "book", "sheet"].includes(type) ? "extra" : "details";
    const markdown = ["knowledge", "engineering"].includes(parent(type));
    const summary =
      type === "book" ? uiText("Автор") : type === "decision" ? uiText("Контекст") : uiText("Описание");
    const label = { details: summary, extra: second ?? "" };
    const short = main === "extra" ? "details" : second ? "extra" : undefined;
    const shortField = short && (
      <Label title={label[short]}>
        <textarea
          rows={type === "book" ? 1 : 3}
          maxLength={32000}
          value={c[short]}
          onChange={(e) => patch({ [short]: e.target.value })}
        />
      </Label>
    );
    const lead = [
      topicPicker,
      type === "resource" && linkField,
      (type === "decision" || type === "doc") && (
        <Label title={uiText("Проект")}>
          <select
            value={projectRecordOwner(c, ctx.projects, ctx.graph)?.id || ""}
            onChange={(e) => patch({ projectId: e.target.value })}
          >
            {ctx.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Label>
      ),
      state && !(c.steps.length && hasChecklist(type)) && (
        <Label title={uiText("Статус")}>
          <select value={c.status} onChange={(e) => patch({ status: Number(e.target.value) })}>
            {state.map((s, i) => (
              <option key={s} value={i}>
                {uiText(s)}
              </option>
            ))}
          </select>
        </Label>
      ),
      parent(type) === "personal" && (
        <Label title={uiText("Срок")}>
          <input
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={c.date}
            onChange={(e) => patch({ date: e.target.value })}
          />
        </Label>
      ),
      (type === "book" || type === "resource") && <RecordOptions card={c} patch={patch} />,
      main === "extra" && shortField,
    ].filter(Boolean);
    const stepped = parent(type) === "personal" || type === "book";
    const [courseId, lessonId] = c.lessonRef?.split(":") ?? [];
    const lesson = ctx.courses.find((x) => x.id === courseId)?.lessons.find((l) => l.id === lessonId);
    const panels: Panel[] = [];
    if (!knowledge)
      panels.push({
        id: "tags",
        icon: <Tags size={15} />,
        label: c.tags?.map((tag) => "#" + tag).join(" ") || uiText("Етикети"),
        active: !!c.tags?.length,
        body: tagField,
      });
    if (!(existing && type === "resource"))
      panels.push(
        linkPanel(
          type === "resource" ? "" : c.url,
          extras,
          lesson?.name ?? ctx.cards.find((x) => x.id === c.requires)?.name,
        ),
      );
    if (knowledge && folderProps) panels.push(folderPanel(folderProps));
    const styled = type !== "simulator" && type !== "experiment";
    if (type === "book")
      panels.push({
        id: "color",
        icon: <i style={{ background: coverColors(c).backgroundColor }} />,
        label: uiText("Цвят на корицата"),
        body: <CoverPicker book={c} change={(cover) => patch({ cover })} />,
      });
    else if (styled) panels.push(colorPanel(c.tone, (tone) => patch({ tone })));
    return (
      <Form
        icon={cardIcons[type]}
        ctx={ctx}
        title={title}
        existing={existing}
        confirmRemove={!!removing}
        discard={backup.clear}
        dirty={JSON.stringify(draft) !== JSON.stringify(entry)}
        save={save}
        remove={remove}
        info={
          uiText("Да изтрия ли „") +
          entry.name +
          "“" +
          (parent(type) === "labs"
            ? uiText("? Можеш да върнеш записа и платната му от Настройки → Кошче.")
            : "?")
        }
      >
        {({ close, requestRemove }) => (
          <ResourceEditor
            ctx={ctx}
            title={existing ? uiText("Редактирай · ") + uiText(labels[type][1]) : title}
            backup={backup.bar}
            start="name"
            markdown={markdown}
            openBlocks={() => showBlocks(main)}
            name={{
              label: uiText("Име"),
              maxLength: 120,
              value: c.name,
              change: (name) => patch({ name }),
            }}
            text={{
              label: label[main],
              maxLength: 32000,
              value: c[main],
              change: (text) => patch({ [main]: text }),
            }}
            lead={lead.length > 0 && lead.map((field, i) => <Fragment key={i}>{field}</Fragment>)}
            panels={panels}
            panel={panel}
            setPanel={setPanel}
            tags={
              knowledge && (
                <TagEditor
                  compact
                  tags={c.tags ?? []}
                  options={availableTags(ctx.cards.filter((card) => parent(card.type) === "knowledge"))}
                  pending={pendingTag}
                  type={setPendingTag}
                  change={(tags) => patch({ tags })}
                />
              )
            }
            chips={styled && <PinChip on={c.pin} toggle={() => patch({ pin: !c.pin })} />}
            issue={issue}
            existing={existing}
            save={() => void save()}
            close={close}
            remove={requestRemove}
          >
            {(stepped || (main === "details" && shortField)) && (
              <div className="editor-fields">
                {main === "details" && shortField}
                {stepFields}
              </div>
            )}
          </ResourceEditor>
        )}
      </Form>
    );
  }
  if (v.kind === "card") return null;
  return (
    <Form
      icon={v.kind === "board" ? LayoutDashboard : Tags}
      ctx={ctx}
      title={title}
      existing={existing}
      confirmRemove={!!removing}
      discard={backup.clear}
      dirty={JSON.stringify(v) !== JSON.stringify(entry)}
      save={save}
      remove={remove}
      info={
        uiText("Да изтрия ли „") +
        entry.name +
        "“" +
        (v.kind === "board"
          ? uiText(" и уиджетите към него?")
          : uiText("? Записите ще се запазят без тази категория."))
      }
    >
      {backup.bar}
      <Label title={uiText("Име")}>
        <input
          data-start
          required
          maxLength={v.kind === "category" ? 48 : 120}
          value={v.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </Label>
      {v.kind === "category" && (
        <Label title={uiText("Родителска категория")}>
          <select value={v.parent || ""} onChange={(e) => patch({ parent: e.target.value || undefined })}>
            <option value="">{uiText("Основна")}</option>
            {ctx.categories
              .filter((x) => x.id !== v.id && x.parent !== v.id)
              .map((x) => (
                <option value={x.id} key={x.id}>
                  {x.name}
                </option>
              ))}
          </select>
        </Label>
      )}
      {appearance}
      {issue && (
        <div role="alert" className="s-error">
          {issue}
        </div>
      )}
    </Form>
  );
}
