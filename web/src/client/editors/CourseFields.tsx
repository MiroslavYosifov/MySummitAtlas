"use client";

import { useRef } from "react";
import { Plus, X } from "lucide-react";
import { idFor, symbols, type Course } from "@/shared/workspace/model";
import { lessonTree, removeLesson, toggleLesson } from "@/shared/workspace/lessonTree";
import { t as uiText } from "../i18n";
import { colorPanel, type Panel } from "../resources/ResourceEditor";
import { ButtonIcon } from "../ui/ButtonIcon";
import { symbolsMap } from "../ui/Sign";
import { itemLink, type ItemProps } from "./itemFields";

export function coursePanels({ item, patch }: ItemProps<Course>): Panel[] {
  const Current = symbolsMap[item.symbol];
  return [
    itemLink({ item, patch }),
    {
      id: "symbol",
      icon: <Current size={15} />,
      label: uiText("Икона"),
      body: (
        <div className="s-pick">
          {symbols.map((k) => {
            const Icon = symbolsMap[k];
            return (
              <button
                key={k}
                type="button"
                aria-label={k}
                aria-pressed={k === item.symbol}
                className={k === item.symbol ? "on" : ""}
                onClick={() => patch({ symbol: k })}
              >
                <Icon size={19} />
              </button>
            );
          })}
        </div>
      ),
    },
    colorPanel(item.tone, (tone) => patch({ tone })),
  ];
}

export function CourseTopics({ item, patch }: ItemProps<Course>) {
  const last = useRef<HTMLInputElement>(null);
  const tree = lessonTree(item.lessons);
  return (
    <div className="s-steps">
      <b>{uiText("Теми")}</b>
      {tree.ordered.map((l, i) => (
        <div
          className="s-step"
          key={l.id}
          style={{ paddingInlineStart: Math.min(tree.depth.get(l.id)! * 14, 84) }}
        >
          <input
            type="checkbox"
            aria-label={uiText("Разгледана тема ") + (i + 1)}
            checked={l.done}
            onChange={() => patch({ lessons: toggleLesson(item.lessons, l.id) })}
          />
          <input
            ref={i === item.lessons.length - 1 ? last : null}
            value={l.name}
            aria-label={uiText("Тема ") + (i + 1)}
            maxLength={250}
            placeholder={uiText("Заглавие на темата")}
            onChange={(e) =>
              patch({
                lessons: item.lessons.map((x) => (x.id === l.id ? { ...x, name: e.target.value } : x)),
              })
            }
          />
          <ButtonIcon
            label={uiText("Изтрий тема ") + (i + 1)}
            click={() => patch({ lessons: removeLesson(item.lessons, l) })}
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
  );
}
