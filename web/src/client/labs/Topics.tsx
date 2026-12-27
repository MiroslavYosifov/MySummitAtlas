"use client";

import { CardTime } from "../ui/RecordTime";

import { useState } from "react";
import { labStatus, linkedLessons } from "./LabStatus";
import { LabThumbnail } from "./LabThumbnail";
import { LinkFilter, linkMatches } from "../ui/LinkFilter";
import { LibraryBig, Ellipsis } from "lucide-react";
import { type Lab, newTopic, newLab, looseLab } from "@/shared/labs/labTree";
import { Connections } from "../ui/Connections";
import { LabTrail } from "./LabTrail";
import { Title } from "../ui/Title";
import { t as uiText } from "../i18n";
import { edit, Edit, Empty } from "./common";
import type { Context } from "../workspace/context";

type Props = { ctx: Context };

export function Topics({ ctx, lab }: Props & { lab: Lab }) {
  return (
    <section className="lb-page">
      <LabTrail ctx={ctx} lab={lab} />
      <Title
        button={uiText("Нов лаб")}
        action={() => edit(ctx, newTopic(lab.id))}
        extra={<Edit ctx={ctx} node={lab} />}
      >
        {lab.created ? lab.name : uiText(lab.name)}
      </Title>
      {!!lab.created && <CardTime createdAt={lab.created} />}
      {lab.details && <p className="lb-description">{lab.details}</p>}
      <LabList ctx={ctx} folder={lab.id} />
      {!!lab.created && <Connections ctx={ctx} id={lab.id} />}
    </section>
  );
}
export function LabList({ ctx, folder }: Props & { folder?: string }) {
  const [mode, set] = useState("");
  const lessons = linkedLessons(ctx);
  const matches = linkMatches(ctx, mode);
  const topics = (folder ? ctx.labs.children(folder) : ctx.labs.topics).filter((item) => matches(item.id));
  return (
    <>
      <div className="lab-chips">
        <button className="s-btn" aria-pressed={!folder} onClick={() => ctx.go("labs")}>
          {uiText("Всички")} {ctx.labs.topics.length}
        </button>
        {ctx.labs.labs
          .filter((l) => l.id !== looseLab || l.created || ctx.labs.children(l.id).some((t) => !t.created))
          .map((l) => (
            <button
              key={l.id}
              className="s-btn"
              aria-pressed={folder === l.id}
              title={l.details}
              onClick={() => ctx.go("labs", l.id)}
            >
              {l.created ? l.name : uiText(l.name)} {ctx.labs.children(l.id).length}
            </button>
          ))}
        <button className="s-link" onClick={() => edit(ctx, newLab())}>
          {uiText("Нова папка")}
        </button>
        {(mode || ctx.labs.topics.length > 2) && <LinkFilter value={mode} set={set} />}
      </div>
      {!topics.length ? (
        <Empty
          icon={<LibraryBig />}
          title={uiText(mode ? "Няма съвпадения." : "Създай първия си лаб")}
          text={mode ? "" : uiText("Всеки лаб има теория, AI визуализации и упражнения.")}
        />
      ) : (
        <div className="lab-cards">
          {topics.map((topic) => {
            const binary = ctx.labs.items(topic.id).some((item) => item.id === "card-summit-switches");
            const lesson = lessons.get(topic.id);
            return (
              <article key={topic.id} className="lab-card">
                <button
                  className="lab-open"
                  aria-label={uiText("Отвори лаб · ") + topic.name}
                  onClick={() => ctx.go("labs", topic.id)}
                >
                  <LabThumbnail binary={binary} />
                  <span className="lab-caption">
                    <strong>{topic.created ? topic.name : uiText(topic.name)}</strong>
                    <span>
                      {lesson ? uiText("Към темата") + " „" + lesson.name + "“" : uiText("Без връзка с тема")}
                    </span>
                  </span>
                  <span className="lab-steps">
                    {labStatus(ctx, topic).map((step) => (
                      <span key={step.id} className={step.tone}>
                        {step.name}
                        <small>{step.value}</small>
                      </span>
                    ))}
                  </span>
                </button>
                <button
                  className={"s-ib lab-options" + (binary ? " inverse" : "")}
                  aria-label={uiText("Редактирай · ") + topic.name}
                  onClick={() => edit(ctx, topic)}
                >
                  <Ellipsis size={18} />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
