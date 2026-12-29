"use client";

import { useState } from "react";
import { FlaskConical, Folder, Plus } from "lucide-react";
import { type LabNode, type Topic, labRemoval, looseLab, newLab } from "@/shared/labs/labTree";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import { Form } from "../core/RecordForm";
import { count, activityCount } from "./common";
import { PickLesson } from "../learning/Study";
import type { Context, Removing } from "../core/context";
import { linkNew } from "../core/relations";
import { defaultFolder, fileNew, folderOf, studyFolder } from "../core/folders";
import { folderPanel } from "../resources/Folders";
import { TagEditor } from "../knowledge/TagEditor";
import { availableTags, withTags } from "../knowledge/tags";
import { linkPanel, PinChip, ResourceEditor, type Panel } from "../resources/ResourceEditor";

type Props = { ctx: Context };

export function LabNodeEditor({
  ctx,
  entry,
  pendingTopic,
  link,
  removing,
}: Props & {
  entry: LabNode;
  pendingTopic?: Topic;
  link?: string;
  removing?: Removing;
}) {
  const { labs, api } = ctx;
  const [v, set] = useState(entry),
    [issue, warn] = useState("");
  const [pendingTag, setPendingTag] = useState("");
  const [panel, setPanel] = useState<string | null>(null);
  const isLab = entry.kind === "lab";
  const existing = isLab ? labs.byLab.has(entry.id) : labs.byTopic.has(entry.id);
  const targets = labRemoval(labs, entry.id, api.data.library.items);
  const topics = targets.filter((e) => e.kind === "topic").length;
  const activities = targets.filter((e) => e.kind === "card").length;
  const contents = isLab ? labs.children(entry.id).length : labs.items(entry.id).length;
  const draft =
    v.kind === "topic" && pendingTag.trim() ? { ...v, tags: withTags(v.tags ?? [], pendingTag) } : v;
  const backup = useDraft(
    existing ? entry.id : isLab ? "new-lab" : "new-topic-" + entry.labId + (link ? "-" + link : ""),
    entry,
    draft,
    (d) => {
      setPendingTag("");
      set({
        ...d,
        id: entry.id,
        created: entry.created,
        ...(entry.kind === "topic" ? { theory: entry.theory } : {}),
      });
    },
  );
  const addTitle = isLab ? uiText("Нова папка") : uiText("Нов лаб");
  const title = existing ? (isLab ? uiText("Редактирай папка") : uiText("Редактирай лаб")) : addTitle;
  const patch = (change: Partial<LabNode>) => {
    set({ ...v, ...change } as LabNode);
    warn("");
  };
  const save = async () => {
    const title = v.name.trim();
    if (!title) return warn(isLab ? uiText("Въведи име на папката.") : uiText("Въведи име на лаба."));
    if (v.kind === "topic" && v.labId!==looseLab && !labs.byLab.has(v.labId)) return warn(uiText("Избери папка."));
    if (
      draft.kind === "topic" &&
      draft.tags &&
      (draft.tags.length > 16 || draft.tags.some((tag) => tag.length > 40))
    )
      return warn(uiText("До 16 етикета с до 40 символа всеки."));
    // A new lab without a folder goes to the folder of its topic.
    const own =
      !existing && v.kind === "topic" && (v.lessonRef ?? link) && !folderOf(ctx, v)
        ? studyFolder(ctx, "labs", (v.lessonRef ?? link)!)
        : undefined;
    const peers =
      v.kind === "lab" ? [...labs.labs, defaultFolder] : own ? (own.folder ? labs.children(own.folder.id) : []) : labs.children(v.labId);
    const placed = existing && entry.kind === "topic" && v.kind === "topic" && entry.labId === v.labId;
    if (
      !(placed && entry.name === title) &&
      peers.some(
        (n) =>
          n.id !== v.id && n.name.trim().toLocaleLowerCase("bg") === title.toLocaleLowerCase("bg"),
      )
    )
      return warn(isLab ? uiText("Вече има папка с това име.") : uiText("Вече има лаб с това име."));
    let next: LabNode = { ...draft, name: title, details: v.details.trim() };
    let folder = "";
    if (!existing && next.kind === "topic") {
      const filed = await fileNew(ctx, next, link);
      if (!filed) return;
      next = filed.item;
      folder = filed.folder ?? "";
    }
    if (
      await api.store(
        next,
        existing ? uiText("Промените са запазени") : isLab ? uiText("Папката е създадена") : folder ? uiText("Добавено в папка") + " „" + folder + "“" : uiText("Лабът е създаден"),
      )
    ) {
      if (link && next.kind === "topic" && !(await linkNew(ctx, link, next))) return;
      backup.clear();
      if (removing) return ctx.open(null);
      if (pendingTopic && isLab) {
        ctx.open({
          type: "labNode",
          entry: { ...pendingTopic, labId: entry.id },
          link,
        });
        return;
      }
      ctx.go("labs", entry.id);
    }
  };
  const remove = async () => {
    if (await api.removeLab(entry.id, targets)) {
      backup.clear();
      if (removing === "stay") return ctx.open(null);
      ctx.go("labs", entry.kind === "topic" ? folderOf(ctx, entry) : "folders");
    }
  };
  const [courseId, lessonId] = (v.kind === "topic" && v.lessonRef?.split(":")) || [];
  const lesson = ctx.courses.find((c) => c.id === courseId)?.lessons.find((l) => l.id === lessonId);
  const panels: Panel[] = [];
  if (v.kind === "topic") {
    const panel = folderPanel({
      ctx,
      item: v,
      isNew: !existing,
      change: (item) => item.kind === "topic" && patch({ labId: item.labId }),
    });
    panels.push({
      ...panel,
      body: (
        <>
          {panel.body}
          {!existing && (
            <button
              type="button"
              className="s-link"
              onClick={() => ctx.open({ type: "labNode", entry: newLab(), pendingTopic: v, link })}
            >
              <Plus size={15} />
              {uiText("Нова папка")}
            </button>
          )}
        </>
      ),
    });
    if (!existing)
      panels.push(
        linkPanel(
          "",
          <PickLesson ctx={ctx} value={v.lessonRef} change={(lessonRef) => patch({ lessonRef })} />,
          lesson?.name,
        ),
      );
  }
  return (
    <Form
      icon={isLab ? Folder : FlaskConical}
      ctx={ctx}
      title={title}
      existing={existing}
      save={save}
      remove={remove}
      confirmRemove={!!removing}
      discard={backup.clear}
      dirty={JSON.stringify(entry) !== JSON.stringify(draft)}
      info={
        uiText("Да преместя ли „") +
        entry.name +
        uiText("“ в кошчето?") +
        (contents
          ? uiText(" Заедно с ") +
            (isLab ? count(topics, uiText("лаб"), uiText("лаба")) + uiText(" и ") : "") +
            activityCount(activities) +
            uiText(". Теорията, упражненията и платната също ще бъдат скрити. Можеш да възстановиш записите от кошчето.")
          : "")
      }
    >
      {({ close, requestRemove }) => (
        <ResourceEditor
          ctx={ctx}
          title={title}
          backup={backup.bar}
          start="name"
          name={{
            label: isLab ? uiText("Име на папката") : uiText("Име на лаба"),
            maxLength: 120,
            value: v.name,
            change: (name) => patch({ name }),
          }}
          text={{
            label: uiText("Описание (по избор)"),
            placeholder: isLab ? uiText("Какво ще съдържа папката?") : uiText("Какво искаш да разбереш?"),
            maxLength: 800,
            value: v.details,
            change: (details) => patch({ details }),
          }}
          panels={panels}
          tags={
            v.kind === "topic" && (
              <TagEditor
                compact
                tags={v.tags ?? []}
                options={availableTags(labs.topics)}
                pending={pendingTag}
                type={setPendingTag}
                change={(tags) => patch({ tags })}
              />
            )
          }
          panel={panel}
          setPanel={setPanel}
          chips={v.kind === "topic" && <PinChip on={!!v.pin} toggle={() => patch({ pin: !v.pin })} />}
          issue={issue}
          existing={existing}
          save={() => void save()}
          close={close}
          remove={requestRemove}
        />
      )}
    </Form>
  );
}
