"use client";

import { CardTime } from "../ui/RecordTime";

import { useState } from "react";
import { linkedLessons } from "./LabStatus";
import { LabPin } from "./TopicPage";
import { effectiveGraph } from "../workspace/relations";
import { linked } from "@/shared/workspace/catalog";
import { Link2, NotebookPen, Plus, SquareCheck } from "lucide-react";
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
  const topics = (folder ? ctx.labs.children(folder) : ctx.labs.topics)
    .filter((item) => matches(item.id))
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin));
  const graph = effectiveGraph(ctx);
  const resources = new Map(
    ctx.cards.filter((c) => c.type === "note" || c.type === "exercise").map((c) => [c.id, c]),
  );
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
          text={mode ? "" : uiText("Платна и чат")}
        />
      ) : (
        <div className="lab-cards">
          {topics.map((topic) => {
            const cards = ctx.labs.items(topic.id).map((item) => item.id);
            const binary = cards.includes("card-summit-switches");
            const lesson = lessons.get(topic.id);
            return (
              <article key={topic.id} className="lab-card">
                <button
                  className="lab-open"
                  aria-label={uiText("Отвори лаб · ") + topic.name}
                  onClick={() => ctx.go("labs", topic.id)}
                >
                  <LabThumbnail binary={binary} topicId={topic.id} cards={cards} />
                  <span className="lab-caption">
                    <strong>{topic.created ? topic.name : uiText(topic.name)}</strong>
                    <span>
                      {lesson ? uiText("Към темата") + " „" + lesson.name + "“" : uiText("Без връзка с тема")}
                    </span>
                  </span>
                </button>
                <LabPin ctx={ctx} topic={topic} />
                <div className="lab-resources">
                  {linked(graph, topic.id)
                    .flatMap((id) => resources.get(id) ?? [])
                    .map((c) => (
                      <button key={c.id} onClick={() => ctx.go("knowledge", c.id)}>
                        {c.type === "note" ? <NotebookPen size={16} /> : <SquareCheck size={16} />}
                        <span>{c.name}</span>
                      </button>
                    ))}
                  <button
                    className="s-link"
                    onClick={() => ctx.open({ type: "connect", id: topic.id, labResources: true })}
                  >
                    <Link2 size={16} />
                    {uiText("Свържи бележка или упражнение")}
                  </button>
                </div>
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
          <button
            className="s-add-project lab-add-card"
            onClick={() => edit(ctx, newTopic(folder || looseLab))}
          >
            <Plus size={22} />
            {uiText("Нов лаб")}
          </button>
        </div>
      )}
    </>
  );
}
