"use client";

import { useRef } from "react";
import { Plus, X } from "lucide-react";
import { idFor, symbols, type Course } from "@/domain/workspace/model";
import { t as uiText } from "@/i18n";
import { ButtonIcon } from "../shared/ButtonIcon";
import { symbolsMap } from "../shared/Sign";
import { DetailsFields, NameFields, PinField } from "./itemFields";

export function CourseFields({
  item,
  patch,
}: {
  item: Course;
  patch: (change: object) => void;
}) {
  const last = useRef<HTMLInputElement>(null);
  return (
    <>
      <NameFields item={item} patch={patch} />
      <div className="s-pick">
        {symbols.map((k) => {
          const Icon = symbolsMap[k];
          return (
            <button
              key={k}
              type="button"
              aria-label={k}
              className={k === item.symbol ? "on" : ""}
              onClick={() => patch({ symbol: k })}
            >
              <Icon size={19} />
            </button>
          );
        })}
      </div>
      <DetailsFields item={item} patch={patch} />
      <div className="s-steps">
        <b>{uiText("Теми")}</b>
        {item.lessons.map((l, i) => (
          <div className="s-step" key={l.id}>
            <input
              type="checkbox"
              aria-label={uiText("Разгледана тема ") + (i + 1)}
              checked={l.done}
              onChange={() =>
                patch({
                  lessons: item.lessons.map((x) =>
                    x.id === l.id ? { ...l, done: !l.done } : x,
                  ),
                })
              }
            />
            <input
              ref={i === item.lessons.length - 1 ? last : null}
              value={l.name}
              aria-label={uiText("Тема ") + (i + 1)}
              maxLength={250}
              placeholder={uiText("Заглавие на темата")}
              onChange={(e) =>
                patch({
                  lessons: item.lessons.map((x) =>
                    x.id === l.id ? { ...x, name: e.target.value } : x,
                  ),
                })
              }
            />
            <ButtonIcon
              label={uiText("Изтрий тема ") + (i + 1)}
              click={() => patch({ lessons: item.lessons.filter((x) => x.id !== l.id) })}
            >
              <X size={16} />
            </ButtonIcon>
          </div>
        ))}
        <button
          type="button"
          className="s-link"
          disabled={item.lessons.length >= 500}
          onClick={() => {
            patch({
              lessons: [...item.lessons, { id: idFor("topic"), name: "", done: false }],
            });
            requestAnimationFrame(() => last.current?.focus());
          }}
        >
          <Plus size={16} />
          {uiText("Добави тема")}
        </button>
      </div>
      <PinField item={item} patch={patch} />
    </>
  );
}
