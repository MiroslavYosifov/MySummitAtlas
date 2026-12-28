"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { translate, type Language } from "../i18n";
import { LabPreview } from "./LabPreview";
import { LearningPreview, NotePreview, ProjectPreview } from "./previews";

const steps = [
  { name: "Обучение", text: "Избираш какво искаш да разбереш.", Preview: LearningPreview },
  { name: "Лаб", text: "Виждаш го и го пробваш.", Preview: LabPreview },
  { name: "Бележки", text: "Записваш го с твои думи.", Preview: NotePreview },
  { name: "Проект", text: "Използваш го в нещо истинско.", Preview: ProjectPreview },
];

/** One subject carried through the app in four steps, so a visitor sees what it is for. */
export function Showcase({ language, inert }: { language: Language; inert: boolean }) {
  const [step, open] = useState(0);
  const id = useId();
  const t = (text: string) => translate(text, language);
  const { text, Preview } = steps[step];
  function move(event: KeyboardEvent<HTMLElement>) {
    const last = steps.length - 1;
    const next = {
      ArrowRight: step === last ? 0 : step + 1,
      ArrowLeft: step ? step - 1 : last,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    open(next);
    (event.currentTarget.children[next] as HTMLElement).focus();
  }
  return (
    <section className="public-show" inert={inert} aria-label={t("Как работи")}>
      <div className="public-steps" role="tablist" aria-label={t("Как работи")} onKeyDown={move}>
        {steps.map(({ name }, i) => (
          <button
            type="button"
            role="tab"
            key={name}
            id={id + i}
            aria-selected={i === step}
            aria-controls={id + "panel"}
            tabIndex={i === step ? 0 : -1}
            onClick={() => open(i)}
          >
            <b>{i + 1}</b>
            {t(name)}
          </button>
        ))}
      </div>
      <p className="public-caption" id={id + "text"}>
        {t(text)}
      </p>
      <div
        key={step}
        className="public-window"
        id={id + "panel"}
        role="tabpanel"
        tabIndex={0}
        aria-labelledby={id + step}
        aria-describedby={id + "text"}
      >
        <Preview t={t} />
      </div>
    </section>
  );
}
