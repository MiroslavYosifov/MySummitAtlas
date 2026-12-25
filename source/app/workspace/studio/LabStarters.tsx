"use client";
import { SlidersHorizontal, StepForward, ListChecks, type LucideIcon } from "lucide-react";
import type { Card } from "../catalog";

type Starter = { name: string; caption: string; icon: LucideIcon; prompt: string };
const starters: Starter[] = [
  {
    name: "Симулация",
    caption: "Променяй входовете и следи резултата.",
    icon: SlidersHorizontal,
    prompt:
      "Направи интерактивна симулация по условието. Дай ми контроли за входните данни и покажи промените в реално време. Добави примерни стойности и бутон за рестарт.",
  },
  {
    name: "Стъпка по стъпка",
    caption: "Проследи как се променя състоянието.",
    icon: StepForward,
    prompt:
      "Визуализирай решението стъпка по стъпка. Позволи ми да сменям входа и да се връщам назад. На всяка стъпка маркирай какво се е променило и обясни защо.",
  },
  {
    name: "Упражнение",
    caption: "Предвиди отговора и го провери.",
    icon: ListChecks,
    prompt:
      "Създай упражнение по условието, в което първо предвиждам резултата. Проверявай отговора ми с обяснение. Добави подсказка и нов пример с различни входни данни.",
  },
];
export function LabStarters({
  card,
  busy,
  choose,
}: {
  card: Card;
  busy: boolean;
  choose: (prompt: string) => void;
}) {
  return (
    <div className="ls-start">
      <div className="ls-start-content">
        <h2>{card.name}</h2>
        <p>Избери шаблон или напиши своя идея в чата. Можеш да редактираш текста преди изпращане.</p>
        <div className="ls-recipes">
          {starters.map(({ name, caption, icon: Icon, prompt }) => (
            <button
              type="button"
              disabled={busy}
              key={name}
              onClick={() => choose("За „" + card.name + "“\n" + prompt)}
            >
              <span className="ls-recipe-icon">
                <Icon size={20} />
              </span>
              <span>
                <b>{name}</b>
                <small>{caption}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
