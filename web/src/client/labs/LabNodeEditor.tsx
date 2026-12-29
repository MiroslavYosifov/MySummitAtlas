"use client";

import { useState } from "react";
import { FlaskConical, Plus } from "lucide-react";
import { type Topic, labRemoval, looseLab, newLab } from "@/shared/labs/labTree";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import { Form } from "../core/RecordForm";
import { activityCount } from "./common";
import { PickLesson } from "../learning/Study";
import type { Context, Removing } from "../core/context";
import { linkNew } from "../core/relations";
import { fileNew, folderOf, studyFolder } from "../core/folders";
import { folderPanel } from "../resources/Folders";
import { TagEditor } from "../knowledge/TagEditor";
import { availableTags, withTags } from "../knowledge/tags";
import { linkPanel, PinChip, ResourceEditor, type Panel } from "../resources/ResourceEditor";

type Props = { ctx: Context };

export function LabNodeEditor({
  ctx,
  entry,
  link,
  removing,
}: Props & {
  entry: Topic;
  link?: string;
  removing?: Removing;
}) {
  const { labs, api } = ctx;
  const [v, set] = useState(entry),
    [issue, warn] = useState("");
  const [pendingTag, setPendingTag] = useState("");
  const [panel, setPanel] = useState<string | null>(null);
  const existing = labs.byTopic.has(entry.id);
  const targets = labRemoval(labs, entry.id, api.data.library.items);
  const activities = targets.filter((e) => e.kind === "card").length;
  const contents = labs.items(entry.id).length;
  const draft = pendingTag.trim() ? { ...v, tags: withTags(v.tags ?? [], pendingTag) } : v;
  const backup = useDraft(
    existing ? entry.id : "new-topic-" + entry.labId + (link ? "-" + link : ""),
    entry,
    draft,
    (d) => {
      setPendingTag("");
      set({
        ...d,
        id: entry.id,
        created: entry.created,
        theory: entry.theory,
      });
    },
  );
  const title = existing ? uiText("Редактирай лаб") : uiText("Нов лаб");
  const patch = (change: Partial<Topic>) => {
    set({ ...v, ...change });
    warn("");
  };
  const save = async () => {
    const title = v.name.trim();
    if (!title) return warn(uiText("Въведи име на лаба."));
    if (v.labId!==looseLab && !labs.byLab.has(v.labId)) return warn(uiText("Избери папка."));
    if (
      draft.tags &&
      (draft.tags.length > 16 || draft.tags.some((tag) => tag.length > 40))
    )
      return warn(uiText("До 16 етикета с до 40 символа всеки."));
    // A new lab without a folder goes to the folder of its learning path.
    const own =
      !existing && (v.lessonRef ?? link) && !folderOf(ctx, v)
        ? studyFolder(ctx, "labs", (v.lessonRef ?? link)!)
        : undefined;
    const peers = own ? (own.folder ? labs.children(own.folder.id) : []) : labs.children(v.labId);
    const placed = existing && entry.labId === v.labId;
    if (
      !(placed && entry.name === title) &&
      peers.some(
        (n) =>
          n.id !== v.id && n.name.trim().toLocaleLowerCase("bg") === title.toLocaleLowerCase("bg"),
      )
    )
      return warn(uiText("Вече има лаб с това име."));
    let next: Topic = { ...draft, name: title, details: v.details.trim() };
    let folder = "";
    if (!existing) {
      const filed = await fileNew(ctx, next, link);
      if (!filed) return;
      next = filed.item;
      folder = filed.folder ?? "";
    }
    if (
      await api.store(
        next,
        existing ? uiText("Промените са запазени") : folder ? uiText("Добавено в папка") + " „" + folder + "“" : uiText("Лабът е създаден"),
      )
    ) {
      if (link && !(await linkNew(ctx, link, next))) return;
      backup.clear();
      if (removing) return ctx.open(null);
      ctx.go("labs", entry.id);
    }
  };
  const remove = async () => {
    if (await api.removeLab(entry.id, targets)) {
      backup.clear();
      if (removing === "stay") return ctx.open(null);
      ctx.go("labs", folderOf(ctx, entry));
    }
  };
  const [courseId, lessonId] = v.lessonRef?.split(":") ?? [];
  const lesson = ctx.courses.find((c) => c.id === courseId)?.lessons.find((l) => l.id === lessonId);
  const panels: Panel[] = [];
  const place = folderPanel({
    ctx,
    item: v,
    isNew: !existing,
    change: (item) => item.kind === "topic" && patch({ labId: item.labId }),
  });
  panels.push({
    ...place,
    body: (
      <>
        {place.body}
        {!existing && (
          <button
            type="button"
            className="s-link"
            onClick={() => ctx.open({ type: "folder", entry: newLab(), pendingTopic: v, link })}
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
  return (
    <Form
      icon={FlaskConical}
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
            label: uiText("Име на лаба"),
            maxLength: 120,
            value: v.name,
            change: (name) => patch({ name }),
          }}
          text={{
            label: uiText("Описание (по избор)"),
            placeholder: uiText("Какво искаш да разбереш?"),
            maxLength: 800,
            value: v.details,
            change: (details) => patch({ details }),
          }}
          panels={panels}
          tags={
            <TagEditor
              compact
              tags={v.tags ?? []}
              options={availableTags(labs.topics)}
              pending={pendingTag}
              type={setPendingTag}
              change={(tags) => patch({ tags })}
            />
          }
          panel={panel}
          setPanel={setPanel}
          chips={<PinChip on={!!v.pin} toggle={() => patch({ pin: !v.pin })} />}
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
