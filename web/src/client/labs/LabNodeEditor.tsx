"use client";

import { useState } from "react";
import { FlaskConical, Folder, Plus } from "lucide-react";
import { type LabNode, type Topic, labRemoval, looseLab, newLab } from "@/shared/labs/labTree";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import { Form } from "../core/RecordForm";
import { count, activityCount } from "./common";
import { Label } from "../ui/fields";
import { PickLesson } from "../learning/Study";
import type { Context, Removing } from "../core/context";
import { linkNew } from "../core/relations";
import { linkPanel, PinChip, ResourceEditor, type Panel } from "../resources/ResourceEditor";

type Props = { ctx: Context };

export function LabNodeEditor({
  ctx,
  entry,
  pendingTopic,
  link,
  removing,
  moving = false,
}: Props & {
  entry: LabNode;
  pendingTopic?: Topic;
  link?: string;
  removing?: Removing;
  moving?: boolean;
}) {
  const { labs, api } = ctx;
  const [v, set] = useState(entry),
    [issue, warn] = useState("");
  const [panel, setPanel] = useState<string | null>(moving ? "folder" : null);
  const isLab = entry.kind === "lab";
  const existing = isLab ? labs.byLab.has(entry.id) : labs.byTopic.has(entry.id);
  const targets = labRemoval(labs, entry.id, api.data.library.items);
  const topics = targets.filter((e) => e.kind === "topic").length;
  const activities = targets.filter((e) => e.kind === "card").length;
  const contents = isLab ? labs.children(entry.id).length : labs.items(entry.id).length;
  const backup = useDraft(
    existing ? entry.id : isLab ? "new-lab" : "new-topic-" + entry.labId + (link ? "-" + link : ""),
    entry,
    v,
    (d) =>
      set({
        ...d,
        id: entry.id,
        created: entry.created,
        ...(entry.kind === "topic" ? { theory: entry.theory } : {}),
      }),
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
    const peers = v.kind === "lab" ? labs.labs : labs.children(v.labId);
    if (
      peers.some(
        (n) =>
          n.id !== v.id && n.name.trim().toLocaleLowerCase("bg") === title.toLocaleLowerCase("bg"),
      )
    )
      return warn(isLab ? uiText("Вече има папка с това име.") : uiText("Вече има лаб с това име."));
    const next = { ...v, name: title, details: v.details.trim() };
    if (
      await api.store(
        next,
        existing ? uiText("Промените са запазени") : isLab ? uiText("Папката е създадена") : uiText("Лабът е създаден"),
      )
    ) {
      if (link && next.kind === "topic" && !(await linkNew(ctx, link, next))) return;
      backup.clear();
      if (removing || moving) return ctx.open(null);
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
      const up = entry.kind === "topic" ? labs.labOf(entry)?.id : "";
      ctx.go(
        "labs",
        up === looseLab &&
          !api.data.library.items.some((e) => e.id === up) &&
          labs.children(up).length === 1
          ? ""
          : up,
      );
    }
  };
  const folder = v.kind === "topic" ? labs.byLab.get(v.labId) : undefined;
  const [courseId, lessonId] = (v.kind === "topic" && v.lessonRef?.split(":")) || [];
  const lesson = ctx.courses.find((c) => c.id === courseId)?.lessons.find((l) => l.id === lessonId);
  const panels: Panel[] = [];
  if (v.kind === "topic") {
    panels.push({
      id: "folder",
      icon: <Folder size={15} />,
      label: folder?.created ? folder.name : uiText("Без папка"),
      title: uiText("Папка"),
      active: !!folder?.created,
      body: (
        <>
          <Label title={uiText("Папка")}>
            <select
              data-start={moving || undefined}
              value={v.labId}
              required
              onChange={(e) => patch({ labId: e.target.value })}
            >
              <option value={looseLab}>{uiText("Без папка")}</option>
              {labs.labs
                .filter((l) => l.id !== looseLab)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </select>
          </Label>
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
      dirty={JSON.stringify(entry) !== JSON.stringify(v)}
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
          start={moving ? undefined : "name"}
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
