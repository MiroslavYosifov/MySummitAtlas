"use client";

import { useState } from "react";
import { FlaskConical, Folder, Plus } from "lucide-react";
import { type LabNode, type Topic, labRemoval, looseLab, newLab } from "@/shared/labs/labTree";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "../i18n";
import { Form } from "../ui/RecordForm";
import { count, activityCount } from "./common";
import { Label } from "../ui/fields";
import { PickLesson } from "../learning/Study";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

export function LabNodeEditor({
  ctx,
  entry,
  pendingTopic,
}: Props & { entry: LabNode; pendingTopic?: Topic }) {
  const { labs, api } = ctx;
  const [v, set] = useState(entry),
    [issue, warn] = useState("");
  const isLab = entry.kind === "lab";
  const existing = isLab ? labs.byLab.has(entry.id) : labs.byTopic.has(entry.id);
  const targets = labRemoval(labs, entry.id, api.data.library.items);
  const topics = targets.filter((e) => e.kind === "topic").length;
  const activities = targets.filter((e) => e.kind === "card").length;
  const contents = isLab ? labs.children(entry.id).length : labs.items(entry.id).length;
  const backup = useDraft(
    existing ? entry.id : isLab ? "new-lab" : "new-topic-" + entry.labId,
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
      backup.clear();
      if (pendingTopic && isLab) {
        ctx.open({
          type: "labNode",
          entry: { ...pendingTopic, labId: entry.id },
        });
        return;
      }
      ctx.go("labs", entry.id+(isLab?"":"~overview"));
    }
  };
  const remove = async () => {
    if (await api.removeLab(entry.id, targets)) {
      backup.clear();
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
  return (
    <Form
      icon={isLab ? Folder : FlaskConical}
      ctx={ctx}
      title={title}
      existing={existing}
      save={save}
      remove={remove}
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
      {backup.bar}
      <Label title={isLab ? uiText("Име на папката") : uiText("Име на лаба")}>
        <input
          required
          data-start
          autoComplete="off"
          maxLength={120}
          value={v.name}
          onChange={(e) => patch({ name: e.target.value })}
          placeholder={isLab ? uiText("Например Систем дизайн") : uiText("Например Балансиране на натоварването")}
        />
      </Label>
      {v.kind === "topic" && (
        <Label title={uiText("Папка")}>
          <select value={v.labId} required onChange={(e) => patch({ labId: e.target.value })}>
            <option value={looseLab}>{uiText("Без папка")}</option>
            {labs.labs.filter(l=>l.id!==looseLab).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Label>
      )}
      {v.kind === "topic" && !existing && (
        <button
          type="button"
          className="s-link"
          onClick={() => ctx.open({ type: "labNode", entry: newLab(), pendingTopic: v })}
        >
          <Plus size={15} />
          {uiText("Нова папка")}
        </button>
      )}
      <Label title={uiText("Описание (по избор)")}>
        <textarea
          rows={3}
          value={v.details}
          maxLength={800}
          onChange={(e) => patch({ details: e.target.value })}
          placeholder={isLab ? uiText("Какво ще съдържа папката?") : uiText("Какво искаш да разбереш?")}
        />
      </Label>
      {v.kind === "topic" && !existing && (
        <PickLesson ctx={ctx} value={v.lessonRef} change={(lessonRef) => patch({ lessonRef })} />
      )}
      {issue && (
        <p role="alert" className="s-error">
          {issue}
        </p>
      )}
    </Form>
  );
}
