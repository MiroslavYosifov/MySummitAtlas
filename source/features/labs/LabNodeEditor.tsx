"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { type LabNode, type Topic, labRemoval, looseLab, newLab } from "@/domain/labs/labTree";
import { useDraft } from "../recovery/useDraft";
import { t as uiText } from "@/i18n";
import { Form } from "../shared/RecordForm";
import { count, activityCount } from "./common";
import { Label } from "../shared/fields";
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
  const addTitle = isLab ? uiText("Нов лаб") : uiText("Нова тема");
  const title = existing ? (isLab ? uiText("Редактирай лаб") : uiText("Редактирай тема")) : addTitle;
  const patch = (change: Partial<LabNode>) => {
    set({ ...v, ...change } as LabNode);
    warn("");
  };
  const save = async () => {
    const title = v.name.trim();
    if (!title) return warn(isLab ? uiText("Въведи име на лаба.") : uiText("Въведи име на темата."));
    if (v.kind === "topic" && !labs.byLab.has(v.labId)) return warn(uiText("Избери лаб за тази тема."));
    const peers = v.kind === "lab" ? labs.labs : labs.children(v.labId);
    if (
      peers.some(
        (n) =>
          n.id !== v.id && n.name.trim().toLocaleLowerCase("bg") === title.toLocaleLowerCase("bg"),
      )
    )
      return warn(isLab ? uiText("Вече има лаб с това име.") : uiText("В този лаб вече има тема с това име."));
    const next = { ...v, name: title, details: v.details.trim() };
    if (
      await api.store(
        next,
        existing ? uiText("Промените са запазени") : isLab ? uiText("Лабът е създаден") : uiText("Темата е създадена"),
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
      ctx.go("labs", entry.id);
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
            (isLab ? count(topics, uiText("тема"), uiText("теми")) + uiText(" и ") : "") +
            activityCount(activities) +
            uiText(". Теорията, упражненията и платната също ще бъдат скрити. Можеш да възстановиш записите от кошчето.")
          : "")
      }
    >
      {backup.bar}
      <Label title={isLab ? uiText("Име на лаба") : uiText("Име на темата")}>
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
        <Label title={uiText("Лаб")}>
          <select value={v.labId} required onChange={(e) => patch({ labId: e.target.value })}>
            {!labs.byLab.has(v.labId) && <option value="">{uiText("Избери лаб")}</option>}
            {labs.labs.map((l) => (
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
          {uiText("Нов лаб")}
        </button>
      )}
      <Label title={uiText("Описание (по избор)")}>
        <textarea
          rows={3}
          value={v.details}
          maxLength={800}
          onChange={(e) => patch({ details: e.target.value })}
          placeholder={isLab ? uiText("Какво ще изследваш в този лаб?") : uiText("Какво искаш да разбереш?")}
        />
      </Label>
      {v.kind === "topic" && (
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
