"use client";

import { X, Plus } from "lucide-react";
import { type Lesson, idFor } from "@/shared/workspace/model";
import { t as uiText } from "../i18n";
import { ButtonIcon } from "./ButtonIcon";

export function StepFields({ items, update }: { items: Lesson[]; update: (a: Lesson[]) => void }) {
  function patch(i: number, values: Partial<Lesson>) {
    update(items.map((l, n) => (n === i ? { ...l, ...values } : l)));
  }
  function more() {
    const id = idFor("step");
    update([...items, { id, name: "", done: false }]);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
  return (
    <div className="s-steps">
      <b>{uiText("Стъпки")}</b>
      {items.map((l, i) => (
        <div className="s-step" key={l.id}>
          <input
            type="checkbox"
            aria-label={uiText("Готова стъпка ") + (i + 1)}
            checked={l.done}
            onChange={() => patch(i, { done: !l.done })}
          />
          <input
            aria-label={uiText("Стъпка ") + (i + 1)}
            id={l.id}
            value={l.name}
            onChange={(e) => patch(i, { name: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && items.length < 200) {
                e.preventDefault();
                more();
              }
            }}
            maxLength={250}
            placeholder={uiText("Какво предстои?")}
          />
          <ButtonIcon
            label={uiText("Изтрий стъпка ") + (i + 1)}
            click={() => update(items.filter((x) => x.id !== l.id))}
          >
            <X size={15} />
          </ButtonIcon>
        </div>
      ))}
      <button type="button" className="s-link" disabled={items.length >= 200} onClick={more}>
        <Plus size={16} />
        {uiText("Добави стъпка")}
      </button>
    </div>
  );
}

export const clean = (items: Lesson[]) =>
  items.map((s) => ({ ...s, name: s.name.trim() })).filter((s) => s.name);
